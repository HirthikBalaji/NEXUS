import React, { useState } from 'react';
import type { FolderDTO } from '@nexus/shared';
import {
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
  MoreHorizontal,
  Pencil,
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu';

export function FolderTree({
  folders,
  selectedFolderId,
  onSelectFolder,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
}: {
  folders: FolderDTO[];
  selectedFolderId: string | null;
  onSelectFolder: (folderId: string) => void;
  onCreateFolder: (name: string, parentId?: string | null) => void;
  onRenameFolder: (folderId: string, name: string) => void;
  onDeleteFolder: (folderId: string) => void;
}) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [creatingParentId, setCreatingParentId] = useState<string | null | undefined>(undefined);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  const activeFolders = folders.filter((f) => !f.deletedAt);
  const byParent = new Map<string | null, FolderDTO[]>();
  for (const folder of activeFolders) {
    const key = folder.parentId ?? null;
    const list = byParent.get(key) ?? [];
    list.push(folder);
    byParent.set(key, list);
  }
  for (const list of byParent.values()) {
    list.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  }

  const submitCreate = () => {
    const trimmed = newName.trim();
    if (trimmed && creatingParentId !== undefined) {
      onCreateFolder(trimmed, creatingParentId);
      if (creatingParentId) {
        setExpanded((prev) => ({ ...prev, [creatingParentId]: true }));
      }
    }
    setCreatingParentId(undefined);
    setNewName('');
  };

  const submitRename = () => {
    const trimmed = editName.trim();
    if (editingId && trimmed) {
      onRenameFolder(editingId, trimmed);
    }
    setEditingId(null);
    setEditName('');
  };

  const renderNodes = (parentId: string | null, depth: number): React.ReactNode => {
    const children = byParent.get(parentId) ?? [];
    return (
      <>
        {children.map((folder) => {
          const subFolders = byParent.get(folder.id) ?? [];
          const hasChildren = subFolders.length > 0;
          const isOpen = Boolean(expanded[folder.id]);
          const isSelected = selectedFolderId === folder.id;

          return (
            <div key={folder.id}>
              <ContextMenu>
                <ContextMenuTrigger asChild>
                  <div
                    className={`group flex items-center gap-1 rounded-[7px] pr-1 py-1 text-[13px] transition-colors ${
                      isSelected
                        ? 'bg-[var(--active-bg)] text-[var(--foreground)] font-medium'
                        : 'text-[var(--foreground)]/85 hover:bg-[var(--hover-bg)]'
                    }`}
                    style={{ paddingLeft: `${8 + depth * 14}px` }}
                  >
                    <button
                      type="button"
                      aria-label={isOpen ? 'Collapse folder' : 'Expand folder'}
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpanded((prev) => ({ ...prev, [folder.id]: !prev[folder.id] }));
                      }}
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded text-[var(--muted-foreground)] hover:text-[var(--foreground)] ${
                        hasChildren ? 'opacity-100' : 'opacity-0 pointer-events-none'
                      }`}
                    >
                      {isOpen ? (
                        <ChevronDown className="h-3 w-3" />
                      ) : (
                        <ChevronRight className="h-3 w-3" />
                      )}
                    </button>

                    {editingId === folder.id ? (
                      <input
                        autoFocus
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        onBlur={submitRename}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') submitRename();
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        className="min-w-0 flex-1 rounded border border-[var(--accent)] bg-[var(--surface)] px-1.5 py-0.5 text-[12.5px] focus:outline-none"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSelectFolder(folder.id)}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        {isOpen ? (
                          <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                        ) : (
                          <Folder className="h-3.5 w-3.5 shrink-0 text-[var(--muted-foreground)]" />
                        )}
                        <span className="truncate">{folder.name}</span>
                      </button>
                    )}

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          aria-label={`Folder options for ${folder.name}`}
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[var(--muted-foreground)] opacity-0 transition-opacity hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)] group-hover:opacity-100"
                        >
                          <MoreHorizontal className="h-3.5 w-3.5" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onSelect={() => {
                            setCreatingParentId(folder.id);
                            setNewName('');
                            setExpanded((prev) => ({ ...prev, [folder.id]: true }));
                          }}
                        >
                          <FolderPlus className="h-3.5 w-3.5" />
                          New Subfolder
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() => {
                            setEditingId(folder.id);
                            setEditName(folder.name);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Rename
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          destructive
                          onSelect={() => onDeleteFolder(folder.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete Folder
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </ContextMenuTrigger>

                <ContextMenuContent>
                  <ContextMenuItem
                    onSelect={() => {
                      setCreatingParentId(folder.id);
                      setNewName('');
                      setExpanded((prev) => ({ ...prev, [folder.id]: true }));
                    }}
                  >
                    <FolderPlus className="h-3.5 w-3.5" />
                    New Subfolder
                  </ContextMenuItem>
                  <ContextMenuItem
                    onSelect={() => {
                      setEditingId(folder.id);
                      setEditName(folder.name);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Rename
                  </ContextMenuItem>
                  <ContextMenuSeparator />
                  <ContextMenuItem destructive onSelect={() => onDeleteFolder(folder.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Folder
                  </ContextMenuItem>
                </ContextMenuContent>
              </ContextMenu>

              {creatingParentId === folder.id && (
                <div style={{ paddingLeft: `${26 + depth * 14}px` }} className="py-1 pr-2">
                  <input
                    autoFocus
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    onBlur={submitCreate}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') submitCreate();
                      if (e.key === 'Escape') setCreatingParentId(undefined);
                    }}
                    placeholder="Subfolder name…"
                    className="w-full rounded-[6px] border border-[var(--accent)] bg-[var(--surface)] px-2 py-1 text-[12.5px] focus:outline-none"
                  />
                </div>
              )}

              {hasChildren && isOpen && renderNodes(folder.id, depth + 1)}
            </div>
          );
        })}
      </>
    );
  };

  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between px-2.5 pb-1 pt-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
          Folders
        </span>
        <button
          type="button"
          aria-label="Create root folder"
          onClick={() => {
            setCreatingParentId(null);
            setNewName('');
          }}
          className="rounded-[5px] p-1 text-[var(--muted-foreground)] hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)]"
        >
          <FolderPlus className="h-3.5 w-3.5" />
        </button>
      </div>

      {creatingParentId === null && (
        <div className="px-2.5 py-1">
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onBlur={submitCreate}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submitCreate();
              if (e.key === 'Escape') setCreatingParentId(undefined);
            }}
            placeholder="Folder name…"
            className="w-full rounded-[6px] border border-[var(--accent)] bg-[var(--surface)] px-2 py-1 text-[12.5px] focus:outline-none"
          />
        </div>
      )}

      {activeFolders.length === 0 && creatingParentId === undefined ? (
        <p className="px-2.5 py-1 text-[12px] text-[var(--muted-foreground)]">No folders yet</p>
      ) : (
        renderNodes(null, 0)
      )}
    </div>
  );
}
