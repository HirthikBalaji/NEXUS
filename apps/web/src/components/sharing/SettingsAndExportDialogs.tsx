import React, { useState } from 'react';
import type { NoteDTO, NoteShareDTO, SharePermission, ThemePreference } from '@nexus/shared';

const EMPTY_SHARES: NoteShareDTO[] = [];
import { Copy, Download, Globe, Lock, Monitor, Moon, Sun, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { toast } from '@/components/ui/Toast';
import { exportSingleNoteMarkdown, exportWorkspaceBundle } from '@/lib/export';
import { useUIStore } from '@/stores/uiStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';

export function SettingsModal() {
  const { settingsOpen, setSettingsOpen, themePreference, setThemePreference } = useUIStore();
  const { workspaces, activeWorkspaceId, renameWorkspace, pendingSyncCount, isOnline, syncNow } =
    useWorkspaceStore();
  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId);
  const [wsName, setWsName] = useState(activeWs?.name ?? '');
  const [savingWs, setSavingWs] = useState(false);

  React.useEffect(() => {
    if (settingsOpen && activeWs) {
      setWsName(activeWs.name);
    }
  }, [settingsOpen, activeWs]);

  const themeChoices: { id: ThemePreference; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'system', label: 'System', icon: Monitor },
  ];

  return (
    <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
      <DialogContent
        title="Settings"
        description="Customize appearance, workspace details, and keyboard shortcuts."
        maxWidth="max-w-md"
      >
        <div className="space-y-5 pt-1">
          <div>
            <div className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
              Appearance
            </div>
            <div className="grid grid-cols-3 gap-2">
              {themeChoices.map(({ id, label, icon: Icon }) => {
                const active = themePreference === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setThemePreference(id)}
                    className={`flex flex-col items-center gap-1.5 rounded-[9px] border py-2.5 text-[12.5px] font-medium transition-colors ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--foreground)] hover:bg-[var(--hover-bg)]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {activeWs && (
            <div>
              <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                Workspace Name
              </label>
              <div className="flex items-center gap-2">
                <input
                  value={wsName}
                  onChange={(e) => setWsName(e.target.value)}
                  className="flex-1 rounded-[8px] border border-[var(--border)] bg-[var(--background)] px-3 py-1.5 text-[13px] focus:border-[var(--accent)] focus:outline-none"
                />
                <Button
                  variant="primary"
                  size="sm"
                  disabled={savingWs}
                  onClick={async () => {
                    if (!wsName.trim()) return;
                    setSavingWs(true);
                    try {
                      await renameWorkspace(activeWs.id, wsName.trim());
                      toast({ title: 'Workspace renamed', tone: 'success' });
                    } catch (err) {
                      toast({
                        title: 'Failed to rename workspace',
                        description: err instanceof Error ? err.message : undefined,
                        tone: 'error',
                      });
                    } finally {
                      setSavingWs(false);
                    }
                  }}
                >
                  Save
                </Button>
              </div>
            </div>
          )}

          <div>
            <div className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
              Sync & Offline Storage
            </div>
            <div className="flex items-center justify-between rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 py-2.5 text-[12.5px]">
              <div>
                <div className="font-medium">
                  {isOnline ? 'Connected to Cloud' : 'Offline Mode (IndexedDB)'}
                </div>
                <div className="text-[11.5px] text-[var(--muted-foreground)]">
                  {pendingSyncCount === 0
                    ? 'All local edits synchronized'
                    : `${pendingSyncCount} pending change(s) queued`}
                </div>
              </div>
              <Button
                variant="outline"
                size="xs"
                disabled={!isOnline}
                onClick={() => {
                  void syncNow().then(() => {
                    toast({ title: 'Workspace synchronized', tone: 'success' });
                  });
                }}
              >
                Sync now
              </Button>
            </div>
          </div>

          <div>
            <div className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
              Keyboard Shortcuts
            </div>
            <div className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-3 text-[12.5px] space-y-1.5">
              <div className="flex justify-between">
                <span>Command Palette</span>
                <kbd className="font-mono text-[11.5px] text-[var(--muted-foreground)]">⌘K / Ctrl+K</kbd>
              </div>
              <div className="flex justify-between">
                <span>Toggle Sidebar</span>
                <kbd className="font-mono text-[11.5px] text-[var(--muted-foreground)]">⌘\ / Ctrl+\</kbd>
              </div>
              <div className="flex justify-between">
                <span>Toggle Inspector</span>
                <kbd className="font-mono text-[11.5px] text-[var(--muted-foreground)]">⌘I / Ctrl+I</kbd>
              </div>
              <div className="flex justify-between">
                <span>Open Settings</span>
                <kbd className="font-mono text-[11.5px] text-[var(--muted-foreground)]">⌘, / Ctrl+,</kbd>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ExportDialog({ activeNote }: { activeNote: NoteDTO | null }) {
  const { exportDialogOpen, setExportDialogOpen } = useUIStore();
  const { workspaces, activeWorkspaceId, folders, notes, tags } = useWorkspaceStore();
  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId);

  return (
    <Dialog open={exportDialogOpen} onOpenChange={setExportDialogOpen}>
      <DialogContent
        title="Export Your Data"
        description="Your notes belong to you. Export standard Markdown or a full portable workspace bundle."
        maxWidth="max-w-md"
      >
        <div className="space-y-3 pt-1">
          {activeNote && (
            <Button
              variant="outline"
              size="md"
              className="w-full justify-between"
              onClick={() => {
                exportSingleNoteMarkdown(activeNote, tags);
                toast({ title: 'Markdown file exported', tone: 'success' });
              }}
            >
              <span>Export current note (.md)</span>
              <Download className="h-4 w-4" />
            </Button>
          )}

          {activeWs && (
            <Button
              variant="primary"
              size="md"
              className="w-full justify-between"
              onClick={() => {
                exportWorkspaceBundle({ workspace: activeWs, folders, notes, tags });
                toast({ title: 'Workspace bundle exported', tone: 'success' });
              }}
            >
              <span>Export entire workspace (.json)</span>
              <Download className="h-4 w-4" />
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ShareDialog({ note }: { note: NoteDTO | null }) {
  const { shareDialogOpen, setShareDialogOpen } = useUIStore();
  const shares = useWorkspaceStore((s) =>
    note ? s.sharesByNote[note.id] ?? EMPTY_SHARES : EMPTY_SHARES
  );
  const loadNoteShares = useWorkspaceStore((s) => s.loadNoteShares);
  const createNoteShare = useWorkspaceStore((s) => s.createNoteShare);
  const revokeNoteShare = useWorkspaceStore((s) => s.revokeNoteShare);

  const [permission, setPermission] = useState<SharePermission>('read');
  const [expiryHours, setExpiryHours] = useState<string>('never');
  const [createdUrl, setCreatedUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  React.useEffect(() => {
    if (shareDialogOpen && note) {
      void loadNoteShares(note.id);
    }
  }, [shareDialogOpen, note?.id, loadNoteShares]);

  const handleCreate = async () => {
    if (!note) return;
    setSubmitting(true);
    try {
      const hrs = expiryHours === 'never' ? null : Number(expiryHours);
      const res = await createNoteShare(note.id, permission, hrs);
      if (res?.url) {
        setCreatedUrl(res.url);
        toast({ title: 'Share link created', tone: 'success' });
      }
    } catch (err) {
      toast({
        title: 'Unable to create share link',
        description: err instanceof Error ? err.message : undefined,
        tone: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={shareDialogOpen}
      onOpenChange={(open) => {
        setShareDialogOpen(open);
        if (!open) setCreatedUrl(null);
      }}
    >
      <DialogContent
        title={note ? `Share "${note.title || 'Untitled'}"` : 'Share Note'}
        description="Generate an unguessable link to share only this note without exposing your workspace."
        maxWidth="max-w-md"
      >
        <div className="space-y-4 pt-1">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11.5px] font-medium text-[var(--muted-foreground)]">
                Permission
              </label>
              <select
                value={permission}
                onChange={(e) => setPermission(e.target.value as SharePermission)}
                className="w-full rounded-[8px] border border-[var(--border)] bg-[var(--background)] px-2.5 py-1.5 text-[13px]"
              >
                <option value="read">Read-only</option>
                <option value="edit">Can edit</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11.5px] font-medium text-[var(--muted-foreground)]">
                Expiration
              </label>
              <select
                value={expiryHours}
                onChange={(e) => setExpiryHours(e.target.value)}
                className="w-full rounded-[8px] border border-[var(--border)] bg-[var(--background)] px-2.5 py-1.5 text-[13px]"
              >
                <option value="never">Never expires</option>
                <option value="24">24 hours</option>
                <option value="168">7 days</option>
                <option value="720">30 days</option>
              </select>
            </div>
          </div>

          <Button
            variant="primary"
            size="md"
            className="w-full justify-center"
            disabled={submitting}
            onClick={handleCreate}
          >
            {permission === 'read' ? <Lock className="h-3.5 w-3.5" /> : <Globe className="h-3.5 w-3.5" />}
            Create Share Link
          </Button>

          {createdUrl && (
            <div className="rounded-[9px] border border-[var(--accent)]/40 bg-[var(--accent-soft)] p-2.5">
              <div className="text-[11.5px] font-medium text-[var(--accent)]">
                Copy now — this link token is shown only once:
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  readOnly
                  value={createdUrl}
                  className="min-w-0 flex-1 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2 py-1 font-mono text-[11.5px]"
                />
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => {
                    navigator.clipboard.writeText(createdUrl);
                    toast({ title: 'Link copied to clipboard', tone: 'success' });
                  }}
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}

          {shares.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                Active & Past Links
              </div>
              {shares.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-[8px] border border-[var(--border-subtle)] px-2.5 py-2 text-[12px]"
                >
                  <div>
                    <span className="font-medium capitalize">{s.permission}</span>
                    <span className="ml-2 text-[var(--muted-foreground)]">
                      {s.revokedAt
                        ? 'Revoked'
                        : s.expiresAt
                        ? `Expires ${new Date(s.expiresAt).toLocaleDateString()}`
                        : 'No expiry'}
                    </span>
                  </div>
                  {!s.revokedAt && note && (
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => {
                        void revokeNoteShare(note.id, s.id).then(() => {
                          toast({ title: 'Share link revoked' });
                        });
                      }}
                      aria-label="Revoke share link"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[var(--destructive)]" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
