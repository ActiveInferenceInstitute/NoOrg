import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const checker = resolve(__dirname, '../../scripts/check-install-hooks.mjs');

test('the committed dependency lock passes review', () => {
  const result = spawnSync(process.execPath, [checker], { encoding: 'utf8' });
  expect(result.stderr).toBe('');
  expect(result.status).toBe(0);
});

test.each([
  ['node_modules/new-package', { version: '1.0.0' }],
  ['node_modules/new-package', {}],
  ['node_modules/esbuild', { version: '0.28.2' }],
  ['node_modules/esbuild', {}],
] as const)('an unreviewed hook at %s with metadata %j fails before install', (path, metadata) => {
  const root = mkdtempSync(join(tmpdir(), 'noorg-install-'));
  try {
    mkdirSync(join(root, 'scripts'));
    const script = join(root, 'scripts/check-install-hooks.mjs');
    copyFileSync(checker, script);
    const packages = { [path]: { ...metadata, hasInstallScript: true } };
    writeFileSync(join(root, 'package-lock.json'), JSON.stringify({ packages }));
    const result = spawnSync(process.execPath, [script], { encoding: 'utf8' });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Review these dependency install hooks');
    expect(result.stderr).toContain(path);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
