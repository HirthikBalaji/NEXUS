import { create } from 'zustand';
import {
  AUTOSAVE_DEBOUNCE_MS,
  computeExcerpt,
  extractWikiLinks,
  TAG_PALETTE,
  type FolderDTO,
  type NoteDTO,
  type NoteLinkRefDTO,
  type NoteShareDTO,
  type NoteVersionDTO,
  type SharePermission,
  type TagDTO,
  type WorkspaceDTO,
} from '@nexus/shared';
import { api, ApiClientError } from '@/lib/api';
import { clearOfflineCache, offlineDb, setLastSyncAt } from '@/lib/offlineDb';
import {
  enqueueSyncOperation,
  flushWorkspaceSyncQueue,
  getPendingSyncCount,
} from '@/lib/syncEngine';

export type SaveState = 'saved' | 'saving' | 'offline' | 'error' | 'conflict';

export interface ActiveConflict {
  noteId: string;
  localNote: NoteDTO;
  serverNote: NoteDTO;
}

interface WorkspaceState {
  workspaces: WorkspaceDTO[];
  activeWorkspaceId: string;
  folders: FolderDTO[];
  notes: NoteDTO[];
  tags: TagDTO[];
  versionsByNote: Record<string, NoteVersionDTO[]>;
  sharesByNote: Record<string, NoteShareDTO[]>;
  serverRevisionByNote: Record<string, number>;
  activeConflict: ActiveConflict | null;
  saveState: SaveState;
  lastSavedAt: number | null;
  isOnline: boolean;
  pendingSyncCount: number;
  loading: boolean;
  error: string | null;

  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setSaveState: (state: SaveState) => void;
  setOnline: (online: boolean) => void;
  setPendingSyncCount: (count: number) => void;
  clearConflict: () => void;
  reset: (clearIndexedDb?: boolean) => Promise<void>;

  bootstrapWorkspaces: () => Promise<void>;
  loadWorkspaceData: (workspaceId: string) => Promise<void>;
  syncNow: () => Promise<void>;
  setActiveWorkspace: (workspaceId: string) => Promise<void>;
  createWorkspace: (name: string) => Promise<WorkspaceDTO>;
  renameWorkspace: (workspaceId: string, name: string) => Promise<void>;

  createFolder: (name: string, parentId?: string | null) => Promise<FolderDTO>;
  renameFolder: (folderId: string, name: string) => Promise<void>;
  deleteFolder: (folderId: string) => Promise<void>;

  createNote: (
    input?: Partial<Pick<NoteDTO, 'title' | 'content' | 'folderId' | 'isQuickNote' | 'isFavorite'>>
  ) => Promise<NoteDTO>;
  updateNote: (
    noteId: string,
    patch: Partial<
      Pick<
        NoteDTO,
        'title' | 'content' | 'folderId' | 'isPinned' | 'isFavorite' | 'isArchived' | 'isQuickNote' | 'tagIds'
      >
    >,
    immediate?: boolean
  ) => void;
  flushPendingSaves: () => Promise<void>;
  softDeleteNote: (noteId: string) => Promise<void>;
  restoreNote: (noteId: string) => Promise<void>;
  permanentlyDeleteNote: (noteId: string) => Promise<void>;
  duplicateNote: (noteId: string) => Promise<NoteDTO | null>;

  createTag: (name: string, color?: string) => Promise<TagDTO>;
  renameTag: (tagId: string, name: string, color?: string) => Promise<void>;
  deleteTag: (tagId: string) => Promise<void>;
  toggleNoteTag: (noteId: string, tagId: string) => void;

  loadNoteVersions: (noteId: string) => Promise<void>;
  snapshotNoteVersion: (noteId: string, summary?: string) => Promise<void>;
  restoreNoteVersion: (noteId: string, versionId: string) => Promise<void>;

  loadNoteShares: (noteId: string) => Promise<void>;
  createNoteShare: (
    noteId: string,
    permission: SharePermission,
    expiresInHours: number | null
  ) => Promise<{ url: string } | null>;
  revokeNoteShare: (noteId: string, shareId: string) => Promise<void>;

  resolveConflictKeepLocal: () => Promise<void>;
  resolveConflictUseServer: () => Promise<void>;
  resolveConflictKeepBoth: () => Promise<void>;

  getLinksForNote: (noteId: string) => {
    outgoing: NoteLinkRefDTO[];
    backlinks: NoteLinkRefDTO[];
  };
}

const saveTimers = new Map<string, ReturnType<typeof setTimeout>>();
const pendingPatches = new Map<string, Record<string, unknown>>();
const inFlightCreates = new Map<string, Promise<void>>();
const inFlightSaves = new Map<string, Promise<void>>();

function isNetworkFailure(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  return err instanceof ApiClientError && err.status === 0;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => {
  async function persistNotePatch(noteId: string): Promise<void> {
    const existingLoop = inFlightSaves.get(noteId);
    if (existingLoop) {
      return existingLoop;
    }

    const loopPromise = (async () => {
      while (pendingPatches.has(noteId)) {
        const pendingCreate = inFlightCreates.get(noteId);
        if (pendingCreate) {
          await pendingCreate;
        }
        const patch = pendingPatches.get(noteId);
        pendingPatches.delete(noteId);
        const timer = saveTimers.get(noteId);
        if (timer) {
          clearTimeout(timer);
          saveTimers.delete(noteId);
        }
        if (!patch) continue;

        const state = get();
        const localNote = state.notes.find((n) => n.id === noteId);
        if (!localNote) continue;

        const expectedRevision = state.serverRevisionByNote[noteId] ?? localNote.revision;

        const queueFallback = async () => {
          const count = await enqueueSyncOperation({
            clientOpId: crypto.randomUUID(),
            workspaceId: localNote.workspaceId,
            entityType: 'note',
            entityId: noteId,
            operation: 'upsert',
            baseRevision: expectedRevision,
            payload: {
              title: localNote.title,
              content: localNote.content,
              folderId: localNote.folderId,
              isPinned: localNote.isPinned,
              isFavorite: localNote.isFavorite,
              isArchived: localNote.isArchived,
              isQuickNote: localNote.isQuickNote,
              tagIds: localNote.tagIds,
            },
            clientTimestamp: Date.now(),
          });
          set({
            saveState: 'offline',
            pendingSyncCount: count,
            lastSavedAt: Date.now(),
          });
        };

        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          set({ isOnline: false });
          await queueFallback();
          break;
        }

        try {
          const { note: serverNote } = await api.notes.update(noteId, {
            ...patch,
            expectedRevision,
          });

          await offlineDb.syncQueue.where('entityId').equals(noteId).delete();
          const pendingCount = await getPendingSyncCount(localNote.workspaceId);

          set((s) => {
            const stillHasPending = pendingPatches.has(noteId);
            return {
              notes: s.notes.map((n) => {
                if (n.id !== noteId) return n;
                return stillHasPending
                  ? { ...n, revision: serverNote.revision, updatedAt: serverNote.updatedAt }
                  : serverNote;
              }),
              serverRevisionByNote: {
                ...s.serverRevisionByNote,
                [noteId]: serverNote.revision,
              },
              saveState: stillHasPending ? 'saving' : 'saved',
              isOnline: true,
              pendingSyncCount: pendingCount,
              lastSavedAt: Date.now(),
            };
          });

          if (!pendingPatches.has(noteId)) {
            await offlineDb.notes.put(serverNote);
          }
        } catch (err) {
          if (err instanceof ApiClientError && err.status === 409) {
            const serverNote = (err.details as { serverNote?: NoteDTO } | undefined)?.serverNote;
            if (serverNote) {
              set({
                saveState: 'conflict',
                activeConflict: {
                  noteId,
                  localNote,
                  serverNote,
                },
              });
              break;
            }
          }
          if (isNetworkFailure(err)) {
            set({ isOnline: false });
            await queueFallback();
            break;
          }
          set({
            saveState: 'error',
            error: err instanceof Error ? err.message : 'Failed to save note',
          });
          break;
        }
      }
    })().finally(() => {
      inFlightSaves.delete(noteId);
    });

    inFlightSaves.set(noteId, loopPromise);
    return loopPromise;
  }

  return {
    workspaces: [],
    activeWorkspaceId: '',
    folders: [],
    notes: [],
    tags: [],
    versionsByNote: {},
    sharesByNote: {},
    serverRevisionByNote: {},
    activeConflict: null,
    saveState: 'saved',
    lastSavedAt: null,
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    pendingSyncCount: 0,
    loading: false,
    error: null,

    setLoading: (loading) => set({ loading }),
    setError: (error) => set({ error }),
    setSaveState: (saveState) => set({ saveState }),
    setOnline: (isOnline) => set({ isOnline }),
    setPendingSyncCount: (pendingSyncCount) => set({ pendingSyncCount }),
    clearConflict: () => set({ activeConflict: null }),

    reset: async (clearIndexedDb = false) => {
      for (const t of saveTimers.values()) clearTimeout(t);
      saveTimers.clear();
      pendingPatches.clear();
      if (clearIndexedDb) {
        await clearOfflineCache();
      }
      set({
        workspaces: [],
        activeWorkspaceId: '',
        folders: [],
        notes: [],
        tags: [],
        versionsByNote: {},
        sharesByNote: {},
        serverRevisionByNote: {},
        activeConflict: null,
        saveState: 'saved',
        lastSavedAt: null,
        pendingSyncCount: 0,
        loading: false,
        error: null,
      });
    },

    bootstrapWorkspaces: async () => {
      set({ loading: true, error: null });
      const cachedWs = await offlineDb.workspaces.toArray();
      if (cachedWs.length > 0 && !get().activeWorkspaceId) {
        set({
          workspaces: cachedWs,
          activeWorkspaceId: cachedWs[0]!.id,
        });
      }

      try {
        const { workspaces } = await api.workspaces.list();
        await offlineDb.workspaces.clear();
        await offlineDb.workspaces.bulkPut(workspaces);
        const currentActive = get().activeWorkspaceId;
        const nextActive = workspaces.some((w) => w.id === currentActive)
          ? currentActive
          : workspaces[0]?.id ?? '';
        set({ workspaces, activeWorkspaceId: nextActive, isOnline: true });
        if (nextActive) {
          await get().loadWorkspaceData(nextActive);
        } else {
          set({ loading: false });
        }
      } catch (err) {
        if (isNetworkFailure(err) && cachedWs.length > 0) {
          const targetId = get().activeWorkspaceId || cachedWs[0]!.id;
          set({ isOnline: false, saveState: 'offline' });
          await get().loadWorkspaceData(targetId);
          return;
        }
        set({
          loading: false,
          error: err instanceof Error ? err.message : 'Failed to load workspaces',
        });
      }
    },

    loadWorkspaceData: async (workspaceId) => {
      set({ loading: true, error: null, activeWorkspaceId: workspaceId });
      // Instant local hydration from IndexedDB
      const [cachedFolders, cachedNotes, cachedTags, pendingCount] = await Promise.all([
        offlineDb.folders.where('workspaceId').equals(workspaceId).toArray(),
        offlineDb.notes.where('workspaceId').equals(workspaceId).toArray(),
        offlineDb.tags.where('workspaceId').equals(workspaceId).toArray(),
        getPendingSyncCount(workspaceId),
      ]);

      if (cachedNotes.length > 0 || cachedFolders.length > 0 || cachedTags.length > 0) {
        const revMap: Record<string, number> = {};
        for (const n of cachedNotes) revMap[n.id] = n.revision;
        set({
          folders: cachedFolders,
          notes: cachedNotes,
          tags: cachedTags,
          serverRevisionByNote: revMap,
          pendingSyncCount: pendingCount,
          loading: false,
        });
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        set({ isOnline: false, saveState: 'offline', loading: false });
        return;
      }

      try {
        // Flush queued offline edits before pulling latest workspace snapshot
        const syncRes = await flushWorkspaceSyncQueue(workspaceId);
        if (syncRes.conflicts.length > 0) {
          const first = syncRes.conflicts[0]!;
          const localMatch = cachedNotes.find((n) => n.id === first.entityId);
          if (localMatch && first.serverRecord) {
            set({
              saveState: 'conflict',
              activeConflict: {
                noteId: first.entityId,
                localNote: localMatch,
                serverNote: first.serverRecord,
              },
            });
          }
        }

        const [foldersRes, notesRes, tagsRes] = await Promise.all([
          api.folders.list(workspaceId),
          api.notes.list(workspaceId),
          api.tags.list(workspaceId),
        ]);

        // Preserve any active conflict's local note in UI until resolved, otherwise write server state
        await offlineDb.transaction(
          'rw',
          [offlineDb.folders, offlineDb.notes, offlineDb.tags],
          async () => {
            await offlineDb.folders.where('workspaceId').equals(workspaceId).delete();
            await offlineDb.notes.where('workspaceId').equals(workspaceId).delete();
            await offlineDb.tags.where('workspaceId').equals(workspaceId).delete();
            if (foldersRes.folders.length) await offlineDb.folders.bulkPut(foldersRes.folders);
            if (notesRes.notes.length) await offlineDb.notes.bulkPut(notesRes.notes);
            if (tagsRes.tags.length) await offlineDb.tags.bulkPut(tagsRes.tags);
          }
        );

        await setLastSyncAt(workspaceId, Date.now());
        const revMap: Record<string, number> = {};
        for (const n of notesRes.notes) revMap[n.id] = n.revision;
        const remainingQueue = await getPendingSyncCount(workspaceId);

        set({
          folders: foldersRes.folders,
          notes: notesRes.notes,
          tags: tagsRes.tags,
          serverRevisionByNote: revMap,
          pendingSyncCount: remainingQueue,
          isOnline: true,
          saveState: get().activeConflict ? 'conflict' : 'saved',
          loading: false,
          error: null,
        });
      } catch (err) {
        if (isNetworkFailure(err)) {
          set({ isOnline: false, saveState: 'offline', loading: false });
          return;
        }
        set({
          loading: false,
          error: err instanceof Error ? err.message : 'Failed to load workspace data',
        });
      }
    },

    syncNow: async () => {
      const wsId = get().activeWorkspaceId;
      if (!wsId) return;
      await get().flushPendingSaves();
      await get().loadWorkspaceData(wsId);
    },

    setActiveWorkspace: async (workspaceId) => {
      await get().flushPendingSaves();
      await get().loadWorkspaceData(workspaceId);
    },

    createWorkspace: async (name) => {
      const { workspace } = await api.workspaces.create(name);
      await offlineDb.workspaces.put(workspace);
      set((s) => ({
        workspaces: [...s.workspaces, workspace],
      }));
      await get().setActiveWorkspace(workspace.id);
      return workspace;
    },

    renameWorkspace: async (workspaceId, name) => {
      const { workspace } = await api.workspaces.rename(workspaceId, name);
      await offlineDb.workspaces.put(workspace);
      set((s) => ({
        workspaces: s.workspaces.map((w) => (w.id === workspaceId ? workspace : w)),
      }));
    },

    createFolder: async (name, parentId = null) => {
      const { activeWorkspaceId, folders } = get();
      const tempId = crypto.randomUUID();
      const t = Date.now();
      const optimistic: FolderDTO = {
        id: tempId,
        workspaceId: activeWorkspaceId,
        parentId,
        name: name.trim() || 'New Folder',
        sortOrder: folders.length,
        createdAt: t,
        updatedAt: t,
        deletedAt: null,
      };
      set((s) => ({ folders: [...s.folders, optimistic] }));
      await offlineDb.folders.put(optimistic);

      try {
        const { folder } = await api.folders.create({
          workspaceId: activeWorkspaceId,
          name: optimistic.name,
          parentId,
        });
        await offlineDb.folders.delete(tempId);
        await offlineDb.folders.put(folder);
        set((s) => ({
          folders: s.folders.map((f) => (f.id === tempId ? folder : f)),
        }));
        return folder;
      } catch (err) {
        if (isNetworkFailure(err)) {
          const count = await enqueueSyncOperation({
            clientOpId: crypto.randomUUID(),
            workspaceId: activeWorkspaceId,
            entityType: 'folder',
            entityId: tempId,
            operation: 'upsert',
            baseRevision: 0,
            payload: { name: optimistic.name, parentId },
            clientTimestamp: Date.now(),
          });
          set({ isOnline: false, saveState: 'offline', pendingSyncCount: count });
          return optimistic;
        }
        set((s) => ({ folders: s.folders.filter((f) => f.id !== tempId) }));
        await offlineDb.folders.delete(tempId);
        throw err;
      }
    },

    renameFolder: async (folderId, name) => {
      const clean = name.trim();
      if (!clean) return;
      const existing = get().folders.find((f) => f.id === folderId);
      if (!existing) return;

      const updated: FolderDTO = { ...existing, name: clean, updatedAt: Date.now() };
      set((s) => ({ folders: s.folders.map((f) => (f.id === folderId ? updated : f)) }));
      await offlineDb.folders.put(updated);

      try {
        const res = await api.folders.update(folderId, { name: clean });
        await offlineDb.folders.put(res.folder);
        set((s) => ({
          folders: s.folders.map((f) => (f.id === folderId ? res.folder : f)),
        }));
      } catch (err) {
        if (isNetworkFailure(err)) {
          const count = await enqueueSyncOperation({
            clientOpId: crypto.randomUUID(),
            workspaceId: existing.workspaceId,
            entityType: 'folder',
            entityId: folderId,
            operation: 'upsert',
            baseRevision: null,
            payload: { name: clean },
            clientTimestamp: Date.now(),
          });
          set({ isOnline: false, saveState: 'offline', pendingSyncCount: count });
          return;
        }
        throw err;
      }
    },

    deleteFolder: async (folderId) => {
      const target = get().folders.find((f) => f.id === folderId);
      if (!target) return;
      const fallbackParent = target.parentId ?? null;
      set((s) => ({
        folders: s.folders
          .filter((f) => f.id !== folderId)
          .map((f) => (f.parentId === folderId ? { ...f, parentId: fallbackParent } : f)),
        notes: s.notes.map((n) => (n.folderId === folderId ? { ...n, folderId: fallbackParent } : n)),
      }));
      await offlineDb.folders.delete(folderId);

      try {
        await api.folders.remove(folderId);
      } catch (err) {
        if (isNetworkFailure(err)) {
          const count = await enqueueSyncOperation({
            clientOpId: crypto.randomUUID(),
            workspaceId: target.workspaceId,
            entityType: 'folder',
            entityId: folderId,
            operation: 'delete',
            baseRevision: null,
            payload: {},
            clientTimestamp: Date.now(),
          });
          set({ isOnline: false, saveState: 'offline', pendingSyncCount: count });
          return;
        }
        throw err;
      }
    },

    createNote: async (input) => {
      const { activeWorkspaceId } = get();
      const id = crypto.randomUUID();
      const t = Date.now();
      const content = input?.content ?? '';
      const optimistic: NoteDTO = {
        id,
        workspaceId: activeWorkspaceId,
        folderId: input?.folderId ?? null,
        creatorId: 'me',
        title: input?.title ?? 'Untitled',
        content,
        excerpt: computeExcerpt(content),
        isPinned: false,
        isFavorite: input?.isFavorite ?? false,
        isArchived: false,
        isQuickNote: input?.isQuickNote ?? false,
        revision: 1,
        createdAt: t,
        updatedAt: t,
        deletedAt: null,
        tagIds: [],
      };

      set((s) => ({
        notes: [optimistic, ...s.notes],
        serverRevisionByNote: { ...s.serverRevisionByNote, [id]: 1 },
        saveState: 'saving',
      }));
      await offlineDb.notes.put(optimistic);

      let resultNote = optimistic;
      const createPromise = (async () => {
        try {
          const { note } = await api.notes.create({
            id,
            workspaceId: activeWorkspaceId,
            folderId: optimistic.folderId,
            title: optimistic.title,
            content: optimistic.content,
            isFavorite: optimistic.isFavorite,
            isQuickNote: optimistic.isQuickNote,
          });
          resultNote = note;
          const hasLocalEdits = pendingPatches.has(id);
          if (!hasLocalEdits) {
            await offlineDb.notes.put(note);
          }
          set((s) => ({
            notes: s.notes.map((n) => {
              if (n.id !== id) return n;
              return pendingPatches.has(id)
                ? { ...n, creatorId: note.creatorId, createdAt: note.createdAt }
                : note;
            }),
            serverRevisionByNote: { ...s.serverRevisionByNote, [id]: note.revision },
            saveState: pendingPatches.size > 0 ? 'saving' : 'saved',
            lastSavedAt: Date.now(),
          }));
        } catch (err) {
          if (isNetworkFailure(err)) {
            const count = await enqueueSyncOperation({
              clientOpId: crypto.randomUUID(),
              workspaceId: activeWorkspaceId,
              entityType: 'note',
              entityId: id,
              operation: 'upsert',
              baseRevision: 0,
              payload: {
                folderId: optimistic.folderId,
                title: optimistic.title,
                content: optimistic.content,
                isFavorite: optimistic.isFavorite,
                isQuickNote: optimistic.isQuickNote,
              },
              clientTimestamp: Date.now(),
            });
            set({ isOnline: false, saveState: 'offline', pendingSyncCount: count });
            return;
          }
          set({ saveState: 'error', error: err instanceof Error ? err.message : 'Failed to create note' });
        } finally {
          inFlightCreates.delete(id);
        }
      })();

      inFlightCreates.set(id, createPromise);
      await createPromise;
      return resultNote;
    },

    updateNote: (noteId, patch, immediate = false) => {
      const t = Date.now();
      let updatedNote: NoteDTO | null = null;

      set((s) => ({
        notes: s.notes.map((n) => {
          if (n.id !== noteId) return n;
          const nextContent = patch.content ?? n.content;
          updatedNote = {
            ...n,
            ...patch,
            excerpt: patch.content !== undefined ? computeExcerpt(nextContent) : n.excerpt,
            updatedAt: t,
          };
          return updatedNote;
        }),
        saveState: s.isOnline ? 'saving' : 'offline',
      }));

      if (updatedNote) {
        void offlineDb.notes.put(updatedNote);
      }

      const prevPatch = pendingPatches.get(noteId) ?? {};
      pendingPatches.set(noteId, { ...prevPatch, ...patch });

      const existingTimer = saveTimers.get(noteId);
      if (existingTimer) clearTimeout(existingTimer);

      if (immediate) {
        void persistNotePatch(noteId);
      } else {
        const timer = setTimeout(() => {
          void persistNotePatch(noteId);
        }, AUTOSAVE_DEBOUNCE_MS);
        saveTimers.set(noteId, timer);
      }
    },

    flushPendingSaves: async () => {
      const ids = Array.from(pendingPatches.keys());
      await Promise.all(ids.map((id) => persistNotePatch(id)));
    },

    softDeleteNote: async (noteId) => {
      const pending = inFlightSaves.get(noteId);
      if (pending) await pending;

      const t = Date.now();
      const target = get().notes.find((n) => n.id === noteId);
      if (!target) return;

      const updated = { ...target, deletedAt: t, updatedAt: t };
      set((s) => ({
        notes: s.notes.map((n) => (n.id === noteId ? updated : n)),
        saveState: 'saving',
      }));
      await offlineDb.notes.put(updated);

      try {
        await api.notes.remove(noteId, false);
        set({ saveState: 'saved', lastSavedAt: Date.now() });
      } catch (err) {
        if (isNetworkFailure(err)) {
          const count = await enqueueSyncOperation({
            clientOpId: crypto.randomUUID(),
            workspaceId: target.workspaceId,
            entityType: 'note',
            entityId: noteId,
            operation: 'delete',
            baseRevision: get().serverRevisionByNote[noteId] ?? target.revision,
            payload: { permanent: false },
            clientTimestamp: Date.now(),
          });
          set({ isOnline: false, saveState: 'offline', pendingSyncCount: count });
        }
      }
    },

    restoreNote: async (noteId) => {
      const pending = inFlightSaves.get(noteId);
      if (pending) await pending;

      const target = get().notes.find((n) => n.id === noteId);
      if (!target) return;
      const updated = { ...target, deletedAt: null, isArchived: false, updatedAt: Date.now() };
      set((s) => ({
        notes: s.notes.map((n) => (n.id === noteId ? updated : n)),
        saveState: 'saving',
      }));
      await offlineDb.notes.put(updated);

      try {
        const { note } = await api.notes.restore(noteId);
        await offlineDb.notes.put(note);
        set((s) => ({
          notes: s.notes.map((n) => (n.id === noteId ? note : n)),
          serverRevisionByNote: { ...s.serverRevisionByNote, [noteId]: note.revision },
          saveState: 'saved',
          lastSavedAt: Date.now(),
        }));
      } catch (err) {
        if (isNetworkFailure(err)) {
          const count = await enqueueSyncOperation({
            clientOpId: crypto.randomUUID(),
            workspaceId: target.workspaceId,
            entityType: 'note',
            entityId: noteId,
            operation: 'restore',
            baseRevision: null,
            payload: {},
            clientTimestamp: Date.now(),
          });
          set({ isOnline: false, saveState: 'offline', pendingSyncCount: count });
        }
      }
    },

    permanentlyDeleteNote: async (noteId) => {
      const target = get().notes.find((n) => n.id === noteId);
      set((s) => ({ notes: s.notes.filter((n) => n.id !== noteId) }));
      await offlineDb.notes.delete(noteId);
      await offlineDb.syncQueue.where('entityId').equals(noteId).delete();

      try {
        await api.notes.remove(noteId, true);
      } catch (err) {
        if (isNetworkFailure(err) && target) {
          await enqueueSyncOperation({
            clientOpId: crypto.randomUUID(),
            workspaceId: target.workspaceId,
            entityType: 'note',
            entityId: noteId,
            operation: 'delete',
            baseRevision: null,
            payload: { permanent: true },
            clientTimestamp: Date.now(),
          });
        }
      }
    },

    duplicateNote: async (noteId) => {
      const source = get().notes.find((n) => n.id === noteId);
      if (!source) return null;
      try {
        const { note } = await api.notes.duplicate(noteId);
        await offlineDb.notes.put(note);
        set((s) => ({
          notes: [note, ...s.notes],
          serverRevisionByNote: { ...s.serverRevisionByNote, [note.id]: note.revision },
        }));
        return note;
      } catch {
        return get().createNote({
          folderId: source.folderId,
          title: `${source.title || 'Untitled'} (Copy)`,
          content: source.content,
          isFavorite: source.isFavorite,
          isQuickNote: source.isQuickNote,
        });
      }
    },

    createTag: async (name, color = TAG_PALETTE[0]) => {
      const { activeWorkspaceId, tags } = get();
      const clean = name.trim().replace(/^#/, '');
      const existing = tags.find(
        (t) => t.workspaceId === activeWorkspaceId && t.name.toLowerCase() === clean.toLowerCase()
      );
      if (existing) return existing;

      const tempId = crypto.randomUUID();
      const t = Date.now();
      const optimistic: TagDTO = {
        id: tempId,
        workspaceId: activeWorkspaceId,
        name: clean,
        color,
        noteCount: 0,
        createdAt: t,
        updatedAt: t,
      };
      set((s) => ({ tags: [...s.tags, optimistic] }));
      await offlineDb.tags.put(optimistic);

      try {
        const { tag } = await api.tags.create({
          workspaceId: activeWorkspaceId,
          name: clean,
          color,
        });
        await offlineDb.tags.delete(tempId);
        await offlineDb.tags.put(tag);
        set((s) => ({
          tags: s.tags.map((item) => (item.id === tempId ? tag : item)),
        }));
        return tag;
      } catch (err) {
        if (isNetworkFailure(err)) {
          const count = await enqueueSyncOperation({
            clientOpId: crypto.randomUUID(),
            workspaceId: activeWorkspaceId,
            entityType: 'tag',
            entityId: tempId,
            operation: 'upsert',
            baseRevision: 0,
            payload: { name: clean, color },
            clientTimestamp: Date.now(),
          });
          set({ isOnline: false, saveState: 'offline', pendingSyncCount: count });
          return optimistic;
        }
        throw err;
      }
    },

    renameTag: async (tagId, name, color) => {
      const existing = get().tags.find((t) => t.id === tagId);
      if (!existing) return;
      const clean = name.trim().replace(/^#/, '') || existing.name;
      const nextColor = color ?? existing.color;
      set((s) => ({
        tags: s.tags.map((t) =>
          t.id === tagId ? { ...t, name: clean, color: nextColor, updatedAt: Date.now() } : t
        ),
      }));
      try {
        const { tag } = await api.tags.update(tagId, { name: clean, color: nextColor });
        await offlineDb.tags.put(tag);
      } catch {
        // handled cleanly
      }
    },

    deleteTag: async (tagId) => {
      const existing = get().tags.find((t) => t.id === tagId);
      set((s) => ({
        tags: s.tags.filter((t) => t.id !== tagId),
        notes: s.notes.map((n) => ({ ...n, tagIds: n.tagIds.filter((id) => id !== tagId) })),
      }));
      await offlineDb.tags.delete(tagId);
      try {
        await api.tags.remove(tagId);
      } catch (err) {
        if (isNetworkFailure(err) && existing) {
          await enqueueSyncOperation({
            clientOpId: crypto.randomUUID(),
            workspaceId: existing.workspaceId,
            entityType: 'tag',
            entityId: tagId,
            operation: 'delete',
            baseRevision: null,
            payload: {},
            clientTimestamp: Date.now(),
          });
        }
      }
    },

    toggleNoteTag: (noteId, tagId) => {
      const note = get().notes.find((n) => n.id === noteId);
      if (!note) return;
      const nextTagIds = note.tagIds.includes(tagId)
        ? note.tagIds.filter((id) => id !== tagId)
        : [...note.tagIds, tagId];
      get().updateNote(noteId, { tagIds: nextTagIds }, true);
    },

    loadNoteVersions: async (noteId) => {
      try {
        const { versions } = await api.notes.versions(noteId);
        set((s) => ({
          versionsByNote: { ...s.versionsByNote, [noteId]: versions },
        }));
      } catch {
        // keep cached if offline
      }
    },

    snapshotNoteVersion: async (noteId, summary = 'Manual snapshot') => {
      await get().flushPendingSaves();
      const { version } = await api.notes.snapshotVersion(noteId, summary);
      set((s) => ({
        versionsByNote: {
          ...s.versionsByNote,
          [noteId]: [version, ...(s.versionsByNote[noteId] ?? [])],
        },
      }));
    },

    restoreNoteVersion: async (noteId, versionId) => {
      const { note } = await api.notes.restoreVersion(noteId, versionId);
      await offlineDb.notes.put(note);
      set((s) => ({
        notes: s.notes.map((n) => (n.id === noteId ? note : n)),
        serverRevisionByNote: { ...s.serverRevisionByNote, [noteId]: note.revision },
        saveState: 'saved',
      }));
      await get().loadNoteVersions(noteId);
    },

    loadNoteShares: async (noteId) => {
      try {
        const { shares } = await api.shares.listForNote(noteId);
        set((s) => ({
          sharesByNote: { ...s.sharesByNote, [noteId]: shares },
        }));
      } catch {
        // ignore offline
      }
    },

    createNoteShare: async (noteId, permission, expiresInHours) => {
      const { share, token } = await api.shares.create(noteId, permission, expiresInHours);
      set((s) => ({
        sharesByNote: {
          ...s.sharesByNote,
          [noteId]: [share, ...(s.sharesByNote[noteId] ?? [])],
        },
      }));
      return { url: `${window.location.origin}/share/${token}` };
    },

    revokeNoteShare: async (noteId, shareId) => {
      await api.shares.revoke(shareId);
      set((s) => ({
        sharesByNote: {
          ...s.sharesByNote,
          [noteId]: (s.sharesByNote[noteId] ?? []).map((sh) =>
            sh.id === shareId ? { ...sh, revokedAt: Date.now() } : sh
          ),
        },
      }));
    },

    resolveConflictKeepLocal: async () => {
      const conflict = get().activeConflict;
      if (!conflict) return;
      const { note } = await api.notes.update(conflict.noteId, {
        title: conflict.localNote.title,
        content: conflict.localNote.content,
        expectedRevision: conflict.serverNote.revision,
      });
      await offlineDb.notes.put(note);
      set((s) => ({
        notes: s.notes.map((n) => (n.id === note.id ? note : n)),
        serverRevisionByNote: { ...s.serverRevisionByNote, [note.id]: note.revision },
        activeConflict: null,
        saveState: 'saved',
      }));
    },

    resolveConflictUseServer: async () => {
      const conflict = get().activeConflict;
      if (!conflict) return;
      await offlineDb.notes.put(conflict.serverNote);
      set((s) => ({
        notes: s.notes.map((n) => (n.id === conflict.noteId ? conflict.serverNote : n)),
        serverRevisionByNote: {
          ...s.serverRevisionByNote,
          [conflict.noteId]: conflict.serverNote.revision,
        },
        activeConflict: null,
        saveState: 'saved',
      }));
    },

    resolveConflictKeepBoth: async () => {
      const conflict = get().activeConflict;
      if (!conflict) return;
      const copy = await get().createNote({
        folderId: conflict.localNote.folderId,
        title: `${conflict.localNote.title || 'Untitled'} (Offline Copy)`,
        content: conflict.localNote.content,
      });
      await get().resolveConflictUseServer();
      return void copy;
    },

    getLinksForNote: (noteId) => {
      const { notes, activeWorkspaceId } = get();
      const wsNotes = notes.filter((n) => n.workspaceId === activeWorkspaceId && !n.deletedAt);
      const current = wsNotes.find((n) => n.id === noteId);
      if (!current) return { outgoing: [], backlinks: [] };

      const byLowerTitle = new Map<string, NoteDTO>();
      for (const n of wsNotes) {
        byLowerTitle.set(n.title.trim().toLowerCase(), n);
      }

      const outgoing = extractWikiLinks(current.content).map((link) => {
        const target = byLowerTitle.get(link.targetTitle.toLowerCase());
        return {
          id: target?.id ?? `unresolved:${link.targetTitle}`,
          title: target?.title ?? link.targetTitle,
          targetTitle: link.targetTitle,
          resolved: Boolean(target),
          excerpt: target?.excerpt,
        };
      });

      const currentLower = current.title.trim().toLowerCase();
      const backlinks: NoteLinkRefDTO[] = [];
      for (const other of wsNotes) {
        if (other.id === current.id) continue;
        const otherLinks = extractWikiLinks(other.content);
        if (otherLinks.some((l) => l.targetTitle.toLowerCase() === currentLower)) {
          backlinks.push({
            id: other.id,
            title: other.title || 'Untitled',
            targetTitle: current.title,
            resolved: true,
            excerpt: other.excerpt,
          });
        }
      }

      return { outgoing, backlinks };
    },
  };
});
