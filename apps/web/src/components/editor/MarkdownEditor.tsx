import React, { useEffect, useImperativeHandle, useRef } from 'react';
import { EditorState, Compartment } from '@codemirror/state';
import {
  EditorView,
  keymap,
  placeholder as cmPlaceholder,
  drawSelection,
  highlightSpecialChars,
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { languages } from '@codemirror/language-data';
import {
  HighlightStyle,
  syntaxHighlighting,
  bracketMatching,
} from '@codemirror/language';
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search';
import {
  autocompletion,
  type CompletionContext,
  type CompletionResult,
} from '@codemirror/autocomplete';
import { tags } from '@lezer/highlight';

const nexusHighlightStyle = HighlightStyle.define([
  { tag: tags.heading1, fontSize: '1.42em', fontWeight: '650', color: 'var(--foreground)' },
  { tag: tags.heading2, fontSize: '1.22em', fontWeight: '620', color: 'var(--foreground)' },
  { tag: tags.heading3, fontSize: '1.08em', fontWeight: '600', color: 'var(--foreground)' },
  { tag: tags.heading, fontWeight: '600', color: 'var(--foreground)' },
  { tag: tags.strong, fontWeight: '650', color: 'var(--foreground)' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.strikethrough, textDecoration: 'line-through', color: 'var(--muted-foreground)' },
  { tag: tags.quote, color: 'var(--muted-foreground)', fontStyle: 'italic' },
  { tag: tags.link, color: 'var(--accent)', textDecoration: 'underline' },
  { tag: tags.url, color: 'var(--accent)' },
  {
    tag: tags.monospace,
    fontFamily: 'var(--font-mono)',
    fontSize: '0.9em',
    backgroundColor: 'var(--code-bg)',
    borderRadius: '4px',
  },
  { tag: tags.processingInstruction, color: 'var(--muted-foreground)' },
  { tag: tags.meta, color: 'var(--muted-foreground)' },
  { tag: tags.keyword, color: 'var(--accent)' },
  { tag: tags.string, color: 'var(--success)' },
  { tag: tags.comment, color: 'var(--muted-foreground)' },
]);

export interface MarkdownEditorHandle {
  wrapSelection: (before: string, after?: string, fallbackText?: string) => void;
  toggleLinePrefix: (prefix: string) => void;
  insertText: (text: string) => void;
  focus: () => void;
}

interface MarkdownEditorProps {
  noteId: string;
  value: string;
  onChange: (value: string) => void;
  readOnly?: boolean;
  noteTitles?: string[];
  placeholder?: string;
}

export const MarkdownEditor = React.forwardRef<MarkdownEditorHandle, MarkdownEditorProps>(
  ({ noteId, value, onChange, readOnly = false, noteTitles = [], placeholder }, ref) => {
    const hostRef = useRef<HTMLDivElement>(null);
    const viewRef = useRef<EditorView | null>(null);
    const onChangeRef = useRef(onChange);
    const titlesRef = useRef(noteTitles);
    const readOnlyCompartmentRef = useRef(new Compartment());
    const syncingExternalRef = useRef(false);

    onChangeRef.current = onChange;
    titlesRef.current = noteTitles;

    useImperativeHandle(ref, () => ({
      wrapSelection(before: string, after = before, fallbackText = 'text') {
        const view = viewRef.current;
        if (!view || readOnly) return;
        const { from, to } = view.state.selection.main;
        const selected = view.state.sliceDoc(from, to) || fallbackText;
        const insert = `${before}${selected}${after}`;
        view.dispatch({
          changes: { from, to, insert },
          selection: {
            anchor: from + before.length,
            head: from + before.length + selected.length,
          },
        });
        view.focus();
      },
      toggleLinePrefix(prefix: string) {
        const view = viewRef.current;
        if (!view || readOnly) return;
        const { from } = view.state.selection.main;
        const line = view.state.doc.lineAt(from);
        const already = line.text.startsWith(prefix);
        view.dispatch({
          changes: already
            ? { from: line.from, to: line.from + prefix.length, insert: '' }
            : { from: line.from, to: line.from, insert: prefix },
        });
        view.focus();
      },
      insertText(text: string) {
        const view = viewRef.current;
        if (!view || readOnly) return;
        const { from, to } = view.state.selection.main;
        view.dispatch({
          changes: { from, to, insert: text },
          selection: { anchor: from + text.length },
        });
        view.focus();
      },
      focus() {
        viewRef.current?.focus();
      },
    }));

    useEffect(() => {
      if (!hostRef.current) return;

      const wikiCompletionSource = (context: CompletionContext): CompletionResult | null => {
        const match = context.matchBefore(/\[\[[^\]\n]*$/);
        if (!match) return null;
        const query = match.text.slice(2).toLowerCase();
        const options = titlesRef.current
          .filter((t) => t.toLowerCase().includes(query))
          .slice(0, 12)
          .map((title) => ({
            label: title,
            apply: `[[${title}]]`,
            type: 'text',
          }));
        if (options.length === 0) return null;
        return {
          from: match.from,
          options,
          filter: false,
        };
      };

      const startState = EditorState.create({
        doc: value,
        extensions: [
          highlightSpecialChars(),
          history(),
          drawSelection(),
          bracketMatching(),
          highlightSelectionMatches(),
          EditorView.lineWrapping,
          cmPlaceholder(placeholder ?? 'Begin writing in Markdown… Type [[ to link notes.'),
          markdown({ base: markdownLanguage, codeLanguages: languages }),
          syntaxHighlighting(nexusHighlightStyle),
          autocompletion({
            override: [wikiCompletionSource],
          }),
          readOnlyCompartmentRef.current.of([
            EditorState.readOnly.of(readOnly),
            EditorView.editable.of(!readOnly),
          ]),
          keymap.of([indentWithTab, ...defaultKeymap, ...historyKeymap, ...searchKeymap]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged && !syncingExternalRef.current) {
              onChangeRef.current(update.state.doc.toString());
            }
          }),
          EditorView.theme({
            '&': {
              fontSize: '16px',
            },
            '.cm-gutters': {
              display: 'none',
            },
            '.cm-tooltip.cm-tooltip-autocomplete': {
              backgroundColor: 'var(--popover)',
              border: '1px solid var(--border)',
              borderRadius: '8px',
              boxShadow: 'var(--shadow-popover)',
              color: 'var(--foreground)',
              overflow: 'hidden',
            },
            '.cm-tooltip-autocomplete ul li[aria-selected]': {
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--foreground)',
            },
          }),
        ],
      });

      const view = new EditorView({
        state: startState,
        parent: hostRef.current,
      });

      viewRef.current = view;

      return () => {
        view.destroy();
        viewRef.current = null;
      };
      // Reinitialize cleanly when switching notes
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [noteId]);

    // Sync external value changes (e.g. version restore, sync conflict resolution)
    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      const currentDoc = view.state.doc.toString();
      if (value !== currentDoc) {
        syncingExternalRef.current = true;
        try {
          view.dispatch({
            changes: { from: 0, to: currentDoc.length, insert: value },
          });
        } finally {
          syncingExternalRef.current = false;
        }
      }
    }, [value]);

    // Update readOnly dynamically
    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      view.dispatch({
        effects: readOnlyCompartmentRef.current.reconfigure([
          EditorState.readOnly.of(readOnly),
          EditorView.editable.of(!readOnly),
        ]),
      });
    }, [readOnly]);

    return <div ref={hostRef} className="h-full w-full min-h-[320px]" />;
  }
);
MarkdownEditor.displayName = 'MarkdownEditor';
