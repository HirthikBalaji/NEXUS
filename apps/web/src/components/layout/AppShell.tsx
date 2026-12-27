import React, { useEffect, useMemo, useState } from 'react';
import type { NoteDTO, UserDTO } from '@nexus/shared';
import { AppSidebar } from './AppSidebar';
import { TopToolbar } from './TopToolbar';
import { InspectorPanel } from './InspectorPanel';
import { NoteList } from '@/components/notes/NoteList';
import { EditorPane } from '@/components/editor/EditorPane';
import { CommandPalette } from '@/components/search/CommandPalette';
import { GraphView, SearchView } from '@/components/search/SearchAndGraphViews';
import {
  ExportDialog,
  SettingsModal,
  ShareDialog,
} from '@/components/sharing/SettingsAndExportDialogs';
import { ConflictResolutionDialog } from '@/components/sharing/ConflictResolutionDialog';
import { ConfirmationDialog, ErrorState } from '@/components/ui/States';
import { toast } from '@/components/ui/Toast';
import { exportSingleNoteMarkdown } from '@/lib/export';
import { useUIStore } from '@/stores/uiStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';

const EMPTY_VERSIONS: never[] = [];

export function AppShell({
  user = null,
  onSignOut,
}: {
  user?: UserDTO | null;
  onSignOut?: () => void;
}) {
  const {
    sidebarOpen,
    mobileSidebarOpen,
    setMobileSidebarOpen,
    toggleSidebar,
    noteListOpen,
    setNoteListOpen,
    toggleInspector,
    editorMode,
    setSettingsOpen,
    activeView,
    selectedFolderId,
    selectedTagId,
    selectedNoteId,
    noteSort,
    setNoteSort,
    setSelectedNoteId,
    setNavigation,
  } = useUIStore();

  const {
    activeWorkspaceId,
    folders,
    notes,
    tags,
    versionsByNote,
    loading,
    error,
    setOnline,
    syncNow,
    flushPendingSaves,
    createWorkspace,
    createFolder,
    renameFolder,
    deleteFolder,
    createNote,
    updateNote,
    softDeleteNote,
    restoreNote,
    permanentlyDeleteNote,
    duplicateNote,
    createTag,
    deleteTag,
    toggleNoteTag,
    snapshotNoteVersion,
    restoreNoteVersion,
  } = useWorkspaceStore();

  const [pendingPermanentDeleteId, setPendingPermanentDeleteId] = useState<string | null>(null);

  // Network online/offline listeners + flush drafts on page hide
  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      toast({ title: 'Back online — syncing changes…' });
      void syncNow();
    };
    const onOffline = () => {
      setOnline(false);
      toast({ title: 'You are offline', description: 'Changes are saved locally in IndexedDB.' });
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void flushPendingSaves();
      }
    };
    const onBeforeUnload = () => {
      void flushPendingSaves();
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [setOnline, syncNow, flushPendingSaves]);

  const wsNotes = useMemo(
    () => notes.filter((n) => n.workspaceId === activeWorkspaceId),
    [notes, activeWorkspaceId]
  );
  const wsFolders = useMemo(
    () => folders.filter((f) => f.workspaceId === activeWorkspaceId),
    [folders, activeWorkspaceId]
  );
  const wsTags = useMemo(
    () => tags.filter((t) => t.workspaceId === activeWorkspaceId),
    [tags, activeWorkspaceId]
  );

  const filteredNotes = useMemo(() => {
    let list = wsNotes;

    if (activeView === 'trash') {
      list = list.filter((n) => Boolean(n.deletedAt));
    } else if (activeView === 'archived') {
      list = list.filter((n) => !n.deletedAt && n.isArchived);
    } else {
      list = list.filter((n) => !n.deletedAt && !n.isArchived);
      if (activeView === 'quick') list = list.filter((n) => n.isQuickNote);
      if (activeView === 'favorites') list = list.filter((n) => n.isFavorite);
      if (selectedFolderId) list = list.filter((n) => n.folderId === selectedFolderId);
      if (selectedTagId) list = list.filter((n) => n.tagIds.includes(selectedTagId));
    }

    const sorted = [...list].sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      if (noteSort === 'title') return (a.title || 'Untitled').localeCompare(b.title || 'Untitled');
      if (noteSort === 'created') return b.createdAt - a.createdAt;
      return b.updatedAt - a.updatedAt;
    });

    if (activeView === 'recent') return sorted.slice(0, 20);
    return sorted;
  }, [wsNotes, activeView, selectedFolderId, selectedTagId, noteSort]);

  useEffect(() => {
    if (activeView === 'graph' || activeView === 'search') return;
    const stillVisible = filteredNotes.some((n) => n.id === selectedNoteId);
    if (!stillVisible) {
      setSelectedNoteId(filteredNotes[0]?.id ?? null);
    }
  }, [filteredNotes, selectedNoteId, activeView, setSelectedNoteId]);

  const activeNote = useMemo(
    () => wsNotes.find((n) => n.id === selectedNoteId) ?? null,
    [wsNotes, selectedNoteId]
  );

  const listTitle = useMemo(() => {
    if (selectedFolderId) {
      return wsFolders.find((f) => f.id === selectedFolderId)?.name ?? 'Folder';
    }
    if (selectedTagId) {
      const t = wsTags.find((tag) => tag.id === selectedTagId);
      return t ? `#${t.name}` : 'Tagged';
    }
    const labels: Record<string, string> = {
      all: 'All Notes',
      quick: 'Quick Notes',
      favorites: 'Favorites',
      recent: 'Recently Edited',
      archived: 'Archive',
      trash: 'Trash',
    };
    return labels[activeView] ?? 'Notes';
  }, [activeView, selectedFolderId, selectedTagId, wsFolders, wsTags]);

  const handleCreateNote = async (isQuick = false) => {
    const created = await createNote({
      folderId: isQuick ? null : selectedFolderId,
      isQuickNote: isQuick || activeView === 'quick',
      isFavorite: activeView === 'favorites',
      title: isQuick ? `Quick Note · ${new Date().toLocaleDateString()}` : 'Untitled',
    });
    if (
      activeView === 'graph' ||
      activeView === 'search' ||
      activeView === 'trash' ||
      activeView === 'archived'
    ) {
      setNavigation({ view: isQuick ? 'quick' : 'all' });
    }
    setSelectedNoteId(created.id);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setNoteListOpen(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
        e.preventDefault();
        toggleSidebar();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        toggleInspector();
      } else if ((e.metaKey || e.ctrlKey) && e.key === ',') {
        e.preventDefault();
        setSettingsOpen(true);
      } else if ((e.metaKey || e.ctrlKey) && e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        void handleCreateNote(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toggleSidebar, toggleInspector, setSettingsOpen, selectedFolderId, activeView]);

  const handleWikiLinkClick = async (targetTitle: string) => {
    const match = wsNotes.find(
      (n) => !n.deletedAt && n.title.trim().toLowerCase() === targetTitle.trim().toLowerCase()
    );
    if (match) {
      setNavigation({ view: 'all' });
      setSelectedNoteId(match.id);
      return;
    }
    const created = await createNote({ title: targetTitle, content: `# ${targetTitle}\n\n` });
    setNavigation({ view: 'all' });
    setSelectedNoteId(created.id);
    toast({ title: `Created "${targetTitle}"`, tone: 'success' });
  };

  const handleExportNote = (note: NoteDTO) => {
    exportSingleNoteMarkdown(note, wsTags);
    toast({ title: 'Exported Markdown note', tone: 'success' });
  };

  const isFocusWriting = editorMode === 'writing' && activeView !== 'graph' && activeView !== 'search';

  if (error && wsNotes.length === 0 && !loading) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[var(--background)]">
        <ErrorState title="Could not open workspace" message={error} onRetry={() => void syncNow()} />
      </div>
    );
  }

  return (
    <div className="flex h-full w-full overflow-hidden bg-[var(--background)] text-[var(--foreground)]">
      {sidebarOpen && !isFocusWriting && (
        <div className="hidden md:flex h-full">
          <AppSidebar
            user={user}
            onSignOut={onSignOut}
            onCreateWorkspace={(name) => {
              void createWorkspace(name).then(() => {
                toast({ title: `Workspace "${name}" created`, tone: 'success' });
              });
            }}
            onCreateFolder={(name, parentId) => {
              void createFolder(name, parentId).catch((err) => {
                toast({
                  title: 'Failed to create folder',
                  description: err instanceof Error ? err.message : undefined,
                  tone: 'error',
                });
              });
            }}
            onRenameFolder={(folderId, name) => void renameFolder(folderId, name)}
            onDeleteFolder={(folderId) => void deleteFolder(folderId)}
            onCreateTag={(name, color) => void createTag(name, color)}
            onDeleteTag={(tagId) => void deleteTag(tagId)}
          />
        </div>
      )}

      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <div className="relative z-10 flex h-full">
            <AppSidebar
              user={user}
              onSignOut={onSignOut}
              onCreateWorkspace={(name) => {
                void createWorkspace(name).then(() => {
                  toast({ title: `Workspace "${name}" created`, tone: 'success' });
                });
              }}
              onCreateFolder={(name, parentId) => void createFolder(name, parentId)}
              onRenameFolder={(folderId, name) => void renameFolder(folderId, name)}
              onDeleteFolder={(folderId) => void deleteFolder(folderId)}
              onCreateTag={(name, color) => void createTag(name, color)}
              onDeleteTag={(tagId) => void deleteTag(tagId)}
            />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopToolbar
          activeNote={activeView === 'graph' || activeView === 'search' ? null : activeNote}
          onCreateNote={() => void handleCreateNote(false)}
          onDuplicateNote={(id) => {
            void duplicateNote(id).then((copy) => {
              if (copy) {
                setSelectedNoteId(copy.id);
                toast({ title: 'Note duplicated', tone: 'success' });
              }
            });
          }}
          onArchiveNote={(id) => {
            const target = wsNotes.find((n) => n.id === id);
            if (!target) return;
            updateNote(id, { isArchived: !target.isArchived }, true);
            toast({ title: target.isArchived ? 'Note unarchived' : 'Note archived' });
          }}
          onTrashNote={(id) => {
            void softDeleteNote(id);
            toast({ title: 'Moved to Trash' });
          }}
          onToggleFavorite={(id) => {
            const target = wsNotes.find((n) => n.id === id);
            if (target) updateNote(id, { isFavorite: !target.isFavorite }, true);
          }}
          onExportNote={handleExportNote}
          onSnapshotVersion={(id) => {
            void snapshotNoteVersion(id, 'Manual snapshot').then(() => {
              toast({ title: 'Version snapshot saved', tone: 'success' });
            });
          }}
        />

        <div className="flex min-h-0 flex-1 overflow-hidden">
          {activeView === 'search' ? (
            <SearchView
              notes={wsNotes}
              tags={wsTags}
              onSelectNote={(id) => {
                setNavigation({ view: 'all' });
                setSelectedNoteId(id);
              }}
            />
          ) : activeView === 'graph' ? (
            <GraphView
              notes={wsNotes}
              onSelectNote={(id) => {
                setNavigation({ view: 'all' });
                setSelectedNoteId(id);
              }}
            />
          ) : (
            <>
              {noteListOpen && !isFocusWriting && (
                <div className={`${activeNote ? 'flex w-full lg:w-auto' : 'flex w-full sm:w-auto'} h-full`}>
                  <NoteList
                    title={listTitle}
                    notes={filteredNotes}
                    selectedNoteId={selectedNoteId}
                    sort={noteSort}
                    loading={loading}
                    onSelectNote={(id) => {
                      setSelectedNoteId(id);
                      if (window.innerWidth < 1024) {
                        setNoteListOpen(false);
                      }
                    }}
                    onCreateNote={() => void handleCreateNote(false)}
                    onChangeSort={setNoteSort}
                    onTogglePin={(id) => {
                      const target = wsNotes.find((n) => n.id === id);
                      if (target) updateNote(id, { isPinned: !target.isPinned }, true);
                    }}
                    onToggleFavorite={(id) => {
                      const target = wsNotes.find((n) => n.id === id);
                      if (target) updateNote(id, { isFavorite: !target.isFavorite }, true);
                    }}
                    onDuplicate={(id) => {
                      void duplicateNote(id).then((copy) => {
                        if (copy) setSelectedNoteId(copy.id);
                      });
                    }}
                    onArchive={(id) => {
                      const target = wsNotes.find((n) => n.id === id);
                      if (target) updateNote(id, { isArchived: !target.isArchived }, true);
                    }}
                    onTrash={(id) => {
                      void softDeleteNote(id);
                      toast({ title: 'Moved to Trash' });
                    }}
                    onRestore={(id) => {
                      void restoreNote(id);
                      toast({ title: 'Note restored', tone: 'success' });
                    }}
                    onPermanentDelete={(id) => setPendingPermanentDeleteId(id)}
                    onExportNote={handleExportNote}
                  />
                </div>
              )}

              <div
                className={`${
                  noteListOpen && !isFocusWriting && activeNote ? 'hidden lg:flex' : 'flex'
                } min-w-0 flex-1 overflow-hidden`}
              >
                <EditorPane
                  note={activeNote}
                  allNotes={wsNotes}
                  mode={editorMode}
                  onChangeTitle={(title) => {
                    if (activeNote) updateNote(activeNote.id, { title });
                  }}
                  onChangeContent={(content) => {
                    if (activeNote) updateNote(activeNote.id, { content });
                  }}
                  onWikiLinkClick={(t) => void handleWikiLinkClick(t)}
                  onRestoreNote={(id) => {
                    void restoreNote(id);
                    toast({ title: 'Note restored', tone: 'success' });
                  }}
                  onPermanentDelete={(id) => setPendingPermanentDeleteId(id)}
                  onCreateNote={() => void handleCreateNote(false)}
                />
              </div>

              {!isFocusWriting && (
                <InspectorPanel
                  note={activeNote}
                  folders={wsFolders}
                  tags={wsTags}
                  versions={activeNote ? versionsByNote[activeNote.id] ?? EMPTY_VERSIONS : EMPTY_VERSIONS}
                  onMoveFolder={(noteId, folderId) => updateNote(noteId, { folderId }, true)}
                  onToggleTag={toggleNoteTag}
                  onCreateTagAndAssign={(noteId, tagName) => {
                    void createTag(tagName).then((tag) => {
                      const note = wsNotes.find((n) => n.id === noteId);
                      if (note && !note.tagIds.includes(tag.id)) {
                        toggleNoteTag(noteId, tag.id);
                      }
                    });
                  }}
                  onOpenLinkedNote={(t) => void handleWikiLinkClick(t)}
                  onRestoreVersion={(noteId, versionId) => {
                    void restoreNoteVersion(noteId, versionId).then(() => {
                      toast({ title: 'Restored revision', tone: 'success' });
                    });
                  }}
                  onSnapshotVersion={(noteId) => {
                    void snapshotNoteVersion(noteId, 'Manual snapshot').then(() => {
                      toast({ title: 'Version snapshot saved', tone: 'success' });
                    });
                  }}
                  onOpenShare={() => useUIStore.getState().setShareDialogOpen(true)}
                />
              )}
            </>
          )}
        </div>
      </div>

      <CommandPalette
        onCreateNote={() => void handleCreateNote(false)}
        onCreateQuickNote={() => void handleCreateNote(true)}
        onCreateFolder={() => {
          void createFolder('New Folder', selectedFolderId).then(() => {
            toast({ title: 'Folder created', tone: 'success' });
          });
        }}
        onSelectNote={(id) => {
          setNavigation({ view: 'all' });
          setSelectedNoteId(id);
        }}
      />

      <SettingsModal />
      <ExportDialog activeNote={activeNote} />
      <ShareDialog note={activeNote} />
      <ConflictResolutionDialog />

      <ConfirmationDialog
        open={Boolean(pendingPermanentDeleteId)}
        onOpenChange={(open) => {
          if (!open) setPendingPermanentDeleteId(null);
        }}
        title="Delete note permanently?"
        description="This action cannot be undone. The note and its history will be permanently removed."
        confirmLabel="Delete forever"
        destructive
        onConfirm={() => {
          if (pendingPermanentDeleteId) {
            void permanentlyDeleteNote(pendingPermanentDeleteId);
            toast({ title: 'Note permanently deleted' });
          }
        }}
      />
    </div>
  );
}
