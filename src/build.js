// Builds the README's auto blocks and the SVG assets they show.
// `build` does no file access: every network call goes through the injected
// `fetch`, and it returns the new README text plus the assets to write. Each
// section is computed on its own; a section whose source fails keeps its block
// as it was and produces no assets, so the files on disk stay untouched.
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { readRepoText, writeRepoText } from './repo.js';
import { fetchPublic, log } from './net.js';
import { replaceBlock } from './markers.js';
import { parseFeed } from './sources/feed.js';
import { parseIndex, pickQuote } from './sources/index.js';
import { fetchRepos, pickShipped } from './sources/github.js';
import { fetchCalendar, fetchTotal } from './sources/contributions.js';
import { loadSnippet, pickLanguage } from './language.js';
import { loadState, validateState } from './state.js';
import { esc } from './render/escape.js';
import { renderBanner } from './render/banner.js';
import { renderMasthead } from './render/masthead.js';
import { TILES, renderTile } from './render/tiles.js';
import { renderCard } from './render/card.js';
import { renderPill } from './render/pill.js';
import { renderLinkPill } from './render/linkpill.js';
import { renderConnect4 } from './render/connect4.js';
import { renderListRow, renderShippedRow } from './render/rows.js';
import { renderAsk, renderPoke } from './render/panels.js';
import { renderSnake } from './render/snake.js';
import { PAGE_WIDTH } from './render/theme.js';

const config = JSON.parse(readRepoText('data', 'config.json'));
const copy = JSON.parse(readRepoText('data', 'readme.json'));

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LIST_LENGTH = 3;
const SHIPPED = 3;

// Markdown punctuation as numeric entities, on top of the HTML escapes, so a
// string stays literal even if it ever lands outside an HTML block.
const MD_ENTITIES = { '[': '&#91;', ']': '&#93;', '`': '&#96;', '*': '&#42;', _: '&#95;', '\\': '&#92;' };

// Text for README HTML: whitespace collapsed (a blank line would end the HTML
// block and switch markdown back on), then HTML and markdown escaped.
function text(value) {
  const line = String(value ?? '').replace(/\s+/g, ' ').trim();
  return esc(line).replace(/[[\]`*_\\]/g, (ch) => MD_ENTITIES[ch]);
}

// Only absolute https links are used; anything else drops the entry.
function httpsUrl(value) {
  let url;
  try {
    url = new URL(String(value));
  } catch {
    return null;
  }
  return url.protocol === 'https:' ? url.href : null;
}

function shortDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) throw new Error('bad date');
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

function refreshedAt(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, `
    + `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;
}

function hashOf(...parts) {
  const h = createHash('sha256');
  for (const part of parts) h.update(part).update('\0');
  return h.digest('hex').slice(0, 12);
}

// The svg's own <title> (and <desc>) are already XML-escaped, which is also
// valid HTML attribute text.
function altOf(svg) {
  const title = /<title>([^<]*)<\/title>/.exec(svg)?.[1] ?? '';
  const desc = /<desc>([^<]*)<\/desc>/.exec(svg)?.[1];
  // One line: a blank line inside an HTML block would end the block on GitHub.
  const alt = (desc ? `${title}: ${desc}` : title).replace(/\s+/g, ' ').trim();
  return alt.replace(/[[\]`*_\\]/g, (ch) => MD_ENTITIES[ch]);
}

function widthOf(svg) {
  return /<svg[^>]* width="(\d+)"/.exec(svg)[1];
}

function heightOf(svg) {
  return /<svg[^>]* height="(\d+)"/.exec(svg)[1];
}

// Light and dark images side by side, each marked with the fragment GitHub's own
// stylesheet looks for: it hides a link whose address ends in `#gh-dark-mode-only`
// on the light theme and `#gh-light-mode-only` on the dark one, following the
// theme chosen on GitHub, with no script. (A <picture> with prefers-color-scheme
// depends on a GitHub script and on the system setting instead.) An image
// that is not a link is wrapped in one by GitHub, so the fragment goes on both.
// `inline` images sit in a line of text (a heading): they carry their height
// and are aligned to the middle of the line; `top` images are stacked in rows.
// `sources` swaps in another image for a screen width: [{ media, name }], first match wins.
// The img keeps its own size attributes; a source only changes which file is drawn.
function themed(name, svgs, { inline = false, top = false, href = null, sources = [], intrinsic = false } = {}) {
  // `absmiddle` centers an inline pill on the heading text; `middle` leaves it
  // about 7px low. GitHub keeps both, and `top` for stacked rows.
  const align = inline ? ' align="absmiddle"' : top ? ' align="top"' : '';
  // An image in a picture carries no height: the height attribute would stay fixed when the
  // column is narrower than the width, and the other file in the picture has its own height.
  const height = sources.length > 0 ? '' : ` height="${heightOf(svgs.light)}"`;
  // `intrinsic` leaves the size to the file shown: the width of the wide file would stay on the
  // image when a narrower layout's file is picked, and pieces that sit side by side must not scale.
  const size = `${intrinsic ? '' : `width="${widthOf(svgs.light)}"${height}`}${align}`.trim();
  return ['dark', 'light'].map((theme) => {
    const fragment = `#gh-${theme}-mode-only`;
    const img = `<img src="assets/${name}.${theme}.svg${fragment}" ${size} alt="${altOf(svgs[theme])}">`;
    const shown = sources.length === 0 ? img
      : `<picture>${sources.map((s) => `<source media="${s.media}" srcset="assets/${s.name}.${theme}.svg">`).join('')}${img}</picture>`;
    // GitHub hides the other color scheme's image by the `href` of the link around it, and it
    // adds that link itself only to a plain image, not to one inside a picture: so a picture
    // gets its own link, to the file, as a plain image gets.
    const link = href ?? (sources.length > 0 ? `assets/${name}.${theme}.svg` : null);
    return link ? `<a href="${esc(link)}${fragment}">${shown}</a>` : shown;
  }).join('');
}

const headingText = (id) => text(copy.headings.find((h) => h.id === id).text);

function addAssets(assets, name, svgs) {
  assets[`${name}.light.svg`] = svgs.light;
  assets[`${name}.dark.svg`] = svgs.dark;
}

// The README column is 838 px wide at most and shrinks on a smaller screen, and an image drawn
// for 838 px is scaled down with it, text and all. So a block is drawn again at each width in
// `layouts` (data/config.json) and the picture shows the one whose media query matches; the
// first match wins. `render(width)` returns { light, dark }. All the files go into `assets`; the
// result is the wide images and the sources for `themed`.
function responsive(assets, name, render) {
  const svgs = render(PAGE_WIDTH);
  addAssets(assets, name, svgs);
  const sources = config.layouts.map((layout) => {
    const tier = `${name}-${layout.id}`;
    addAssets(assets, tier, render(layout.width));
    return { media: layout.media, name: tier };
  });
  return { svgs, sources };
}

const hashOfAssets = (assets) => {
  const names = Object.keys(assets).sort();
  return hashOf(...names, ...names.map((n) => assets[n]));
};

async function fetchText(doFetch, url) {
  const response = await doFetch(url);
  if (response.status !== 200) throw new Error('source error');
  return response.text();
}

// Assets that do not depend on any source, and the README blocks built only
// from data/readme.json (banner, masthead, link pills, headings with their
// labels, the Ask me anything card). The hash of every static asset goes into
// the `static` block so a renderer change still shows up as a README change.
function staticSection() {
  const assets = {};
  const banner = responsive(assets, 'banner', renderBanner);
  const masthead = responsive(assets, 'masthead', renderMasthead);
  const linked = (item, name, svgs) => {
    const href = httpsUrl(item.href);
    if (!href) throw new Error('data link must be https');
    return themed(name, svgs, { href });
  };
  const links = copy.links.map((l) => {
    const name = `link-${l.id}`;
    const svgs = renderLinkPill(l.label, l.color, copy.linkStyle);
    addAssets(assets, name, svgs);
    return linked(l, name, svgs);
  });
  const ask = responsive(assets, 'ask', (width) => renderAsk({
    title: copy.ask.title,
    text: copy.ask.text,
    chips: copy.ask.chips,
    button: copy.ask.button,
  }, width));
  const contact = httpsUrl(copy.ask.button.href);
  if (!contact) throw new Error('data link must be https');
  const blocks = {
    banner: `<p align="center">${themed('banner', banner.svgs, { sources: banner.sources })}</p>`,
    masthead: `<p>${themed('masthead', masthead.svgs, { sources: masthead.sources })}</p>`,
    links: `<p>${links.join('')}</p>`,
    ask: `<p>${themed('ask', ask.svgs, { href: contact, sources: ask.sources })}</p>`,
  };
  for (const label of copy.labels) {
    addAssets(assets, `label-${label.id}`, renderLinkPill(label.label, label.color, copy.labelStyle));
  }
  for (const heading of copy.headings.filter((h) => h.label)) {
    const name = `label-${heading.label}`;
    const svgs = { light: assets[`${name}.light.svg`], dark: assets[`${name}.dark.svg`] };
    blocks[`heading-${heading.id}`] = `<h3>${text(heading.text)} ${themed(name, svgs, { inline: true })}</h3>`;
  }
  const names = Object.keys(assets).sort();
  blocks.static = `<!-- v:${hashOf(...names, ...names.map((n) => assets[n]))} -->`;
  return { blocks, assets };
}

function languageSection(now) {
  const language = pickLanguage(now);
  const snippet = loadSnippet(language.id).replace(/\s+$/, '');
  const longest = Math.max(0, ...Array.from(snippet.matchAll(/`+/g), (m) => m[0].length));
  const fence = '`'.repeat(Math.max(3, longest + 1));
  const pill = renderPill(language.label, copy.languagePill);
  return {
    body: [
      `<!-- v:${hashOf(pill.light, pill.dark)} -->`,
      // No heading: the pill alone says what the code is and why it changes.
      `<p>${themed('language', pill, { top: true })}</p>`,
      '',
      `${fence}${language.fence}`,
      snippet,
      fence,
    ].join('\n'),
    assets: { 'language.light.svg': pill.light, 'language.dark.svg': pill.dark },
  };
}

// Rows are stacked images: one line each, aligned to the top so the lines touch.
// Row images are named by position, so a list of fewer rows leaves old files
// behind that nothing links to.
function rowsBlock(prefix, rows, assets) {
  return rows.map(({ render, href }, i) => {
    const name = `${prefix}-${i + 1}`;
    const { svgs, sources } = responsive(assets, name, render);
    return themed(name, svgs, { top: true, href, sources });
  }).join('<br>\n');
}

async function writingSection(doFetch) {
  const items = parseFeed(await fetchText(doFetch, config.feedUrl))
    .map((item) => ({ ...item, link: httpsUrl(item.link) }))
    .filter((item) => item.link);
  const newest = items.find((item) => item.kind === 'article');
  if (!newest) throw new Error('no article');
  const assets = {};
  const card = responsive(assets, 'card', (width) => renderCard(newest, width));
  const list = rowsBlock('writing', items
    .filter((item) => item !== newest)
    .slice(0, LIST_LENGTH)
    .map((item) => ({
      href: item.link,
      render: (width) => renderListRow({ title: item.title, meta: `${item.kind}, ${shortDate(item.date)}` }, width),
    })), assets);
  const lines = [
    `<!-- v:${hashOfAssets(assets)} -->`,
    `<p>${themed('card', card.svgs, { href: newest.link, sources: card.sources })}</p>`,
  ];
  if (list) lines.push(`<p>${list}</p>`);
  return { body: lines.join('\n'), assets };
}

async function shippedSection(doFetch) {
  const repos = pickShipped(await fetchRepos(config.login, doFetch), SHIPPED, config.login);
  if (repos.length === 0) throw new Error('no repos');
  const assets = {};
  const list = rowsBlock('shipped', repos.map((repo) => ({
    href: `https://github.com/${encodeURIComponent(config.login)}/${encodeURIComponent(repo.name)}`,
    render: (width) => renderShippedRow({
      name: repo.name,
      description: repo.description,
      meta: copy.pushed.replace('{date}', shortDate(repo.pushed)),
    }, width),
  })), assets);
  return {
    body: [`<!-- v:${hashOfAssets(assets)} -->`, `<p>${list}</p>`].join('\n'),
    assets,
  };
}

async function loadIndex(doFetch) {
  const json = JSON.parse(await fetchText(doFetch, config.indexUrl));
  if (!Array.isArray(json?.items)) throw new Error('bad index');
  return parseIndex(json);
}

// Each tile is its own image so it can link to the page it counts (data/readme.json
// `tileLinks`, by tile key; a tile without one is not linked). The images sit in one line
// with no space between them and wrap by themselves into the two-by-two layout.
async function tilesSection(indexPromise, doFetch, now) {
  const [index, contributions] = await Promise.all([indexPromise, fetchTotal(now, doFetch)]);
  const counts = { ...index, contributions };
  const assets = {};
  const pieces = TILES.map(([key]) => {
    const tile = responsive(assets, `tile-${key}`, (width) => renderTile(counts, key, width));
    const raw = copy.tileLinks[key];
    const href = raw ? httpsUrl(raw) : null;
    if (raw && !href) throw new Error('data link must be https');
    return themed(`tile-${key}`, tile.svgs, { top: true, href, sources: tile.sources, intrinsic: true });
  });
  return {
    body: [`<!-- v:${hashOfAssets(assets)} -->`, `<p>${pieces.join('')}</p>`].join('\n'),
    assets,
  };
}

async function snakeSection(doFetch) {
  const snake = renderSnake(await fetchCalendar(doFetch));
  return {
    body: [`<!-- v:${hashOf(snake.light, snake.dark)} -->`, `<p>${themed('snake', snake)}</p>`].join('\n'),
    assets: { 'snake.light.svg': snake.light, 'snake.dark.svg': snake.dark },
  };
}

async function quoteSection(indexPromise, now) {
  const quote = pickQuote((await indexPromise).quotes, now);
  if (!quote) throw new Error('no quote');
  return { body: `<p><em>${text(quote.text)}</em><br>\n<sub>${text(quote.author)}</sub></p>`, assets: {} };
}

// "1 move", "2 moves": `forms` is [singular, plural] from data/readme.json.
const pluralOf = (n, [one, other]) => (n === 1 ? one : other);
const countOf = (n, forms) => `${n} ${pluralOf(n, forms)}`;

// The Connect Four card, as one line of images with no space between them (a
// space would split the card): the left edge, a slice per column, each a link to
// a prefilled new issue for the side whose turn it is, and the text. The link
// carries only a title; the issue workflow reads nothing else.
function connect4Section(state) {
  validateState(state);
  const login = encodeURIComponent(config.login);
  const { move, game } = copy.connect4.units;
  // A count of zero is left out; with both at zero there is no counts sentence.
  const counts = [];
  if (state.moves > 0) counts.push(copy.connect4.counts.moves.replace('{count}', countOf(state.moves, move)));
  if (state.games > 0) counts.push(copy.connect4.counts.games.replace('{count}', countOf(state.games, game)));
  const intro = counts.length > 0 ? `${copy.connect4.intro} ${counts.join(', ')}.` : copy.connect4.intro;
  const card = renderConnect4(state, { title: copy.connect4.title, intro });
  const assets = {};
  for (const [name, svgs] of [['edge', card.edge], ['join', card.join], ['join-narrow', card.joinNarrow], ['text', card.text],
    ['text-narrow', card.textNarrow], ['text-phone', card.textPhone]]) addAssets(assets, `connect4-${name}`, svgs);
  // Below the wide-screen width the README column is narrower than the one-row card, so the join
  // closes the board's card and the text becomes a card of its own under it.
  const narrow = `(max-width: ${config.connect4.narrowMaxWidth}px)`;
  const phone = config.layouts.find((layout) => layout.id === 'phone').media;
  const pieces = [themed('connect4-edge', card.edge, { top: true })];
  card.columns.forEach((svgs, i) => {
    const name = `connect4-col-${i + 1}`;
    addAssets(assets, name, svgs);
    const title = encodeURIComponent(`connect4|drop|${state.turn}|${i + 1}`);
    pieces.push(themed(name, svgs, { top: true, href: `https://github.com/${login}/${login}/issues/new?title=${title}` }));
  });
  pieces.push(themed('connect4-join', card.join, { top: true, sources: [{ media: narrow, name: 'connect4-join-narrow' }] }));
  pieces.push(themed('connect4-text', card.text, {
    top: true,
    sources: [{ media: phone, name: 'connect4-text-phone' }, { media: narrow, name: 'connect4-text-narrow' }],
  }));
  const names = Object.keys(assets).sort();
  return {
    body: [`<!-- v:${hashOf(...names, ...names.map((n) => assets[n]))} -->`, `<p>${pieces.join('')}</p>`].join('\n'),
    assets,
  };
}

// The poke card: the count and a button, the whole card a link to a prefilled new
// issue. The link carries only the title the issue workflow accepts.
function pokeSection(state) {
  validateState(state);
  const login = encodeURIComponent(config.login);
  const [before, after] = copy.poke.text.split('{count}');
  const unit = pluralOf(state.pokes, copy.poke.unit);
  const assets = {};
  const poke = responsive(assets, 'poke', (width) => renderPoke({
    before: before.trim(),
    count: state.pokes,
    after: after.replace('{unit}', unit).trim(),
    button: copy.poke.button,
  }, width));
  const href = `https://github.com/${login}/${login}/issues/new?title=${encodeURIComponent('poke')}`;
  return {
    body: [`<!-- v:${hashOfAssets(assets)} -->`, `<p>${themed('poke', poke.svgs, { href, sources: poke.sources })}</p>`].join('\n'),
    assets,
  };
}

// Resolves to the section, or to null when its source failed.
async function settle(promise) {
  try {
    return await promise;
  } catch {
    return null;
  }
}

export async function build({ fetch: doFetch, now, readme, state }) {
  const indexPromise = loadIndex(doFetch);
  indexPromise.catch(() => {});
  const sections = {
    static: await settle(Promise.resolve().then(staticSection)),
    language: await settle(Promise.resolve().then(() => languageSection(now))),
    // Without a usable state the block keeps whatever it showed before.
    connect4: state === undefined ? null : await settle(Promise.resolve().then(() => connect4Section(state))),
    poke: state === undefined ? null : await settle(Promise.resolve().then(() => pokeSection(state))),
  };
  const [tiles, snake, writing, shipped, quote] = await Promise.all([
    settle(tilesSection(indexPromise, doFetch, now)),
    settle(snakeSection(doFetch)),
    settle(writingSection(doFetch)),
    settle(shippedSection(doFetch)),
    settle(quoteSection(indexPromise, now)),
  ]);
  Object.assign(sections, { tiles, snake, writing, shipped, quote });

  let out = readme;
  const assets = {};
  for (const [name, section] of Object.entries(sections)) {
    if (!section) continue;
    for (const [block, body] of Object.entries(section.blocks ?? { [name]: section.body })) {
      out = replaceBlock(out, block, body);
    }
    Object.assign(assets, section.assets);
  }
  // The refreshed line moves only when something else changed, so a run whose
  // sources are unchanged or down leaves the README exactly as it was.
  if (out !== readme) {
    out = replaceBlock(out, 'refreshed', `<p><sub>${text(copy.refreshed.replace('{time}', refreshedAt(now)))}</sub></p>`);
  }
  return { readme: out, assets, changed: out !== readme };
}

const ASSET_NAME = /^[a-z0-9-]+\.(?:light|dark)\.svg$/;

// Reads the README and the interactive state, builds, and writes whatever changed.
// A missing or invalid state file leaves the interactive blocks as they were.
export async function runBuild({ now = new Date() } = {}) {
  const readme = readRepoText('README.md');
  let state;
  try {
    state = loadState();
  } catch {
    state = undefined;
  }
  const result = await build({ fetch: fetchPublic, now, readme, state });
  const names = Object.keys(result.assets);
  for (const name of names) {
    if (!ASSET_NAME.test(name)) throw new Error('bad asset name');
    writeRepoText(['assets', name], result.assets[name]);
  }
  if (result.changed) writeRepoText(['README.md'], result.readme);
  log('build', { assets: names.length, changed: result.changed ? 1 : 0 });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runBuild();
}
