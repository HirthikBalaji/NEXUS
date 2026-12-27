import React, { useState } from 'react';
import { TAG_PALETTE, type TagDTO } from '@nexus/shared';
import { Plus, Tag as TagIcon, Trash2 } from 'lucide-react';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '@/components/ui/ContextMenu';

export function TagList({
  tags,
  selectedTagId,
  onSelectTag,
  onCreateTag,
  onDeleteTag,
}: {
  tags: TagDTO[];
  selectedTagId: string | null;
  onSelectTag: (tagId: string) => void;
  onCreateTag: (name: string, color: string) => void;
  onDeleteTag: (tagId: string) => void;
}) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [color, setColor] = useState<string>(TAG_PALETTE[0]);

  const submit = () => {
    const clean = name.trim().replace(/^#/, '');
    if (clean) {
      onCreateTag(clean, color);
    }
    setCreating(false);
    setName('');
  };

  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between px-2.5 pb-1 pt-3">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
          Tags
        </span>
        <button
          type="button"
          aria-label="Create tag"
          onClick={() => setCreating(true)}
          className="rounded-[5px] p-1 text-[var(--muted-foreground)] hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)]"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      {creating && (
        <div className="mx-2.5 mb-1.5 space-y-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-2">
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit();
              if (e.key === 'Escape') setCreating(false);
            }}
            placeholder="Tag name…"
            className="w-full rounded-[6px] border border-[var(--border)] bg-[var(--background)] px-2 py-1 text-[12.5px] focus:border-[var(--accent)] focus:outline-none"
          />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              {TAG_PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Color ${c}`}
                  onClick={() => setColor(c)}
                  className={`h-3.5 w-3.5 rounded-full transition-transform ${
                    color === c ? 'scale-125 ring-2 ring-[var(--focus-ring)]' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={submit}
              className="text-[11.5px] font-medium text-[var(--accent)] hover:underline"
            >
              Add
            </button>
          </div>
        </div>
      )}

      {tags.length === 0 && !creating ? (
        <p className="px-2.5 py-1 text-[12px] text-[var(--muted-foreground)]">No tags yet</p>
      ) : (
        tags.map((tag) => {
          const active = selectedTagId === tag.id;
          return (
            <ContextMenu key={tag.id}>
              <ContextMenuTrigger asChild>
                <button
                  type="button"
                  onClick={() => onSelectTag(tag.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-[7px] px-2.5 py-1.5 text-[13px] transition-colors ${
                    active
                      ? 'bg-[var(--active-bg)] font-medium text-[var(--foreground)]'
                      : 'text-[var(--foreground)]/85 hover:bg-[var(--hover-bg)]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: tag.color }}
                    />
                    <span className="truncate">{tag.name}</span>
                  </span>
                  {tag.noteCount !== undefined && (
                    <span className="text-[11px] text-[var(--muted-foreground)]">
                      {tag.noteCount}
                    </span>
                  )}
                </button>
              </ContextMenuTrigger>
              <ContextMenuContent>
                <ContextMenuItem onSelect={() => onSelectTag(tag.id)}>
                  <TagIcon className="h-3.5 w-3.5" />
                  Filter by #{tag.name}
                </ContextMenuItem>
                <ContextMenuItem destructive onSelect={() => onDeleteTag(tag.id)}>
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Tag
                </ContextMenuItem>
              </ContextMenuContent>
            </ContextMenu>
          );
        })
      )}
    </div>
  );
}
