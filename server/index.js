const express = require('express');
const cors = require('cors');
const { WebSocketServer } = require('ws');
const http = require('http');

// 内联模拟数据，避免模块路径问题
const mockUsers = ['alice', 'bob', 'carol', 'dave', 'eve'];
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

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

// 设置CORS和编码
app.use(cors({
  origin: ['http://localhost:3001', 'http://127.0.0.1:3001'],
  credentials: true
}));
app.use(express.json());
app.use((req, res, next) => {
  res.header('Content-Type', 'application/json; charset=utf-8');
  next();
});

// 模拟数据
let streamItems = [...mockStreamItems];
let stats = { ...mockStats };

// API Routes
app.get('/api/stream', (req, res) => {
  const { severity, type, status, search, page = 1, pageSize = 20 } = req.query;
  
  let filtered = streamItems;
  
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

app.post('/api/stream', (req, res) => {
  const { title, source, severity, category } = req.body;
  
  const newEvent = {
    id: `evt-${Date.now()}`,
    type: 'event',
    severity: severity || 'medium',
    status: 'new',
    title: title || '新事件',
    content: `来源: ${source || '未知'}, 分类: ${category || 'general'}`,
    timestamp: new Date().toISOString(),
    source: source || 'manual',
    assignee: null,
    tags: [category || 'general'],
    updates: [
      {
        at: new Date().toISOString(),
        by: 'system',
        status: 'new',
        content: '事件创建'
      }
    ]
  };
  
  streamItems.unshift(newEvent);
  stats.totalEvents++;
  broadcastUpdate();
  
  res.json({ success: true, item: newEvent });
});

app.post('/api/approve/:id', (req, res) => {
  const { id } = req.params;
  const { decision, reason, operator } = req.body;
  
  const itemIndex = streamItems.findIndex(item => item.id === id);
  if (itemIndex === -1) {
    return res.status(404).json({ error: 'Item not found' });
  }
  
  streamItems[itemIndex] = {
    ...streamItems[itemIndex],
    status: decision === 'approved' ? 'approved' : 'rejected',
    approvedBy: operator || 'system',
    approvedAt: new Date().toISOString(),
    approvalReason: reason || ''
  };
  
  // 更新统计数据
  if (decision === 'approved') {
    stats.approvedToday++;
    stats.pendingApprovals--;
  } else {
    stats.rejectedToday++;
    stats.pendingApprovals--;
  }
  
  // 广播更新
  broadcastUpdate();
  
  res.json({ success: true, item: streamItems[itemIndex] });
});

// WebSocket 连接处理
wss.on('connection', (ws) => {
  console.log('Client connected to mock API');
  
  ws.on('close', () => {
    console.log('Client disconnected from mock API');
  });
});

function broadcastUpdate() {
  const timelineUpdate = {
    type: 'timeline_update',
    data: {
      stats,
      recentUpdates: streamItems.slice(0, 5).map(item => ({
        id: item.id,
        status: item.status,
        timestamp: item.timestamp
      }))
    }
  };
  
  wss.clients.forEach(client => {
    if (client.readyState === 1) { // WebSocket.OPEN
      client.send(JSON.stringify(timelineUpdate));
    }
  });
}

const PORT = process.env.API_PORT || 4000;
server.listen(PORT, () => {
  console.log(`Mock API server running on http://localhost:${PORT}`);
});