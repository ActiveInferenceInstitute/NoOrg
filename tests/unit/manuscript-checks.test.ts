import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkFigureLinks, checkRenderedReferences } from '../../scripts/manuscript-checks';

describe('rendered manuscript', () => {
  it('resolves image links from the HTML file even when a stale sibling exists', () => {
    const root = mkdtempSync(join(tmpdir(), 'noorg manuscript '));
    try {
      const output = join(root, 'output');
      const html = join(output, 'noorg-manuscript.html');
      const name = 'architecture.png';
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
