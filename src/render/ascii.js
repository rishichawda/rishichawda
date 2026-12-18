// Name in ASCII art, drawn as monospace text stretched to a fixed width so the
// columns line up whatever monospace font the viewer has.
import { esc } from './escape.js';
import { CHAR_WIDTH, svgDoc } from './text.js';
import { FONT_MONO, THEMES } from './theme.js';

const ART = [
  ' ____  ___ ____  _   _ ___ ',
  '|  _ \\|_ _/ ___|| | | |_ _|',
  '| |_) || |\\___ \\| |_| || | ',
  '|  _ < | | ___) |  _  || | ',
  '|_| \\_\\___|____/|_| |_|___|',
];

const FONT_SIZE = 13;
const LINE_HEIGHT = 14.95;
const COLUMNS = Math.max(...ART.map((line) => line.length));
const TEXT_WIDTH = +(COLUMNS * CHAR_WIDTH.mono * FONT_SIZE).toFixed(1);
const WIDTH = Math.ceil(TEXT_WIDTH) + 2;
const HEIGHT = Math.ceil(ART.length * LINE_HEIGHT) + 3;

function render(theme) {
  const c = THEMES[theme];
  const style = `text{font-family:${FONT_MONO};font-size:${FONT_SIZE}px;fill:${c.accent};white-space:pre}`;
  const body = ART.map((line, i) => {
    const y = (11.5 + i * LINE_HEIGHT).toFixed(2);
    return `<text x="1" y="${y}" xml:space="preserve" textLength="${TEXT_WIDTH}" lengthAdjust="spacingAndGlyphs">${esc(line.padEnd(COLUMNS))}</text>`;
  }).join('');
  return svgDoc({ width: WIDTH, height: HEIGHT, title: 'RISHI in ASCII art', style, body });
}

export function renderAscii() {
  return { light: render('light'), dark: render('dark') };
}
