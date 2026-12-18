// Colored pill with a short label: link pills (Website, LinkedIn, ...) and the
// small "auto, daily" heading labels.
// By default a white bold label on a solid square-cornered color, the same in
// both themes; the light variant adds a thin outline in the theme's rule color so
// a dark pill keeps its edge on a light page. `options.margin` adds empty space
// to the right inside the image. `color` and `options.textColor`
// may also be `{light, dark}` for a pill that follows the page theme.
import { esc } from './escape.js';
import { fitLine, svgDoc, textWidth } from './text.js';
import { FONT_SANS, THEMES } from './theme.js';

const MAX_TEXT_WIDTH = 300;
const COLOR = /^#[0-9a-fA-F]{6}$/;
const DEFAULTS = { textColor: '#FFFFFF', size: 13, height: 28, padX: 12, bold: true, round: false, margin: 0 };

function perTheme(value) {
  const pair = typeof value === 'string' ? { light: value, dark: value } : value;
  if (!pair || !COLOR.test(pair.light) || !COLOR.test(pair.dark)) throw new TypeError('color must be #RRGGBB');
  return pair;
}

function render(label, fill, ink, o, theme) {
  const c = THEMES[theme];
  const text = fitLine(label, { width: MAX_TEXT_WIDTH, size: o.size, bold: o.bold });
  const width = Math.ceil(textWidth(text, o.size, o.bold) + o.padX * 2);
  const weight = o.bold ? 600 : 400;
  const style = `text{font-family:${FONT_SANS};font-size:${o.size}px;font-weight:${weight};fill:${ink};text-anchor:middle}`;
  const outline = theme === 'light' ? ` stroke="${c.rule}" stroke-width="1"` : '';
  const rx = o.round ? (o.height - 1) / 2 : 4;
  // Baseline that centers a cap-height-ish glyph box vertically.
  const baseline = +(o.height / 2 + o.size * 0.35).toFixed(2);
  const body = `<rect x="0.5" y="0.5" width="${width - 1}" height="${o.height - 1}" rx="${rx}" fill="${fill}"${outline}/>`
    + `<text x="${width / 2}" y="${baseline}">${esc(text)}</text>`;
  // `margin` is empty space to the right of the pill, inside the image, so a row
  // of pills keeps its gaps without relying on whitespace between the images.
  return svgDoc({ width: width + o.margin, height: o.height, title: text, style, body });
}

export function renderLinkPill(label, color, options = {}) {
  const o = { ...DEFAULTS, ...options };
  const fill = perTheme(color);
  const ink = perTheme(o.textColor);
  return {
    light: render(label, fill.light, ink.light, o, 'light'),
    dark: render(label, fill.dark, ink.dark, o, 'dark'),
  };
}
