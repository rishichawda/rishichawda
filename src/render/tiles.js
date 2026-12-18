// Four fact tiles in a row: a large count over a short label.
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

const TILES = [
  ['essays', 'essays on rishikc.com'],
  ['books', 'books on the shelf'],
  ['galleries', 'photo galleries'],
  ['contributions', 'contributions on GitHub'],
];

function render(t, theme, WIDTH) {
  const c = THEMES[theme];
  const grid = WIDTH < WIDE_ROW;
  const cols = grid ? 2 : 4;
  const rows = grid ? 2 : 1;
  const PAD = WIDTH < PHONE ? 12 : 14;
  const labelSize = WIDTH < PHONE ? 12 : 13;
  const TILE_WIDTH = (WIDTH - GAP * (cols - 1)) / cols;
  const total = HEIGHT * rows + GAP * (rows - 1);
  const style = [
    `text{font-family:${FONT_SANS}}`,
    `.num{font-size:${NUMBER_SIZE}px;font-weight:700;fill:${c.heading}}`,
    `.label{font-size:${labelSize}px;fill:${c.body}}`,
  ].join('');
  const numberFont = { width: TILE_WIDTH - PAD * 2, size: NUMBER_SIZE, bold: true };
  const body = TILES.map(([key, label], i) => {
    const x = +((i % cols) * (TILE_WIDTH + GAP)).toFixed(1);
    const y = Math.floor(i / cols) * (HEIGHT + GAP);
    return `<rect x="${x}" y="${y}" width="${TILE_WIDTH}" height="${HEIGHT}" rx="8" fill="${c.surface}"/>`
      + `<text x="${x + PAD}" y="${y + 36}" class="num">${esc(fitLine(formatCount(t[key]), numberFont))}</text>`
      + `<text x="${x + PAD}" y="${y + 59}" class="label">${esc(fitLine(label, { width: TILE_WIDTH - PAD * 2, size: labelSize }))}</text>`;
  }).join('');
  const desc = TILES.map(([key, label]) => `${formatCount(t[key])} ${label}`).join(', ');
  return svgDoc({ width: WIDTH, height: total, title: 'At a glance', desc, style, body });
}

export function renderTiles(t, width = PAGE_WIDTH) {
  return { light: render(t, 'light', width), dark: render(t, 'dark', width) };
}
