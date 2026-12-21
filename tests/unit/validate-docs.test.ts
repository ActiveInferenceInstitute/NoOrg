import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  chapterFigures,
  figures,
  linkedFigures,
  markdownLinks,
  plates,
} from '../../scripts/manuscript-checks';

it('keeps the public index and diagram sources reachable from the guides', () => {
  const links = (file: string) =>
    markdownLinks(readFileSync(file, 'utf8')).map(link => link.target);
  expect(links('README.md')).toContain('docs/README.md');
  const manuscript = links('docs/manuscript/README.md');
  for (const name of linkedFigures) expect(manuscript).toContain(`figures/${name}.mmd`);
});

it('checks guide links against Git even when local and generated files exist', () => {
  const root = mkdtempSync(join(tmpdir(), 'noorg-docs-'));
  const options = { cwd: root, env: { PATH: process.env.PATH, TMPDIR: root } };
  const git = (...args: string[]) => execFileSync('git', args, options);
  const write = (file: string, text: string) => writeFileSync(join(root, file), text);
  const script = resolve('scripts/validate-docs.ts');
  const check = () =>
    spawnSync(process.execPath, ['--import', require.resolve('tsx'), script], {
      ...options,
      encoding: 'utf8',
    });
  const manuscript = 'docs/manuscript';
  const figure = 'output/figures/architecture.png';
  try {
    git('init', '--quiet');
    mkdirSync(join(root, manuscript, 'figures'), { recursive: true });
    write('.gitignore', 'docs/manuscript/output/\n');
    write('README.md', '[`guide`](docs/README.md#intro) [sources](docs/manuscript/figures/)');
    write('docs/README.md', '# Intro');
    const guide = `\`![example](${figure})\`\n[notes]: ../Notes%20page.md`;
    write('docs/Notes page.md', '# Notes');
    write(`${manuscript}/README.md`, guide);
    mkdirSync(join(root, manuscript, 'art'));
    for (const plate of plates) write(`${manuscript}/art/${plate}`, 'plate');
    for (const name of figures) write(`${manuscript}/figures/${name}.mmd`, 'graph TD');
    for (const [chapter, names] of chapterFigures) {
      const images = names.map(name => `![diagram](output/figures/${name}.png){#fig:${name}}`);
      write(`${manuscript}/${chapter}`, images.join('\n'));
    }
    git('add', '.');
    expect(check().status).toBe(0);

    mkdirSync(join(root, manuscript, 'output/figures'), { recursive: true });
    write(`${manuscript}/${figure}`, 'generated');
    git('rm', '--cached', 'docs/README.md');
    const missing = check();
    expect(missing.status).toBe(1);
    expect(missing.stderr).toContain('README.md: docs/README.md#intro');
    git('add', 'docs/README.md');
    expect(check().status).toBe(0);

    const withheld = ['figures/architecture.mmd', 'figures/provider.mmd', 'art/cover.png'];
    git('rm', '--cached', ...withheld.map(file => `${manuscript}/${file}`));
    write(`${manuscript}/03_architecture.md`, `<!-- ![diagram](${figure}){#fig:architecture} -->`);
    write(`${manuscript}/README.md`, `![](${figure})\n[notes]: ../Notes%20page.md#missing`);
    write(`${manuscript}/04_execution_semantics.md`, `![wrong chapter](${figure})`);
    const result = check();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`${manuscript}/README.md: ${figure}`);
    expect(result.stderr).toContain('unresolved anchor ../Notes%20page.md#missing');
    for (const file of withheld) expect(result.stderr).toContain(`${manuscript}/${file}`);
    expect(result.stderr).toContain(`03_architecture.md: missing image link ${figure}`);
    expect(result.stderr).toContain(`${manuscript}/04_execution_semantics.md: ${figure}`);
    expect(result.stderr).toContain('output/figures/lifecycle.png');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
