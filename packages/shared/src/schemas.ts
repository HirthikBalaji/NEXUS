import { z } from 'zod';
import {
  NOTE_SORT_OPTIONS,
  NOTE_VIEWS,
  SHARE_PERMISSIONS,
  TAG_PALETTE,
  WORKSPACE_ROLES,
} from './constants.js';

export const idSchema = z.string().min(1).max(128);
export const uuidSchema = z.string().uuid();

export const workspaceCreateSchema = z.object({
  name: z.string().trim().min(1).max(80),
});

export const workspaceUpdateSchema = z.object({
  name: z.string().trim().min(1).max(80),
});

export const folderCreateSchema = z.object({
  workspaceId: idSchema,
  name: z.string().trim().min(1).max(80),
  parentId: idSchema.nullable().optional(),
  sortOrder: z.number().int().min(0).max(100000).optional(),
});

export const folderUpdateSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  parentId: idSchema.nullable().optional(),
  sortOrder: z.number().int().min(0).max(100000).optional(),
});

export const noteCreateSchema = z.object({
  id: uuidSchema.optional(),
  workspaceId: idSchema,
  folderId: idSchema.nullable().optional(),
  title: z.string().trim().max(240).default('Untitled'),
  content: z.string().max(1_000_000).default(''),
  isPinned: z.boolean().optional(),
  isFavorite: z.boolean().optional(),
  isQuickNote: z.boolean().optional(),
  tagIds: z.array(idSchema).max(50).optional(),
});

export const noteUpdateSchema = z.object({
  title: z.string().trim().max(240).optional(),
  content: z.string().max(1_000_000).optional(),
  folderId: idSchema.nullable().optional(),
  isPinned: z.boolean().optional(),
  isFavorite: z.boolean().optional(),
  isArchived: z.boolean().optional(),
  isQuickNote: z.boolean().optional(),
  tagIds: z.array(idSchema).max(50).optional(),
  expectedRevision: z.number().int().min(1).optional(),
});

export const notesQuerySchema = z.object({
  workspaceId: idSchema,
  view: z.enum(NOTE_VIEWS).optional(),
  folderId: idSchema.optional(),
  tagId: idSchema.optional(),
  sort: z.enum(NOTE_SORT_OPTIONS).optional(),
});

export const tagCreateSchema = z.object({
  workspaceId: idSchema,
  name: z.string().trim().min(1).max(48),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default(TAG_PALETTE[0]),
});

export const tagUpdateSchema = z.object({
  name: z.string().trim().min(1).max(48).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
});

export const searchQuerySchema = z.object({
  workspaceId: idSchema,
  q: z.string().trim().max(200).default(''),
  tagId: idSchema.optional(),
  folderId: idSchema.optional(),
  includeArchived: z.enum(['true', 'false']).optional(),
});

export const shareCreateSchema = z.object({
  permission: z.enum(SHARE_PERMISSIONS).default('read'),
  expiresInHours: z.number().int().min(1).max(24 * 365).nullable().optional(),
});

export const shareUpdateNoteSchema = z.object({
  title: z.string().trim().max(240).optional(),
  content: z.string().max(1_000_000).optional(),
  expectedRevision: z.number().int().min(1).optional(),
});

export const restoreVersionSchema = z.object({
  versionId: idSchema,
});

export const syncOperationSchema = z.object({
  clientOpId: idSchema,
  entityType: z.enum(['note', 'folder', 'tag']),
  entityId: idSchema,
  operation: z.enum(['upsert', 'delete', 'restore']),
  baseRevision: z.number().int().min(0).nullable().optional(),
  payload: z.record(z.string(), z.unknown()),
  clientTimestamp: z.number().int().positive(),
});

export const syncBatchSchema = z.object({
  deviceId: idSchema,
  deviceName: z.string().trim().min(1).max(80).default('Browser'),
  workspaceId: idSchema,
  lastSyncAt: z.number().int().min(0).optional(),
  operations: z.array(syncOperationSchema).max(100),
});

export const workspaceRoleSchema = z.enum(WORKSPACE_ROLES);
