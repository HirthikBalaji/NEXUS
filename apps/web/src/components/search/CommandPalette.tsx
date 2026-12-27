import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileText,
  FolderPlus,
  Monitor,
  Moon,
  Network,
  PanelLeft,
  Plus,
  Search,
  Settings,
  Sun,
  Zap,
} from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { useUIStore } from '@/stores/uiStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';

interface PaletteItem {
  id: string;
  group: 'Notes' | 'Actions';
  label: string;
  subtitle?: string;
  shortcut?: string;
  icon: React.ComponentType<{ className?: string }>;
  run: () => void;
}

function HighlightMatch({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(query.trim().toLowerCase());
  if (idx === -1) return <>{text}</>;
  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + query.trim().length);
  const after = text.slice(idx + query.trim().length);
  return (
    <>
      {before}
      <mark className="rounded-[3px] bg-[var(--accent-soft)] px-0.5 text-[var(--accent)]">
        {match}
      </mark>
      {after}
    </>
  );
}

export function CommandPalette({
  onCreateNote,
  onCreateQuickNote,
  onCreateFolder,
  onSelectNote,
}: {
  onCreateNote: () => void;
  onCreateQuickNote: () => void;
  onCreateFolder: () => void;
  onSelectNote: (noteId: string) => void;
}) {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    setThemePreference,
    toggleSidebar,
    setSettingsOpen,
    setExportDialogOpen,
    setNavigation,
  } = useUIStore();
  const { notes, activeWorkspaceId } = useWorkspaceStore();

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandPaletteOpen, setCommandPaletteOpen]);

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [commandPaletteOpen]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const wsNotes = notes
      .filter((n) => n.workspaceId === activeWorkspaceId && !n.deletedAt)
      .sort((a, b) => b.updatedAt - a.updatedAt);

    const noteItems: PaletteItem[] = wsNotes
      .filter(
        (n) =>
          !q ||
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q)
      )
      .slice(0, 8)
      .map((n) => ({
        id: `note-${n.id}`,
        group: 'Notes',
        label: n.title || 'Untitled',
        subtitle: n.excerpt || 'Empty note',
        icon: FileText,
        run: () => {
          onSelectNote(n.id);
          setCommandPaletteOpen(false);
        },
      }));

    const rawActions: PaletteItem[] = [
      {
        id: 'act-new-note',
        group: 'Actions',
        label: 'Create New Note',
        shortcut: '⌘⌥N',
        icon: Plus,
        run: () => {
          onCreateNote();
          setCommandPaletteOpen(false);
        },
      },
      {
        id: 'act-quick-note',
        group: 'Actions',
        label: 'Capture Quick Note',
        icon: Zap,
        run: () => {
          onCreateQuickNote();
          setCommandPaletteOpen(false);
        },
      },
      {
        id: 'act-new-folder',
        group: 'Actions',
        label: 'Create New Folder',
        icon: FolderPlus,
        run: () => {
          onCreateFolder();
          setCommandPaletteOpen(false);
        },
      },
      {
        id: 'act-graph',
        group: 'Actions',
        label: 'Open Knowledge Graph',
        icon: Network,
        run: () => {
          setNavigation({ view: 'graph' });
          setCommandPaletteOpen(false);
        },
      },
      {
        id: 'act-sidebar',
        group: 'Actions',
        label: 'Toggle Sidebar',
        shortcut: '⌘\\',
        icon: PanelLeft,
        run: () => {
          toggleSidebar();
          setCommandPaletteOpen(false);
        },
      },
      {
        id: 'act-theme-light',
        group: 'Actions',
        label: 'Switch Theme: Light',
        icon: Sun,
        run: () => {
          setThemePreference('light');
          setCommandPaletteOpen(false);
        },
      },
      {
        id: 'act-theme-dark',
        group: 'Actions',
        label: 'Switch Theme: Dark',
        icon: Moon,
        run: () => {
          setThemePreference('dark');
          setCommandPaletteOpen(false);
        },
      },
      {
        id: 'act-theme-system',
        group: 'Actions',
        label: 'Switch Theme: System',
        icon: Monitor,
        run: () => {
          setThemePreference('system');
          setCommandPaletteOpen(false);
        },
      },
      {
        id: 'act-export',
        group: 'Actions',
        label: 'Export Workspace Notes',
        icon: Download,
        run: () => {
          setExportDialogOpen(true);
          setCommandPaletteOpen(false);
        },
      },
      {
        id: 'act-settings',
        group: 'Actions',
        label: 'Open Settings',
        shortcut: '⌘,',
        icon: Settings,
        run: () => {
          setSettingsOpen(true);
          setCommandPaletteOpen(false);
        },
      },
    ];

    const actions = rawActions.filter((a) => !q || a.label.toLowerCase().includes(q));

    return [...noteItems, ...actions];
  }, [
    query,
    notes,
    activeWorkspaceId,
    onSelectNote,
    onCreateNote,
    onCreateQuickNote,
    onCreateFolder,
    setCommandPaletteOpen,
    setNavigation,
    toggleSidebar,
    setThemePreference,
    setExportDialogOpen,
    setSettingsOpen,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (items.length === 0 ? 0 : (i + 1) % items.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) =>
        items.length === 0 ? 0 : (i - 1 + items.length) % items.length
      );
    } else if (e.key === 'Enter' && items[activeIndex]) {
      e.preventDefault();
      items[activeIndex].run();
    }
  };

  const noteGroup = items.filter((i) => i.group === 'Notes');
  const actionGroup = items.filter((i) => i.group === 'Actions');

  return (
    <Dialog open={commandPaletteOpen} onOpenChange={setCommandPaletteOpen}>
      <DialogContent
        showClose={false}
        maxWidth="max-w-[560px]"
        className="overflow-hidden border-[var(--border)] bg-[var(--popover)] p-0 shadow-[var(--shadow-palette)] backdrop-blur-2xl"
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[var(--muted-foreground)]" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search notes or run a command…"
            aria-label="Command palette search"
            className="w-full bg-transparent text-[14.5px] text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:outline-none"
          />
          <kbd className="rounded bg-[var(--muted)] px-1.5 py-0.5 font-mono text-[10.5px] text-[var(--muted-foreground)]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[380px] overflow-y-auto p-2 nexus-scroll">
          {items.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-[var(--muted-foreground)]">
              No matching notes or commands.
            </div>
          ) : (
            <>
              {noteGroup.length > 0 && (
                <div className="mb-2">
                  <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                    Notes
                  </div>
                  {noteGroup.map((item) => {
                    const idx = items.indexOf(item);
                    const Icon = item.icon;
                    const selected = idx === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={item.run}
                        className={`flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left transition-colors ${
                          selected ? 'bg-[var(--active-bg)]' : 'hover:bg-[var(--hover-bg)]'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[13px] font-medium">
                            <HighlightMatch text={item.label} query={query} />
                          </div>
                          {item.subtitle && (
                            <div className="truncate text-[11.5px] text-[var(--muted-foreground)]">
                              <HighlightMatch text={item.subtitle} query={query} />
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {actionGroup.length > 0 && (
                <div>
                  <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                    Commands
                  </div>
                  {actionGroup.map((item) => {
                    const idx = items.indexOf(item);
                    const Icon = item.icon;
                    const selected = idx === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={item.run}
                        className={`flex w-full items-center justify-between gap-2.5 rounded-[8px] px-2.5 py-1.5 text-left transition-colors ${
                          selected ? 'bg-[var(--active-bg)]' : 'hover:bg-[var(--hover-bg)]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="h-4 w-4 shrink-0 text-[var(--muted-foreground)]" />
                          <span className="text-[13px]">
                            <HighlightMatch text={item.label} query={query} />
                          </span>
                        </span>
                        {item.shortcut && (
                          <kbd className="rounded bg-[var(--muted)] px-1.5 py-0.5 font-mono text-[10.5px] text-[var(--muted-foreground)]">
                            {item.shortcut}
                          </kbd>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
