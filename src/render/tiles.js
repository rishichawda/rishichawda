// Four fact tiles in a row: a large count over a short label.
import { esc } from './escape.js';
import { fitLine, formatCount, svgDoc } from './text.js';
import { FONT_SANS, THEMES, PAGE_WIDTH } from './theme.js';

const WIDTH = PAGE_WIDTH;
const HEIGHT = 77;
const GAP = 10;
const PAD = 14;
const TILE_WIDTH = (WIDTH - GAP * 3) / 4;
const NUMBER_SIZE = 24;

const TILES = [
  ['essays', 'essays on rishikc.com'],
  ['books', 'books on the shelf'],
  ['galleries', 'photo galleries'],
  ['contributions', 'contributions on GitHub'],
];

function render(t, theme) {
  const c = THEMES[theme];
  const style = [
    `text{font-family:${FONT_SANS}}`,
    `.num{font-size:${NUMBER_SIZE}px;font-weight:700;fill:${c.heading}}`,
    `.label{font-size:13px;fill:${c.body}}`,
  ].join('');
  const numberFont = { width: TILE_WIDTH - PAD * 2, size: NUMBER_SIZE, bold: true };
  const body = TILES.map(([key, label], i) => {
    const x = +(i * (TILE_WIDTH + GAP)).toFixed(1);
    return `<rect x="${x}" y="0" width="${TILE_WIDTH}" height="${HEIGHT}" rx="8" fill="${c.surface}"/>`
      + `<text x="${x + PAD}" y="36" class="num">${esc(fitLine(formatCount(t[key]), numberFont))}</text>`
      + `<text x="${x + PAD}" y="59" class="label">${esc(label)}</text>`;
  }).join('');
  const desc = TILES.map(([key, label]) => `${formatCount(t[key])} ${label}`).join(', ');
  return svgDoc({ width: WIDTH, height: HEIGHT, title: 'At a glance', desc, style, body });
}

export function renderTiles(t) {
  return { light: render(t, 'light'), dark: render(t, 'dark') };
}
