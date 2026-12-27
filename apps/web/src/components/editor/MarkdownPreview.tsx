import React, { useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';

const WIKI_PREFIX = '#nexus-wiki:';

/**
 * Converts [[Note Title]] or [[Note Title|Alias]] into safe internal fragment links
 * while preserving code blocks and inline code spans verbatim.
 */
function preprocessWikiLinks(markdown: string): string {
  const segments = markdown.split(/(```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]+`)/g);
  return segments
    .map((segment, index) => {
      if (index % 2 === 1) return segment;
      return segment.replace(
        /\[\[([^\]\n|]{1,200})(?:\|([^\]\n]{1,200}))?\]\]/g,
        (_, target: string, alias?: string) => {
          const cleanTarget = target.trim();
          const label = (alias ?? target).trim();
          return `[${label}](${WIKI_PREFIX}${encodeURIComponent(cleanTarget)})`;
        }
      );
    })
    .join('');
}

export function MarkdownPreview({
  content,
  onWikiLinkClick,
  knownTitles,
  className = '',
}: {
  content: string;
  onWikiLinkClick?: (targetTitle: string) => void;
  knownTitles?: Set<string>;
  className?: string;
}) {
  const transformed = useMemo(() => preprocessWikiLinks(content || ''), [content]);

  if (!content.trim()) {
    return (
      <div className={`text-[14px] italic text-[var(--muted-foreground)] ${className}`}>
        Nothing written yet.
      </div>
    );
  }

  return (
    <div className={`nexus-prose ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSanitize]}
        components={{
          a({ href, children, ...props }) {
            if (href && href.startsWith(WIKI_PREFIX)) {
              const title = decodeURIComponent(href.slice(WIKI_PREFIX.length));
              const exists = knownTitles ? knownTitles.has(title.toLowerCase()) : true;
              return (
                <button
                  type="button"
                  onClick={() => onWikiLinkClick?.(title)}
                  title={exists ? `Open "${title}"` : `Create "${title}"`}
                  className={`inline rounded-[4px] px-1 py-0.5 text-[0.95em] font-medium transition-colors ${
                    exists
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] hover:underline'
                      : 'border border-dashed border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                  }`}
                >
                  {children}
                </button>
              );
            }

            // Strictly permit safe external links only
            const isSafeExternal =
              href && (href.startsWith('https://') || href.startsWith('http://') || href.startsWith('mailto:'));
            if (!isSafeExternal) {
              return <span className="text-[var(--muted-foreground)]">{children}</span>;
            }
            return (
              <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
                {children}
              </a>
            );
          },
          img({ src, alt, ...props }) {
            const safeSrc =
              src &&
              (src.startsWith('https://') ||
                src.startsWith('http://') ||
                src.startsWith('blob:') ||
                src.startsWith('/'))
                ? src
                : undefined;
            if (!safeSrc) return null;
            return <img src={safeSrc} alt={alt ?? ''} loading="lazy" {...props} />;
          },
        }}
      >
        {transformed}
      </ReactMarkdown>
    </div>
  );
}
