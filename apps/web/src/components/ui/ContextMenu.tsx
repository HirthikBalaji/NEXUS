import React from 'react';
import * as ContextMenuPrimitive from '@radix-ui/react-context-menu';

export const ContextMenu = ContextMenuPrimitive.Root;
export const ContextMenuTrigger = ContextMenuPrimitive.Trigger;

export function ContextMenuContent({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <ContextMenuPrimitive.Portal>
      <ContextMenuPrimitive.Content
        className={`z-50 min-w-[180px] rounded-[10px] border border-[var(--border)] bg-[var(--popover)] p-1 text-[var(--foreground)] shadow-[var(--shadow-popover)] backdrop-blur-xl focus:outline-none ${className}`}
      >
        {children}
      </ContextMenuPrimitive.Content>
    </ContextMenuPrimitive.Portal>
  );
}

export function ContextMenuItem({
  children,
  className = '',
  destructive = false,
  ...props
}: ContextMenuPrimitive.ContextMenuItemProps & { destructive?: boolean }) {
  return (
    <ContextMenuPrimitive.Item
      className={`flex cursor-pointer select-none items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-[12.5px] outline-none transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-40 ${
        destructive
          ? 'text-[var(--destructive)] focus:bg-[var(--destructive-soft)]'
          : 'text-[var(--foreground)] focus:bg-[var(--hover-bg)]'
      } ${className}`}
      {...props}
    >
      {children}
    </ContextMenuPrimitive.Item>
  );
}

export function ContextMenuSeparator() {
  return <ContextMenuPrimitive.Separator className="my-1 h-px bg-[var(--border-subtle)]" />;
}
