import React from 'react';
import {
  Bold,
  CheckSquare,
  Code,
  Heading2,
  Italic,
  Link2,
  List,
  Quote,
  Table,
  Braces,
} from 'lucide-react';
import type { MarkdownEditorHandle } from './MarkdownEditor';
import { Tooltip } from '@/components/ui/Tooltip';

export function EditorToolbar({
  editorRef,
  disabled = false,
}: {
  editorRef: React.RefObject<MarkdownEditorHandle | null>;
  disabled?: boolean;
}) {
  if (disabled) return null;

  const actions = [
    {
      label: 'Heading',
      icon: Heading2,
      onClick: () => editorRef.current?.toggleLinePrefix('## '),
    },
    {
      label: 'Bold',
      icon: Bold,
      onClick: () => editorRef.current?.wrapSelection('**', '**', 'bold'),
    },
    {
      label: 'Italic',
      icon: Italic,
      onClick: () => editorRef.current?.wrapSelection('*', '*', 'italic'),
    },
    {
      label: 'Inline Code',
      icon: Code,
      onClick: () => editorRef.current?.wrapSelection('`', '`', 'code'),
    },
    {
      label: 'Bullet List',
      icon: List,
      onClick: () => editorRef.current?.toggleLinePrefix('- '),
    },
    {
      label: 'Checklist',
      icon: CheckSquare,
      onClick: () => editorRef.current?.toggleLinePrefix('- [ ] '),
    },
    {
      label: 'Quote',
      icon: Quote,
      onClick: () => editorRef.current?.toggleLinePrefix('> '),
    },
    {
      label: 'Wiki Link [[...]]',
      icon: Braces,
      onClick: () => editorRef.current?.wrapSelection('[[', ']]', 'Note Title'),
    },
    {
      label: 'External Link',
      icon: Link2,
      onClick: () => editorRef.current?.wrapSelection('[', '](https://)', 'link text'),
    },
    {
      label: 'Insert Table',
      icon: Table,
      onClick: () =>
        editorRef.current?.insertText(
          '\n| Column 1 | Column 2 |\n| --- | --- |\n| Item | Value |\n'
        ),
    },
  ];

  return (
    <div className="flex flex-wrap items-center gap-0.5 border-b border-[var(--border-subtle)] pb-2 mb-4">
      {actions.map(({ label, icon: Icon, onClick }) => (
        <Tooltip key={label} content={label}>
          <button
            type="button"
            onClick={onClick}
            aria-label={label}
            className="flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--muted-foreground)] transition-colors hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)]"
          >
            <Icon className="h-3.5 w-3.5" />
          </button>
        </Tooltip>
      ))}
    </div>
  );
}
