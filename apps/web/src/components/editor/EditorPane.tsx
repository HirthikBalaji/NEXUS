import React, { useMemo, useRef } from 'react';
import type { EditorMode, NoteDTO } from '@nexus/shared';
import { ArchiveRestore, FilePlus2, Lock, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/States';
import { MarkdownEditor, type MarkdownEditorHandle } from './MarkdownEditor';
import { MarkdownPreview } from './MarkdownPreview';
import { EditorToolbar } from './EditorToolbar';

export function EditorPane({
  note,
  allNotes,
  mode,
  onChangeTitle,
  onChangeContent,
  onWikiLinkClick,
  onRestoreNote,
  onPermanentDelete,
  onCreateNote,
}: {
  note: NoteDTO | null;
  allNotes: NoteDTO[];
  mode: EditorMode;
  onChangeTitle: (title: string) => void;
  onChangeContent: (content: string) => void;
  onWikiLinkClick: (targetTitle: string) => void;
  onRestoreNote: (noteId: string) => void;
  onPermanentDelete: (noteId: string) => void;
  onCreateNote: () => void;
}) {
  const editorRef = useRef<MarkdownEditorHandle | null>(null);

  const noteTitles = useMemo(
    () =>
      allNotes
        .filter((n) => !n.deletedAt && n.title.trim())
        .map((n) => n.title.trim()),
    [allNotes]
  );

  const knownTitles = useMemo(
    () => new Set(noteTitles.map((t) => t.toLowerCase())),
    [noteTitles]
  );

  if (!note) {
    return (
      <div className="flex-1 bg-[var(--surface)]">
        <EmptyState
          icon={<FilePlus2 className="h-5 w-5" />}
          title="No note selected"
          description="Choose a note from the list, press Cmd+K to jump anywhere, or start a fresh page."
          action={
            <Button variant="primary" size="md" onClick={onCreateNote}>
              Create new note
            </Button>
          }
        />
      </div>
    );
  }

  const isTrashed = Boolean(note.deletedAt);
  const isReadOnly = isTrashed || mode === 'reading' || mode === 'preview';
  const showSource = mode === 'edit' || mode === 'split' || mode === 'writing';
  const showPreview = mode === 'preview' || mode === 'split' || mode === 'reading';

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden bg-[var(--surface)]">
      {isTrashed && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-secondary)] px-5 py-2 text-[12.5px]">
          <span className="flex items-center gap-1.5 text-[var(--muted-foreground)]">
            <Lock className="h-3.5 w-3.5" />
            This note is in Trash and is read-only.
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="xs" onClick={() => onRestoreNote(note.id)}>
              <ArchiveRestore className="h-3.5 w-3.5" />
              Restore note
            </Button>
            <Button variant="destructive" size="xs" onClick={() => onPermanentDelete(note.id)}>
              <Trash2 className="h-3.5 w-3.5" />
              Delete forever
            </Button>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto nexus-scroll">
        <div
          className={`mx-auto flex min-h-full flex-col px-6 py-7 sm:px-10 ${
            mode === 'split' ? 'max-w-[1160px]' : mode === 'writing' ? 'max-w-[680px] py-12' : 'max-w-[760px]'
          }`}
        >
          {/* Note Title */}
          <input
            type="text"
            value={note.title}
            readOnly={isTrashed || mode === 'reading'}
            onChange={(e) => onChangeTitle(e.target.value)}
            placeholder="Untitled"
            aria-label="Note title"
            className="mb-3 w-full border-0 bg-transparent text-[30px] sm:text-[34px] font-semibold tracking-[-0.025em] text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]/50 focus:outline-none"
          />

          {/* Subtle contextual toolbar */}
          {showSource && mode !== 'writing' && (
            <EditorToolbar editorRef={editorRef} disabled={isReadOnly} />
          )}

          {/* Main editor / split / preview area */}
          {mode === 'split' ? (
            <div className="grid flex-1 grid-cols-1 gap-8 md:grid-cols-2">
              <div className="min-w-0 md:border-r md:border-[var(--border-subtle)] md:pr-6">
                <MarkdownEditor
                  ref={editorRef}
                  noteId={note.id}
                  value={note.content}
                  onChange={onChangeContent}
                  readOnly={isTrashed}
                  noteTitles={noteTitles}
                />
              </div>
              <div className="min-w-0">
                <MarkdownPreview
                  content={note.content}
                  knownTitles={knownTitles}
                  onWikiLinkClick={onWikiLinkClick}
                />
              </div>
            </div>
          ) : showPreview ? (
            <MarkdownPreview
              content={note.content}
              knownTitles={knownTitles}
              onWikiLinkClick={onWikiLinkClick}
            />
          ) : (
            <MarkdownEditor
              ref={editorRef}
              noteId={note.id}
              value={note.content}
              onChange={onChangeContent}
              readOnly={isTrashed}
              noteTitles={noteTitles}
            />
          )}
        </div>
      </div>
    </div>
  );
}
