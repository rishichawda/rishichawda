import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esc } from '../src/render/escape.js';
import { textWidth } from '../src/render/text.js';
import { renderBanner } from '../src/render/banner.js';
import { renderMasthead } from '../src/render/masthead.js';
import { renderListRow, renderShippedRow } from '../src/render/rows.js';
import { renderAsk, renderPoke } from '../src/render/panels.js';
import { TILES, renderTile } from '../src/render/tiles.js';
import { renderCard } from '../src/render/card.js';
import { renderPill } from '../src/render/pill.js';

const article = {
  title: 'A synthetic article title for tests',
  summary: 'A short invented summary that exists only for this test file.',
  tags: ['alpha', 'beta'],
  date: '2026-12-10T00:00:00.000Z',
};
const pokeProps = { before: 'This README has been poked', count: 12, after: 'times.', button: { label: 'Poke it', color: '#3A3F47' } };
const askProps = {
  title: 'Ask me anything',
  text: 'A short invented paragraph that exists only for this test file. '.repeat(3),
  chips: ['One', 'Two words', 'Three words here'],
  button: { label: 'Open my contact page', color: '#2F8F57' },
};
const counts = { essays: 40, books: 21, galleries: 10, contributions: 7209 };

function allOutputs() {
  return {
    banner: renderBanner(),
    masthead: renderMasthead(),
    listRow: renderListRow({ title: 'A linked title', meta: 'note, 15 Nov' }),
    longListRow: renderListRow({ title: 'x'.repeat(400), meta: 'article, 31 Oct' }),
    shippedRow: renderShippedRow({ name: 'repo-name', description: 'A short description.', meta: 'pushed 18 Dec' }),
    longShippedRow: renderShippedRow({ name: 'repo-name', description: 'word '.repeat(200), meta: 'pushed 18 Dec' }),
    poke: renderPoke(pokeProps),
    ask: renderAsk(askProps),
    ...Object.fromEntries(TILES.map(([key]) => [`tile-${key}`, renderTile(counts, key)])),
    card: renderCard(article),
    longCard: renderCard({
      title: 'x'.repeat(500),
      summary: 'word '.repeat(100),
      tags: Array.from({ length: 50 }, (_, i) => `tag${i}`),
      date: article.date,
    }),
    pill: renderPill('Python', 'Today is {label}'),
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

test('renderTile formats 7209 as 7,209 and carries its own label', () => {
  for (const [key, label] of TILES) {
    const { light, dark } = renderTile(counts, key);
    for (const svg of [light, dark]) {
      assert.ok(svg.includes(label), label);
      assert.equal(svg.includes('>7,209<'), key === 'contributions');
    }
  }
});

test('the tiles tile the column exactly: widths add up, each carries the gap to its right and below', () => {
  const size = (svg) => ({ w: +/ width="(\d+)"/.exec(svg)[1], h: +/ height="(\d+)"/.exec(svg)[1] });
  for (const width of [838, 560, 340]) {
    const sizes = TILES.map(([key]) => size(renderTile(counts, key, width).dark));
    const cols = width < 700 ? 2 : 4;
    const rowWidth = sizes.slice(0, cols).reduce((sum, s) => sum + s.w, 0);
    assert.equal(rowWidth, width, `first row at ${width}`);
    assert.equal(sizes.reduce((sum, s, i) => sum + (i % cols === 0 ? s.h : 0), 0), cols === 2 ? 77 * 2 + 10 : 77);
  }
});

test('renderPill puts the label into its template, escaped and bounded', () => {
  assert.ok(renderPill('Python', 'Today is {label}').dark.includes('Today is Python'));
  const odd = renderPill('C<&>' + 'z'.repeat(300), 'Today is {label}');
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

test('masthead puts the ASCII name on the left and a spinning aperture on the right', () => {
  const { dark, light } = renderMasthead();
  for (const svg of [dark, light]) {
    assert.match(svg, /^<svg [^>]*width="838" height="96"/);
    assert.equal((svg.match(/<text /g) ?? []).length, 5, 'five lines of art');
    assert.match(svg, /<svg x="750" y="4" width="88" height="88" viewBox="0 0 88 88">/);
    assert.equal((svg.match(/<polygon /g) ?? []).length, 6, 'six blades');
    assert.match(svg, /@keyframes spin/);
    assert.match(svg, /@media \(prefers-reduced-motion: reduce\)\{\.spin\{animation:none\}\}/);
  }
});

test('list rows draw a hairline, the title on the left and the note on the right', () => {
  const { dark } = renderListRow({ title: 'A <linked> title', meta: 'note, 15 Nov' });
  assert.match(dark, /^<svg [^>]*width="838" height="38"/);
  assert.match(dark, /<rect width="838" height="1" fill="#2B2F36"\/>/);
  assert.ok(dark.includes('A &lt;linked&gt; title'));
  assert.match(dark, /<text x="838" y="25" class="m r">note, 15 Nov<\/text>/);
});

test('a long list title is cut with an ellipsis before it reaches the note', () => {
  for (const mode of ['light', 'dark']) {
    const svg = renderListRow({ title: 'x'.repeat(400), meta: 'article, 31 Oct' })[mode];
    const [, title] = /<text x="0" y="25">([^<]*)<\/text>/.exec(svg);
    assert.ok(title.endsWith('…'));
    assert.ok(textWidth(title, 15) <= 838 - textWidth('article, 31 Oct', 15) - 16);
  }
});

test('shipped rows keep the name bold and the description muted, and leave a 6px gap below', () => {
  const { dark } = renderShippedRow({ name: 'repo-name', description: 'A short description.', meta: 'pushed 18 Dec' });
  assert.match(dark, /^<svg [^>]*width="838" height="44"/);
  assert.match(dark, /<tspan class="b">repo-name<\/tspan><tspan class="m" xml:space="preserve"> A short description\.<\/tspan>/);
  const bare = renderShippedRow({ name: 'repo-name', description: '', meta: 'pushed 18 Dec' }).dark;
  assert.doesNotMatch(bare, /class="m" xml:space/);
});

test('a long shipped description is cut inside the row, a long name stays bold', () => {
  const svg = renderShippedRow({ name: 'repo-name', description: 'word '.repeat(200), meta: 'pushed 18 Dec' }).dark;
  assert.match(svg, /…<\/tspan>/);
  const cut = renderShippedRow({ name: 'n'.repeat(300), description: 'd', meta: 'pushed 18 Dec' }).dark;
  assert.match(cut, /<tspan class="b">n+…<\/tspan><\/text>/);
});

test('the poke card shows the count in green next to the button, as one image', () => {
  const { dark, light } = renderPoke(pokeProps);
  assert.match(dark, /^<svg [^>]*width="838" height="69"/);
  assert.match(dark, /This README has been poked <tspan class="n">12<\/tspan> times\./);
  assert.match(dark, /\.n\{font-size:22px;font-weight:700;fill:#4ADE80\}/);
  assert.match(light, /\.n\{font-size:22px;font-weight:700;fill:#15803D\}/);
  assert.match(dark, /fill="#3A3F47"/);
  assert.match(dark, />Poke it<\/text>/);
});

test('the ask card wraps its text, lists the chips and ends with the button', () => {
  const { dark } = renderAsk(askProps);
  assert.match(dark, /^<svg [^>]*width="838" height="\d+"/);
  assert.ok(dark.includes('>Ask me anything<'));
  for (const chip of askProps.chips) assert.ok(dark.includes(`>${chip}<`), chip);
  assert.match(dark, /fill="#2F8F57"/);
  assert.match(dark, />Open my contact page<\/text>/);
  const lines = dark.match(/class="p"/g) ?? [];
  assert.ok(lines.length >= 2 && lines.length <= 4);
  const hostile = renderAsk({ ...askProps, title: '<script>', chips: ['<b>&'] }).dark;
  assert.ok(!hostile.includes('<script>'));
  assert.ok(hostile.includes('&lt;script&gt;') && hostile.includes('&lt;b&gt;&amp;'));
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
