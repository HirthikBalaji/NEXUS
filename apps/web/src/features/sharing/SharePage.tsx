import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AUTOSAVE_DEBOUNCE_MS, type SharePermission } from '@nexus/shared';
import { Check, Cloud, Eye, Loader2, Lock, Moon, PenLine, Sun } from 'lucide-react';
import { NexusLogo } from '@/components/ui/NexusLogo';
import { ErrorState } from '@/components/ui/States';
import { MarkdownEditor, type MarkdownEditorHandle } from '@/components/editor/MarkdownEditor';
import { MarkdownPreview } from '@/components/editor/MarkdownPreview';
import { EditorToolbar } from '@/components/editor/EditorToolbar';
import { api, ApiClientError } from '@/lib/api';
import { useUIStore } from '@/stores/uiStore';

interface SharedNoteState {
  id: string;
  title: string;
  content: string;
  revision: number;
  updatedAt: number;
}

export function SharePage() {
  const { token = '' } = useParams();
  const { resolvedTheme, setThemePreference } = useUIStore();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [permission, setPermission] = useState<SharePermission>('read');
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [note, setNote] = useState<SharedNoteState | null>(null);
  const [viewMode, setViewMode] = useState<'edit' | 'preview'>('preview');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const editorRef = useRef<MarkdownEditorHandle | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.shares.getPublic(token);
        if (cancelled) return;
        setNote(res.note);
        setPermission(res.permission);
        setExpiresAt(res.expiresAt);
        setViewMode(res.permission === 'edit' ? 'edit' : 'preview');
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiClientError
              ? err.message
              : 'This shared note link is invalid, expired, or revoked.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [token]);

  const scheduleUpdate = (next: SharedNoteState, patch: { title?: string; content?: string }) => {
    if (permission !== 'edit') return;
    setNote(next);
    setSaveStatus('saving');
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(async () => {
      try {
        const res = await api.shares.updatePublic(token, {
          ...patch,
          expectedRevision: next.revision,
        });
        setNote((curr) =>
          curr
            ? {
                ...curr,
                revision: res.note.revision,
                updatedAt: res.note.updatedAt,
              }
            : res.note
        );
        setSaveStatus('saved');
      } catch {
        setSaveStatus('error');
      }
    }, AUTOSAVE_DEBOUNCE_MS);
  };

  return (
    <div className="flex h-full flex-col bg-[var(--surface)] text-[var(--foreground)]">
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--border)] bg-[var(--background)] px-4">
        <div className="flex items-center gap-2.5">
          <Link to="/" className="flex items-center gap-2 font-semibold">
            <NexusLogo className="h-5 w-5" />
            <span>NEXUS</span>
          </Link>
          <span className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[11.5px] text-[var(--muted-foreground)]">
            {permission === 'read' ? (
              <>
                <Lock className="h-3 w-3" />
                Read-only share
              </>
            ) : (
              <>
                <PenLine className="h-3 w-3 text-[var(--accent)]" />
                Editable share
              </>
            )}
          </span>
          {expiresAt && (
            <span className="hidden sm:inline text-[11.5px] text-[var(--muted-foreground)]">
              Expires {new Date(expiresAt).toLocaleDateString()}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {permission === 'edit' && note && (
            <>
              <span className="text-[11.5px] text-[var(--muted-foreground)] flex items-center gap-1">
                {saveStatus === 'saving' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {saveStatus === 'saved' && (
                  <>
                    <Cloud className="h-3.5 w-3.5 text-[var(--success)]" />
                    <Check className="h-3 w-3 -ml-1 text-[var(--success)]" />
                  </>
                )}
                {saveStatus === 'error' && (
                  <span className="text-[var(--destructive)]">Save failed</span>
                )}
              </span>
              <button
                type="button"
                onClick={() => setViewMode((m) => (m === 'edit' ? 'preview' : 'edit'))}
                className="flex items-center gap-1 rounded-[7px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[12px] font-medium hover:bg-[var(--hover-bg)]"
              >
                {viewMode === 'edit' ? <Eye className="h-3.5 w-3.5" /> : <PenLine className="h-3.5 w-3.5" />}
                {viewMode === 'edit' ? 'Preview' : 'Edit'}
              </button>
            </>
          )}
          <button
            type="button"
            aria-label="Toggle theme"
            onClick={() => setThemePreference(resolvedTheme === 'dark' ? 'light' : 'dark')}
            className="flex h-7 w-7 items-center justify-center rounded-[7px] border border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          >
            {resolvedTheme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
        </div>
      </header>

      {loading ? (
        <div className="flex flex-1 items-center justify-center gap-2 text-[13px] text-[var(--muted-foreground)]">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading shared note…</span>
        </div>
      ) : error || !note ? (
        <div className="flex-1">
          <ErrorState title="Share link unavailable" message={error ?? 'Note not found.'} />
        </div>
      ) : (
        <main className="flex-1 overflow-y-auto nexus-scroll">
          <div className="mx-auto max-w-[760px] px-6 py-8 sm:px-10">
            {permission === 'edit' && viewMode === 'edit' ? (
              <>
                <input
                  value={note.title}
                  onChange={(e) =>
                    scheduleUpdate({ ...note, title: e.target.value }, { title: e.target.value })
                  }
                  placeholder="Untitled"
                  aria-label="Shared note title"
                  className="mb-3 w-full border-0 bg-transparent text-[32px] font-semibold tracking-[-0.02em] focus:outline-none"
                />
                <EditorToolbar editorRef={editorRef} />
                <MarkdownEditor
                  ref={editorRef}
                  noteId={note.id}
                  value={note.content}
                  onChange={(val) =>
                    scheduleUpdate({ ...note, content: val }, { content: val })
                  }
                />
              </>
            ) : (
              <>
                <h1 className="mb-6 text-[32px] font-semibold tracking-[-0.02em]">
                  {note.title || 'Untitled'}
                </h1>
                <MarkdownPreview content={note.content} />
              </>
            )}
          </div>
        </main>
      )}
    </div>
  );
}
