import React, { useState } from 'react';
import type { NoteView, UserDTO } from '@nexus/shared';
import {
  Archive,
  Check,
  ChevronDown,
  Clock,
  FileText,
  LogOut,
  Network,
  PanelLeftClose,
  Plus,
  Search,
  Settings,
  Star,
  Trash2,
  User as UserIcon,
  Zap,
} from 'lucide-react';
import { NexusLogo } from '@/components/ui/NexusLogo';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu';
import { FolderTree } from './FolderTree';
import { TagList } from './TagList';
import { useUIStore } from '@/stores/uiStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';

const NAV_ITEMS: {
  view: NoteView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { view: 'all', label: 'All Notes', icon: FileText },
  { view: 'quick', label: 'Quick Notes', icon: Zap },
  { view: 'favorites', label: 'Favorites', icon: Star },
  { view: 'recent', label: 'Recently Edited', icon: Clock },
  { view: 'graph', label: 'Graph', icon: Network },
  { view: 'search', label: 'Search', icon: Search },
];

export function AppSidebar({
  user,
  onSignOut,
  onCreateWorkspace,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onCreateTag,
  onDeleteTag,
}: {
  user: UserDTO | null;
  onSignOut?: () => void;
  onCreateWorkspace: (name: string) => void;
  onCreateFolder: (name: string, parentId?: string | null) => void;
  onRenameFolder: (folderId: string, name: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onCreateTag: (name: string, color: string) => void;
  onDeleteTag: (tagId: string) => void;
}) {
  const {
    activeView,
    selectedFolderId,
    selectedTagId,
    sidebarWidth,
    setNavigation,
    setSidebarOpen,
    setSidebarWidth,
    setSettingsOpen,
    setMobileSidebarOpen,
  } = useUIStore();

  const {
    workspaces,
    activeWorkspaceId,
    folders,
    tags,
    notes,
    isOnline,
    pendingSyncCount,
    setActiveWorkspace,
  } = useWorkspaceStore();

  const [creatingWorkspace, setCreatingWorkspace] = useState(false);
  const [wsName, setWsName] = useState('');

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const wsFolders = folders.filter((f) => f.workspaceId === activeWorkspaceId);
  const wsTags = tags
    .filter((t) => t.workspaceId === activeWorkspaceId)
    .map((t) => ({
      ...t,
      noteCount: notes.filter(
        (n) => n.workspaceId === activeWorkspaceId && !n.deletedAt && n.tagIds.includes(t.id)
      ).length,
    }));

  const trashCount = notes.filter((n) => n.workspaceId === activeWorkspaceId && Boolean(n.deletedAt)).length;
  const archiveCount = notes.filter(
    (n) => n.workspaceId === activeWorkspaceId && !n.deletedAt && n.isArchived
  ).length;

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = sidebarWidth;
    const onMove = (ev: MouseEvent) => {
      setSidebarWidth(startW + (ev.clientX - startX));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleCreateWs = () => {
    const clean = wsName.trim();
    if (clean) {
      onCreateWorkspace(clean);
    }
    setWsName('');
    setCreatingWorkspace(false);
  };

  return (
    <aside
      aria-label="Workspace navigation"
      style={{ width: `${sidebarWidth}px` }}
      className="relative flex h-full shrink-0 flex-col border-r border-[var(--border)] bg-[var(--sidebar)] select-none"
    >
      {/* Top branding + workspace selector */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 px-3">
        <div className="flex min-w-0 items-center gap-2">
          <NexusLogo className="h-5 w-5 shrink-0 text-[var(--foreground)]" />
          <span className="text-[14.5px] font-semibold tracking-[-0.01em] text-[var(--foreground)]">
            NEXUS
          </span>
        </div>

        <button
          type="button"
          aria-label="Collapse sidebar"
          onClick={() => {
            setSidebarOpen(false);
            setMobileSidebarOpen(false);
          }}
          className="flex h-7 w-7 items-center justify-center rounded-[7px] text-[var(--muted-foreground)] transition-colors hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)]"
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>
      </div>

      {/* Workspace Switcher */}
      <div className="px-2.5 pb-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex w-full items-center justify-between gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface)]/75 px-2.5 py-1.5 text-left text-[12.5px] font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface)]"
            >
              <span className="truncate">{activeWorkspace?.name ?? 'Personal'}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--muted-foreground)]" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-[220px]">
            <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
            {workspaces.map((ws) => (
              <DropdownMenuItem
                key={ws.id}
                onSelect={() => {
                  setActiveWorkspace(ws.id);
                  setNavigation({ view: 'all' });
                }}
                className="justify-between"
              >
                <span className="truncate">{ws.name}</span>
                {ws.id === activeWorkspaceId && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                )}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setCreatingWorkspace(true)}>
              <Plus className="h-3.5 w-3.5" />
              New Workspace
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {creatingWorkspace && (
          <div className="mt-1.5">
            <input
              autoFocus
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              onBlur={handleCreateWs}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreateWs();
                if (e.key === 'Escape') setCreatingWorkspace(false);
              }}
              placeholder="Workspace name…"
              className="w-full rounded-[6px] border border-[var(--accent)] bg-[var(--surface)] px-2 py-1 text-[12.5px] focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* Scrollable Navigation + Folders + Tags */}
      <div className="flex-1 overflow-y-auto px-2 pb-3 nexus-scroll">
        <nav className="space-y-0.5" aria-label="Views">
          {NAV_ITEMS.map(({ view, label, icon: Icon }) => {
            const active = activeView === view && !selectedFolderId && !selectedTagId;
            return (
              <button
                key={view}
                type="button"
                onClick={() => setNavigation({ view })}
                className={`flex w-full items-center gap-2.5 rounded-[7px] px-2.5 py-1.5 text-[13px] transition-colors ${
                  active
                    ? 'bg-[var(--active-bg)] font-medium text-[var(--foreground)]'
                    : 'text-[var(--foreground)]/85 hover:bg-[var(--hover-bg)]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-[var(--accent)]' : 'text-[var(--muted-foreground)]'
                  }`}
                />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        <FolderTree
          folders={wsFolders}
          selectedFolderId={selectedFolderId}
          onSelectFolder={(folderId) => setNavigation({ view: 'all', folderId })}
          onCreateFolder={onCreateFolder}
          onRenameFolder={onRenameFolder}
          onDeleteFolder={onDeleteFolder}
        />

        <TagList
          tags={wsTags}
          selectedTagId={selectedTagId}
          onSelectTag={(tagId) => setNavigation({ view: 'all', tagId })}
          onCreateTag={onCreateTag}
          onDeleteTag={onDeleteTag}
        />
      </div>

      {/* Bottom section */}
      <div className="shrink-0 space-y-0.5 border-t border-[var(--border-subtle)] px-2 py-2">
        <button
          type="button"
          onClick={() => setNavigation({ view: 'archived' })}
          className={`flex w-full items-center justify-between rounded-[7px] px-2.5 py-1.5 text-[13px] transition-colors ${
            activeView === 'archived'
              ? 'bg-[var(--active-bg)] font-medium text-[var(--foreground)]'
              : 'text-[var(--foreground)]/85 hover:bg-[var(--hover-bg)]'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Archive className="h-4 w-4 text-[var(--muted-foreground)]" />
            <span>Archive</span>
          </span>
          {archiveCount > 0 && (
            <span className="text-[11px] text-[var(--muted-foreground)]">{archiveCount}</span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setNavigation({ view: 'trash' })}
          className={`flex w-full items-center justify-between rounded-[7px] px-2.5 py-1.5 text-[13px] transition-colors ${
            activeView === 'trash'
              ? 'bg-[var(--active-bg)] font-medium text-[var(--foreground)]'
              : 'text-[var(--foreground)]/85 hover:bg-[var(--hover-bg)]'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Trash2 className="h-4 w-4 text-[var(--muted-foreground)]" />
            <span>Trash</span>
          </span>
          {trashCount > 0 && (
            <span className="text-[11px] text-[var(--muted-foreground)]">{trashCount}</span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="flex w-full items-center gap-2.5 rounded-[7px] px-2.5 py-1.5 text-[13px] text-[var(--foreground)]/85 transition-colors hover:bg-[var(--hover-bg)]"
        >
          <Settings className="h-4 w-4 text-[var(--muted-foreground)]" />
          <span>Settings</span>
        </button>

        <div className="mt-1 flex items-center justify-between gap-2 rounded-[8px] px-2.5 py-1.5">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-2 text-left hover:opacity-85"
              >
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                  <UserIcon className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12px] font-medium text-[var(--foreground)]">
                    {user?.name ?? 'Local Space'}
                  </div>
                  <div className="truncate text-[10.5px] text-[var(--muted-foreground)]">
                    {isOnline
                      ? pendingSyncCount > 0
                        ? `${pendingSyncCount} syncing`
                        : 'Synced'
                      : 'Offline mode'}
                  </div>
                </div>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" sideOffset={8}>
              {user && (
                <>
                  <DropdownMenuLabel>{user.email}</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuItem onSelect={() => setSettingsOpen(true)}>
                <Settings className="h-3.5 w-3.5" />
                Preferences
              </DropdownMenuItem>
              {onSignOut && (
                <DropdownMenuItem destructive onSelect={onSignOut}>
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Desktop resize handle */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize sidebar"
        onMouseDown={startResize}
        className="hidden md:block absolute right-0 top-0 h-full w-1 cursor-col-resize hover:bg-[var(--accent)]/40 transition-colors"
      />
    </aside>
  );
}
