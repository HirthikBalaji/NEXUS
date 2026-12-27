import { describe, expect, it } from 'vitest';
import {
  computeExcerpt,
  computeNoteStats,
  extractWikiLinks,
  noteCreateSchema,
} from '../../packages/shared/src/index.js';

describe('@nexus/shared markdown & schema helpers', () => {
  it('extracts unique wiki links while ignoring fenced and inline code', () => {
    const md = [
      '# Architecture',
      'See [[System Design]] and [[system design|alias]] and [[API Spec]].',
      'Inline code `[[Ignored Inline]]` should not match.',
      '```md',
      '[[Ignored Fence]]',
      '```',
    ].join('\n');

    const links = extractWikiLinks(md);
    expect(links).toHaveLength(2);
    expect(links.map((l) => l.targetTitle)).toEqual(['System Design', 'API Spec']);
  });

  it('computes clean excerpt and stats', () => {
    const md = '# Hello World\n\nThis is **bold** and [[Linked Note|my link]].';
    expect(computeExcerpt(md)).toBe('Hello World This is bold and my link.');
    const stats = computeNoteStats(md);
    expect(stats.words).toBe(8);
    expect(stats.readingTimeMinutes).toBe(1);
  });

  it('validates noteCreateSchema', () => {
    const parsed = noteCreateSchema.parse({
      workspaceId: 'ws-1',
      title: '  My Note  ',
      content: 'Body',
    });
    expect(parsed.title).toBe('My Note');
  });
});
