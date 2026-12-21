import { throws } from 'node:assert/strict';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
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
export const linkedFigures = [...new Set([...chapterFigures.values()].flat())];

export function markdownLinks(markdown: string): { image: boolean; target: string }[] {
  const text = markdown.replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g, '').replace(/`[^`]*`/g, '');
  // A code-formatted label can disappear while its destination is still a real link.
  const links = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+[^)]*)?\)|^ {0,3}\[[^\]\n]+\]:[ \t]*(\S+)/gm;
  return [...text.matchAll(links)].map(match => ({
    image: match[0].startsWith('!'),
    target: (match[1] ?? match[2]!).replace(/^<|>$/g, ''),
  }));
}

export function checkChapterFigures(chapter: string, text: string, base: 'output' | '..'): void {
  const images = new Set(
    markdownLinks(text)
      .filter(link => link.image)
      .map(link => link.target)
  );
  for (const name of chapterFigures.get(chapter) ?? []) {
    const target = `${base}/figures/${name}.png`;
    if (!images.delete(target)) throw new Error(`${chapter}: missing image link ${target}`);
  }
  for (const target of images)
    if (target.startsWith('output/figures/') || target.startsWith('../figures/'))
      throw new Error(`${chapter}: unexpected image link ${target}`);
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
  expected: readonly string[]
): void {
  if (expected.length === 0) throw new Error('No manuscript figures declared');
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

// Exercise the real HTML and Mermaid output without disturbing the published files.
export function checkFigureRemovals(htmlFile: string): void {
  const root = mkdtempSync(resolve(tmpdir(), 'noorg-manuscript-'));
  try {
    const copy = resolve(root, 'output', basename(htmlFile));
    const directory = resolve(dirname(copy), 'figures');
    mkdirSync(directory, { recursive: true });
    mkdirSync(resolve(root, 'figures'));
    copyFileSync(htmlFile, copy);
    const names = linkedFigures.map(name => `${name}.png`);
    for (const name of names)
      copyFileSync(resolve(dirname(htmlFile), 'figures', name), resolve(directory, name));
    const check = () => checkFigureLinks(copy, readFileSync(copy, 'utf8'), names);
    check();
    for (const name of names) {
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
