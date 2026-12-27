import type {
  ApiErrorEnvelope,
  FolderDTO,
  NoteDTO,
  NoteShareDTO,
  NoteVersionDTO,
  SearchResultDTO,
  SharePermission,
  SyncResponseDTO,
  TagDTO,
  UserDTO,
  WorkspaceDTO,
} from '@nexus/shared';

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      headers,
      credentials: 'include',
    });
  } catch (err) {
    throw new ApiClientError(
      0,
      'NETWORK_ERROR',
      err instanceof Error ? err.message : 'Network unavailable'
    );
  }

  const text = await res.text();
  let json: any = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }

  if (!res.ok) {
    const errEnv = json as Partial<ApiErrorEnvelope> | null;
    const code = errEnv?.error?.code ?? (json?.code || 'INTERNAL_ERROR');
    const message =
      errEnv?.error?.message ?? json?.message ?? `Request failed with status ${res.status}`;
    throw new ApiClientError(res.status, code, message, errEnv?.error?.details);
  }

  return json as T;
}

export const api = {
  auth: {
    getSession: () =>
      request<{ user: UserDTO; session: { id: string } } | null>('/api/auth/get-session'),
    signUp: (data: { name: string; email: string; password: string }) =>
      request<{ user: UserDTO; token: string }>('/api/auth/sign-up/email', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    signIn: (data: { email: string; password: string }) =>
      request<{ user: UserDTO; token: string }>('/api/auth/sign-in/email', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    signOut: () =>
      request<{ success: boolean }>('/api/auth/sign-out', {
        method: 'POST',
        body: JSON.stringify({}),
      }),
  },

  workspaces: {
    list: () => request<{ workspaces: WorkspaceDTO[] }>('/api/workspaces'),
    create: (name: string) =>
      request<{ workspace: WorkspaceDTO }>('/api/workspaces', {
        method: 'POST',
        body: JSON.stringify({ name }),
      }),
    rename: (id: string, name: string) =>
      request<{ workspace: WorkspaceDTO }>(`/api/workspaces/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ name }),
      }),
    remove: (id: string) =>
      request<{ ok: boolean }>(`/api/workspaces/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
    export: (id: string) =>
      request<unknown>(`/api/workspaces/${encodeURIComponent(id)}/export`),
  },

  folders: {
    list: (workspaceId: string) =>
      request<{ folders: FolderDTO[] }>(
        `/api/folders?workspaceId=${encodeURIComponent(workspaceId)}`
      ),
    create: (data: { workspaceId: string; name: string; parentId?: string | null }) =>
      request<{ folder: FolderDTO }>('/api/folders', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: { name?: string; parentId?: string | null; sortOrder?: number }) =>
      request<{ folder: FolderDTO }>(`/api/folders/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    remove: (id: string) =>
      request<{ ok: boolean }>(`/api/folders/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
  },

  tags: {
    list: (workspaceId: string) =>
      request<{ tags: TagDTO[] }>(
        `/api/tags?workspaceId=${encodeURIComponent(workspaceId)}`
      ),
    create: (data: { workspaceId: string; name: string; color?: string }) =>
      request<{ tag: TagDTO }>('/api/tags', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: { name?: string; color?: string }) =>
      request<{ tag: TagDTO }>(`/api/tags/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    remove: (id: string) =>
      request<{ ok: boolean }>(`/api/tags/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
  },

  notes: {
    list: (workspaceId: string) =>
      request<{ notes: NoteDTO[] }>(
        `/api/notes?workspaceId=${encodeURIComponent(workspaceId)}`
      ),
    get: (id: string) => request<{ note: NoteDTO }>(`/api/notes/${encodeURIComponent(id)}`),
    create: (data: {
      id?: string;
      workspaceId: string;
      folderId?: string | null;
      title?: string;
      content?: string;
      isPinned?: boolean;
      isFavorite?: boolean;
      isQuickNote?: boolean;
      tagIds?: string[];
    }) =>
      request<{ note: NoteDTO }>('/api/notes', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (
      id: string,
      data: {
        title?: string;
        content?: string;
        folderId?: string | null;
        isPinned?: boolean;
        isFavorite?: boolean;
        isArchived?: boolean;
        isQuickNote?: boolean;
        tagIds?: string[];
        expectedRevision?: number;
      }
    ) =>
      request<{ note: NoteDTO }>(`/api/notes/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    remove: (id: string, permanent = false) =>
      request<{ ok: boolean }>(
        `/api/notes/${encodeURIComponent(id)}?permanent=${permanent ? 'true' : 'false'}`,
        { method: 'DELETE' }
      ),
    restore: (id: string) =>
      request<{ note: NoteDTO }>(`/api/notes/${encodeURIComponent(id)}/restore`, {
        method: 'POST',
      }),
    duplicate: (id: string) =>
      request<{ note: NoteDTO }>(`/api/notes/${encodeURIComponent(id)}/duplicate`, {
        method: 'POST',
      }),
    versions: (id: string) =>
      request<{ versions: NoteVersionDTO[] }>(`/api/notes/${encodeURIComponent(id)}/versions`),
    snapshotVersion: (id: string, changeSummary?: string) =>
      request<{ version: NoteVersionDTO }>(`/api/notes/${encodeURIComponent(id)}/versions`, {
        method: 'POST',
        body: JSON.stringify({ changeSummary }),
      }),
    restoreVersion: (id: string, versionId: string) =>
      request<{ note: NoteDTO }>(`/api/notes/${encodeURIComponent(id)}/restore-version`, {
        method: 'POST',
        body: JSON.stringify({ versionId }),
      }),
  },

  search: (params: {
    workspaceId: string;
    q: string;
    tagId?: string;
    folderId?: string;
    includeArchived?: boolean;
  }) => {
    const qs = new URLSearchParams({
      workspaceId: params.workspaceId,
      q: params.q,
    });
    if (params.tagId) qs.set('tagId', params.tagId);
    if (params.folderId) qs.set('folderId', params.folderId);
    if (params.includeArchived) qs.set('includeArchived', 'true');
    return request<{ results: SearchResultDTO[] }>(`/api/search?${qs.toString()}`);
  },

  shares: {
    listForNote: (noteId: string) =>
      request<{ shares: NoteShareDTO[] }>(`/api/notes/${encodeURIComponent(noteId)}/shares`),
    create: (noteId: string, permission: SharePermission, expiresInHours: number | null) =>
      request<{ share: NoteShareDTO; token: string }>(
        `/api/notes/${encodeURIComponent(noteId)}/share`,
        {
          method: 'POST',
          body: JSON.stringify({ permission, expiresInHours }),
        }
      ),
    revoke: (shareId: string) =>
      request<{ ok: boolean }>(`/api/shares/${encodeURIComponent(shareId)}`, {
        method: 'DELETE',
      }),
    getPublic: (token: string) =>
      request<{
        note: Pick<NoteDTO, 'id' | 'title' | 'content' | 'revision' | 'updatedAt'>;
        permission: SharePermission;
        expiresAt: number | null;
      }>(`/api/shares/${encodeURIComponent(token)}`),
    updatePublic: (
      token: string,
      data: { title?: string; content?: string; expectedRevision?: number }
    ) =>
      request<{
        note: Pick<NoteDTO, 'id' | 'title' | 'content' | 'revision' | 'updatedAt'>;
      }>(`/api/shares/${encodeURIComponent(token)}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
  },

  sync: {
    pushAndPull: (payload: {
      deviceId: string;
      deviceName: string;
      workspaceId: string;
      lastSyncAt?: number;
      operations: Array<{
        clientOpId: string;
        entityType: 'note' | 'folder' | 'tag';
        entityId: string;
        operation: 'upsert' | 'delete' | 'restore';
        baseRevision?: number | null;
        payload: Record<string, unknown>;
        clientTimestamp: number;
      }>;
    }) =>
      request<SyncResponseDTO>('/api/sync', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
  },
};
