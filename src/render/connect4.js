// Connect Four board and column chips, as in the design mock-up's compact row.
// Board and chips share one column pitch, so a row of chip images placed above
// the board lines up with its columns without any CSS.
import { svgDoc } from './text.js';
import { FONT_SANS, THEMES } from './theme.js';

const ROWS = 6;
const COLUMNS = 7;
const PITCH = 34;
const RADIUS = 14;
const WIDTH = COLUMNS * PITCH;
const HEIGHT = ROWS * PITCH;
const CHIP_HEIGHT = 20;

// Disc colors come from the mock-up. The state's second side is called `blue`
// (the issue title token) but is drawn yellow, as in the mock-up, where the
// frame is the blue part.
const BOARD = {
  dark: { frame: '#1F3D7A', empty: '#14161A', red: '#E04B4B', blue: '#F2C94C' },
  light: { frame: '#2F5DB0', empty: '#E6E8EC', red: '#E04B4B', blue: '#F2C94C' },
};
const SIDE_WORD = { red: 'red', blue: 'yellow' };

function countDiscs(board, side) {
  return board.flat().filter((cell) => cell === side).length;
}

function renderBoardTheme(s, theme) {
  const c = BOARD[theme];
  const style = `.f{fill:${c.frame}}.empty{fill:${c.empty}}.red{fill:${c.red}}.blue{fill:${c.blue}}`;
  const circles = [];
  for (let row = ROWS - 1; row >= 0; row -= 1) {
    for (let col = 0; col < COLUMNS; col += 1) {
      const cls = s.board[row][col] ?? 'empty';
      const cx = PITCH / 2 + col * PITCH;
      const cy = PITCH / 2 + (ROWS - 1 - row) * PITCH;
      circles.push(`<circle class="${cls}" cx="${cx}" cy="${cy}" r="${RADIUS}"/>`);
    }
  }
  const title = `Connect Four board: ${countDiscs(s.board, 'red')} red discs, `
    + `${countDiscs(s.board, 'blue')} yellow discs, ${SIDE_WORD[s.turn]} to drop next`;
  const body = `<rect class="f" width="${WIDTH}" height="${HEIGHT}" rx="6"/>${circles.join('')}`;
  return svgDoc({ width: WIDTH, height: HEIGHT, title, style, body });
}

export function renderBoard(s) {
  return { light: renderBoardTheme(s, 'light'), dark: renderBoardTheme(s, 'dark') };
}

function renderChipTheme(column, theme) {
  const t = THEMES[theme];
  const style = `text{font-family:${FONT_SANS};font-size:11px;font-weight:600;fill:${t.heading};text-anchor:middle}`;
  const body = `<rect x="3" width="${PITCH - 6}" height="${CHIP_HEIGHT - 2}" rx="3" fill="${t.chip}"/>`
    + `<text x="${PITCH / 2}" y="13">${column}</text>`;
  return svgDoc({ width: PITCH, height: CHIP_HEIGHT, title: `Column ${column}`, style, body });
}

export function renderColumnChip(column) {
  if (!Number.isInteger(column) || column < 1 || column > COLUMNS) throw new RangeError('column out of range');
  return { light: renderChipTheme(column, 'light'), dark: renderChipTheme(column, 'dark') };
}
