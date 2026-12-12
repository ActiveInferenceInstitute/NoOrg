import { statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function checkRenderedReferences(text: string, format: 'HTML' | 'PDF'): void {
  if (/\{\{|\[\?|(?:¿|\{#)(?:fig|tbl|eq|sec):/.test(text)) {
    throw new Error(`Rendered ${format} contains unresolved tokens or references`);
  }
}

// Browsers resolve src against the published document, not Pandoc's resource path.
export function checkFigureLinks(
  htmlFile: string,
  html: string,
  expected: readonly string[]
): void {
  const base = pathToFileURL(htmlFile);
  const sources = new Set(
    [...html.matchAll(/<img\b[^>]*?\ssrc=["']([^"']+)["']/gi)].map(
      match => new URL(match[1]!, base).href
    )
  );
  for (const name of expected) {
    const figure = resolve(dirname(htmlFile), 'figures', name);
    if (
      !sources.has(pathToFileURL(figure).href) ||
      !statSync(figure, { throwIfNoEntry: false })?.isFile()
    ) {
      throw new Error(`Rendered HTML does not resolve figure: ${name}`);
    }
  }
}
