import type { SharePermission, WorkspaceRole } from './constants.js';

export interface ApiErrorEnvelope {
  error: {
    code:
      | 'VALIDATION_ERROR'
      | 'UNAUTHORIZED'
      | 'FORBIDDEN'
      | 'NOT_FOUND'
      | 'CONFLICT'
      | 'RATE_LIMITED'
      | 'QUOTA_EXCEEDED'
      | 'INTERNAL_ERROR';
    message: string;
    details?: unknown;
  };
}

export interface UserDTO {
  id: string;
  name: string;
  email: string;
  image?: string | null;
}

export interface WorkspaceDTO {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  isPersonal: boolean;
  role: WorkspaceRole;
  createdAt: number;
  updatedAt: number;
}

export interface FolderDTO {
  id: string;
  workspaceId: string;
  parentId: string | null;
  name: string;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export interface TagDTO {
  id: string;
  workspaceId: string;
  name: string;
  color: string;
  noteCount?: number;
  createdAt: number;
  updatedAt: number;
}

export interface NoteLinkRefDTO {
  id: string;
  title: string;
  targetTitle: string;
  resolved: boolean;
  excerpt?: string;
}

export interface NoteDTO {
  id: string;
  workspaceId: string;
  folderId: string | null;
  creatorId: string;
  title: string;
  content: string;
  excerpt: string;
  isPinned: boolean;
  isFavorite: boolean;
  isArchived: boolean;
  isQuickNote: boolean;
  revision: number;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
  tagIds: string[];
  outgoingLinks?: NoteLinkRefDTO[];
  backlinks?: NoteLinkRefDTO[];
}

export interface NoteVersionDTO {
  id: string;
  noteId: string;
  workspaceId: string;
  editorId: string;
  revision: number;
  title: string;
  content: string;
  changeSummary: string | null;
  createdAt: number;
}

export interface NoteShareDTO {
  id: string;
  noteId: string;
  permission: SharePermission;
  expiresAt: number | null;
  revokedAt: number | null;
  createdAt: number;
}

export interface SearchResultDTO {
  noteId: string;
  title: string;
  excerpt: string;
  snippet: string;
  folderId: string | null;
  updatedAt: number;
  isArchived: boolean;
  tags: TagDTO[];
  rank: number;
}

export interface SyncConflictDTO {
  clientOpId: string;
  entityType: 'note' | 'folder' | 'tag';
  entityId: string;
  reason: string;
  serverRecord?: NoteDTO | null;
}

export interface SyncResponseDTO {
  appliedOpIds: string[];
  conflicts: SyncConflictDTO[];
  serverTimestamp: number;
  notes: NoteDTO[];
  folders: FolderDTO[];
  tags: TagDTO[];
}
