import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from './Button';
import { Dialog, DialogContent } from './Dialog';

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-[11px] border border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--muted-foreground)]">
        {icon}
      </div>
      <h3 className="text-[14.5px] font-semibold text-[var(--foreground)]">{title}</h3>
      <p className="mt-1 max-w-[300px] text-[12.5px] leading-relaxed text-[var(--muted-foreground)]">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-[11px] bg-[var(--destructive-soft)] text-[var(--destructive)]">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h3 className="text-[14.5px] font-semibold text-[var(--foreground)]">{title}</h3>
      <p className="mt-1 max-w-[320px] text-[12.5px] leading-relaxed text-[var(--muted-foreground)]">
        {message}
      </p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function NoteListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-2 p-2.5">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface)] p-3 animate-pulse"
        >
          <div className="h-3.5 w-2/3 rounded bg-[var(--muted)]" />
          <div className="mt-2 h-2.5 w-full rounded bg-[var(--muted)] opacity-70" />
          <div className="mt-1.5 h-2.5 w-1/3 rounded bg-[var(--muted)] opacity-50" />
        </div>
      ))}
    </div>
  );
}

export function ConfirmationDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = false,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={title} description={description} maxWidth="max-w-sm">
        <div className="mt-4 flex items-center justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'primary'}
            onClick={() => {
              onConfirm();
              onOpenChange(false);
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
