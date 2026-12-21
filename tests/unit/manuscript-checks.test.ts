import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  checkChapterFigures,
  checkFigureLinks,
  checkFigureRemovals,
  checkRenderedReferences,
  linkedFigures,
  plates,
  publishedImages,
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
    const hidden = source.replace(/^!.*$/m, '<!-- $& -->');
    const relabelled = hydrated.replace(`{#fig:${figure}}`, '{#fig:other}');
    expect(() => checkChapterFigures(chapter, hidden, 'output')).toThrow(target);
    expect(() => checkChapterFigures(chapter, relabelled, '..')).toThrow(`{#fig:${figure}}`);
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
      const id = `fig:${name.slice(0, -4)}`;
      const rebased = `<figure id="${id}"><img src="manuscript/../figures/${name}"></figure>`;
      const broken = rebased.replace('manuscript/', '');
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
      writeFileSync(join(output, 'figures', name), '');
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

  it('checks every active image in its published position and figure', () => {
    const root = mkdtempSync(join(tmpdir(), 'noorg-images-'));
    try {
      const page = join(root, 'noorg-manuscript.html');
      const html = [
        ...plates.map(name => `<p><img src="figures/${name}"></p>`),
        ...linkedFigures.map(
          name => `<figure id="fig:${name}"><img src="manuscript/../figures/${name}.png"></figure>`
        ),
      ].join('\n');
      const check = (body: string) => checkFigureLinks(page, body);
      const extra = '<img src="../figures/architecture.png">';
      mkdirSync(join(root, 'figures'));
      for (const name of publishedImages) writeFileSync(join(root, 'figures', name), 'current');
      writeFileSync(page, html);
      expect(() => checkFigureRemovals(page)).not.toThrow();
      expect(() => check(html)).not.toThrow();
      const swapped = html.replace(/(architecture|lifecycle)\.png/g, (_, name: string) =>
        name === 'architecture' ? 'lifecycle.png' : 'architecture.png'
      );
      expect(() => check(swapped)).toThrow('architecture.png');
      expect(() => check(html.replace('fig:architecture', 'fig:lifecycle'))).toThrow(
        'architecture.png'
      );
      expect(() => check(html + extra)).toThrow('architecture.png');
      expect(() => check('<head><base href="../"></head>' + html)).toThrow('base');
      expect(() => check(html + `<!--${extra}-->`)).not.toThrow();
      for (const image of html.matchAll(/<img src="[^"]*\/([^/"]+)">/g)) {
        expect(() => check(html.replace(image[0], '<!-- $& -->'))).toThrow(image[1]);
      }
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
