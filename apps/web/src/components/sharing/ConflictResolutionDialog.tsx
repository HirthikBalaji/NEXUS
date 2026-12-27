import React, { useState } from 'react';
import { AlertTriangle, Copy, DownloadCloud, UploadCloud } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { toast } from '@/components/ui/Toast';
import { useWorkspaceStore } from '@/stores/workspaceStore';

export function ConflictResolutionDialog() {
  const {
    activeConflict,
    resolveConflictKeepLocal,
    resolveConflictUseServer,
    resolveConflictKeepBoth,
  } = useWorkspaceStore();
  const [busy, setBusy] = useState(false);

  if (!activeConflict) return null;

  const handle = async (fn: () => Promise<void>, label: string) => {
    setBusy(true);
    try {
      await fn();
      toast({ title: label, tone: 'success' });
    } catch (err) {
      toast({
        title: 'Failed to resolve conflict',
        description: err instanceof Error ? err.message : undefined,
        tone: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={Boolean(activeConflict)} onOpenChange={() => {}}>
      <DialogContent
        title="Sync Conflict Detected"
        description="This note was edited both offline and on the server. Choose how to resolve without losing data."
        showClose={false}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-[8px] bg-[var(--muted)] px-3 py-2 text-[12.5px] text-[var(--warning)]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Your local version (edited {new Date(activeConflict.localNote.updatedAt).toLocaleTimeString()}) conflicts with server revision v{activeConflict.serverNote.revision}.
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-[9px] border border-[var(--border)] bg-[var(--surface-secondary)] p-3">
              <div className="mb-1.5 flex items-center justify-between text-[12px] font-semibold">
                <span>Your Local Version</span>
                <span className="text-[11px] text-[var(--muted-foreground)]">
                  {activeConflict.localNote.title}
                </span>
              </div>
              <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-[6px] bg-[var(--surface)] p-2 font-mono text-[11.5px] nexus-scroll">
                {activeConflict.localNote.content || '(Empty)'}
              </pre>
            </div>

            <div className="rounded-[9px] border border-[var(--border)] bg-[var(--surface-secondary)] p-3">
              <div className="mb-1.5 flex items-center justify-between text-[12px] font-semibold">
                <span>Server Version (v{activeConflict.serverNote.revision})</span>
                <span className="text-[11px] text-[var(--muted-foreground)]">
                  {activeConflict.serverNote.title}
                </span>
              </div>
              <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-[6px] bg-[var(--surface)] p-2 font-mono text-[11.5px] nexus-scroll">
                {activeConflict.serverNote.content || '(Empty)'}
              </pre>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => handle(resolveConflictUseServer, 'Loaded server version')}
            >
              <DownloadCloud className="h-3.5 w-3.5" />
              Use Server Version
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => handle(resolveConflictKeepBoth, 'Saved offline edits as a separate copy')}
            >
              <Copy className="h-3.5 w-3.5" />
              Keep Both (Save Copy)
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={busy}
              onClick={() => handle(resolveConflictKeepLocal, 'Kept your local version')}
            >
              <UploadCloud className="h-3.5 w-3.5" />
              Keep My Version
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
