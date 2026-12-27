import React from 'react';
import type { NoteDTO, NoteSortOption } from '@nexus/shared';
import {
  Archive,
  ArrowUpDown,
  Copy,
  Download,
  FilePlus2,
  Pin,
  Plus,
  RotateCcw,
  Star,
  Trash2,
} from 'lucide-react';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/ContextMenu';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu';
import { EmptyState, NoteListSkeleton } from '@/components/ui/States';
import { Button } from '@/components/ui/Button';

function formatRelativeTime(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 60_000) return 'Just now';
  if (diff < 3600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86400_000) return `${Math.floor(diff / 3600_000)}h ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function NoteList({
  title,
  notes,
  selectedNoteId,
  sort,
  loading,
  onSelectNote,
  onCreateNote,
  onChangeSort,
  onTogglePin,
  onToggleFavorite,
  onDuplicate,
  onArchive,
  onTrash,
  onRestore,
  onPermanentDelete,
  onExportNote,
}: {
  title: string;
  notes: NoteDTO[];
  selectedNoteId: string | null;
  sort: NoteSortOption;
  loading?: boolean;
  onSelectNote: (noteId: string) => void;
  onCreateNote: () => void;
  onChangeSort: (sort: NoteSortOption) => void;
  onTogglePin: (noteId: string) => void;
  onToggleFavorite: (noteId: string) => void;
  onDuplicate: (noteId: string) => void;
  onArchive: (noteId: string) => void;
  onTrash: (noteId: string) => void;
  onRestore: (noteId: string) => void;
  onPermanentDelete: (noteId: string) => void;
  onExportNote: (note: NoteDTO) => void;
}) {
  return (
    <section
      aria-label="Notes list"
      className="flex h-full w-full sm:w-[272px] shrink-0 flex-col border-r border-[var(--border)] bg-[var(--background)]"
    >
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="truncate text-[13.5px] font-semibold text-[var(--foreground)]">{title}</h2>
          <span className="text-[11.5px] text-[var(--muted-foreground)]">{notes.length}</span>
        </div>

        <div className="flex items-center gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Sort notes"
                className="flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--muted-foreground)] hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)]"
              >
                <ArrowUpDown className="h-3.5 w-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => onChangeSort('updated')}>
                Last Edited {sort === 'updated' ? '✓' : ''}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => onChangeSort('created')}>
                Date Created {sort === 'created' ? '✓' : ''}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => onChangeSort('title')}>
                Title (A–Z) {sort === 'title' ? '✓' : ''}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <button
            type="button"
            aria-label="Create note in current view"
            onClick={onCreateNote}
            className="flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--muted-foreground)] hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)]"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 nexus-scroll">
        {loading ? (
          <NoteListSkeleton />
        ) : notes.length === 0 ? (
          <EmptyState
            icon={<FilePlus2 className="h-5 w-5" />}
            title="No notes here"
            description="Create a note to capture an idea, draft, or reference."
            action={
              <Button variant="outline" size="sm" onClick={onCreateNote}>
                <Plus className="h-3.5 w-3.5" />
                New Note
              </Button>
            }
          />
        ) : (
          <div className="space-y-1">
            {notes.map((note) => {
              const active = note.id === selectedNoteId;
              const isTrashed = Boolean(note.deletedAt);
              return (
                <ContextMenu key={note.id}>
                  <ContextMenuTrigger asChild>
                    <button
                      type="button"
                      onClick={() => onSelectNote(note.id)}
                      className={`group flex w-full flex-col rounded-[9px] border px-3 py-2.5 text-left transition-colors ${
                        active
                          ? 'border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-subtle)]'
                          : 'border-transparent hover:bg-[var(--hover-bg)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="truncate text-[13.5px] font-medium text-[var(--foreground)]">
                          {note.title || 'Untitled'}
                        </span>
                        <div className="flex shrink-0 items-center gap-1 pt-0.5">
                          {note.isPinned && (
                            <Pin className="h-3 w-3 text-[var(--accent)]" />
                          )}
                          {note.isFavorite && (
                            <Star className="h-3 w-3 fill-[var(--warning)] text-[var(--warning)]" />
                          )}
                        </div>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[12px] leading-snug text-[var(--muted-foreground)]">
                        {note.excerpt || 'Empty note'}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-[var(--muted-foreground)]/80">
                        <span>{formatRelativeTime(note.updatedAt)}</span>
                        <span>v{note.revision}</span>
                      </div>
                    </button>
                  </ContextMenuTrigger>

                  <ContextMenuContent>
                    {!isTrashed ? (
                      <>
                        <ContextMenuItem onSelect={() => onTogglePin(note.id)}>
                          <Pin className="h-3.5 w-3.5" />
                          {note.isPinned ? 'Unpin' : 'Pin to top'}
                        </ContextMenuItem>
                        <ContextMenuItem onSelect={() => onToggleFavorite(note.id)}>
                          <Star className="h-3.5 w-3.5" />
                          {note.isFavorite ? 'Unfavorite' : 'Favorite'}
                        </ContextMenuItem>
                        <ContextMenuItem onSelect={() => onDuplicate(note.id)}>
                          <Copy className="h-3.5 w-3.5" />
                          Duplicate
                        </ContextMenuItem>
                        <ContextMenuItem onSelect={() => onExportNote(note)}>
                          <Download className="h-3.5 w-3.5" />
                          Export .md
                        </ContextMenuItem>
                        <ContextMenuSeparator />
                        <ContextMenuItem onSelect={() => onArchive(note.id)}>
                          <Archive className="h-3.5 w-3.5" />
                          {note.isArchived ? 'Unarchive' : 'Archive'}
                        </ContextMenuItem>
                        <ContextMenuItem destructive onSelect={() => onTrash(note.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                          Move to Trash
                        </ContextMenuItem>
                      </>
                    ) : (
                      <>
                        <ContextMenuItem onSelect={() => onRestore(note.id)}>
                          <RotateCcw className="h-3.5 w-3.5" />
                          Restore Note
                        </ContextMenuItem>
                        <ContextMenuItem destructive onSelect={() => onPermanentDelete(note.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete Permanently
                        </ContextMenuItem>
                      </>
                    )}
                  </ContextMenuContent>
                </ContextMenu>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
