import { index, integer, jsonb, pgEnum, pgTable, serial, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

export const streamItemTypeEnum = pgEnum('stream_item_type', ['task', 'event', 'approval', 'log']);

export const streamStatusEnum = pgEnum('stream_status', [
  'todo',
  'in_progress',
  'blocked',
  'done',
  'pending',
  'approved',
  'rejected',
  'open',
  'investigating',
  'resolved',
  'info',
  'warning',
  'error',
]);

export const workspaces = pgTable('workspaces', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const actors = pgTable(
  'actors',
  {
    id: serial('id').primaryKey(),
    workspaceId: integer('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull().default('guest'),
    displayName: text('display_name').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    uniq: uniqueIndex('actors_workspace_kind_name_unique').on(t.workspaceId, t.kind, t.displayName),
    wsIdx: index('actors_workspace_id_idx').on(t.workspaceId),
  }),
);

export const streamItems = pgTable(
  'stream_items',
  {
    id: serial('id').primaryKey(),
    workspaceId: integer('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    actorId: integer('actor_id').references(() => actors.id, { onDelete: 'set null' }),
    type: streamItemTypeEnum('type').notNull(),
    status: streamStatusEnum('status').notNull(),
    version: integer('version').notNull().default(0),
    tags: jsonb('tags')
      .$type<string[]>()
      .notNull()
      .default([] as string[]),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    wsIdIdx: index('stream_items_workspace_id_id_idx').on(t.workspaceId, t.id),
    typeIdx: index('stream_items_type_idx').on(t.type),
    statusIdx: index('stream_items_status_idx').on(t.status),
  }),
);

export const idempotencyKeys = pgTable(
  'idempotency_keys',
  {
    id: serial('id').primaryKey(),
    workspaceId: integer('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    actorId: integer('actor_id')
      .notNull()
      .references(() => actors.id, { onDelete: 'cascade' }),
    key: text('key').notNull(),
    itemId: integer('item_id')
      .notNull()
      .references(() => streamItems.id, { onDelete: 'cascade' }),
    eventId: integer('event_id').references(() => streamItems.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    uniq: uniqueIndex('idempotency_keys_unique').on(t.workspaceId, t.actorId, t.key),
    itemIdx: index('idempotency_keys_item_id_idx').on(t.itemId),
  }),
);

// 可选：用于时间线/评论（目前 UI 仍用 payload.updates 展示，后续可切换到 comments）
export const streamComments = pgTable(
  'stream_comments',
  {
    id: serial('id').primaryKey(),
    workspaceId: integer('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    streamItemId: integer('stream_item_id')
      .notNull()
      .references(() => streamItems.id, { onDelete: 'cascade' }),
    actorId: integer('actor_id').references(() => actors.id, { onDelete: 'set null' }),
    body: text('body').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    itemIdx: index('stream_comments_item_id_idx').on(t.streamItemId),
    wsIdx: index('stream_comments_workspace_id_idx').on(t.workspaceId),
  }),
);

