// Four fact tiles, each its own image so each can be a link: a large count over a short
// label. Inline images cannot be spaced by the page, so a tile carries the gap to its right
// (and below, in the two-by-two layout) as empty space inside its own file.
import { esc } from './escape.js';
import { fitLine, formatCount, svgDoc } from './text.js';
import { FONT_SANS, THEMES, PAGE_WIDTH } from './theme.js';

const HEIGHT = 77;
const GAP = 10;
const NUMBER_SIZE = 24;
// Under this width the tiles are two by two: four across would leave each one too
// narrow for its label.
const WIDE_ROW = 700;
const PHONE = 400;

export const TILES = [
  ['essays', 'essays on rishikc.com'],
  ['books', 'books on the shelf'],
  ['galleries', 'photo galleries'],
  ['contributions', 'contributions on GitHub'],
];

function render(t, key, theme, WIDTH) {
  const c = THEMES[theme];
  const grid = WIDTH < WIDE_ROW;
  const cols = grid ? 2 : 4;
  const rows = grid ? 2 : 1;
  const PAD = WIDTH < PHONE ? 12 : 14;
  const labelSize = WIDTH < PHONE ? 12 : 13;
  const TILE_WIDTH = (WIDTH - GAP * (cols - 1)) / cols;
  const index = TILES.findIndex(([k]) => k === key);
  const label = TILES[index][1];
  const width = TILE_WIDTH + (index % cols < cols - 1 ? GAP : 0);
  const height = HEIGHT + (Math.floor(index / cols) < rows - 1 ? GAP : 0);
  const count = formatCount(t[key]);
  const style = [
    `text{font-family:${FONT_SANS}}`,
    `.num{font-size:${NUMBER_SIZE}px;font-weight:700;fill:${c.heading}}`,
    `.label{font-size:${labelSize}px;fill:${c.body}}`,
  ].join('');
  const body = `<rect x="0" y="0" width="${TILE_WIDTH}" height="${HEIGHT}" rx="8" fill="${c.surface}"/>`
    + `<text x="${PAD}" y="36" class="num">${esc(fitLine(count, { width: TILE_WIDTH - PAD * 2, size: NUMBER_SIZE, bold: true }))}</text>`
    + `<text x="${PAD}" y="59" class="label">${esc(fitLine(label, { width: TILE_WIDTH - PAD * 2, size: labelSize }))}</text>`;
  return svgDoc({ width, height, title: 'At a glance', desc: `${count} ${label}`, style, body });
}

export function renderTile(t, key, width = PAGE_WIDTH) {
  return { light: render(t, key, 'light', width), dark: render(t, key, 'dark', width) };
}
