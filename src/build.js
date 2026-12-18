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
import { fetchCalendar, fetchContributions, fetchRepos, pickShipped } from './sources/github.js';
import { loadSnippet, pickLanguage } from './language.js';
import { loadState, validateState } from './state.js';
import { esc } from './render/escape.js';
import { renderBanner } from './render/banner.js';
import { renderAscii } from './render/ascii.js';
import { renderAperture } from './render/aperture.js';
import { renderTiles } from './render/tiles.js';
import { renderCard } from './render/card.js';
import { renderPill } from './render/pill.js';
import { renderLinkPill } from './render/linkpill.js';
import { renderBoard, renderColumnChip } from './render/connect4.js';
import { renderSnake } from './render/snake.js';

const config = JSON.parse(readRepoText('data', 'config.json'));
const copy = JSON.parse(readRepoText('data', 'readme.json'));

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LIST_LENGTH = 3;
const SHIPPED = 3;
const COLUMNS = 7;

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
  const alt = desc ? `${title}: ${desc}` : title;
  return alt.replace(/[[\]`*_\\]/g, (ch) => MD_ENTITIES[ch]);
}

function widthOf(svg) {
  return /<svg[^>]* width="(\d+)"/.exec(svg)[1];
}

function heightOf(svg) {
  return /<svg[^>]* height="(\d+)"/.exec(svg)[1];
}

// `inline` pictures sit in a line of text (a heading): they carry their height
// and are aligned to the middle of the line.
function picture(name, svgs, { inline = false } = {}) {
  const size = inline
    ? `width="${widthOf(svgs.light)}" height="${heightOf(svgs.light)}" align="middle"`
    : `width="${widthOf(svgs.light)}"`;
  return '<picture>'
    + `<source media="(prefers-color-scheme: dark)" srcset="assets/${name}.dark.svg">`
    + `<source media="(prefers-color-scheme: light)" srcset="assets/${name}.light.svg">`
    + `<img src="assets/${name}.light.svg" ${size} alt="${altOf(svgs.light)}">`
    + '</picture>';
}

const headingText = (id) => text(copy.headings.find((h) => h.id === id).text);

function addAssets(assets, name, svgs) {
  assets[`${name}.light.svg`] = svgs.light;
  assets[`${name}.dark.svg`] = svgs.dark;
}

async function fetchText(doFetch, url) {
  const response = await doFetch(url);
  if (response.status !== 200) throw new Error('source error');
  return response.text();
}

// Assets that do not depend on any source, and the README blocks built only
// from data/readme.json (link pills, headings with their labels, Ask-me chips,
// contact button). The hash of every static asset goes into the `static` block
// so a renderer change still shows up as a README change.
function staticSection() {
  const assets = {};
  addAssets(assets, 'banner', renderBanner());
  addAssets(assets, 'ascii', renderAscii());
  addAssets(assets, 'aperture', renderAperture());
  const pill = (name, item, style) => {
    const svgs = renderLinkPill(item.label, item.color, style);
    addAssets(assets, name, svgs);
    return picture(name, svgs);
  };
  const linked = (item, pic) => {
    const href = httpsUrl(item.href);
    if (!href) throw new Error('data link must be https');
    return `<a href="${esc(href)}">${pic}</a>`;
  };
  const blocks = {
    links: ['<p>', ...copy.links.map((l) => linked(l, pill(`link-${l.id}`, l))), '</p>'].join('\n'),
    'ask-chips': copy.chips.map((c) => pill(`chip-${c.id}`, c, copy.chipStyle)).join('\n'),
    contact: copy.buttons.map((b) => linked(b, pill(`button-${b.id}`, b))).join('\n'),
  };
  for (const label of copy.labels) {
    addAssets(assets, `label-${label.id}`, renderLinkPill(label.label, label.color, copy.labelStyle));
  }
  for (const heading of copy.headings.filter((h) => h.label)) {
    const name = `label-${heading.label}`;
    const svgs = { light: assets[`${name}.light.svg`], dark: assets[`${name}.dark.svg`] };
    blocks[`heading-${heading.id}`] = `<h3>${text(heading.text)} ${picture(name, svgs, { inline: true })}</h3>`;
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
  const pill = renderPill(language.label);
  return {
    body: [
      `<!-- v:${hashOf(pill.light, pill.dark)} -->`,
      `<h3>${headingText('language')} ${picture('language', pill, { inline: true })}</h3>`,
      '',
      `${fence}${language.fence}`,
      snippet,
      fence,
    ].join('\n'),
    assets: { 'language.light.svg': pill.light, 'language.dark.svg': pill.dark },
  };
}

async function writingSection(doFetch) {
  const items = parseFeed(await fetchText(doFetch, config.feedUrl))
    .map((item) => ({ ...item, link: httpsUrl(item.link) }))
    .filter((item) => item.link);
  const newest = items.find((item) => item.kind === 'article');
  if (!newest) throw new Error('no article');
  const card = renderCard(newest);
  const rows = items
    .filter((item) => item !== newest)
    .slice(0, LIST_LENGTH)
    .map((item) => `<tr><td><a href="${esc(item.link)}">${text(item.title)}</a></td>`
      + `<td align="right" nowrap><sub>${text(item.kind)}, ${shortDate(item.date)}</sub></td></tr>`);
  const lines = [
    `<!-- v:${hashOf(card.light, card.dark)} -->`,
    `<p><a href="${esc(newest.link)}">${picture('card', card)}</a></p>`,
  ];
  if (rows.length) lines.push('<table>', ...rows, '</table>');
  return { body: lines.join('\n'), assets: { 'card.light.svg': card.light, 'card.dark.svg': card.dark } };
}

async function shippedSection(doFetch) {
  const repos = pickShipped(await fetchRepos(config.login, doFetch), SHIPPED, config.login);
  if (repos.length === 0) throw new Error('no repos');
  const rows = repos.map((repo) => {
    const href = `https://github.com/${encodeURIComponent(config.login)}/${encodeURIComponent(repo.name)}`;
    const description = repo.description ? ` ${text(repo.description)}` : '';
    return `<tr><td><b><a href="${esc(href)}">${text(repo.name)}</a></b>${description}</td>`
      + `<td align="right" nowrap><sub>${text(copy.pushed.replace('{date}', shortDate(repo.pushed)))}</sub></td></tr>`;
  });
  return { body: ['<table>', ...rows, '</table>'].join('\n'), assets: {} };
}

async function loadIndex(doFetch) {
  const json = JSON.parse(await fetchText(doFetch, config.indexUrl));
  if (!Array.isArray(json?.items)) throw new Error('bad index');
  return parseIndex(json);
}

async function tilesSection(indexPromise, doFetch, token) {
  const [index, contributions] = await Promise.all([indexPromise, fetchContributions(token, doFetch)]);
  const tiles = renderTiles({ ...index, contributions });
  return {
    body: [`<!-- v:${hashOf(tiles.light, tiles.dark)} -->`, `<p>${picture('tiles', tiles)}</p>`].join('\n'),
    assets: { 'tiles.light.svg': tiles.light, 'tiles.dark.svg': tiles.dark },
  };
}

async function snakeSection(doFetch, token, now) {
  const snake = renderSnake(await fetchCalendar(token, now, doFetch));
  return {
    body: [`<!-- v:${hashOf(snake.light, snake.dark)} -->`, `<p>${picture('snake', snake)}</p>`].join('\n'),
    assets: { 'snake.light.svg': snake.light, 'snake.dark.svg': snake.dark },
  };
}

async function quoteSection(indexPromise, now) {
  const quote = pickQuote((await indexPromise).quotes, now);
  if (!quote) throw new Error('no quote');
  return { body: `<p><em>${text(quote.text)}</em><br>\n<sub>${text(quote.author)}</sub></p>`, assets: {} };
}

// The Connect Four row: a chip per column, each a link to a prefilled new issue
// for the side whose turn it is, above the board. The chips share the board's
// column pitch and sit side by side without whitespace, so they line up with
// its columns. The link carries only a title; the issue workflow reads nothing else.
function connect4Section(state) {
  validateState(state);
  const login = encodeURIComponent(config.login);
  const board = renderBoard(state);
  const assets = {};
  addAssets(assets, 'connect4', board);
  const chips = [];
  for (let column = 1; column <= COLUMNS; column += 1) {
    const svgs = renderColumnChip(column);
    const name = `connect4-col-${column}`;
    addAssets(assets, name, svgs);
    const title = encodeURIComponent(`connect4|drop|${state.turn}|${column}`);
    chips.push(`<a href="https://github.com/${login}/${login}/issues/new?title=${title}">${picture(name, svgs)}</a>`);
  }
  const names = Object.keys(assets).sort();
  // A count of zero is left out; with both at zero there is no counts sentence.
  const counts = [];
  if (state.moves > 0) counts.push(copy.connect4.counts.moves.replace('{count}', state.moves));
  if (state.games > 0) counts.push(copy.connect4.counts.games.replace('{count}', state.games));
  const sentence = counts.length > 0 ? ` ${counts.join(', ')}.` : '';
  return {
    body: [
      `<!-- v:${hashOf(...names, ...names.map((n) => assets[n]))} -->`,
      '<table>',
      '<tr>',
      // nowrap keeps the seven chips on one line above the board.
      `<td nowrap>${chips.join('')}<br>${picture('connect4', board)}</td>`,
      `<td><b>${text(copy.connect4.title)}</b><br>${text(copy.connect4.intro)}${text(sentence)}</td>`,
      '</tr>',
      '</table>',
    ].join('\n'),
    assets,
  };
}

// The poke row: the count and a button that opens a prefilled new issue. The link
// carries only the title the issue workflow accepts.
function pokeSection(state) {
  validateState(state);
  const login = encodeURIComponent(config.login);
  const svgs = renderLinkPill(copy.poke.button.label, copy.poke.button.color);
  const href = `https://github.com/${login}/${login}/issues/new?title=${encodeURIComponent('poke')}`;
  const [before, after] = copy.poke.text.split('{count}');
  return {
    body: [
      `<!-- v:${hashOf(svgs.light, svgs.dark)} -->`,
      '<table>',
      '<tr>',
      `<td>${text(before)} <b>${state.pokes}</b> ${text(after)}</td>`,
      `<td align="right"><a href="${esc(href)}">${picture('poke', svgs)}</a></td>`,
      '</tr>',
      '</table>',
    ].join('\n'),
    assets: { 'poke.light.svg': svgs.light, 'poke.dark.svg': svgs.dark },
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

export async function build({ fetch: doFetch, now, readme, token, state }) {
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
    settle(tilesSection(indexPromise, doFetch, token)),
    settle(snakeSection(doFetch, token, now)),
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
export async function runBuild({ now = new Date(), token } = {}) {
  const readme = readRepoText('README.md');
  let state;
  try {
    state = loadState();
  } catch {
    state = undefined;
  }
  const result = await build({ fetch: fetchPublic, now, readme, token, state });
  const names = Object.keys(result.assets);
  for (const name of names) {
    if (!ASSET_NAME.test(name)) throw new Error('bad asset name');
    writeRepoText(['assets', name], result.assets[name]);
  }
  if (result.changed) writeRepoText(['README.md'], result.readme);
  log('build', { assets: names.length, changed: result.changed ? 1 : 0 });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runBuild({ token: process.env.GITHUB_TOKEN });
}
