// The language-of-the-day pill. Its wording comes from data/readme.json.
import { esc } from './escape.js';
import { fitLine, svgDoc, textWidth } from './text.js';
import { FONT_SANS, THEMES } from './theme.js';

const FONT_SIZE = 12;
const HEIGHT = 22;
const PAD_X = 9;
const MAX_TEXT_WIDTH = 300;

function render(label, template, theme) {
  const c = THEMES[theme];
  const text = fitLine(template.replace('{label}', label), { width: MAX_TEXT_WIDTH, size: FONT_SIZE });
  const width = Math.ceil(textWidth(text, FONT_SIZE) + PAD_X * 2);
  const style = `text{font-family:${FONT_SANS};font-size:${FONT_SIZE}px;fill:${c.heading};text-anchor:middle}`;
  const body = `<rect width="${width}" height="${HEIGHT}" rx="${HEIGHT / 2}" fill="${c.chip}"/>`
    + `<text x="${width / 2}" y="15">${esc(text)}</text>`;
  return svgDoc({ width, height: HEIGHT, title: text, style, body });
}

export function renderPill(label, template) {
  return { light: render(label, template, 'light'), dark: render(label, template, 'dark') };
}
