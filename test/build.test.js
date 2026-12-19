import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from '../src/build.js';
import { renderLinkPill } from '../src/render/linkpill.js';
import { replaceBlock } from '../src/markers.js';
import { LANGUAGES, loadSnippet, pickLanguage } from '../src/language.js';
import { applyDrop } from '../src/connect4.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const fixture = (name) => readFileSync(join(here, 'fixtures', name), 'utf8');
const config = JSON.parse(readFileSync(join(root, 'data', 'config.json'), 'utf8'));
const AUTO_BLOCKS = ['banner', 'masthead', 'tiles', 'language', 'writing', 'shipped', 'quote', 'refreshed', 'static', 'links',
  'ask', 'heading-writing', 'heading-shipped', 'heading-snake', 'heading-quote', 'connect4', 'poke', 'snake'];
const COPY = JSON.parse(readFileSync(join(root, 'data', 'readme.json'), 'utf8'));
// The committed README with every block this build fills emptied, so the tests
// do not depend on whatever data the README was last built from.
const template = AUTO_BLOCKS.reduce(
  (text, name) => replaceBlock(text, name, ''),
  readFileSync(join(root, 'README.md'), 'utf8'),
);

const FEED = fixture('feed.xml');
const INDEX = fixture('index.json');
const REPOS = fixture('repos.json');
const NOW = new Date('2026-12-18T06:00:00Z');
// Synthetic contribution pages in GitHub's markup. The calendar page has 53 weeks
// of cells ending on the Saturday before NOW, level (index % 5); a year page has
// only its heading. The account is "created" in 2025, so two year pages are read.
const cell = (date, level) => `<td tabindex="0" data-ix="0" data-date="${date}" id="c-${date}" data-level="${level}" role="gridcell" class="ContributionCalendar-day"></td>`;
const CALENDAR_PAGE = (() => {
  const last = Date.parse('2026-12-12T00:00:00Z');
  const days = Array.from({ length: 52 * 7 + 7 }, (_, i) => new Date(last - (52 * 7 + 6 - i) * 86_400_000).toISOString().slice(0, 10));
  return `<h2 id="js-contribution-activity-description">1,992 contributions in the last year</h2>`
    + `<table><tbody><tr>${days.map((d, i) => cell(d, i % 5)).join('')}</tr></tbody></table>`;
})();
const YEAR_TOTALS = { 2025: 531, 2026: 3000 };
const yearPage = (year) => `<h2 id="js-contribution-activity-description">${YEAR_TOTALS[year].toLocaleString('en-US')} contributions in ${year}</h2>`;
// A new game, written out here and not read from data/state.json: the workflows commit a new state
// after every poke and move, and the tests must pass for whatever state is committed.
const STATE = {
  pokes: 0,
  lastPoke: {},
  board: Array.from({ length: 6 }, () => Array(7).fill(null)),
  turn: 'red',
  lastMover: null,
  moves: 0,
  games: 0,
  recent: [],
};

// A fake fetch that serves the synthetic fixtures. `overrides` maps a key
// (feed, index, repos, contributions) to a body string or to a status number.
function fakeFetch(overrides = {}) {
  const calls = [];
  const fn = async (url) => {
    calls.push(url);
    const respond = (key, body, type) => {
      const value = key in overrides ? overrides[key] : body;
      if (typeof value === 'number') return new Response('', { status: value });
      return new Response(value, { status: 200, headers: { 'content-type': type } });
    };
    if (url === config.feedUrl) return respond('feed', FEED, 'application/rss+xml');
    if (url === config.indexUrl) return respond('index', INDEX, 'application/json');
    if (url === 'https://api.github.com/users/rishichawda') {
      return respond('contributions', JSON.stringify({ created_at: '2025-06-01T00:00:00Z' }), 'application/json');
    }
    if (url.startsWith('https://api.github.com/users/') && url.includes('/repos')) return respond('repos', REPOS, 'application/json');
    if (url === 'https://github.com/users/rishichawda/contributions') return respond('contributions', CALENDAR_PAGE, 'text/html');
    const year = /^https:\/\/github\.com\/users\/rishichawda\/contributions\?from=(\d{4})-01-01&to=\d{4}-12-31$/.exec(url)?.[1];
    if (year) return respond('contributions', yearPage(year), 'text/html');
    throw new Error('unexpected url in test');
  };
  fn.calls = calls;
  return fn;
}

function block(text, name) {
  const start = `<!-- auto:${name}:start -->`;
  const end = `<!-- auto:${name}:end -->`;
  const a = text.indexOf(start);
  const b = text.indexOf(end);
  assert.ok(a !== -1 && b > a, `block ${name} present`);
  return text.slice(a + start.length, b);
}

const run = (overrides = {}, extra = {}) =>
  build({ fetch: fakeFetch(overrides), now: NOW, readme: template, state: STATE, ...extra });

test('fills every auto block', async () => {
  const out = await run();
  assert.equal(out.changed, true);
  for (const name of AUTO_BLOCKS) {
    assert.notEqual(block(out.readme, name).trim(), '', `${name} filled`);
  }
  assert.match(block(out.readme, 'writing'), /Newest pattern &amp; its &quot;quoted&quot; name/);
  assert.match(block(out.readme, 'writing'), /href="https:\/\/rishikc\.com\/patterns\/newest-pattern\/#gh-dark-mode-only"/);
  assert.match(block(out.readme, 'writing'), /href="https:\/\/rishikc\.com\/patterns\/newest-pattern\/#gh-light-mode-only"/);
  assert.match(block(out.readme, 'writing'), /Cdata title &amp; more/);
  assert.match(block(out.readme, 'writing'), /article, 1 Dec/);
  assert.match(block(out.readme, 'writing'), /note, 29 Nov/);
  assert.match(block(out.readme, 'writing'), /article, 2 Nov/);
  assert.match(block(out.readme, 'shipped'), /href="https:\/\/github\.com\/rishichawda\/octo-user#gh-dark-mode-only"/);
  assert.match(block(out.readme, 'shipped'), /pushed 17 Dec/);
  assert.match(block(out.readme, 'quote'), /Synthetic quote/);
  const language = pickLanguage(NOW);
  assert.match(block(out.readme, 'language'), new RegExp('```' + language.fence + '\\n'));
  assert.ok(block(out.readme, 'language').includes(loadSnippet(language.id).trimEnd()));
  assert.match(out.assets['tile-contributions.dark.svg'], /3,531/);
  for (const name of ['banner', 'masthead', 'tile-essays', 'tile-books', 'tile-galleries', 'tile-contributions', 'card', 'language', 'link-website', 'ask', 'label-auto', 'label-quote', 'writing-1', 'shipped-1', 'poke', 'snake', 'connect4-edge', 'connect4-col-1', 'connect4-col-7', 'connect4-text']) {
    for (const theme of ['light', 'dark']) {
      const key = `${name}.${theme}.svg`;
      assert.ok(out.assets[key]?.startsWith('<svg'), `${key} produced`);
      assert.ok(out.readme.includes(`assets/${key}`), `${key} referenced by the README`);
    }
  }
});

test('every language entry has a fence', () => {
  assert.ok(LANGUAGES.every((l) => typeof l.fence === 'string' && /^[a-z]+$/.test(l.fence)));
  assert.equal(LANGUAGES.find((l) => l.id === 'chef').fence, 'ruby');
  assert.equal(LANGUAGES.find((l) => l.id === 'arm64').fence, 'asm');
});

test('keeps the previous output when the feed fetch fails', async () => {
  const first = await run();
  const fetchDown = fakeFetch({ feed: 503 });
  const second = await build({ fetch: fetchDown, now: NOW, readme: first.readme });
  assert.equal(block(second.readme, 'writing'), block(first.readme, 'writing'));
  assert.equal(second.assets['card.light.svg'], undefined);
  assert.equal(second.assets['card.dark.svg'], undefined);
  assert.equal(second.readme, first.readme);
  assert.equal(second.changed, false);

  const fetchThrows = fakeFetch();
  const throwing = async (url, init) => {
    if (url === config.feedUrl) throw new Error('network down');
    return fetchThrows(url, init);
  };
  const third = await build({ fetch: throwing, now: NOW, readme: first.readme });
  assert.equal(third.readme, first.readme);
  assert.equal(third.changed, false);
});

test('a garbage feed or index body changes nothing', async () => {
  const first = await run();
  const second = await build({
    fetch: fakeFetch({ feed: 'not xml at all', index: '{not json' }),
    now: NOW,
    readme: first.readme,
  });
  assert.equal(second.readme, first.readme);
  assert.equal(second.changed, false);
  assert.equal(second.assets['tile-essays.dark.svg'], undefined);
});

test('changed is false when nothing differs', async () => {
  const first = await run();
  const later = new Date('2026-12-18T21:30:00Z');
  const second = await build({ fetch: fakeFetch(), now: later, readme: first.readme, state: STATE });
  assert.equal(second.changed, false);
  assert.equal(second.readme, first.readme);
  assert.deepEqual(second.assets, first.assets);
});

test('per-section atomicity: contributions failure leaves tiles unchanged while writing still updates', async () => {
  const first = await run();
  const newerFeed = FEED.replace('Older essay about gardens', 'Renamed synthetic essay');
  const second = await build({
    fetch: fakeFetch({ feed: newerFeed, contributions: 502 }),
    now: NOW,
    readme: first.readme,
  });
  assert.equal(block(second.readme, 'tiles'), block(first.readme, 'tiles'));
  assert.equal(second.assets['tile-essays.dark.svg'], undefined);
  assert.match(block(second.readme, 'writing'), /Renamed synthetic essay/);
  assert.equal(second.changed, true);
});

test('last refreshed uses UTC', async () => {
  // 23:30 UTC on 18 Dec is already 19 Dec in UTC+14 and 18 Dec in UTC-10.
  const now = new Date('2026-12-18T23:30:00Z');
  const out = await build({ fetch: fakeFetch(), now, readme: template });
  assert.match(block(out.readme, 'refreshed'), /Last refreshed: 18 Dec 2026, 23:30 UTC\./);
  assert.doesNotMatch(block(out.readme, 'refreshed'), /19 Dec/);

  const script = [
    "import { build } from './src/build.js';",
    "const now = new Date('2026-12-18T23:30:00Z');",
    'if (now.getDate() === now.getUTCDate()) throw new Error("TZ had no effect");',
    "const res = await build({ fetch: async () => { throw new Error('offline'); }, now, readme: process.argv[1] });",
    'console.log(JSON.stringify(res.readme));',
  ].join('\n');
  const stdout = execFileSync(process.execPath, ['--input-type=module', '-e', script, template], {
    cwd: root,
    env: { ...process.env, TZ: 'Pacific/Kiritimati' },
    encoding: 'utf8',
  });
  const readme = JSON.parse(stdout);
  assert.match(block(readme, 'refreshed'), /Last refreshed: 18 Dec 2026, 23:30 UTC\./);
});

test('output contains no text from outside the synthetic fixtures', async () => {
  const out = await run();
  const language = pickLanguage(NOW);
  const allowed = [FEED, INDEX, REPOS, readFileSync(join(root, 'data', 'readme.json'), 'utf8')]
    .join(' ')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
  // Words the build itself adds: labels, units, dates and the language of the day.
  const own = new Set(['article', 'note', 'pushed', 'Dec', 'Nov', 'UTC', 'Newest', 'At', 'a', 'glance', 'Language',
    'of', 'the', 'day', ...language.label.split(/\s+/), 'essays', 'on', 'rishikc.com', 'books', 'shelf',
    'photo', 'galleries', 'contributions', '·', 'GitHub', 'github.com', 'https', 'rishichawda', 'assets', 'svg']);
  for (const name of ['tiles', 'writing', 'shipped', 'quote']) {
    const text = block(out.readme, name)
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(?:[^>"]|"[^"]*")*>/g, (tag) => ` ${[...tag.matchAll(/(?:alt|href)="([^"]*)"/g)].map((m) => m[1]).join(' ')} `)
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, '&');
    for (const word of text.split(/[\s,:/()]+/).filter(Boolean)) {
      if (/^\d+$/.test(word) || own.has(word)) continue;
      if (/\.svg(#gh-(?:light|dark)-mode-only)?$|^#gh-(?:light|dark)-mode-only$|#gh-(?:light|dark)-mode-only$/.test(word)) continue;
      assert.ok(allowed.includes(word), `block ${name} has "${word}" which is not in the fixtures`);
    }
  }
  // The language block is the pill picture plus the snippet from data/languages, nothing else.
  const lang = block(out.readme, 'language').split('\n').filter((l) => !/^<(?:!--|p>|h3>)/.test(l)).join('\n');
  assert.equal(lang.trim(), ['```' + language.fence, loadSnippet(language.id).trimEnd(), '```'].join('\n'));
});

test('titles with markdown and HTML metacharacters are escaped', async () => {
  const nasty = 'Evil [link](javascript:alert(1)) <img src=x onerror=1> & "q" \'s *b* _i_ `c`';
  const feed = `<?xml version="1.0"?><rss><channel>
    <item><title>${nasty.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</title>
      <link>https://rishikc.com/articles/evil/?a=1&amp;b="2"</link><description>d</description>
      <pubDate>Thu, 10 Dec 2026 00:00:00 GMT</pubDate></item>
    <item><title>Two

paragraphs</title><link>https://rishikc.com/bits/two/</link><pubDate>Wed, 09 Dec 2026 00:00:00 GMT</pubDate></item>
    <item><title>Bad scheme</title><link>javascript:alert(1)</link><pubDate>Tue, 08 Dec 2026 00:00:00 GMT</pubDate></item>
    <item><title>Plain http</title><link>http://rishikc.com/articles/http/</link><pubDate>Mon, 07 Dec 2026 00:00:00 GMT</pubDate></item>
  </channel></rss>`;
  const repos = JSON.stringify([
    { name: 'we ird', description: 'Desc <b>bold</b>\n\n# heading & [x](y)', fork: false, archived: false, private: false, pushed_at: '2026-12-17T00:00:00Z' },
  ]);
  const out = await build({ fetch: fakeFetch({ feed, repos }), now: NOW, readme: template });
  const writing = block(out.readme, 'writing');
  const shipped = block(out.readme, 'shipped');
  for (const text of [writing, shipped]) {
    assert.doesNotMatch(text, /<img src=x/);
    assert.doesNotMatch(text, /<b>bold/);
    assert.doesNotMatch(text, /\n\s*\n/, 'no blank line inside an HTML block');
    assert.doesNotMatch(text, /\[link\]|\[x\]/, 'square brackets are entity-encoded');
    assert.doesNotMatch(text, /href="(?!https:)/, 'every link is https');
  }
  assert.match(writing, /&lt;img src=x onerror=1&gt; &amp; &quot;q&quot;/);
  assert.match(writing, /href="https:\/\/rishikc\.com\/articles\/evil\/\?a=1&amp;b=%222%22#gh-dark-mode-only"/);
  assert.match(writing, /Two paragraphs/);
  assert.doesNotMatch(writing, /Bad scheme|Plain http/);
  assert.match(shipped, /href="https:\/\/github\.com\/rishichawda\/we%20ird#gh-dark-mode-only"/);
  assert.match(shipped, /Desc &lt;b&gt;bold&lt;\/b&gt; # heading &amp; &#91;x&#93;\(y\)/);
});

const THIRD_PARTY = /img\.shields\.io|shields\.io|giphy\.com|githubusercontent\.com\/[^"]*\.(?:gif|png)|camo\.|vercel\.app|herokuapp\.com|readme-stats|komarev\.com|skillicons|capsule-render/i;

test('README has no third-party image host', async () => {
  const out = await run();
  for (const text of [template, out.readme]) {
    assert.doesNotMatch(text, THIRD_PARTY);
    // Themes switch by the fragment, never by the color scheme of the screen. The only pictures
    // switch by screen width, and only to another self-hosted file.
    assert.doesNotMatch(text, /prefers-color-scheme/, 'themes switch by fragment');
    for (const [, media, srcset] of text.matchAll(/<source media="([^"]*)" srcset="([^"]*)">/g)) {
      const width = '\\((?:min|max)-width: \\d+px\\)';
      const range = `${width}(?: and ${width})?`;
      assert.match(media, new RegExp(`^${range}(?:, ${range})*$`), `source media ${media} is a list of screen widths`);
      assert.match(srcset, /^assets\/[a-z0-9-]+\.(light|dark)\.svg$/, `source ${srcset} is self-hosted`);
    }
    assert.doesNotMatch(text, /<source(?![^>]* media=)|<source[^>]* sizes=/, 'every source has a width media query');
    for (const [, src] of text.matchAll(/\ssrc="([^"]*)"/g)) {
      assert.match(src, /^assets\/[a-z0-9-]+\.(light|dark)\.svg#gh-\1-mode-only$/, `image ${src} is self-hosted and themed`);
    }
  }
});

test('README markup stays within GitHub-allowed tags', async () => {
  const out = await run();
  // Code inside a fenced block is shown as text, so its angle brackets are not tags.
  const withoutCode = (md) => md.replace(/^(`{3,})[^\n]*\n[\s\S]*?^\1$/gm, '');
  for (const text of [template, withoutCode(out.readme)]) {
    assert.doesNotMatch(text, /<style|style=|<iframe|<svg|<script|<object|<embed|<form|<input|<button/i);
    const tags = new Set([...text.matchAll(/<\/?([a-zA-Z][a-zA-Z0-9]*)/g)].map((m) => m[1].toLowerCase()));
    const allowed = new Set(['h3', 'img', 'p', 'sub', 'a', 'em', 'br', 'picture', 'source']);
    for (const tag of tags) assert.ok(allowed.has(tag), `tag <${tag}> is allowed`);
  }
});

test('renderLinkPill draws an escaped label on the given color, self-contained', () => {
  const pill = renderLinkPill('A <b> & "c"', '#0077B5');
  for (const svg of [pill.light, pill.dark]) {
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="\d+" height="28" viewBox="0 0 \d+ 28" role="img"><title>A &lt;b&gt; &amp; &quot;c&quot;<\/title>/);
    assert.match(svg, /fill="#0077B5"/);
    assert.doesNotMatch(svg, /<b>|href=|url\(http|@import|<image/);
  }
  assert.throws(() => renderLinkPill('x', 'red'), /#RRGGBB/);
  assert.throws(() => renderLinkPill('x', '#fff" onload="x'), /#RRGGBB/);
});

test('every img width in the README matches its asset', async () => {
  const out = await run();
  const imgs = [...out.readme.matchAll(/<img src="assets\/([a-z0-9-]+\.(?:light|dark)\.svg)#gh-(?:light|dark)-mode-only" width="(\d+)"(?: height="(\d+)")?/g)];
  assert.ok(imgs.length >= 40);
  for (const [, name, width, height] of imgs) {
    assert.equal(/<svg[^>]* width="(\d+)"/.exec(out.assets[name])?.[1], width, `${name} width`);
    // An image in a picture has no height: the file that is shown has its own.
    if (height) assert.equal(/<svg[^>]* height="(\d+)"/.exec(out.assets[name])?.[1], height, `${name} height`);
  }
});

test('each block is drawn again for every screen width, and every source file is in the build', async () => {
  const out = await run();
  const names = ['banner', 'masthead', 'tile-essays', 'tile-books', 'tile-galleries', 'tile-contributions', 'card', 'writing-1', 'shipped-1', 'poke', 'ask'];
  assert.deepEqual(config.layouts.map((l) => l.id), ['phone', 'mid']);
  for (const name of names) {
    for (const theme of ['dark', 'light']) {
      const sources = [...out.readme.matchAll(new RegExp(`<source media="([^"]*)" srcset="assets/${name}-(\\w+)\\.${theme}\\.svg">`, 'g'))];
      assert.deepEqual(sources.map((m) => m[2]), config.layouts.map((l) => l.id), `${name} ${theme}: one source per layout, in order`);
      sources.forEach(([, media, id]) => {
        const layout = config.layouts.find((l) => l.id === id);
        assert.equal(media, layout.media, `${name}-${id} media`);
        // A tile is one of four (or two) images that together fill the layout width: render.test.js checks the sum.
        if (name.startsWith('tile-')) return;
        assert.equal(/<svg[^>]* width="(\d+)"/.exec(out.assets[`${name}-${id}.${theme}.svg`])?.[1], String(layout.width), `${name}-${id} is drawn at its layout's width`);
      });
    }
  }
});

test('every image comes as a dark and a light version, each shown by one theme only', async () => {
  const out = await run();
  const imgs = [...out.readme.matchAll(/<img src="assets\/([a-z0-9-]+)\.(light|dark)\.svg#gh-\2-mode-only"/g)];
  const byName = new Map();
  for (const [, name, theme] of imgs) byName.set(name, [...(byName.get(name) ?? []), theme]);
  assert.ok(byName.size >= 20);
  // A name may repeat (the "updates daily" label sits on three headings), but always as dark, light pairs.
  for (const [name, themes] of byName) {
    assert.deepEqual(themes, themes.map((_, i) => (i % 2 === 0 ? 'dark' : 'light')), `${name}: dark then light`);
  }
  // A linked image carries the fragment on the link too, or GitHub shows both.
  for (const [, href, theme, img] of out.readme.matchAll(/<a href="([^"]*)#gh-(light|dark)-mode-only"><img src="([^"]*)"/g)) {
    assert.ok(img.endsWith(`#gh-${theme}-mode-only`), `${href}: link and image agree`);
  }
  assert.doesNotMatch(out.readme.replace(/^(`{3,})[^\n]*\n[\s\S]*?^\1$/gm, ''), /<a href="[^"#]*"><img/, 'no linked image without a theme');
});

test('headings carry their label chip inline, from data/readme.json', async () => {
  const out = await run();
  const inline = (name, alt) => new RegExp(
    `<img src="assets/${name}\\.dark\\.svg#gh-dark-mode-only" width="\\d+" height="\\d+" align="absmiddle" alt="${alt}">`
    + `<img src="assets/${name}\\.light\\.svg#gh-light-mode-only" width="\\d+" height="\\d+" align="absmiddle" alt="${alt}"></h3>`,
  );
  for (const heading of COPY.headings.filter((h) => h.label)) {
    const label = COPY.labels.find((l) => l.id === heading.label);
    const body = block(out.readme, `heading-${heading.id}`).trim();
    assert.ok(body.startsWith(`<h3>${heading.text} <img`), `${heading.id} heading text`);
    assert.match(body, inline(`label-${label.id}`, label.label));
    assert.doesNotMatch(body, /\n/, 'one line');
  }
  for (const label of COPY.labels) {
    for (const theme of ['light', 'dark']) {
      const svg = out.assets[`label-${label.id}.${theme}.svg`];
      assert.match(svg, new RegExp(`fill="${label.color}"`));
      assert.match(svg, new RegExp(`fill:${COPY.labelStyle.textColor}`));
      assert.ok(svg.includes(`>${label.label}</text>`));
    }
  }
});

test('the language block has no heading: the pill alone, then the code', async () => {
  const out = await run();
  const language = pickLanguage(NOW);
  const lines = block(out.readme, 'language').split('\n').filter(Boolean);
  assert.ok(!lines.some((l) => l.startsWith('<h3>')), 'no heading');
  assert.ok(!COPY.headings.some((h) => h.id === 'language'), 'no heading text in data');
  const pill = lines.find((l) => l.startsWith('<p>'));
  const alt = COPY.languagePill.replace('{label}', language.label).replace(/'/g, '&#39;').replace(/[+()]/g, '\\$&');
  assert.match(pill, new RegExp(`^<p><img src="assets/language\\.dark\\.svg#gh-dark-mode-only" width="\\d+" height="\\d+" align="top" alt="${alt}"><img src="assets/language\\.light\\.svg#gh-light-mode-only"`));
  assert.ok(lines.indexOf(pill) < lines.findIndex((l) => l.startsWith('```')), 'pill comes before the code');
});

test('the banner, masthead and Ask me anything card are single images from data and renderers', async () => {
  const out = await run();
  assert.match(block(out.readme, 'banner'), /^\s*<p align="center"><a href="assets\/banner\.dark\.svg#gh-dark-mode-only"><picture>.*<img src="assets\/banner\.dark\.svg#gh-dark-mode-only" width="838" alt=/);
  assert.match(block(out.readme, 'masthead'), /<img src="assets\/masthead\.light\.svg#gh-light-mode-only" width="838" alt=/);
  const ask = block(out.readme, 'ask');
  assert.ok(ask.includes(`<a href="${COPY.ask.button.href}#gh-dark-mode-only">`));
  assert.ok(ask.includes(`<a href="${COPY.ask.button.href}#gh-light-mode-only">`));
  for (const theme of ['light', 'dark']) {
    const svg = out.assets[`ask.${theme}.svg`];
    assert.ok(svg.includes(`>${COPY.ask.title}</text>`));
    assert.ok(svg.includes(`>${COPY.ask.button.label}</text>`));
    for (const chip of COPY.ask.chips) assert.ok(svg.includes(`>${chip}</text>`), chip);
  }
  assert.ok(!template.includes(COPY.ask.title) && !template.includes(COPY.ask.button.label));
});

test('link pills come from data/readme.json and keep their gap inside the image', async () => {
  const out = await run();
  const links = block(out.readme, 'links');
  for (const link of COPY.links) {
    for (const theme of ['dark', 'light']) {
      assert.ok(links.includes(`<a href="${new URL(link.href).href}#gh-${theme}-mode-only"><img src="assets/link-${link.id}.${theme}.svg#gh-${theme}-mode-only"`), `${link.id} ${theme}`);
    }
    assert.ok(links.includes(`alt="${link.label}"`));
    assert.match(out.assets[`link-${link.id}.dark.svg`], new RegExp(`width="${/>/.test('') ? 0 : ''}\\d+"`));
  }
  assert.doesNotMatch(links, /<\/a>\s+<a /, 'no whitespace between pills: the gap is in the image');
  // Static copy is not duplicated in the README template.
  for (const item of [...COPY.links, ...COPY.labels]) {
    assert.ok(!template.includes(`alt="${item.label}"`), `${item.id} alt only from data`);
  }
  for (const heading of COPY.headings) assert.ok(!template.includes(heading.text), `${heading.id} heading only from data`);
});

test('renderLinkPill supports themed colors and round chips', () => {
  const chip = renderLinkPill('Work with me', { light: '#E6E8EC', dark: '#2B2F36' },
    { textColor: { light: '#1B1B18', dark: '#E6E6E1' }, size: 12, height: 22, padX: 9, bold: false, round: true });
  assert.match(chip.light, /height="22".*rx="10\.5" fill="#E6E8EC"/);
  assert.match(chip.light, /fill:#1B1B18/);
  assert.match(chip.dark, /fill="#2B2F36"/);
  assert.match(chip.dark, /font-weight:400;fill:#E6E6E1/);
  assert.throws(() => renderLinkPill('x', { light: '#fff', dark: '#000000' }), /#RRGGBB/);
});

const svgText = (svg) => [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]).join(' ');

test('the Connect Four block is one line of images: edge, seven column links, join, text', async () => {
  const state = { ...structuredClone(STATE), moves: 7, games: 3, turn: 'blue' };
  const out = await run({}, { state });
  const c4 = block(out.readme, 'connect4');
  const card = c4.split('\n').find((l) => l.startsWith('<p>'));
  assert.doesNotMatch(card, />\s+</, 'no whitespace between the pieces: a space would split the card');
  assert.match(card, /^<p><img src="assets\/connect4-edge\.dark\.svg#gh-dark-mode-only" width="20" height="244" align="top"/);
  // The join and the text are pictures that switch to a stacked layout on a narrower screen: a
  // picture carries no height, and its link (which GitHub's theme switch needs) is to the file.
  assert.match(card, /<a href="assets\/connect4-join\.dark\.svg#gh-dark-mode-only"><picture><source media="\(max-width: 1299px\)" srcset="assets\/connect4-join-narrow\.dark\.svg"><img src="assets\/connect4-join\.dark\.svg#gh-dark-mode-only" width="20" align="top" alt="Connect Four card"><\/picture><\/a>/);
  assert.match(card, /<a href="assets\/connect4-text\.light\.svg#gh-light-mode-only"><picture><source media="\(max-width: 495px\), \(min-width: 768px\) and \(max-width: 795px\)" srcset="assets\/connect4-text-phone\.light\.svg"><source media="\(max-width: 1299px\)" srcset="assets\/connect4-text-narrow\.light\.svg"><img src="assets\/connect4-text\.light\.svg#gh-light-mode-only" width="588" align="top" alt="[^"]*"><\/picture><\/a><\/p>$/);
  assert.doesNotMatch([...card.matchAll(/<picture>.*?<\/picture>/g)].join(''), / height=/, 'no height on an image in a picture');
  const links = [...card.matchAll(/<a href="(https:[^"]*)#gh-dark-mode-only">/g)].map((m) => m[1]);
  assert.equal(links.length, 7);
  links.forEach((href, i) => {
    assert.equal(href, `https://github.com/${config.login}/${config.login}/issues/new?title=connect4%7Cdrop%7Cblue%7C${i + 1}`);
    assert.doesNotMatch(href, /body=/);
  });
  assert.equal((card.match(/<a href="https:/g) ?? []).length, 14, 'seven links per theme');
  assert.equal((card.match(/<a href="assets\//g) ?? []).length, 4, 'the join and the text have a link per theme');
  const words = svgText(out.assets['connect4-text.dark.svg']);
  assert.ok(words.includes(COPY.connect4.title));
  assert.match(words, /7 moves so far, 3 games finished\./);
  for (let column = 1; column <= 7; column += 1) {
    assert.ok(out.assets[`connect4-col-${column}.light.svg`] && out.assets[`connect4-col-${column}.dark.svg`]);
  }
  assert.ok(!out.assets['connect4.light.svg'], 'no whole-board image any more');
});

test('the Connect Four links follow the turn', async () => {
  const red = await run({}, { state: STATE });
  assert.match(block(red.readme, 'connect4'), /title=connect4%7Cdrop%7Cred%7C1#gh-dark-mode-only"/);
  const moved = applyDrop(STATE, 'ada', 'red', 4);
  const blue = await run({}, { state: moved });
  assert.match(block(blue.readme, 'connect4'), /title=connect4%7Cdrop%7Cblue%7C4#gh-dark-mode-only"/);
  assert.match(svgText(blue.assets['connect4-text.dark.svg']), /1 move so far\./);
  assert.notEqual(blue.assets['connect4-col-4.dark.svg'], red.assets['connect4-col-4.dark.svg']);
});

test('an absent or invalid state leaves the Connect Four block unchanged', async () => {
  const first = await run({}, { state: { ...structuredClone(STATE), moves: 5 } });
  for (const state of [undefined, { nope: true }, { ...structuredClone(STATE), turn: 'green' }]) {
    const second = await build({ fetch: fakeFetch(), now: NOW, readme: first.readme, state });
    assert.equal(block(second.readme, 'connect4'), block(first.readme, 'connect4'));
    assert.equal(second.assets['connect4-col-1.light.svg'], undefined);
    assert.equal(second.readme, first.readme);
    assert.equal(second.changed, false);
  }
});

test('the Connect Four block changes only when the state does', async () => {
  const first = await run();
  const same = await build({ fetch: fakeFetch(), now: NOW, readme: first.readme, state: STATE });
  assert.equal(same.changed, false);
  const moved = await build({
    fetch: fakeFetch(),
    now: NOW,
    readme: first.readme,
    state: applyDrop(STATE, 'ada', 'red', 1),
  });
  assert.equal(moved.changed, true);
  assert.notEqual(block(moved.readme, 'connect4'), block(first.readme, 'connect4'));
  assert.notEqual(moved.assets['connect4-col-1.light.svg'], first.assets['connect4-col-1.light.svg']);
});

test('the Connect Four copy comes from data/readme.json, not the README template', () => {
  assert.ok(!template.includes(COPY.connect4.title));
  assert.ok(!template.includes(COPY.connect4.intro));
});

test('the poke block is one card image, linked to a prefilled poke issue, with the count in it', async () => {
  const state = { ...structuredClone(STATE), pokes: 12 };
  const out = await run({}, { state });
  const poke = block(out.readme, 'poke');
  for (const theme of ['dark', 'light']) {
    assert.ok(poke.includes(`<a href="https://github.com/${config.login}/${config.login}/issues/new?title=poke#gh-${theme}-mode-only"><picture>`));
    assert.ok(poke.includes(`<img src="assets/poke.${theme}.svg#gh-${theme}-mode-only" width="838" alt=`));
  }
  assert.doesNotMatch(poke, /body=/);
  assert.match(out.assets['poke.dark.svg'], /poked <tspan class="n">12<\/tspan> times\./);
  assert.ok(out.assets['poke.light.svg'].includes(`>${COPY.poke.button.label}</text>`));
});

test('counts use the singular for exactly one', async () => {
  const one = await run({}, { state: { ...structuredClone(STATE), pokes: 1, moves: 1, games: 1 } });
  assert.match(one.assets['poke.dark.svg'], /poked <tspan class="n">1<\/tspan> time\./);
  assert.match(svgText(one.assets['connect4-text.dark.svg']), /1 move so far, 1 game finished\./);
  const none = await run({}, { state: { ...structuredClone(STATE), pokes: 0, moves: 0, games: 2 } });
  assert.match(none.assets['poke.dark.svg'], /poked <tspan class="n">0<\/tspan> times\./);
  assert.match(svgText(none.assets['connect4-text.dark.svg']), /2 games finished\./);
});

test('a new board shows no counts, and a zero is left out of the sentence', async () => {
  const fresh = svgText((await run({}, { state: structuredClone(STATE) })).assets['connect4-text.dark.svg']);
  assert.match(fresh, /Anyone can join\./);
  assert.doesNotMatch(fresh, /so far|finished|\b0\b/);
  const midgame = svgText((await run({}, { state: { ...structuredClone(STATE), moves: 3, games: 0 } })).assets['connect4-text.dark.svg']);
  assert.match(midgame, /3 moves so far\./);
  assert.doesNotMatch(midgame, /finished/);
});

test('the footer names the daily label, not a word the labels no longer use', () => {
  assert.ok(COPY.refreshed.includes('daily label'));
  assert.ok(COPY.labels.every((l) => /daily/.test(l.label)));
});

test('the poke block follows the state and stays put without one', async () => {
  const first = await run({}, { state: { ...structuredClone(STATE), pokes: 3 } });
  const again = await build({ fetch: fakeFetch(), now: NOW, readme: first.readme, state: { ...structuredClone(STATE), pokes: 3 } });
  assert.equal(again.changed, false);
  const more = await build({ fetch: fakeFetch(), now: NOW, readme: first.readme, state: { ...structuredClone(STATE), pokes: 4 } });
  assert.equal(more.changed, true);
  assert.match(more.assets['poke.dark.svg'], /<tspan class="n">4<\/tspan>/);
  const none = await build({ fetch: fakeFetch(), now: NOW, readme: first.readme });
  assert.equal(block(none.readme, 'poke'), block(first.readme, 'poke'));
});

test('the poke copy comes from data/readme.json, not the README template', () => {
  assert.ok(!template.includes(COPY.poke.text.split('{count}')[0].trim()));
  assert.ok(!template.includes(COPY.poke.button.label));
});

test('the snake block shows the public calendar squares and stays put when the page fails', async () => {
  const first = await run();
  assert.match(block(first.readme, 'snake'), /src="assets\/snake\.dark\.svg#gh-dark-mode-only"/);
  assert.equal((first.assets['snake.dark.svg'].match(/<rect class="l[0-4]/g) ?? []).length, 371);
  const failed = await build({ fetch: fakeFetch({ contributions: 502 }), now: NOW, readme: first.readme, state: STATE });
  assert.equal(block(failed.readme, 'snake'), block(first.readme, 'snake'));
  assert.equal(failed.assets['snake.dark.svg'], undefined);
  const again = await build({ fetch: fakeFetch(), now: NOW, readme: first.readme, state: STATE });
  assert.equal(again.changed, false);
});

test('the build reads only public pages: no request carries credentials', async () => {
  const seen = [];
  const spy = async (url, init = {}) => {
    seen.push({ url, headers: init.headers ?? {} });
    return fakeFetch()(url, init);
  };
  await build({ fetch: spy, now: NOW, readme: template, state: STATE });
  assert.ok(seen.some((c) => c.url === 'https://github.com/users/rishichawda/contributions'));
  assert.ok(seen.every((c) => !('authorization' in c.headers) && !('Authorization' in c.headers)));
});

test('the contribution tile counts every year the public pages show', async () => {
  const out = await run();
  assert.match(out.assets['tile-contributions.dark.svg'], /3,531/);
});

test('each fact tile is its own image in one line, linked to its page except the contributions tile', async () => {
  const out = await run();
  const tiles = block(out.readme, 'tiles');
  assert.equal((tiles.match(/<p>/g) ?? []).length, 1);
  assert.ok(!/<\/a>\s+<a|<\/a>\s+<img|<br>/.test(tiles), 'no space or break between the tiles');
  for (const [key, page] of [['essays', 'articles'], ['books', 'library'], ['galleries', 'gallery']]) {
    for (const theme of ['dark', 'light']) {
      const link = new RegExp(`<a href="https://rishikc\\.com/${page}/#gh-${theme}-mode-only"><picture>(?:<source [^>]*>)+<img src="assets/tile-${key}\\.${theme}\\.svg#gh-${theme}-mode-only"`);
      assert.match(tiles, link, `${key} ${theme} links to ${page}`);
    }
  }
  assert.ok(!/<img [^>]*tile-[^>]*(?:width|height)=/.test(tiles), 'a tile has no width or height: the layout file shown sets its size');
  assert.ok(!/<a href="https:\/\/rishikc[^"]*"><picture>(?:<source [^>]*>)+<img src="assets\/tile-contributions/.test(tiles), 'contributions tile is not linked to the site');
});
