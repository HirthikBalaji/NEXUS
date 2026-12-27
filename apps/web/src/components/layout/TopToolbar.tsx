import React from 'react';
import type { NoteDTO } from '@nexus/shared';
import {
  Archive,
  ChevronRight,
  Copy,
  Download,
  History,
  Menu,
  MoreHorizontal,
  PanelLeft,
  PanelRight,
  Plus,
  Search,
  Share2,
  Star,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu';
import { Tooltip } from '@/components/ui/Tooltip';
import { EditorModeSwitcher } from '@/components/editor/EditorModeSwitcher';
import { EditorStatus } from '@/components/editor/EditorStatus';
import { useUIStore } from '@/stores/uiStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';

export function TopToolbar({
  activeNote,
  onCreateNote,
  onDuplicateNote,
  onArchiveNote,
  onTrashNote,
  onToggleFavorite,
  onExportNote,
  onSnapshotVersion,
}: {
  activeNote: NoteDTO | null;
  onCreateNote: () => void;
  onDuplicateNote: (noteId: string) => void;
  onArchiveNote: (noteId: string) => void;
  onTrashNote: (noteId: string) => void;
  onToggleFavorite: (noteId: string) => void;
  onExportNote: (note: NoteDTO) => void;
  onSnapshotVersion: (noteId: string) => void;
}) {
  const {
    sidebarOpen,
    toggleSidebar,
    setMobileSidebarOpen,
    noteListOpen,
    toggleNoteList,
    inspectorOpen,
    toggleInspector,
    setInspectorTab,
    editorMode,
    setEditorMode,
    setCommandPaletteOpen,
    setShareDialogOpen,
    setExportDialogOpen,
  } = useUIStore();

  const { workspaces, activeWorkspaceId, folders, saveState, lastSavedAt, isOnline, pendingSyncCount } =
    useWorkspaceStore();

  const workspace = workspaces.find((w) => w.id === activeWorkspaceId);
  const folder = activeNote?.folderId
    ? folders.find((f) => f.id === activeNote.folderId)
    : null;

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3 select-none">
      {/* Left: toggles + breadcrumbs */}
      <div className="flex min-w-0 items-center gap-1.5">
        <button
          type="button"
          aria-label="Open menu"
          onClick={() => setMobileSidebarOpen(true)}
          className="flex h-7 w-7 items-center justify-center rounded-[7px] text-[var(--muted-foreground)] hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)] md:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        {!sidebarOpen && (
          <Tooltip content="Show sidebar (Cmd+\)">
            <button
              type="button"
              aria-label="Show sidebar"
              onClick={toggleSidebar}
              className="hidden md:flex h-7 w-7 items-center justify-center rounded-[7px] text-[var(--muted-foreground)] hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)]"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
          </Tooltip>
        )}

        <Tooltip content={noteListOpen ? 'Hide note list' : 'Show note list'}>
          <button
            type="button"
            aria-label="Toggle note list"
            onClick={toggleNoteList}
            className="flex h-7 items-center gap-1 rounded-[7px] px-2 text-[12px] text-[var(--muted-foreground)] hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)]"
          >
            <span>{noteListOpen ? 'Notes' : 'All Notes'}</span>
          </button>
        </Tooltip>

        <div className="flex min-w-0 items-center gap-1 text-[12.5px] text-[var(--muted-foreground)]">
          <span className="hidden sm:inline truncate max-w-[110px]">
            {workspace?.name ?? 'Personal'}
          </span>
          {folder && (
            <>
              <ChevronRight className="hidden sm:inline h-3.5 w-3.5 shrink-0 opacity-60" />
              <span className="hidden sm:inline truncate max-w-[120px]">{folder.name}</span>
            </>
          )}
          {activeNote && (
            <>
              <ChevronRight className="hidden sm:inline h-3.5 w-3.5 shrink-0 opacity-60" />
              <span className="truncate max-w-[180px] font-medium text-[var(--foreground)]">
                {activeNote.title || 'Untitled'}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Right: status, modes, actions */}
      <div className="flex shrink-0 items-center gap-1.5">
        <EditorStatus
          saveState={saveState}
          lastSavedAt={lastSavedAt}
          isOnline={isOnline}
          pendingCount={pendingSyncCount}
        />

        {activeNote && (
          <div className="hidden md:block">
            <EditorModeSwitcher value={editorMode} onChange={setEditorMode} />
          </div>
        )}

        <Tooltip content="Command Palette (Cmd+K)">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCommandPaletteOpen(true)}
            aria-label="Open command palette"
            className="gap-1.5 text-[var(--muted-foreground)]"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Search</span>
            <kbd className="hidden sm:inline rounded bg-[var(--muted)] px-1 py-0.5 font-mono text-[10px] text-[var(--muted-foreground)]">
              ⌘K
            </kbd>
          </Button>
        </Tooltip>

        <Tooltip content="New Note">
          <Button variant="primary" size="sm" onClick={onCreateNote} aria-label="New note">
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">New</span>
          </Button>
        </Tooltip>

        {activeNote && (
          <>
            <Tooltip content="Share note">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setShareDialogOpen(true)}
                aria-label="Share note"
              >
                <Share2 className="h-4 w-4" />
              </Button>
            </Tooltip>

            <Tooltip content="Toggle Inspector (Cmd+I)">
              <Button
                variant={inspectorOpen ? 'secondary' : 'ghost'}
                size="icon"
                onClick={toggleInspector}
                aria-label="Toggle inspector"
              >
                <PanelRight className="h-4 w-4" />
              </Button>
            </Tooltip>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="More note actions">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <div className="md:hidden">
                  <DropdownMenuItem onSelect={() => setEditorMode('edit')}>
                    Edit Markdown {editorMode === 'edit' ? '✓' : ''}
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setEditorMode('preview')}>
                    Live Preview {editorMode === 'preview' ? '✓' : ''}
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setEditorMode('reading')}>
                    Reading Mode {editorMode === 'reading' ? '✓' : ''}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </div>
                <DropdownMenuItem onSelect={() => onToggleFavorite(activeNote.id)}>
                  <Star className="h-3.5 w-3.5" />
                  {activeNote.isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => onSnapshotVersion(activeNote.id)}>
                  <History className="h-3.5 w-3.5" />
                  Save Version Snapshot
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setInspectorTab('history')}>
                  <History className="h-3.5 w-3.5" />
                  View History
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => onDuplicateNote(activeNote.id)}>
                  <Copy className="h-3.5 w-3.5" />
                  Duplicate Note
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => onExportNote(activeNote)}>
                  <Download className="h-3.5 w-3.5" />
                  Export Markdown (.md)
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setExportDialogOpen(true)}>
                  <Download className="h-3.5 w-3.5" />
                  Export Workspace…
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => onArchiveNote(activeNote.id)}>
                  <Archive className="h-3.5 w-3.5" />
                  {activeNote.isArchived ? 'Unarchive' : 'Archive Note'}
                </DropdownMenuItem>
                <DropdownMenuItem
                  destructive
                  onSelect={() => onTrashNote(activeNote.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Move to Trash
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
      </div>
    </header>
  );
}
