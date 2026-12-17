import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { sanitizeFilename } from '@/utils/format';

// Converts markdown into clean HTML and opens the browser's native Save-as-PDF print dialog.
// Using a hidden iframe keeps text crisp and selectable without adding heavy PDF libraries.
export function exportMarkdownToPdf(title, markdown) {
  const renderedHtml = renderToStaticMarkup(
    createElement(ReactMarkdown, { remarkPlugins: [remarkGfm] }, markdown)
  );

  const safeTitle = sanitizeFilename(title || 'notes');
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');

  document.body.appendChild(iframe);

  const printDoc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!printDoc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    throw new Error('Could not open the print view in this browser.');
  }

  printDoc.open();
  printDoc.write(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>${safeTitle}</title>
    <style>
      @page {
        margin: 18mm 16mm;
      }
      body {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        color: #1c1917;
        background: #ffffff;
        font-size: 11pt;
        line-height: 1.6;
        max-width: 100%;
      }
      h1, h2, h3 {
        font-family: Georgia, "Times New Roman", serif;
        color: #111827;
        break-after: avoid;
      }
      h1 {
        font-size: 20pt;
        margin: 0 0 10pt;
      }
      h2 {
        font-size: 14pt;
        margin: 18pt 0 8pt;
        padding-bottom: 4pt;
        border-bottom: 1px solid #e5e7eb;
      }
      h3 {
        font-size: 12pt;
        margin: 14pt 0 6pt;
      }
      p {
        margin: 0 0 10pt;
      }
      ul, ol {
        margin: 0 0 10pt;
        padding-left: 18pt;
      }
      li {
        margin-bottom: 4pt;
      }
      code {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 9.5pt;
        background: #f3f4f6;
        padding: 1pt 3pt;
        border-radius: 3pt;
      }
      pre {
        background: #f8fafc;
        border: 1px solid #e5e7eb;
        border-radius: 6pt;
        padding: 10pt;
        white-space: pre-wrap;
        word-break: break-word;
        break-inside: avoid;
        margin: 0 0 12pt;
      }
      pre code {
        background: transparent;
        padding: 0;
      }
      blockquote {
        border-left: 3pt solid #c84b31;
        margin: 10pt 0;
        padding-left: 10pt;
        color: #57534e;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        margin: 0 0 12pt;
        font-size: 10pt;
        break-inside: avoid;
      }
      th, td {
        border: 1px solid #d6d3d1;
        padding: 6pt 8pt;
        text-align: left;
      }
      th {
        background: #f5f5f4;
        font-weight: 600;
      }
      hr {
        border: 0;
        border-top: 1px solid #e5e7eb;
        margin: 18pt 0;
        break-after: page;
      }
      a {
        color: #c84b31;
        text-decoration: underline;
      }
    </style>
  </head>
  <body>${renderedHtml}</body>
</html>`);
  printDoc.close();

  const cleanup = () => {
    // Wait briefly before removing the iframe so the browser finishes reading its print layout
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 500);
  };

  iframe.contentWindow.addEventListener('afterprint', cleanup, { once: true });

  // Give the browser a moment to lay out the new document before triggering print
  setTimeout(() => {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
  }, 150);
}
