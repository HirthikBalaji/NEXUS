import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
  type AnySQLiteColumn,
} from 'drizzle-orm/sqlite-core';
import { user } from './auth-schema.js';

export const workspace = sqliteTable(
  'workspace',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    isPersonal: integer('is_personal', { mode: 'boolean' }).notNull().default(false),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    index('idx_workspace_owner').on(table.ownerId),
    uniqueIndex('uq_workspace_owner_slug').on(table.ownerId, table.slug),
  ]
);

export const workspaceMember = sqliteTable(
  'workspace_member',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    role: text('role', { enum: ['owner', 'editor', 'viewer'] }).notNull(),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('uq_workspace_member_ws_user').on(table.workspaceId, table.userId),
    index('idx_workspace_member_user').on(table.userId),
  ]
);

export const folder = sqliteTable(
  'folder',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    parentId: text('parent_id').references((): AnySQLiteColumn => folder.id, {
      onDelete: 'set null',
    }),
    name: text('name').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
    deletedAt: integer('deleted_at'),
  },
  (table) => [
    index('idx_folder_ws_parent').on(table.workspaceId, table.parentId),
  ]
);

export const note = sqliteTable(
  'note',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    folderId: text('folder_id').references(() => folder.id, { onDelete: 'set null' }),
    creatorId: text('creator_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    title: text('title').notNull().default('Untitled'),
    content: text('content').notNull().default(''),
    excerpt: text('excerpt').notNull().default(''),
    isPinned: integer('is_pinned', { mode: 'boolean' }).notNull().default(false),
    isFavorite: integer('is_favorite', { mode: 'boolean' }).notNull().default(false),
    isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
    isQuickNote: integer('is_quick_note', { mode: 'boolean' }).notNull().default(false),
    revision: integer('revision').notNull().default(1),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
    deletedAt: integer('deleted_at'),
  },
  (table) => [
    index('idx_note_ws_updated').on(table.workspaceId, table.deletedAt, table.updatedAt),
    index('idx_note_ws_folder').on(table.workspaceId, table.folderId),
    index('idx_note_ws_title').on(table.workspaceId, table.title),
  ]
);

export const tag = sqliteTable(
  'tag',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    color: text('color').notNull().default('#5B8DEF'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('uq_tag_ws_name').on(table.workspaceId, table.name),
  ]
);

export const noteTag = sqliteTable(
  'note_tag',
  {
    noteId: text('note_id')
      .notNull()
      .references(() => note.id, { onDelete: 'cascade' }),
    tagId: text('tag_id')
      .notNull()
      .references(() => tag.id, { onDelete: 'cascade' }),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.noteId, table.tagId] }),
    index('idx_note_tag_tag').on(table.tagId),
  ]
);

export const noteLink = sqliteTable(
  'note_link',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    sourceNoteId: text('source_note_id')
      .notNull()
      .references(() => note.id, { onDelete: 'cascade' }),
    targetNoteId: text('target_note_id').references(() => note.id, { onDelete: 'set null' }),
    targetTitle: text('target_title').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    index('idx_note_link_source').on(table.sourceNoteId),
    index('idx_note_link_target').on(table.workspaceId, table.targetNoteId),
    index('idx_note_link_title').on(table.workspaceId, table.targetTitle),
  ]
);

export const noteVersion = sqliteTable(
  'note_version',
  {
    id: text('id').primaryKey(),
    noteId: text('note_id')
      .notNull()
      .references(() => note.id, { onDelete: 'cascade' }),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    editorId: text('editor_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    revision: integer('revision').notNull(),
    title: text('title').notNull(),
    content: text('content').notNull(),
    changeSummary: text('change_summary'),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    index('idx_note_version_note').on(table.noteId, table.createdAt),
  ]
);

export const noteShare = sqliteTable(
  'note_share',
  {
    id: text('id').primaryKey(),
    noteId: text('note_id')
      .notNull()
      .references(() => note.id, { onDelete: 'cascade' }),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    createdBy: text('created_by')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    permission: text('permission', { enum: ['read', 'edit'] }).notNull().default('read'),
    expiresAt: integer('expires_at'),
    revokedAt: integer('revoked_at'),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('uq_note_share_token_hash').on(table.tokenHash),
    index('idx_note_share_note').on(table.noteId),
  ]
);

export const attachment = sqliteTable(
  'attachment',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    noteId: text('note_id').references(() => note.id, { onDelete: 'set null' }),
    uploaderId: text('uploader_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    filename: text('filename').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    storageProvider: text('storage_provider', { enum: ['local_indexeddb', 'r2'] })
      .notNull()
      .default('local_indexeddb'),
    storageKey: text('storage_key').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    index('idx_attachment_ws_note').on(table.workspaceId, table.noteId),
  ]
);

export const device = sqliteTable(
  'device',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    platform: text('platform').notNull().default('web'),
    lastSeenAt: integer('last_seen_at').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    index('idx_device_user').on(table.userId),
  ]
);

export const syncOperation = sqliteTable(
  'sync_operation',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    deviceId: text('device_id').notNull(),
    entityType: text('entity_type', { enum: ['note', 'folder', 'tag'] }).notNull(),
    entityId: text('entity_id').notNull(),
    operation: text('operation', { enum: ['upsert', 'delete', 'restore'] }).notNull(),
    baseRevision: integer('base_revision'),
    status: text('status', { enum: ['applied', 'conflict', 'rejected'] }).notNull(),
    clientOpId: text('client_op_id').notNull(),
    payloadJson: text('payload_json').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('uq_sync_op_user_client_id').on(table.userId, table.clientOpId),
    index('idx_sync_op_ws_created').on(table.workspaceId, table.createdAt),
  ]
);
