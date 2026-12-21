import { existsSync, lstatSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, posix, relative, resolve, sep } from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  chapterFigures,
  checkChapterFigures,
  figures,
  markdownLinks,
  plates,
} from './manuscript-checks';

const root = resolve(process.cwd());

function gitFiles(...args: string[]): string[] {
  return execFileSync('git', ['ls-files', '-z', ...args], { cwd: root, encoding: 'utf8' })
    .split('\0')
    .filter(Boolean);
}

const tracked = new Set(gitFiles());
const published = new Set(tracked);
for (const file of tracked) {
  for (let dir = posix.dirname(file); dir !== '.' && !published.has(dir); dir = posix.dirname(dir))
    published.add(dir);
}
const localFiles = gitFiles('--others', '--exclude-standard', '--', 'docs');
const files = [...tracked, ...localFiles].filter(file => file.endsWith('.md'));
const broken: string[] = [];
const headingSlug = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9 -]/g, '')
    .trim()
    .replace(/\s+/g, '-');

function existsWithExactCase(path: string): boolean {
  const relativePath = relative(root, path);
  if (relativePath === '' || relativePath.startsWith('..') || relativePath.startsWith(sep))
    return false;
  let current = root;
  for (const segment of relativePath.split(sep)) {
    let entry: string | undefined;
    try {
      entry = readdirSync(current).find(candidate => candidate === segment);
    } catch {
      return false;
    }
    if (entry === undefined) return false;
    current = join(current, entry);
  }
  return true;
}

const inputs = [
  ...chapterFigures.keys(),
  ...figures.map(name => `figures/${name}.mmd`),
  ...plates.map(name => `art/${name}`),
];
for (const input of inputs) {
  const file = `docs/manuscript/${input}`;
  if (!tracked.has(file) || !existsWithExactCase(resolve(root, file)) || !lstatSync(file).isFile())
    broken.push(`Missing tracked manuscript input: ${file}`);
}

for (const file of files) {
  if (!existsSync(resolve(root, file))) {
    broken.push(`Missing Markdown file: ${file}`);
    continue;
  }
  // Supplemental local pages can use adjacent files. Public pages must work from Git alone.
  const available = (path: string): boolean =>
    !tracked.has(file) || published.has(relative(root, path).split(sep).join('/'));
  const content = readFileSync(resolve(root, file), 'utf8');
  const chapter = posix.relative('docs/manuscript', file);
  const expected = chapterFigures.get(chapter);
  if (expected) {
    try {
      checkChapterFigures(chapter, content, 'output');
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      broken.push(`docs/manuscript/${error.message}`);
    }
  }
  for (const { target, image } of markdownLinks(content)) {
    if (!target || /^https?:\/\//.test(target) || target.startsWith('mailto:')) continue;
    if (image && expected?.some(name => target === `output/figures/${name}.png`)) continue;
    let pathPart: string;
    let anchor: string;
    try {
      const [path = '', fragment = ''] = target.split('#');
      pathPart = decodeURIComponent(path.split('?')[0] ?? '');
      anchor = decodeURIComponent(fragment);
    } catch {
      broken.push(`${file}: invalid URL encoding ${target}`);
      continue;
    }
    const targetPath = pathPart ? resolve(root, file, '..', pathPart) : resolve(root, file);
    if (!available(targetPath)) {
      broken.push(`${file}: ${target} (not tracked)`);
      continue;
    }
    const candidates = [
      targetPath,
      `${targetPath}.md`,
      resolve(targetPath, 'README.md'),
      resolve(targetPath, 'index.md'),
    ];
    if (!anchor && existsWithExactCase(targetPath)) continue;
    const resolved = candidates.find(
      candidate =>
        available(candidate) && existsWithExactCase(candidate) && statSync(candidate).isFile()
    );
    if (!resolved) {
      broken.push(`${file}: ${target}`);
      continue;
    }
    if (anchor) {
      const targetContent = readFileSync(resolved, 'utf8');
      const anchors = new Set(
        [
          ...targetContent.matchAll(/\{#([A-Za-z0-9_-]+)\}/g),
          ...targetContent.matchAll(/^#{1,6}\s+(.+?)(?:\s+#+)?$/gm),
        ].flatMap(match => (match[1] ? [match[1], headingSlug(match[1])] : []))
      );
      const normalizedAnchor = anchor.replace(/-+/g, '-');
      if (![...anchors].some(candidate => candidate.replace(/-+/g, '-') === normalizedAnchor))
        broken.push(`${file}: unresolved anchor ${target}`);
    }
  }
}

if (broken.length > 0) {
  console.error(broken.join('\n'));
  process.exitCode = 1;
} else {
  console.info(`Documentation validation passed for ${files.length} markdown files.`);
}
