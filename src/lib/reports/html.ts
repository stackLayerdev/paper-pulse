function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderMarkdownToStandaloneHtml(title: string, markdown: string): string {
  const lines = markdown.split('\n');
  const bodyParts: string[] = [];

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('### ')) {
      bodyParts.push(`<h3>${escapeHtml(line.slice(4))}</h3>`);
    } else if (line.startsWith('## ')) {
      bodyParts.push(`<h2>${escapeHtml(line.slice(3))}</h2>`);
    } else if (line.startsWith('# ')) {
      bodyParts.push(`<h1>${escapeHtml(line.slice(2))}</h1>`);
    } else if (line.startsWith('- ')) {
      bodyParts.push(`<p>&bull; ${escapeHtml(line.slice(2))}</p>`);
    } else if (line === '---') {
      bodyParts.push('<hr />');
    } else {
      const linked = escapeHtml(line).replace(
        /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g,
        '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>',
      );
      bodyParts.push(`<p>${linked}</p>`);
    }
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: Georgia, serif; max-width: 780px; margin: 40px auto; padding: 0 20px; line-height: 1.7; color: #11141A; }
    h1, h2, h3 { font-family: system-ui, -apple-system, sans-serif; letter-spacing: -0.02em; }
    a { color: #4C5BF0; }
    hr { border: none; border-top: 1px solid #DDE1EB; margin: 24px 0; }
  </style>
</head>
<body>
${bodyParts.join('\n')}
</body>
</html>`;
}
