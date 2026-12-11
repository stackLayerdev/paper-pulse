'use client';

import * as React from 'react';
import { marked } from 'marked';

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

export function MarkdownRenderer({ content, className }: MarkdownRendererProps) {
  const html = React.useMemo(() => {
    const raw = marked.parse(content, { async: false, gfm: true, breaks: true }) as string;
    // Strip any script/iframe tags and add safe link attributes
    return raw
      .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
      .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
      .replace(
        /<a\s+href=/gi,
        '<a target="_blank" rel="noopener noreferrer" href='
      );
  }, [content]);

  return (
    <div
      className={`prose-paper text-sm ${className || ''}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
