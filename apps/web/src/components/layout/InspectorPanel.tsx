import React, { useEffect, useMemo, useState } from 'react';
import { computeNoteStats, type FolderDTO, type NoteDTO, type NoteVersionDTO, type TagDTO } from '@nexus/shared';
import {
  ArrowLeftRight,
  Clock,
  Eye,
  Folder as FolderIcon,
  History,
  Info,
  Link2,
  Plus,
  RotateCcw,
  Share2,
  Tag as TagIcon,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useUIStore } from '@/stores/uiStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';

export function InspectorPanel({
  note,
  folders,
  tags,
  versions,
  onMoveFolder,
  onToggleTag,
  onCreateTagAndAssign,
  onOpenLinkedNote,
  onRestoreVersion,
  onSnapshotVersion,
  onOpenShare,
}: {
  note: NoteDTO | null;
  folders: FolderDTO[];
  tags: TagDTO[];
  versions: NoteVersionDTO[];
  onMoveFolder: (noteId: string, folderId: string | null) => void;
  onToggleTag: (noteId: string, tagId: string) => void;
  onCreateTagAndAssign: (noteId: string, name: string) => void;
  onOpenLinkedNote: (targetTitle: string) => void;
  onRestoreVersion: (noteId: string, versionId: string) => void;
  onSnapshotVersion: (noteId: string) => void;
  onOpenShare: () => void;
}) {
  const { inspectorOpen, inspectorTab, setInspectorOpen, setInspectorTab } = useUIStore();
  const getLinksForNote = useWorkspaceStore((s) => s.getLinksForNote);
  const loadNoteVersions = useWorkspaceStore((s) => s.loadNoteVersions);
  const [newTagText, setNewTagText] = useState('');
  const [previewVersionId, setPreviewVersionId] = useState<string | null>(null);

  useEffect(() => {
    if (inspectorOpen && inspectorTab === 'history' && note) {
      void loadNoteVersions(note.id);
    }
  }, [inspectorOpen, inspectorTab, note?.id, loadNoteVersions]);

  useEffect(() => {
    setPreviewVersionId(null);
  }, [note?.id]);

  const stats = useMemo(() => computeNoteStats(note?.content ?? ''), [note?.content]);
  const links = useMemo(
    () => (note ? getLinksForNote(note.id) : { outgoing: [], backlinks: [] }),
    [note, getLinksForNote]
  );

  if (!inspectorOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-30 bg-black/25 xl:hidden"
        onClick={() => setInspectorOpen(false)}
      />
      <aside
        aria-label="Note inspector"
        className="fixed right-0 top-12 bottom-0 z-40 flex w-[290px] max-w-[88vw] shrink-0 flex-col border-l border-[var(--border)] bg-[var(--background)] shadow-[var(--shadow-popover)] xl:static xl:z-auto xl:w-[280px] xl:shadow-none"
      >
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-3">
        <div className="flex items-center gap-1">
          {[
            { id: 'info' as const, label: 'Info', icon: Info },
            { id: 'links' as const, label: 'Links', icon: ArrowLeftRight },
            { id: 'history' as const, label: 'History', icon: History },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setInspectorTab(id)}
              className={`flex items-center gap-1 rounded-[6px] px-2 py-1 text-[12px] font-medium transition-colors ${
                inspectorTab === id
                  ? 'bg-[var(--surface)] text-[var(--foreground)] shadow-[var(--shadow-subtle)]'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          aria-label="Close inspector"
          onClick={() => setInspectorOpen(false)}
          className="rounded-[6px] p-1 text-[var(--muted-foreground)] hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {!note ? (
        <div className="p-4 text-[12.5px] text-[var(--muted-foreground)]">
          Select a note to inspect metadata, backlinks, and revision history.
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-3.5 space-y-5 nexus-scroll">
          {inspectorTab === 'info' && (
            <>
              <div className="space-y-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                  Properties
                </h3>
                <div className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface)] p-2.5 text-[12.5px] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--muted-foreground)]">Words</span>
                    <span className="font-medium">{stats.words}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--muted-foreground)]">Characters</span>
                    <span className="font-medium">{stats.characters}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--muted-foreground)]">Reading time</span>
                    <span className="font-medium">
                      {stats.readingTimeMinutes === 0 ? '< 1 min' : `${stats.readingTimeMinutes} min`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--muted-foreground)]">Revision</span>
                    <span className="font-medium">v{note.revision}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                  <FolderIcon className="h-3 w-3" />
                  Folder
                </label>
                <select
                  aria-label="Note folder"
                  value={note.folderId ?? ''}
                  onChange={(e) => onMoveFolder(note.id, e.target.value || null)}
                  className="w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[12.5px] text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none"
                >
                  <option value="">Unfiled (Workspace root)</option>
                  {folders
                    .filter((f) => !f.deletedAt)
                    .map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                </select>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                  <TagIcon className="h-3 w-3" />
                  Tags
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((tag) => {
                    const assigned = note.tagIds.includes(tag.id);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => onToggleTag(note.id, tag.id)}
                        className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2 py-0.5 text-[12px] transition-colors ${
                          assigned
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--foreground)]'
                            : 'border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                        }`}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: tag.color }}
                        />
                        <span>{tag.name}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-1.5 pt-1">
                  <input
                    value={newTagText}
                    onChange={(e) => setNewTagText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newTagText.trim()) {
                        onCreateTagAndAssign(note.id, newTagText.trim());
                        setNewTagText('');
                      }
                    }}
                    placeholder="Add tag…"
                    className="min-w-0 flex-1 rounded-[7px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[12px] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => {
                      if (newTagText.trim()) {
                        onCreateTagAndAssign(note.id, newTagText.trim());
                        setNewTagText('');
                      }
                    }}
                  >
                    <Plus className="h-3 w-3" />
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5 text-[12px] text-[var(--muted-foreground)]">
                <div className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" />
                  <span>Created {new Date(note.createdAt).toLocaleString()}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" />
                  <span>Updated {new Date(note.updatedAt).toLocaleString()}</span>
                </div>
              </div>

              <div className="pt-2">
                <Button variant="outline" size="sm" className="w-full justify-center" onClick={onOpenShare}>
                  <Share2 className="h-3.5 w-3.5" />
                  Share & Permissions
                </Button>
              </div>
            </>
          )}

          {inspectorTab === 'links' && (
            <div className="space-y-5">
              <div>
                <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                  Backlinks ({links.backlinks.length})
                </h3>
                {links.backlinks.length === 0 ? (
                  <p className="text-[12px] text-[var(--muted-foreground)]">
                    No other notes reference [[{note.title || 'Untitled'}]] yet.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {links.backlinks.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => onOpenLinkedNote(b.title)}
                        className="w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface)] p-2.5 text-left hover:border-[var(--accent)]"
                      >
                        <div className="flex items-center gap-1.5 text-[12.5px] font-medium">
                          <Link2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                          <span className="truncate">{b.title}</span>
                        </div>
                        {b.excerpt && (
                          <p className="mt-1 line-clamp-2 text-[11.5px] text-[var(--muted-foreground)]">
                            {b.excerpt}
                          </p>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                  Outgoing Links ({links.outgoing.length})
                </h3>
                {links.outgoing.length === 0 ? (
                  <p className="text-[12px] text-[var(--muted-foreground)]">
                    Add [[Note Title]] in the editor to link notes.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {links.outgoing.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => onOpenLinkedNote(o.targetTitle)}
                        className="flex w-full items-center justify-between rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface)] px-2.5 py-2 text-left text-[12.5px] hover:border-[var(--accent)]"
                      >
                        <span className="truncate font-medium">{o.targetTitle}</span>
                        <span
                          className={`text-[10.5px] ${
                            o.resolved ? 'text-[var(--success)]' : 'text-[var(--muted-foreground)]'
                          }`}
                        >
                          {o.resolved ? 'Linked' : 'Create'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {inspectorTab === 'history' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                  Snapshots ({versions.length})
                </h3>
                <Button variant="outline" size="xs" onClick={() => onSnapshotVersion(note.id)}>
                  Save now
                </Button>
              </div>
              {versions.length === 0 ? (
                <p className="text-[12px] text-[var(--muted-foreground)]">
                  Snapshots are captured automatically as you edit over time, or manually via Save now.
                </p>
              ) : (
                <div className="space-y-2">
                  {versions.map((ver) => {
                    const isPreviewing = previewVersionId === ver.id;
                    return (
                      <div
                        key={ver.id}
                        className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface)] p-2.5 text-[12px]"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium">v{ver.revision}</span>
                          <span className="text-[11px] text-[var(--muted-foreground)]">
                            {new Date(ver.createdAt).toLocaleString([], {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11.5px] text-[var(--muted-foreground)]">
                          {ver.changeSummary || ver.title}
                        </p>
                        {isPreviewing && (
                          <pre className="mt-2 max-h-36 overflow-y-auto whitespace-pre-wrap rounded-[6px] border border-[var(--border-subtle)] bg-[var(--background)] p-2 font-mono text-[11px] nexus-scroll">
                            {ver.content || '(Empty)'}
                          </pre>
                        )}
                        <div className="mt-1.5 flex items-center gap-1.5">
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() =>
                              setPreviewVersionId(isPreviewing ? null : ver.id)
                            }
                          >
                            <Eye className="h-3 w-3" />
                            {isPreviewing ? 'Hide' : 'View'}
                          </Button>
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => onRestoreVersion(note.id, ver.id)}
                          >
                            <RotateCcw className="h-3 w-3" />
                            Restore
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </aside>
    </>
  );
}
