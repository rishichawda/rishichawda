import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esc } from '../src/render/escape.js';
import { textWidth } from '../src/render/text.js';
import { renderBanner } from '../src/render/banner.js';
import { renderAscii } from '../src/render/ascii.js';
import { renderAperture } from '../src/render/aperture.js';
import { renderTiles } from '../src/render/tiles.js';
import { renderCard } from '../src/render/card.js';
import { renderPill } from '../src/render/pill.js';

const article = {
  title: 'A synthetic article title for tests',
  summary: 'A short invented summary that exists only for this test file.',
  tags: ['alpha', 'beta'],
  date: '2026-12-10T00:00:00.000Z',
};
const counts = { essays: 40, books: 21, galleries: 10, contributions: 7209 };

function allOutputs() {
  return {
    banner: renderBanner(),
    ascii: renderAscii(),
    aperture: renderAperture(),
    tiles: renderTiles(counts),
    card: renderCard(article),
    longCard: renderCard({
      title: 'x'.repeat(500),
      summary: 'word '.repeat(100),
      tags: Array.from({ length: 50 }, (_, i) => `tag${i}`),
      date: article.date,
    }),
    pill: renderPill('Python'),
  };
}

function eachSvg(fn) {
  for (const [name, pair] of Object.entries(allOutputs())) {
    for (const mode of ['light', 'dark']) fn(`${name}.${mode}`, pair[mode]);
  }
}

// Minimal well-formedness check: balanced tags, quoted attributes, legal entities.
function checkXml(src) {
  const body = src.replace(/<!--[\s\S]*?-->/g, '');
  const stack = [];
  const tagRe = /<(\/?)([A-Za-z][\w:-]*)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>/g;
  let last = 0;
  let m;
  while ((m = tagRe.exec(body))) {
    const between = body.slice(last, m.index);
    if (between.includes('<') || between.includes('>')) throw new Error(`stray bracket near ${m.index}`);
    last = tagRe.lastIndex;
    const [, closing, name, , selfClosing] = m;
    if (closing) {
      const open = stack.pop();
      if (open !== name) throw new Error(`</${name}> closes <${open}>`);
    } else if (!selfClosing) {
      stack.push(name);
    }
  }
  const tail = body.slice(last);
  if (tail.includes('<') || tail.includes('>')) throw new Error('stray bracket at end');
  if (stack.length) throw new Error(`unclosed: ${stack.join(',')}`);
  const badAmp = body.match(/&(?!(amp|lt|gt|quot|apos|#\d+);)/);
  if (badAmp) throw new Error('bare ampersand');
  return true;
}

function viewBox(svg) {
  const [, , w, h] = svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
  return { w, h };
}

function unesc(s) {
  return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}

// Every <text> with x, font-size and a weight class: estimated right edge must be inside the viewBox.
function textBoxes(svg) {
  const re = /<text x="([\d.]+)" y="([\d.]+)" class="(\w+)"[^>]*>([^<]*)<\/text>/g;
  const sizes = Object.fromEntries(
    [...svg.matchAll(/\.(\w+)\{[^}]*font-size:(\d+)px[^}]*?(font-weight:(\d+))?[^}]*\}/g)]
      .map((m) => [m[1], { size: Number(m[2]), bold: /font-weight:7/.test(m[0]) }]),
  );
  return [...svg.matchAll(re)].map((m) => {
    const font = sizes[m[3]];
    const text = unesc(m[4]);
    const right = Number(m[1]) + textWidth(text, font.size, font.bold);
    return { cls: m[3], x: Number(m[1]), y: Number(m[2]), text, right, size: font.size };
  });
}

test(`esc escapes < > & " '`, () => {
  assert.equal(esc(`<a href="x">&'</a>`), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');
  assert.equal(esc('plain'), 'plain');
});

test('renderCard escapes a title with <script>', () => {
  const { light, dark } = renderCard({ ...article, title: '<script>alert(1)</script>' });
  for (const svg of [light, dark]) {
    assert.ok(!svg.includes('<script'));
    assert.ok(svg.includes('&lt;script&gt;'));
  }
});

test('renderCard truncates a 500-character title inside the viewBox', () => {
  for (const title of ['x'.repeat(500), 'W'.repeat(500), 'word '.repeat(100).trim()]) {
    const { light, dark } = renderCard({ ...article, title, summary: 'y '.repeat(250), tags: Array(80).fill('tagname') });
    for (const svg of [light, dark]) {
      const { w, h } = viewBox(svg);
      const boxes = textBoxes(svg);
      const titleLines = boxes.filter((b) => b.cls === 'title');
      const summaryLines = boxes.filter((b) => b.cls === 'summary');
      const tagLines = boxes.filter((b) => b.cls === 'tags');
      assert.ok(titleLines.length >= 1 && titleLines.length <= 2);
      assert.ok(summaryLines.length <= 2);
      assert.equal(tagLines.length, 1);
      assert.ok(titleLines.at(-1).text.endsWith('…'));
      for (const b of boxes) {
        assert.ok(b.right <= w - 20, `${b.cls} overflows: ${b.right} > ${w - 20}`);
        assert.ok(b.y <= h, `${b.cls} below viewBox`);
      }
    }
  }
});

test('renderCard keeps a short title on one line without ellipsis', () => {
  const boxes = textBoxes(renderCard(article).dark);
  const titleLines = boxes.filter((b) => b.cls === 'title');
  assert.equal(titleLines.length, 1);
  assert.equal(titleLines[0].text, article.title);
});

test('renderCard date prints 10 DEC for 2026-12-10T00:00:00.000Z in UTC', () => {
  const { dark } = renderCard(article);
  assert.ok(dark.includes('NEWEST ARTICLE, 10 DEC'));
  const late = renderCard({ ...article, date: '2026-12-10T23:59:00.000Z' }).dark;
  assert.ok(late.includes('NEWEST ARTICLE, 10 DEC'));
});

test('renderTiles formats 7209 as 7,209 with the four labels', () => {
  const { light, dark } = renderTiles(counts);
  for (const svg of [light, dark]) {
    assert.ok(svg.includes('>7,209<'));
    for (const label of ['essays on rishikc.com', 'books on the shelf', 'photo galleries', 'contributions on GitHub']) {
      assert.ok(svg.includes(label), label);
    }
  }
});

test('renderPill shows the language of the day, escaped and bounded', () => {
  assert.ok(renderPill('Python').dark.includes('Language of the day: Python'));
  const odd = renderPill('C<&>' + 'z'.repeat(300));
  assert.ok(odd.dark.includes('C&lt;&amp;&gt;'));
  const { w } = viewBox(odd.dark);
  assert.ok(w <= 400);
});

test('banner contains a prefers-reduced-motion rule', () => {
  const { light, dark } = renderBanner();
  for (const svg of [light, dark]) {
    assert.match(svg, /@media \(prefers-reduced-motion: reduce\)/);
    assert.match(svg, /@keyframes/);
    for (const line of ['Engineer.', 'Photographer.', 'Seeker of Adventures.']) assert.ok(svg.includes(line));
  }
});

test('aperture spins with CSS and stops under reduced motion', () => {
  const { dark } = renderAperture();
  assert.match(dark, /@keyframes/);
  assert.match(dark, /@media \(prefers-reduced-motion: reduce\)\{[^}]*animation:none/);
});

test('every output parses as well-formed XML', () => {
  eachSvg((name, svg) => {
    assert.doesNotThrow(() => checkXml(svg), name);
    assert.ok(svg.startsWith('<svg '), name);
  });
});

test('every output is an accessible, scalable svg', () => {
  eachSvg((name, svg) => {
    assert.match(svg, /^<svg [^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, name);
    assert.match(svg, /^<svg [^>]*role="img"/, name);
    assert.match(svg, /<title>[^<]+<\/title>/, name);
    const { w, h } = viewBox(svg);
    assert.match(svg, new RegExp(`^<svg [^>]*width="${w}" height="${h}"`), name);
  });
});

test('no output references an external resource', () => {
  eachSvg((name, svg) => {
    const urls = svg.match(/[a-z]+:\/\/[^"\s)]*/gi) ?? [];
    assert.deepEqual(urls, ['http://www.w3.org/2000/svg'], name);
    assert.doesNotMatch(svg, /href|@import|<image|@font-face|<script/i, name);
    for (const ref of svg.match(/url\([^)]*\)/g) ?? []) assert.match(ref, /^url\(#[\w-]+\)$/, name);
  });
});
