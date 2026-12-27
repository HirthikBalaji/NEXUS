export interface WikiLinkTarget {
  raw: string;
  targetTitle: string;
  alias?: string;
}

/**
 * Extracts unique [[Wiki Link]] target titles from Markdown content,
 * ignoring fenced code blocks and inline code spans.
 */
export function extractWikiLinks(markdown: string): WikiLinkTarget[] {
  if (!markdown) return [];

  // Strip fenced code blocks (``` or ~~~) and inline code (`...`)
  const stripped = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/~~~[\s\S]*?~~~/g, ' ')
    .replace(/`[^`\n]+`/g, ' ');

  const seen = new Set<string>();
  const results: WikiLinkTarget[] = [];
  const regex = /\[\[([^\]\n|]{1,200})(?:\|([^\]\n]{1,200}))?\]\]/g;

  for (const match of stripped.matchAll(regex)) {
    const raw = match[0];
    const targetTitle = (match[1] ?? '').trim();
    const alias = match[2]?.trim();
    if (!targetTitle) continue;

    const dedupeKey = targetTitle.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    results.push({ raw, targetTitle, alias });
  }

  return results;
}

/**
 * Generates a plain-text excerpt from Markdown content for note list summaries.
 */
export function computeExcerpt(markdown: string, maxLength = 150): string {
  if (!markdown) return '';
  const plain = markdown
    .replace(/^---[\s\S]*?---\s*/m, '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target: string, alias?: string) => alias || target)
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_~`>#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (plain.length <= maxLength) return plain;
  return `${plain.slice(0, maxLength - 1).trimEnd()}…`;
}

export interface NoteStats {
  words: number;
  characters: number;
  readingTimeMinutes: number;
}

/**
 * Computes word count, character count, and estimated reading time (~200 wpm).
 */
export function computeNoteStats(markdown: string): NoteStats {
  const characters = markdown.length;
  const plain = markdown
    .replace(/^---[\s\S]*?---\s*/m, '')
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target: string, alias?: string) => alias || target)
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^[#>*\-\s]+/gm, ' ')
    .replace(/[*_`~]/g, ' ')
    .trim();

  if (!plain) {
    return { words: 0, characters, readingTimeMinutes: 0 };
  }
  const words = plain.split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
  const readingTimeMinutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / 200));
  return { words, characters, readingTimeMinutes };
}
