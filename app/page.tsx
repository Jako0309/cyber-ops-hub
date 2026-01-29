'use client';

import React, { useState, useEffect } from 'react';
import type { StreamItem, StreamItemType, StreamStatus } from '../src/lib/mockData';
import { mockUsersWithRoles, type User } from '../src/lib/permissions';
import 'tdesign-react/dist/tdesign.css';
import {
  Card,
  Tag,
  Button,
  Input,
  Select,
  Textarea,
  Avatar,
} from 'tdesign-react';
import {
  TaskIcon,
  FileIcon,
  UserIcon,
  SearchIcon,
  CheckCircleIcon,
  CloseCircleIcon,
  TimeIcon,
  ServerIcon,
} from 'tdesign-icons-react';

type TypeFilter = 'all' | 'task' | 'approval' | 'event' | 'log';
type StatusFilter = StreamStatus | 'all';
type CreateKind = 'task' | 'approval' | 'event';

const OPERATOR = 'system';
// 构建标识：部署后刷新页面可见，用于确认已加载最新前端
const BUILD_ID = '2026-01-29';

const statusLabel: Record<StreamStatus, string> = {
  todo: '待处理',
  in_progress: '进行中',
  blocked: '已阻塞',
  done: '已完成',
  pending: '待审批',
  approved: '已通过',
  rejected: '已驳回',
  open: '开放',
  investigating: '调查中',
  resolved: '已解决',
  info: '信息',
  warning: '警告',
  error: '错误',
};

const typeLabel: Record<StreamItemType, string> = {
  task: '任务',
  approval: '审批',
  event: '事件',
  log: '日志',
};

function getStatusColor(status: StreamStatus): string {
  const map: Record<StreamStatus, string> = {
    todo: '#00ff88',
    in_progress: '#00d4ff',
    blocked: '#ff8800',
    done: '#00ff88',
    pending: '#ffaa00',
    approved: '#00ff88',
    rejected: '#ff0044',
    open: '#00d4ff',
    investigating: '#00d4ff',
    resolved: '#00ff88',
    info: '#8888ff',
    warning: '#ffaa00',
    error: '#ff0044',
  };
  return map[status] ?? '#888';
}

function getTypeColor(type: StreamItemType): string {
  const map: Record<StreamItemType, string> = {
    task: '#00d4ff',
    approval: '#ffaa00',
    event: '#ff0044',
    log: '#8888ff',
  };
  return map[type] ?? '#888';
}

export default function HomePage() {
  const [items, setItems] = useState<StreamItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [createKind, setCreateKind] = useState<CreateKind>('task');
  const [createText, setCreateText] = useState('');
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const stats = {
    totalEvents: items.length,
    pendingApprovals: items.filter((i) => i.type === 'approval' && i.status === 'pending').length,
    activeTasks: items.filter((i) => i.type === 'task' && i.status === 'in_progress').length,
    systemHealth: 97.2,
    approvedToday: 12,
    rejectedToday: 3,
  };

  const filteredItems = items.filter((item) => {
    if (typeFilter !== 'all' && item.type !== typeFilter) return false;
    if (statusFilter !== 'all' && item.status !== statusFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.assignee.toLowerCase().includes(q) ||
        item.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const selectedItem = items.find((i) => i.id === selectedId);

  useEffect(() => {
    const loadMockData = async () => {
      const { mockStreamItems } = await import('../src/lib/mockData');
      setItems(mockStreamItems);
      if (mockStreamItems.length > 0) {
        setSelectedId(mockStreamItems[0].id);
      }
    };
    loadMockData();
    setCurrentUser(mockUsersWithRoles[0]);
  }, []);

  const handleCreate = () => {
    if (!createText.trim()) return;
    const newItem: StreamItem = {
      id: `${createKind.toUpperCase()}-${Date.now()}`,
      type: createKind,
      title: createText,
      summary: createText,
      createdAt: new Date().toISOString(),
      status: createKind === 'approval' ? 'pending' : 'todo',
      assignee: currentUser?.name || OPERATOR,
      source: 'Manual',
      tags: [],
      updates: [
        {
          at: new Date().toISOString(),
          actor: currentUser?.name || OPERATOR,
          message: '创建记录',
          status: createKind === 'approval' ? 'pending' : 'todo',
        },
      ],
    };
    setItems((prev) => [newItem, ...prev]);
    setCreateText('');
    setShowCreateModal(false);
  };

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('确认删除此记录？')) return;
    setItems((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (selectedId === id && next.length > 0) setSelectedId(next[0].id);
      else if (selectedId === id) setSelectedId(null);
      return next;
    });
  };

  const handleApproval = (id: string, decision: 'approved' | 'rejected', e: React.MouseEvent) => {
    e.stopPropagation();
    const approval = items.find((i) => i.id === id);
    if (!approval || approval.type !== 'approval') return;
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        return {
          ...item,
          status: decision,
          updates: [
            ...item.updates,
            {
              at: new Date().toISOString(),
              actor: currentUser?.name || OPERATOR,
              message: decision === 'approved' ? '审批通过' : '审批驳回',
              status: decision,
            },
          ],
        };
      })
    );
  };

  const typeOptions = [
    { value: 'all', label: '全部类型' },
    { value: 'task', label: '任务' },
    { value: 'approval', label: '审批' },
    { value: 'event', label: '事件' },
    { value: 'log', label: '日志' },
  ];

  const statusOptions = [
    { value: 'all', label: '全部状态' },
    ...Object.entries(statusLabel).map(([v, l]) => ({ value: v, label: l })),
  ];

  const content = (
    <React.Fragment>
      <div className="cyber-page">
        <div className="cyber-scanlines" aria-hidden />
        <div className="cyber-grid-bg-new" aria-hidden />
        <div className="cyber-glow-bg" aria-hidden />

        <header className="cyber-hud-bar">
          <div className="flex items-center gap-6">
            <span className="cyber-logo-text">CYBER OPS</span>
            <span className="text-xs font-mono text-cyan-500/80 border border-cyan-500/40 px-2 py-0.5 rounded" title="前端构建标识，用于确认页面已更新">
              BUILD {BUILD_ID}
            </span>
            <div className="w-px h-6 bg-cyan-500/40" />
            <div className="flex items-center gap-2 text-sm font-mono text-cyan-400">
              <span className="cyber-status-dot" />
              <span>SYS.ONLINE</span>
            </div>
            <div className="text-xs font-mono text-slate-500">
              {new Date().toLocaleTimeString('zh-CN', { hour12: false })}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right text-xs">
              <div className="text-slate-500 font-mono">OPERATOR</div>
              <div className="text-cyan-400 font-mono">{currentUser?.name ?? 'SYSTEM'}</div>
            </div>
            <Avatar size="small" className="rounded border border-cyan-500/50 bg-cyan-500/20 text-cyan-400">
              {currentUser?.name?.[0] ?? 'S'}
            </Avatar>
          </div>
        </header>

        <main className="relative z-10 pt-16 px-4 pb-4" style={{ minHeight: '100vh' }}>
          <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
            {[
              { label: '总记录', value: stats.totalEvents, color: '#00ff88' },
              { label: '待审批', value: stats.pendingApprovals, color: '#ffaa00' },
              { label: '活跃任务', value: stats.activeTasks, color: '#00d4ff' },
              { label: '系统健康', value: `${stats.systemHealth}%`, color: '#00ff88' },
              { label: '今日通过', value: stats.approvedToday, color: '#00d4ff' },
              { label: '今日驳回', value: stats.rejectedToday, color: '#ff0044' },
            ].map((s, i) => (
              <div key={i} className="cyber-stat-card">
                <div className="text-2xl font-bold font-mono" style={{ color: s.color, textShadow: `0 0 12px ${s.color}60` }}>
                  {s.value}
                </div>
                <div className="text-xs text-slate-400 mt-1">{s.label}</div>
              </div>
            ))}
          </section>

          <div className="flex gap-4" style={{ height: 'calc(100vh - 280px)' }}>
            <div className="flex-1 flex flex-col cyber-panel overflow-hidden">
              <div className="p-4 border-b border-cyan-500/20 bg-black/30 flex flex-wrap gap-3 items-center">
                <Select
                  value={typeFilter}
                  onChange={(v) => setTypeFilter(v as TypeFilter)}
                  options={typeOptions}
                  className="w-32"
                  style={{ background: 'rgba(0,20,40,0.8)', borderColor: 'rgba(0,212,255,0.3)', color: '#00ff88' }}
                />
                <Select
                  value={statusFilter}
                  onChange={(v) => setStatusFilter(v as StatusFilter)}
                  options={statusOptions}
                  className="w-32"
                  style={{ background: 'rgba(0,20,40,0.8)', borderColor: 'rgba(0,212,255,0.3)', color: '#00ff88' }}
                />
                <Input
                  value={search}
                  onChange={setSearch}
                  placeholder="搜索..."
                  prefixIcon={<SearchIcon />}
                  className="flex-1 min-w-[200px]"
                  style={{ background: 'rgba(0,20,40,0.8)', borderColor: 'rgba(0,212,255,0.3)', color: '#00ff88' }}
                />
                <Button
                  theme="primary"
                  onClick={() => setShowCreateModal(true)}
                  style={{ background: 'linear-gradient(135deg,#00ff88,#00d4ff)', color: '#000', fontWeight: 700 }}
                >
                  + 新建
                </Button>
              </div>
              <div className="flex-1 overflow-auto p-4 space-y-3 cyber-scrollbar">
                {filteredItems.length === 0 ? (
                  <div className="text-center py-12 text-slate-500 font-mono">
                    <p className="text-lg">NULL_DATA</p>
                    <p className="text-sm mt-2">暂无记录</p>
                  </div>
                ) : (
                  filteredItems.map((item) => (
                    <Card
                      key={item.id}
                      className={`cyber-list-item p-4 ${selectedId === item.id ? 'active' : ''}`}
                      onClick={() => setSelectedId(item.id)}
                    >
                      <div className="flex gap-3">
                        <div className="flex-shrink-0">
                          {item.type === 'task' && <TaskIcon size="24px" style={{ color: getTypeColor(item.type) }} />}
                          {item.type === 'approval' && <FileIcon size="24px" style={{ color: getTypeColor(item.type) }} />}
                          {item.type === 'event' && <TaskIcon size="24px" style={{ color: getTypeColor(item.type) }} />}
                          {item.type === 'log' && <FileIcon size="24px" style={{ color: getTypeColor(item.type) }} />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap gap-2 mb-2">
                            <Tag theme="primary" variant="light" size="small" style={{ background: getTypeColor(item.type) + '30', color: getTypeColor(item.type), border: 'none' }}>
                              {typeLabel[item.type]}
                            </Tag>
                            <Tag variant="light" size="small" style={{ background: getStatusColor(item.status) + '30', color: getStatusColor(item.status), border: 'none' }}>
                              {statusLabel[item.status]}
                            </Tag>
                          </div>
                          <div className="font-bold text-cyan-300 mb-1">{item.title}</div>
                          <p className="text-sm text-slate-400 cyber-line-clamp-2 font-mono">{item.summary}</p>
                          <div className="flex items-center justify-between mt-2 text-xs text-slate-500">
                            <span className="flex items-center gap-1">
                              <UserIcon size="12px" /> {item.assignee}
                            </span>
                            <span className="flex items-center gap-1">
                              <TimeIcon size="12px" /> {new Date(item.createdAt).toLocaleDateString('zh-CN')}
                            </span>
                          </div>
                          <div className="flex gap-2 mt-2 flex-wrap">
                            {item.type === 'approval' && item.status === 'pending' && (
                              <>
                                <Button size="small" variant="text" icon={<CheckCircleIcon />} style={{ color: '#00ff88' }} onClick={(e) => handleApproval(item.id, 'approved', e)} />
                                <Button size="small" variant="text" icon={<CloseCircleIcon />} style={{ color: '#ff0044' }} onClick={(e) => handleApproval(item.id, 'rejected', e)} />
                              </>
                            )}
                            <Button size="small" variant="text" icon={<CloseCircleIcon />} style={{ color: '#ff0044' }} onClick={(e) => handleDelete(item.id, e)} />
                          </div>
                        </div>
                      </div>
                    </Card>
                  ))
                )}
              </div>
            </div>

            {selectedItem ? (
              <aside className="w-96 flex flex-col cyber-detail-panel overflow-hidden">
                <div className="p-4 border-b border-purple-500/20 bg-black/30 flex items-center gap-3">
                  <Avatar size="medium" className="rounded border border-purple-500/50 bg-purple-500/20 text-purple-300">
                    {selectedItem.assignee[0]}
                  </Avatar>
                  <div>
                    <div className="text-lg font-bold text-cyan-300">DETAIL</div>
                    <div className="text-xs font-mono text-purple-400">{selectedItem.id}</div>
                  </div>
                </div>
                <div className="flex-1 overflow-auto p-4 space-y-4 cyber-scrollbar">
                  <div>
                    <div className="cyber-label">类型 / 状态</div>
                    <div className="flex gap-2 flex-wrap mt-1">
                      <Tag variant="light" style={{ background: getTypeColor(selectedItem.type) + '30', color: getTypeColor(selectedItem.type) }}>{typeLabel[selectedItem.type]}</Tag>
                      <Tag variant="light" style={{ background: getStatusColor(selectedItem.status) + '30', color: getStatusColor(selectedItem.status) }}>{statusLabel[selectedItem.status]}</Tag>
                    </div>
                  </div>
                  <div>
                    <div className="cyber-label">标题</div>
                    <div className="cyber-value text-lg mt-1">{selectedItem.title}</div>
                  </div>
                  <div>
                    <div className="cyber-label">描述</div>
                    <p className="text-slate-300 text-sm mt-1 font-mono leading-relaxed">{selectedItem.summary}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded border border-cyan-500/20 bg-black/20">
                      <div className="cyber-label flex items-center gap-1"><UserIcon size="12px" /> ASSIGNEE</div>
                      <div className="cyber-value text-sm mt-1">{selectedItem.assignee}</div>
                    </div>
                    <div className="p-3 rounded border border-cyan-500/20 bg-black/20">
                      <div className="cyber-label flex items-center gap-1"><ServerIcon size="12px" /> SOURCE</div>
                      <div className="text-purple-300 text-sm mt-1 font-mono">{selectedItem.source}</div>
                    </div>
                  </div>
                  <div className="p-3 rounded border border-cyan-500/20 bg-black/20">
                    <div className="cyber-label flex items-center gap-1"><TimeIcon size="12px" /> CREATED_AT</div>
                    <div className="text-cyan-300 text-sm mt-1 font-mono">{new Date(selectedItem.createdAt).toLocaleString('zh-CN')}</div>
                  </div>
                  {selectedItem.tags.length > 0 && (
                    <div>
                      <div className="cyber-label">TAGS</div>
                      <div className="flex flex-wrap gap-2 mt-2">
                        {selectedItem.tags.map((tag) => (
                          <span key={tag} className="px-2 py-1 text-xs font-mono rounded border border-purple-500/30 text-purple-300 bg-purple-500/10">
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  <div>
                    <div className="cyber-label mb-2">UPDATES [{selectedItem.updates.length}]</div>
                    <div className="space-y-3">
                      {selectedItem.updates.map((u, idx) => (
                        <div key={idx} className="pl-3 border-l-2 border-cyan-500/30 py-1">
                          <div className="text-xs text-slate-500 font-mono">
                            <span className="text-purple-400">{u.actor}</span> · {new Date(u.at).toLocaleString('zh-CN')}
                          </div>
                          {u.status && (
                            <Tag size="small" variant="light" style={{ marginTop: 4, background: getStatusColor(u.status) + '30', color: getStatusColor(u.status) }}>{statusLabel[u.status]}</Tag>
                          )}
                          <p className="text-sm text-slate-300 mt-1 font-mono">{u.message}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </aside>
            ) : (
              <aside className="w-96 flex items-center justify-center cyber-detail-panel text-slate-500 font-mono text-sm">
                选择左侧记录查看详情
              </aside>
            )}
          </div>
        </main>

        {showCreateModal && (
          <div className="cyber-modal-overlay" onClick={() => setShowCreateModal(false)}>
            <div className="cyber-modal-box" onClick={(e) => e.stopPropagation()}>
              <h2 className="text-xl font-bold font-mono text-cyan-400 mb-4">&gt; CREATE_NEW_ENTRY</h2>
              <div className="space-y-4">
                <div>
                  <label className="cyber-label block">类型</label>
                  <Select
                    value={createKind}
                    onChange={(v) => setCreateKind(v as CreateKind)}
                    options={[
                      { value: 'task', label: '任务' },
                      { value: 'approval', label: '审批' },
                      { value: 'event', label: '事件' },
                    ]}
                    className="w-full mt-1"
                    style={{ background: 'rgba(0,20,40,0.8)', borderColor: 'rgba(0,212,255,0.3)', color: '#00ff88' }}
                  />
                </div>
                <div>
                  <label className="cyber-label block">描述</label>
                  <Textarea
                    value={createText}
                    onChange={setCreateText}
                    placeholder={`输入${typeLabel[createKind]}描述...`}
                    rows={5}
                    className="w-full mt-1 font-mono"
                    style={{ background: 'rgba(0,20,40,0.8)', borderColor: 'rgba(0,212,255,0.3)', color: '#00ff88' }}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-slate-700">
                <Button variant="outline" onClick={() => setShowCreateModal(false)} style={{ borderColor: '#ff0044', color: '#ff0044' }}>
                  取消
                </Button>
                <Button theme="primary" onClick={handleCreate} disabled={!createText.trim()} style={{ background: 'linear-gradient(135deg,#00ff88,#00d4ff)', color: '#000', fontWeight: 700 }}>
                  确认创建
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </React.Fragment>
  );
  return content;
}
