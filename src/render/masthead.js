// The name in ASCII art on the left and the spinning camera aperture on the
// right, in one image as wide as the page, as in the design mock-up. The art is
// monospace text stretched to a fixed width so its columns line up whatever
// monospace font the viewer has; the aperture is six blades in a ring that spin
// slowly with CSS.
import { esc } from './escape.js';
import { CHAR_WIDTH, svgDoc } from './text.js';
import { APERTURE, FONT_MONO, THEMES, PAGE_WIDTH } from './theme.js';

const ART = [
  ' ____  ___ ____  _   _ ___ ',
  '|  _ \\|_ _/ ___|| | | |_ _|',
  '| |_) || |\\___ \\| |_| || | ',
  '|  _ < | | ___) |  _  || | ',
  '|_| \\_\\___|____/|_| |_|___|',
];

const HEIGHT = 96;
const FONT_SIZE = 13;
const LINE_HEIGHT = 14.95;
const COLUMNS = Math.max(...ART.map((line) => line.length));
const TEXT_WIDTH = +(COLUMNS * CHAR_WIDTH.mono * FONT_SIZE).toFixed(1);
const ART_HEIGHT = ART.length * LINE_HEIGHT;
const ART_TOP = +((HEIGHT - ART_HEIGHT) / 2).toFixed(2);

const SIZE = 88;
// The aperture is drawn on a 100-unit grid; scale it to its size.
const k = SIZE / 100;
const n = (v) => +(v * k).toFixed(2);
const CENTER = n(50);
const BLADE = [[50, 50], [50, 6], [88, 28]].map(([x, y]) => `${n(x)},${n(y)}`).join(' ');
const APERTURE_TOP = (HEIGHT - SIZE) / 2;

function render(theme, WIDTH) {
  const c = THEMES[theme];
  const style = [
    `text{font-family:${FONT_MONO};font-size:${FONT_SIZE}px;fill:${c.accent};white-space:pre}`,
    `.spin{transform-box:view-box;transform-origin:${CENTER}px ${CENTER}px;animation:spin 12s linear infinite}`,
    '@keyframes spin{to{transform:rotate(360deg)}}',
    '@media (prefers-reduced-motion: reduce){.spin{animation:none}}',
  ].join('');
  const art = ART.map((line, i) => {
    const y = (ART_TOP + 11.5 + i * LINE_HEIGHT).toFixed(2);
    return `<text x="0" y="${y}" xml:space="preserve" textLength="${TEXT_WIDTH}" lengthAdjust="spacingAndGlyphs">${esc(line.padEnd(COLUMNS))}</text>`;
  }).join('');
  const blades = [0, 60, 120, 180, 240, 300].map((deg, i) => {
    const fill = i % 2 === 0 ? APERTURE.blade : APERTURE.bladeShade;
    return `<polygon points="${BLADE}" fill="${fill}" transform="rotate(${deg} ${CENTER} ${CENTER})"/>`;
  }).join('');
  const ring = `<circle cx="${CENTER}" cy="${CENTER}" r="${n(46)}" fill="none" stroke="${c.ring}" stroke-width="${n(4)}"/>`;
  // A nested svg gives the spinning group its own view box to turn around.
  const aperture = `<svg x="${WIDTH - SIZE}" y="${APERTURE_TOP}" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">`
    + `<g class="spin">${blades}</g>${ring}</svg>`;
  return svgDoc({ width: WIDTH, height: HEIGHT, title: 'RISHI in ASCII art, and a camera aperture', style, body: art + aperture });
}

export function renderMasthead(width = PAGE_WIDTH) {
  return { light: render('light', width), dark: render('dark', width) };
}
