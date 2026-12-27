import React, { useEffect, useMemo, useState } from 'react';
import { extractWikiLinks, type NoteDTO, type SearchResultDTO, type TagDTO } from '@nexus/shared';
import { FileText, Network, Search } from 'lucide-react';
import { EmptyState } from '@/components/ui/States';
import { api } from '@/lib/api';
import { useWorkspaceStore } from '@/stores/workspaceStore';

function SafeHighlightSnippet({ text }: { text: string }) {
  const parts = text.split(/(\[\[NEXUS_HL\]\][\s\S]*?\[\[\/NEXUS_HL\]\])/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith('[[NEXUS_HL]]') && part.endsWith('[[/NEXUS_HL]]')) {
          const inner = part.slice('[[NEXUS_HL]]'.length, -'[[/NEXUS_HL]]'.length);
          return (
            <mark
              key={idx}
              className="rounded-[3px] bg-[var(--accent-soft)] px-0.5 text-[var(--accent)]"
            >
              {inner}
            </mark>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
}

export function SearchView({
  notes,
  tags,
  onSelectNote,
}: {
  notes: NoteDTO[];
  tags: TagDTO[];
  onSelectNote: (noteId: string) => void;
}) {
  const { activeWorkspaceId, isOnline } = useWorkspaceStore();
  const [query, setQuery] = useState('');
  const [filterTagId, setFilterTagId] = useState<string>('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [remoteResults, setRemoteResults] = useState<SearchResultDTO[] | null>(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!activeWorkspaceId || !isOnline) {
      setRemoteResults(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await api.search({
          workspaceId: activeWorkspaceId,
          q: query,
          tagId: filterTagId || undefined,
          includeArchived,
        });
        if (!cancelled) {
          setRemoteResults(res.results);
        }
      } catch {
        if (!cancelled) setRemoteResults(null);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeWorkspaceId, isOnline, query, filterTagId, includeArchived]);

  const localFallbackResults = useMemo<SearchResultDTO[]>(() => {
    const q = query.trim().toLowerCase();
    const tagById = new Map(tags.map((t) => [t.id, t]));
    return notes
      .filter((n) => !n.deletedAt)
      .filter((n) => (includeArchived ? true : !n.isArchived))
      .filter((n) => (!filterTagId ? true : n.tagIds.includes(filterTagId)))
      .filter(
        (n) =>
          !q ||
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q)
      )
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((n) => ({
        noteId: n.id,
        title: n.title,
        excerpt: n.excerpt,
        snippet: n.excerpt,
        folderId: n.folderId,
        updatedAt: n.updatedAt,
        isArchived: n.isArchived,
        tags: n.tagIds.map((id) => tagById.get(id)).filter((t): t is TagDTO => Boolean(t)),
        rank: 0,
      }));
  }, [notes, tags, query, filterTagId, includeArchived]);

  const results = remoteResults ?? localFallbackResults;

  return (
    <div className="flex-1 overflow-y-auto bg-[var(--surface)] px-6 py-8 sm:px-10 nexus-scroll">
      <div className="mx-auto max-w-[760px] space-y-5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h1 className="text-[24px] font-semibold tracking-[-0.02em]">Search</h1>
            <p className="mt-1 text-[13px] text-[var(--muted-foreground)]">
              {isOnline
                ? 'Full-text ranked search (SQLite FTS5) across titles, content, and tags.'
                : 'Searching locally cached notes (offline).'}
            </p>
          </div>
          {searching && (
            <span className="text-[12px] text-[var(--muted-foreground)]">Searching…</span>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search across all notes…"
              aria-label="Full text search input"
              className="w-full rounded-[9px] border border-[var(--border)] bg-[var(--background)] py-2 pl-9 pr-3 text-[14px] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <select
            value={filterTagId}
            onChange={(e) => setFilterTagId(e.target.value)}
            aria-label="Filter by tag"
            className="rounded-[9px] border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-[13px] focus:border-[var(--accent)] focus:outline-none"
          >
            <option value="">All tags</option>
            {tags.map((t) => (
              <option key={t.id} value={t.id}>
                #{t.name}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-2 text-[12.5px] text-[var(--muted-foreground)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            Include archived
          </label>
        </div>

        {results.length === 0 ? (
          <EmptyState
            icon={<Search className="h-5 w-5" />}
            title="No matching notes"
            description="Try a different keyword or clear the tag filter."
          />
        ) : (
          <div className="space-y-2">
            {results.map((r) => (
              <button
                key={r.noteId}
                type="button"
                onClick={() => onSelectNote(r.noteId)}
                className="flex w-full items-start gap-3 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--background)]/60 p-3.5 text-left transition-colors hover:border-[var(--accent)] hover:bg-[var(--surface)]"
              >
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[14px] font-semibold">
                      {r.title || 'Untitled'}
                    </span>
                    <span className="shrink-0 text-[11.5px] text-[var(--muted-foreground)]">
                      {new Date(r.updatedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[12.5px] text-[var(--muted-foreground)]">
                    <SafeHighlightSnippet text={r.snippet || r.excerpt || 'Empty note'} />
                  </p>
                  {r.tags.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {r.tags.map((t) => (
                        <span
                          key={t.id}
                          className="inline-flex items-center gap-1 rounded-[5px] bg-[var(--muted)] px-1.5 py-0.5 text-[11px]"
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: t.color }}
                          />
                          {t.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function GraphView({
  notes,
  onSelectNote,
}: {
  notes: NoteDTO[];
  onSelectNote: (noteId: string) => void;
}) {
  const activeNotes = useMemo(
    () => notes.filter((n) => !n.deletedAt && !n.isArchived).slice(0, 40),
    [notes]
  );

  const { positioned, edges } = useMemo(() => {
    const cx = 380;
    const cy = 240;
    const radius = Math.max(110, Math.min(185, activeNotes.length * 16));
    const byLower = new Map<string, number>();

    const nodes = activeNotes.map((note, i) => {
      byLower.set(note.title.trim().toLowerCase(), i);
      const angle = (i / Math.max(1, activeNotes.length)) * Math.PI * 2 - Math.PI / 2;
      const ringOffset = i % 2 === 0 ? 1 : 0.72;
      return {
        note,
        x: activeNotes.length === 1 ? cx : cx + Math.cos(angle) * radius * ringOffset,
        y: activeNotes.length === 1 ? cy : cy + Math.sin(angle) * radius * ringOffset,
      };
    });

    const linkEdges: { from: number; to: number }[] = [];
    activeNotes.forEach((note, fromIdx) => {
      for (const link of extractWikiLinks(note.content)) {
        const toIdx = byLower.get(link.targetTitle.toLowerCase());
        if (toIdx !== undefined && toIdx !== fromIdx) {
          linkEdges.push({ from: fromIdx, to: toIdx });
        }
      }
    });

    return { positioned: nodes, edges: linkEdges };
  }, [activeNotes]);

  if (activeNotes.length === 0) {
    return (
      <div className="flex-1 bg-[var(--surface)]">
        <EmptyState
          icon={<Network className="h-5 w-5" />}
          title="Knowledge graph is empty"
          description="Create notes and connect them with [[wiki links]] to see relationships here."
        />
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[var(--surface)]">
      <div className="border-b border-[var(--border-subtle)] px-6 py-4">
        <h1 className="text-[18px] font-semibold">Knowledge Graph</h1>
        <p className="text-[12.5px] text-[var(--muted-foreground)]">
          {activeNotes.length} notes · {edges.length} wiki-link connections. Click any node to open.
        </p>
      </div>
      <div className="flex-1 overflow-auto p-4 flex items-center justify-center">
        <svg viewBox="0 0 760 480" className="h-full max-h-[520px] w-full max-w-[820px]">
          {edges.map((edge, idx) => {
            const a = positioned[edge.from];
            const b = positioned[edge.to];
            if (!a || !b) return null;
            return (
              <line
                key={idx}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke="var(--border)"
                strokeWidth="1.5"
              />
            );
          })}
          {positioned.map(({ note, x, y }) => (
            <g
              key={note.id}
              transform={`translate(${x}, ${y})`}
              onClick={() => onSelectNote(note.id)}
              className="cursor-pointer group"
            >
              <circle
                r="10"
                fill="var(--surface)"
                stroke="var(--accent)"
                strokeWidth="2.2"
              />
              <text
                y="24"
                textAnchor="middle"
                fill="var(--foreground)"
                fontSize="12"
                fontWeight="500"
              >
                {(note.title || 'Untitled').slice(0, 26)}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}
