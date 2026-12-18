// The Connect Four card from the design mock-up, cut into images so every column
// can be its own link: a left edge, seven column slices (the column's chip on
// top, its part of the board below), a short join and the text on the right. Put
// side by side with no space between them they read as one card on a wide screen.
// On a narrower screen the join closes the board's card with rounded corners and
// the text becomes a card of its own, below it.
import { esc } from './escape.js';
import { svgDoc, wrapLines } from './text.js';
import { FONT_SANS, THEMES, PAGE_WIDTH } from './theme.js';

export const ROWS = 6;
export const COLUMNS = 7;

const CARD_HEIGHT = 244;
const RADIUS = 10;
const EDGE = 20;
const SLICE = 30;
const BOARD_WIDTH = COLUMNS * SLICE;
const JOIN = 20;
const TEXT_WIDTH = PAGE_WIDTH - EDGE - BOARD_WIDTH - JOIN;
// The text card that stands alone under the board: as wide as the text piece it
// replaces, or narrower for a phone, where the column is about 324 px wide.
const CARD_WIDTHS = { narrow: TEXT_WIDTH, phone: 340 };
const CARD_PADDING = 24;
// Empty space above the stacked text card, so it does not touch the board's card.
const CARD_GAP = 12;
const CHIP = { width: 27, height: 18, radius: 3 };
const BOARD_TOP = EDGE + CHIP.height + 5;
const FRAME = { padding: 6, gap: 3, radius: 6, height: 181.3 };
// Seven discs and six gaps fill the frame's inner width.
const DISC = +((BOARD_WIDTH - FRAME.padding * 2 - FRAME.gap * (COLUMNS - 1)) / COLUMNS).toFixed(3);
const PITCH = DISC + FRAME.gap;
const TEXT_GAP = 24;

// Disc colors come from the mock-up. The state's second side is called `blue`
// (the issue title token) but is drawn yellow, as in the mock-up, where the
// frame is the blue part.
const BOARD = {
  dark: { frame: '#1F3D7A', empty: '#14161A', red: '#E04B4B', blue: '#F2C94C' },
  light: { frame: '#2F5DB0', empty: '#E6E8EC', red: '#E04B4B', blue: '#F2C94C' },
};
const SIDE_WORD = { red: 'red', blue: 'yellow' };

const countDiscs = (board, side) => board.flat().filter((cell) => cell === side).length;

function summary(s) {
  return `${countDiscs(s.board, 'red')} red discs, ${countDiscs(s.board, 'blue')} yellow discs, `
    + `${SIDE_WORD[s.turn]} to drop next`;
}

// The card's left edge, with its two left corners rounded.
function renderEdge(theme) {
  const body = `<path d="M${EDGE} 0H${RADIUS}A${RADIUS} ${RADIUS} 0 0 0 0 ${RADIUS}V${CARD_HEIGHT - RADIUS}`
    + `A${RADIUS} ${RADIUS} 0 0 0 ${RADIUS} ${CARD_HEIGHT}H${EDGE}Z" fill="${THEMES[theme].surface}"/>`;
  return svgDoc({ width: EDGE, height: CARD_HEIGHT, title: 'Connect Four card', style: '', body });
}

// One column: the card background, the chip with the column number and this
// column's part of the frame and discs. The frame is drawn at full width and the
// image's own edge cuts it, so only the two end columns show a rounded corner.
function renderSlice(s, index, theme) {
  const t = THEMES[theme];
  const c = BOARD[theme];
  const style = [
    `text{font-family:${FONT_SANS};font-size:11px;font-weight:600;fill:${t.heading};text-anchor:middle}`,
    `.e{fill:${c.empty}}.red{fill:${c.red}}.blue{fill:${c.blue}}`,
  ].join('');
  const left = index * SLICE;
  const discs = [];
  // A disc is wider than its share of the board in the outer columns, so it spills
  // into the next slice. Each slice also draws its neighbours' discs; the image's
  // own edge cuts them, and together the slices show every disc whole.
  for (let column = Math.max(0, index - 1); column <= Math.min(COLUMNS - 1, index + 1); column += 1) {
    for (let row = ROWS - 1; row >= 0; row -= 1) {
      const cls = s.board[row][column] ?? 'e';
      const cx = +(FRAME.padding + DISC / 2 + column * PITCH - left).toFixed(2);
      const cy = +(BOARD_TOP + FRAME.padding + DISC / 2 + (ROWS - 1 - row) * PITCH).toFixed(2);
      discs.push(`<circle class="${cls}" cx="${cx}" cy="${cy}" r="${+(DISC / 2).toFixed(2)}"/>`);
    }
  }
  const body = `<rect width="${SLICE}" height="${CARD_HEIGHT}" fill="${t.surface}"/>`
    + `<rect x="0" y="${EDGE}" width="${CHIP.width}" height="${CHIP.height}" rx="${CHIP.radius}" fill="${t.chip}"/>`
    + `<text x="${CHIP.width / 2}" y="${EDGE + 13}">${index + 1}</text>`
    + `<rect x="${-left}" y="${BOARD_TOP}" width="${BOARD_WIDTH}" height="${FRAME.height}" rx="${FRAME.radius}" fill="${c.frame}"/>`
    + discs.join('');
  return svgDoc({
    width: SLICE,
    height: CARD_HEIGHT,
    title: `Drop a disc in column ${index + 1}`,
    desc: summary(s),
    style,
    body,
  });
}

// The text on the right: title, intro with the counts, and the card's right edge.
function renderText({ title, intro }, theme) {
  const t = THEMES[theme];
  const style = [
    `text{font-family:${FONT_SANS}}`,
    `.h{font-size:17px;font-weight:700;fill:${t.heading}}`,
    `.p{font-size:14px;fill:${t.body}}`,
  ].join('');
  const lines = wrapLines(intro, { width: TEXT_WIDTH - (TEXT_GAP - JOIN) - EDGE, size: 14 }, 3);
  const block = 20 + 8 + lines.length * 21;
  const top = (CARD_HEIGHT - block) / 2;
  const body = `<path d="M0 0H${TEXT_WIDTH - RADIUS}A${RADIUS} ${RADIUS} 0 0 1 ${TEXT_WIDTH} ${RADIUS}V${CARD_HEIGHT - RADIUS}`
    + `A${RADIUS} ${RADIUS} 0 0 1 ${TEXT_WIDTH - RADIUS} ${CARD_HEIGHT}H0Z" fill="${t.surface}"/>`
    + `<text x="${TEXT_GAP - JOIN}" y="${(top + 15).toFixed(1)}" class="h">${esc(title)}</text>`
    + lines.map((line, i) => `<text x="${TEXT_GAP - JOIN}" y="${(top + 28 + 15 + i * 21).toFixed(1)}" class="p">${esc(line)}</text>`).join('');
  return svgDoc({ width: TEXT_WIDTH, height: CARD_HEIGHT, title, desc: intro, style, body });
}

// The piece between the last column and the text. On a wide screen it is only the card's
// surface, so the card reads as one; on a narrower screen it closes the board's card.
function renderJoin(theme, narrow) {
  const fill = THEMES[theme].surface;
  const body = narrow
    ? `<path d="M0 0H${RADIUS}A${RADIUS} ${RADIUS} 0 0 1 ${JOIN} ${RADIUS}V${CARD_HEIGHT - RADIUS}`
      + `A${RADIUS} ${RADIUS} 0 0 1 ${RADIUS} ${CARD_HEIGHT}H0Z" fill="${fill}"/>`
    : `<rect width="${JOIN}" height="${CARD_HEIGHT}" fill="${fill}"/>`;
  return svgDoc({ width: JOIN, height: CARD_HEIGHT, title: 'Connect Four card', style: '', body });
}

// The text as a card of its own, for a screen too narrow for the one-row card. Its height
// follows the lines, and every corner is rounded.
function renderTextCard({ title, intro }, theme, width) {
  const t = THEMES[theme];
  const style = [
    `text{font-family:${FONT_SANS}}`,
    `.h{font-size:17px;font-weight:700;fill:${t.heading}}`,
    `.p{font-size:14px;fill:${t.body}}`,
  ].join('');
  const lines = wrapLines(intro, { width: width - CARD_PADDING * 2, size: 14 }, 4);
  const card = CARD_PADDING * 2 + 20 + 8 + lines.length * 21;
  const height = CARD_GAP + card;
  const top = CARD_GAP + CARD_PADDING;
  const body = `<rect y="${CARD_GAP}" width="${width}" height="${card}" rx="${RADIUS}" fill="${t.surface}"/>`
    + `<text x="${CARD_PADDING}" y="${top + 15}" class="h">${esc(title)}</text>`
    + lines.map((line, i) => `<text x="${CARD_PADDING}" y="${top + 28 + 15 + i * 21}" class="p">${esc(line)}</text>`).join('');
  return svgDoc({ width, height, title, desc: intro, style, body });
}

// `copy`: { title, intro } with the counts already in `intro`.
export function renderConnect4(s, copy) {
  const both = (make) => ({ light: make('light'), dark: make('dark') });
  return {
    edge: both(renderEdge),
    columns: Array.from({ length: COLUMNS }, (_, index) => both((theme) => renderSlice(s, index, theme))),
    join: both((theme) => renderJoin(theme, false)),
    joinNarrow: both((theme) => renderJoin(theme, true)),
    text: both((theme) => renderText(copy, theme)),
    textNarrow: both((theme) => renderTextCard(copy, theme, CARD_WIDTHS.narrow)),
    textPhone: both((theme) => renderTextCard(copy, theme, CARD_WIDTHS.phone)),
  };
}
