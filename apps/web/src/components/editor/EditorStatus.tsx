import React from 'react';
import { AlertCircle, Check, Cloud, CloudOff, Loader2 } from 'lucide-react';
import type { SaveState } from '@/stores/workspaceStore';
import { Tooltip } from '@/components/ui/Tooltip';

export function EditorStatus({
  saveState,
  lastSavedAt,
  isOnline,
  pendingCount = 0,
}: {
  saveState: SaveState;
  lastSavedAt: number | null;
  isOnline: boolean;
  pendingCount?: number;
}) {
  const formattedTime = lastSavedAt
    ? new Date(lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';

  if (!isOnline || saveState === 'offline') {
    return (
      <Tooltip content={`Saved locally in browser${pendingCount ? ` (${pendingCount} queued)` : ''}`}>
        <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--muted)] px-2 py-0.5 text-[11.5px] font-medium text-[var(--warning)]">
          <CloudOff className="h-3.5 w-3.5" />
          <span>Offline{pendingCount > 0 ? ` (${pendingCount})` : ''}</span>
        </span>
      </Tooltip>
    );
  }

  if (saveState === 'saving') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[var(--muted-foreground)]">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        <span>Saving…</span>
      </span>
    );
  }

  if (saveState === 'error' || saveState === 'conflict') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--destructive)]">
        <AlertCircle className="h-3.5 w-3.5" />
        <span>{saveState === 'conflict' ? 'Sync conflict' : 'Save failed'}</span>
      </span>
    );
  }

  return (
    <Tooltip content={formattedTime ? `All changes saved at ${formattedTime}` : 'All changes saved'}>
      <span className="inline-flex items-center gap-1 text-[11.5px] text-[var(--muted-foreground)]">
        <Cloud className="h-3.5 w-3.5 text-[var(--success)]" />
        <Check className="h-3 w-3 -ml-1 text-[var(--success)]" />
        <span className="hidden sm:inline">Saved</span>
      </span>
    </Tooltip>
  );
}
