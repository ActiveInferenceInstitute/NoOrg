import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chapterFigures, linkedFigures, markdownLinks } from '../../scripts/manuscript-checks';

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
    for (const [chapter, names] of chapterFigures) {
      const images = names.map(name => `![diagram](output/figures/${name}.png)`);
      write(`${manuscript}/${chapter}`, images.join('\n'));
      for (const name of names) write(`${manuscript}/figures/${name}.mmd`, 'graph TD');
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

    git('rm', '--cached', `${manuscript}/figures/architecture.mmd`);
    write(`${manuscript}/README.md`, `![](${figure})\n[notes]: ../Notes%20page.md#missing`);
    write(`${manuscript}/04_execution_semantics.md`, `![wrong chapter](${figure})`);
    const result = check();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`${manuscript}/README.md: ${figure}`);
    expect(result.stderr).toContain('unresolved anchor ../Notes%20page.md#missing');
    expect(result.stderr).toContain(`${manuscript}/figures/architecture.mmd`);
    expect(result.stderr).toContain(`${manuscript}/04_execution_semantics.md: ${figure}`);
    expect(result.stderr).toContain('output/figures/lifecycle.png');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
