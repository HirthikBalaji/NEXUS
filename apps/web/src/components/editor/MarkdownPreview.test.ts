import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MarkdownPreview } from './MarkdownPreview';

describe('Markdown XSS sanitization', () => {
  it('strips raw HTML scripts, event handlers, and javascript: links', () => {
    const malicious = [
      '# Safe Heading',
      '',
      '<script>alert("xss")</script>',
      '',
      '<img src="x" onerror="alert(1)" />',
      '',
      '[Click me](javascript:alert(1))',
      '',
      '![bad](javascript:alert(2))',
      '',
      '[Safe Link](https://example.com)',
      '',
      '[[Internal Note]]',
    ].join('\n');

    const html = renderToStaticMarkup(
      React.createElement(MarkdownPreview, { content: malicious })
    );

    expect(html).toContain('Safe Heading');
    expect(html).toContain('https://example.com');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('onerror');
    expect(html).not.toContain('javascript:');
  });
});
