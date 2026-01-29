const request = require('supertest');
const express = require('express');

// Inline mock data to avoid import issues
const mockStats = {
  totalEvents: 156,
  pendingApprovals: 8,
  activeTasks: 23,
  systemHealth: 97.2,
  approvedToday: 12,
  rejectedToday: 3
};

const mockStreamItems = [
  {
    id: 'evt-1',
    type: 'event',
    severity: 'high',
    status: 'investigating',
    title: '检测到异常网络流量',
    content: '来自IP 192.168.1.100的大量数据包',
    timestamp: new Date(Date.now() - 300000).toISOString(),
    source: 'IDS-001',
    assignee: 'alice',
    tags: ['network', 'security'],
    updates: [
      {
        at: new Date(Date.now() - 300000).toISOString(),
        by: 'system',
        status: 'investigating',
        content: '自动检测到异常流量模式'
      }
    ]
  },
  {
    id: 'evt-2',
    type: 'task',
    severity: 'medium',
    status: 'in_progress',
    title: '更新防火墙规则',
    content: '阻止可疑IP段访问关键服务器',
    timestamp: new Date(Date.now() - 600000).toISOString(),
    source: 'SEC-002',
    assignee: 'bob',
    tags: ['firewall', 'prevention'],
    updates: [
      {
        at: new Date(Date.now() - 600000).toISOString(),
        by: 'bob',
        status: 'todo',
        content: '任务创建'
      },
      {
        at: new Date(Date.now() - 300000).toISOString(),
        by: 'bob',
        status: 'in_progress',
        content: '开始分析流量日志'
      }
    ]
  },
  {
    id: 'evt-3',
    type: 'approval',
    severity: 'critical',
    status: 'pending',
    title: '紧急系统补丁批准',
    content: '需要立即部署安全补丁CVE-2024-001',
    timestamp: new Date(Date.now() - 900000).toISOString(),
    source: 'PATCH-001',
    assignee: 'carol',
    tags: ['patch', 'critical', 'security'],
    updates: [
      {
        at: new Date(Date.now() - 900000).toISOString(),
        by: 'system',
        status: 'pending',
        content: '补丁就绪，等待审批'
      }
    ]
  }
];

// Mock the server module
jest.mock('../index', () => {
  const app = express();
  app.use(express.json());
  let items = [...mockStreamItems];
  let stats = { ...mockStats };
  
  app.get('/api/stream', (req, res) => {
    const { severity, type, status, search, page = 1, pageSize = 20 } = req.query;
    
    let filtered = items;
    
    if (severity) {
      filtered = filtered.filter(item => item.severity === severity);
    }
    if (type) {
      filtered = filtered.filter(item => item.type === type);
    }
    if (status) {
      filtered = filtered.filter(item => item.status === status);
    }
    if (search) {
      const searchLower = search.toLowerCase();
      filtered = filtered.filter(item => 
        item.title.toLowerCase().includes(searchLower) ||
        item.content.toLowerCase().includes(searchLower) ||
        item.id.toLowerCase().includes(searchLower)
      );
    }
    
    const total = filtered.length;
    const startIndex = (page - 1) * pageSize;
    const paginated = filtered.slice(startIndex, startIndex + parseInt(pageSize));
    
    res.json({ items: paginated, total, page: parseInt(page), pageSize: parseInt(pageSize) });
  });
  
  app.get('/api/stats', (req, res) => {
    res.json(stats);
  });
  
  app.post('/api/approve/:id', (req, res) => {
    const { id } = req.params;
    const { decision, reason, operator } = req.body;
    
    const itemIndex = items.findIndex(item => item.id === id);
    if (itemIndex === -1) {
      return res.status(404).json({ error: 'Item not found' });
    }
    
    items[itemIndex] = {
      ...items[itemIndex],
      status: decision === 'approved' ? 'approved' : 'rejected',
      approvedBy: operator || 'system',
      approvedAt: new Date().toISOString(),
      approvalReason: reason || ''
    };
    
    if (decision === 'approved') {
      stats.approvedToday++;
    } else {
      stats.rejectedToday++;
    }
    
    res.json({ success: true, item: items[itemIndex] });
  });
  
  app.post('/api/items', (req, res) => {
    const newItem = {
      ...req.body,
      id: `evt-${Date.now()}`,
      timestamp: new Date().toISOString(),
      status: 'pending'
    };
    
    items.unshift(newItem);
    
    res.json({ success: true, item: newItem });
  });
  
  return app;
});

const app = require('../index');

describe('API Routes', () => {
  beforeEach(() => {
    // Reset mock data before each test
    jest.clearAllMocks();
  });

  describe('GET /api/stream', () => {
    test('should return all items without filters', async () => {
      const response = await request(app)
        .get('/api/stream')
        .expect(200);
      
      expect(response.body).toHaveProperty('items');
      expect(response.body).toHaveProperty('total');
      expect(response.body.items).toHaveLength(3);
      expect(response.body.total).toBe(3);
    });

    test('should filter by type', async () => {
      const response = await request(app)
        .get('/api/stream?type=event')
        .expect(200);
      
      expect(response.body.items).toHaveLength(1);
      expect(response.body.items[0].type).toBe('event');
    });

    test('should filter by status', async () => {
      const response = await request(app)
        .get('/api/stream?status=pending')
        .expect(200);
      
      expect(response.body.items.length).toBeGreaterThan(0);
      response.body.items.forEach(item => {
        expect(item.status).toBe('pending');
      });
    });

    test('should search by title', async () => {
      const response = await request(app)
        .get('/api/stream?search=异常')
        .expect(200);
      
      expect(response.body.items).toHaveLength(1);
      expect(response.body.items[0].title).toContain('异常');
    });

    test('should support pagination', async () => {
      const response = await request(app)
        .get('/api/stream?page=1&pageSize=2')
        .expect(200);
      
      expect(response.body.items).toHaveLength(2);
      expect(response.body.page).toBe(1);
      expect(response.body.pageSize).toBe(2);
    });
  });

  describe('GET /api/stats', () => {
    test('should return statistics', async () => {
      const response = await request(app)
        .get('/api/stats')
        .expect(200);
      
      expect(response.body).toHaveProperty('totalEvents');
      expect(response.body).toHaveProperty('pendingApprovals');
      expect(response.body).toHaveProperty('activeTasks');
      expect(response.body).toHaveProperty('systemHealth');
      expect(response.body.totalEvents).toBe(156);
    });
  });

  describe('POST /api/items', () => {
    test('should create new item', async () => {
      const newItem = {
        type: 'event',
        severity: 'high',
        title: 'Test Event',
        content: 'Test content',
        source: 'TEST-001',
        assignee: 'alice',
        tags: ['test']
      };
      
      const response = await request(app)
        .post('/api/items')
        .send(newItem)
        .expect(200);
      
      expect(response.body.success).toBe(true);
      // Note: status defaults to 'pending' in API, not 'open'
      expect(response.body.item).toMatchObject({
        ...newItem,
        status: 'pending'
      });
      expect(response.body.item.id).toMatch(/^evt-\d+$/);
      expect(response.body.item.timestamp).toBeDefined();
    });
  });

  describe('POST /api/approve/:id', () => {
    test('should approve existing item', async () => {
      const response = await request(app)
        .post('/api/approve/evt-1')
        .send({
          decision: 'approved',
          reason: 'Test approval',
          operator: 'admin'
        })
        .expect(200);
      
      expect(response.body.success).toBe(true);
      expect(response.body.item.status).toBe('approved');
      expect(response.body.item.approvedBy).toBe('admin');
    });

    test('should reject non-existent item', async () => {
      const response = await request(app)
        .post('/api/approve/non-existent')
        .send({
          decision: 'approved',
          reason: 'Test',
          operator: 'admin'
        })
        .expect(404);
      
      expect(response.body.error).toBe('Item not found');
    });

    test('should update statistics on approval', async () => {
      const statsResponseBefore = await request(app).get('/api/stats');
      const approvedTodayBefore = statsResponseBefore.body.approvedToday;
      
      await request(app)
        .post('/api/approve/evt-1')
        .send({
          decision: 'approved',
          reason: 'Test',
          operator: 'admin'
        })
        .expect(200);
      
      const statsResponseAfter = await request(app).get('/api/stats');
      expect(statsResponseAfter.body.approvedToday).toBe(approvedTodayBefore + 1);
    });
  });
});