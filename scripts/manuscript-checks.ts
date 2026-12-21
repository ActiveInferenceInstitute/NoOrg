import { throws } from 'node:assert/strict';
import {
  copyFileSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Keep the native chapter order and the required diagrams independent of the links we find.
export const chapterFigures = new Map<string, readonly string[]>([
  ['00_abstract.md', []],
  ['01_introduction.md', []],
  ['02_system_model.md', []],
  ['03_architecture.md', ['architecture']],
  ['04_execution_semantics.md', ['lifecycle']],
  ['05_evaluation.md', []],
  ['06_reproducibility.md', []],
  ['07_scope_and_related_work.md', []],
  ['08_appendix_contracts.md', []],
  ['09_claims_and_evidence.md', []],
  ['98_glossary.md', []],
  ['99_references.md', []],
]);
export const linkedFigures = [...chapterFigures.values()].flat();
export const figures = [...new Set(linkedFigures), 'provider', 'persistence', 'verification'];
export const plates = ['cover.png', 'graphical-abstract.png'];
export const publishedImages = [...plates, ...linkedFigures.map(name => `${name}.png`)];

export function activeMarkdown(markdown: string): string {
  return markdown.replace(/```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`]*`|<!--[\s\S]*?(?:-->|$)/g, ' ');
}

export function markdownLinks(markdown: string) {
  const text = activeMarkdown(markdown);
  // A code-formatted label can disappear while its destination is still a real link.
  const links =
    /!?\[[^\]]*\]\(([^)\s]+)(?:\s+[^)]*)?\)(?:\{#fig:([\w:-]+)\})?|^ {0,3}\[[^\]\n]+\]:[ \t]*(\S+)/gm;
  return [...text.matchAll(links)].map(match => ({
    image: match[0].startsWith('!'),
    target: (match[1] ?? match[3]!).replace(/^<|>$/g, ''),
    figure: match[2],
  }));
}

export function checkChapterFigures(chapter: string, text: string, base: 'output' | '..'): void {
  const expected = chapterFigures.get(chapter) ?? [];
  const images = markdownLinks(text).filter(
    link => link.image && /^(?:output|\.\.)\/figures\//.test(link.target)
  );
  for (const [index, name] of expected.entries()) {
    const target = `${base}/figures/${name}.png`;
    const image = images[index];
    if (image?.target !== target) throw new Error(`${chapter}: missing image link ${target}`);
    if (image.figure !== name) throw new Error(`${chapter}: expected {#fig:${name}} on ${target}`);
  }
  const extra = images[expected.length];
  if (extra) throw new Error(`${chapter}: unexpected image link ${extra.target}`);
}

export function checkRenderedReferences(text: string, format: 'HTML' | 'PDF'): void {
  if (/\{\{|\[\?|(?:¿|\{#)(?:fig|tbl|eq|sec):/.test(text)) {
    throw new Error(`Rendered ${format} contains unresolved tokens or references`);
  }
}

// Browsers resolve src against the published document, not Pandoc's resource path.
export function checkFigureLinks(
  htmlFile: string,
  html: string,
  expected: readonly string[] = publishedImages
): void {
  if (expected.length === 0) throw new Error('No manuscript figures declared');
  const base = pathToFileURL(htmlFile);
  // Pandoc emits the opening plates in order, then one labelled figure per chapter image.
  const active = html.replace(
    /<!--[\s\S]*?(?:-->|$)|<(script|style|template|textarea|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
    ''
  );
  if (/<base\b/i.test(active)) throw new Error('Unexpected base in rendered manuscript HTML');
  let id: string | undefined;
  let index = 0;
  for (const [tag] of active.matchAll(/<\/?(?:figure|img)\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    if (!/^<img\b/i.test(tag)) {
      id = /\sid\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
      continue;
    }
    const src = /\ssrc\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
    const name = expected[index++];
    if (!name) throw new Error(`Unexpected rendered HTML image: ${src ?? tag}`);
    const expectedId = plates.includes(name) ? undefined : `fig:${basename(name, '.png')}`;
    const figure = resolve(dirname(htmlFile), 'figures', name);
    const asset = lstatSync(figure, { throwIfNoEntry: false });
    if (
      id !== expectedId ||
      !src ||
      new URL(src, base).href !== pathToFileURL(figure).href ||
      !asset?.isFile() ||
      asset.size === 0
    ) {
      throw new Error(`Rendered HTML does not resolve figure: ${name}`);
    }
  }
  if (index < expected.length)
    throw new Error(`Rendered HTML does not resolve figure: ${expected[index]}`);
}

// Exercise the real HTML and Mermaid output without disturbing the published files.
export function checkFigureRemovals(htmlFile: string): void {
  const root = mkdtempSync(resolve(tmpdir(), 'noorg-manuscript-'));
  try {
    const copy = resolve(root, 'output', basename(htmlFile));
    const directory = resolve(dirname(copy), 'figures');
    mkdirSync(directory, { recursive: true });
    mkdirSync(resolve(root, 'figures'));
    copyFileSync(htmlFile, copy);
    for (const name of publishedImages)
      copyFileSync(resolve(dirname(htmlFile), 'figures', name), resolve(directory, name));
    const check = () => checkFigureLinks(copy, readFileSync(copy, 'utf8'));
    check();
    for (const name of publishedImages) {
      const image = resolve(directory, name);
      const sibling = resolve(root, 'figures', name);
      renameSync(image, sibling);
      throws(check, { message: `Rendered HTML does not resolve figure: ${name}` });
      renameSync(sibling, image);
      check();
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
