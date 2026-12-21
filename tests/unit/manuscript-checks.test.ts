import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  checkChapterFigures,
  checkFigureLinks,
  checkRenderedReferences,
} from '../../scripts/manuscript-checks';

describe('rendered manuscript', () => {
  it.each([
    ['03_architecture.md', 'architecture'],
    ['04_execution_semantics.md', 'lifecycle'],
  ] as const)('requires the authored and hydrated image in %s', (chapter, figure) => {
    const source = readFileSync(join('docs/manuscript', chapter), 'utf8');
    const target = `output/figures/${figure}.png`;
    const hydrated = source.replaceAll('output/figures/', '../figures/');
    expect(() => checkChapterFigures(chapter, source, 'output')).not.toThrow();
    expect(() => checkChapterFigures(chapter, hydrated, '..')).not.toThrow();
    expect(() => checkChapterFigures(chapter, source, '..')).toThrow(`../figures/${figure}.png`);
    expect(() =>
      checkChapterFigures(chapter, source.replace(target, 'other.png'), 'output')
    ).toThrow(target);
    expect(() => checkChapterFigures(chapter, `\`![diagram](${target})\``, 'output')).toThrow(
      target
    );
  });

  it.each(['architecture.png', 'lifecycle.png'])('resolves %s relative to the HTML', name => {
    const root = mkdtempSync(join(tmpdir(), 'noorg manuscript '));
    try {
      const output = join(root, 'output');
      const html = join(output, 'noorg-manuscript.html');
      const rebased = `<img src="manuscript/../figures/${name}">`;
      const broken = `<img src="../figures/${name}">`;
      mkdirSync(join(output, 'figures'), { recursive: true });
      mkdirSync(join(root, 'figures'));
      writeFileSync(join(root, 'figures', name), 'old');
      const check = () => checkFigureLinks(html, readFileSync(html, 'utf8'), [name]);
      writeFileSync(html, rebased);
      expect(check).toThrow(name);
      writeFileSync(join(output, 'figures', name), 'current');
      expect(check).not.toThrow();
      rmSync(join(output, 'figures', name));
      expect(check).toThrow(name);
      writeFileSync(join(output, 'figures', name), 'current');
      expect(check).not.toThrow();
      writeFileSync(html, broken);
      expect(check).toThrow(name);
      writeFileSync(html, '<p>No image.</p>');
      expect(check).toThrow(name);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('rejects an unresolved citation and a detached table caption', () => {
    expect(() => checkRenderedReferences('¿tbl:properties?', 'HTML')).toThrow('HTML');
    expect(() => checkRenderedReferences('{#tbl:properties}', 'PDF')).toThrow('PDF');
    expect(() => checkRenderedReferences('<table id="tbl:properties">', 'HTML')).not.toThrow();
  });
});
