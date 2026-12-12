// Review both runtime and optional dependency hooks before installing the lock.
import { error } from 'node:console';
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { URL } from 'node:url';

const reviewed = {
  'node_modules/@parcel/watcher': '2.6.0',
  'node_modules/esbuild': '0.28.1',
  'node_modules/fsevents': '2.3.3',
  'node_modules/puppeteer': '25.16.0',
};

const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));
const unexpected = Object.entries(lock.packages)
  .filter(
    ([path, entry]) =>
      path &&
      entry.hasInstallScript &&
      (!Object.hasOwn(reviewed, path) || reviewed[path] !== entry.version)
  )
  .map(([path, entry]) => `${path}@${entry.version ?? 'missing version'}`);

if (unexpected.length) {
  error('Review these dependency install hooks before updating the lock:');
  for (const name of unexpected) error(`  ${name}`);
  process.exitCode = 1;
}
