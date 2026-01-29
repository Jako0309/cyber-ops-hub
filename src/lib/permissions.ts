// 权限管理模块

export type UserRole = 'admin' | 'operator' | 'auditor' | 'viewer';

export interface User {
  id: string;
  name: string;
  role: UserRole;
  permissions: string[];
}

// 预定义角色权限
export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  admin: [
    'task.create',
    'task.edit',
    'task.delete',
    'task.status.change',
    'approval.create',
    'approval.approve',
    'approval.reject',
    'event.view',
    'log.view',
    'user.manage',
    'system.config'
  ],
  operator: [
    'task.create',
    'task.edit',
    'task.status.change',
    'approval.create',
    'approval.approve',
    'approval.reject',
    'event.view',
    'log.view'
  ],
  auditor: [
    'task.view',
    'approval.view',
    'event.view',
    'log.view'
  ],
  viewer: [
    'task.view',
    'approval.view',
    'event.view',
    'log.view'
  ]
};

// 模拟用户数据（扩展原有 mockUsers）
export const mockUsersWithRoles: User[] = [
  { id: 'user-1', name: '张伟', role: 'admin', permissions: ROLE_PERMISSIONS.admin },
  { id: 'user-2', name: '李雷', role: 'operator', permissions: ROLE_PERMISSIONS.operator },
  { id: 'user-3', name: '韩梅梅', role: 'operator', permissions: ROLE_PERMISSIONS.operator },
  { id: 'user-4', name: '王芳', role: 'auditor', permissions: ROLE_PERMISSIONS.auditor },
  { id: 'user-5', name: '陈晨', role: 'viewer', permissions: ROLE_PERMISSIONS.viewer },
  { id: 'user-6', name: '值班一组', role: 'operator', permissions: ROLE_PERMISSIONS.operator }
];

// 权限检查函数
export function hasPermission(user: User | null, permission: string): boolean {
  if (!user) return false;
  return user.permissions.includes(permission);
}

// 特定操作的权限检查
export function canEditTask(user: User | null, task: any): boolean {
  if (!user) return false;
  if (hasPermission(user, 'task.edit')) return true;
  // 任务负责人可以编辑自己的任务
  return user.name === task.assignee && hasPermission(user, 'task.status.change');
}

export function canChangeTaskStatus(user: User | null, task: any): boolean {
  if (!user) return false;
  if (hasPermission(user, 'task.status.change')) return true;
  // 任务负责人可以更改任务状态
  return user.name === task.assignee;
}

export function canApprove(user: User | null, approval: any): boolean {
  if (!user) return false;
  return hasPermission(user, 'approval.approve') || hasPermission(user, 'approval.reject');
}

export function canCreateTask(user: User | null): boolean {
  if (!user) return false;
  return hasPermission(user, 'task.create');
}

export function canCreateApproval(user: User | null): boolean {
  if (!user) return false;
  return hasPermission(user, 'approval.create');
}