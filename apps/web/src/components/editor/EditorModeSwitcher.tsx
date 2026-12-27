import React from 'react';
import type { EditorMode } from '@nexus/shared';
import { BookOpen, Columns2, Eye, Maximize2, PenLine } from 'lucide-react';
import { Tooltip } from '@/components/ui/Tooltip';

const MODES: { id: EditorMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'edit', label: 'Markdown Edit', icon: PenLine },
  { id: 'split', label: 'Split Preview', icon: Columns2 },
  { id: 'preview', label: 'Live Preview', icon: Eye },
  { id: 'writing', label: 'Focus Writing', icon: Maximize2 },
  { id: 'reading', label: 'Reading Mode', icon: BookOpen },
];

export function EditorModeSwitcher({
  value,
  onChange,
}: {
  value: EditorMode;
  onChange: (mode: EditorMode) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Editor view mode"
      className="inline-flex items-center rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-0.5"
    >
      {MODES.map(({ id, label, icon: Icon }) => {
        const active = value === id;
        return (
          <Tooltip key={id} content={label}>
            <button
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={label}
              onClick={() => onChange(id)}
              className={`flex h-6 items-center gap-1 rounded-[6px] px-2 text-[11.5px] font-medium transition-colors ${
                active
                  ? 'bg-[var(--surface)] text-[var(--foreground)] shadow-[var(--shadow-subtle)]'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">{label.split(' ')[0]}</span>
            </button>
          </Tooltip>
        );
      })}
    </div>
  );
}
