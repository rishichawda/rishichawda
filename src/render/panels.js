// Two full-width cards from the design mock-up, each one image that is a link:
// the poke counter with its button, and the "Ask me anything" card.
import { esc } from './escape.js';
import { fitLine, svgDoc, textWidth, wrapLines } from './text.js';
import { FONT_SANS, THEMES, PAGE_WIDTH } from './theme.js';

const WIDTH = PAGE_WIDTH;
const RADIUS = 10;
const BUTTON_HEIGHT = 33;
const BUTTON_SIZE = 14;
const BUTTON_PAD = 16;

function card(height, theme) {
  return `<rect width="${WIDTH}" height="${height}" rx="${RADIUS}" fill="${THEMES[theme].surface}"/>`;
}

function button(label, fill, right, top) {
  const width = Math.ceil(textWidth(label, BUTTON_SIZE, true)) + BUTTON_PAD * 2;
  const x = right - width;
  return `<rect x="${x}" y="${top}" width="${width}" height="${BUTTON_HEIGHT}" rx="6" fill="${fill}"/>`
    + `<text x="${x + width / 2}" y="${top + 21}" class="btn">${esc(label)}</text>`;
}

const buttonStyle = `.btn{font-size:${BUTTON_SIZE}px;font-weight:600;fill:#FFFFFF;text-anchor:middle}`;

// { before, count, after, button: { label, color } }
export function renderPoke({ before, count, after, button: action }) {
  const height = 69;
  const build = (theme) => {
    const c = THEMES[theme];
    const style = [
      `text{font-family:${FONT_SANS}}`,
      `.t{font-size:15px;fill:${c.heading}}.n{font-size:22px;font-weight:700;fill:${c.accent}}`,
      buttonStyle,
    ].join('');
    const body = card(height, theme)
      + `<text x="24" y="40" class="t">${esc(before)} <tspan class="n">${esc(String(count))}</tspan> ${esc(after)}</text>`
      + button(action.label, action.color, WIDTH - 24, 18);
    return svgDoc({ width: WIDTH, height, title: `${before} ${count} ${after}`, desc: action.label, style, body });
  };
  return { light: build('light'), dark: build('dark') };
}

const ASK = { padX: 24, padY: 20, textWidth: 507, titleSize: 17, textSize: 14, line: 21.7, chip: 21 };

// { title, text, chips: [label], button: { label, color } }
export function renderAsk({ title, text, chips, button: action }) {
  const lines = wrapLines(text, { width: ASK.textWidth, size: ASK.textSize }, 4);
  const textHeight = lines.length * ASK.line;
  const height = Math.ceil(ASK.padY * 2 + 20 + 8 + textHeight + 8 + ASK.chip);
  const build = (theme) => {
    const c = THEMES[theme];
    const style = [
      `text{font-family:${FONT_SANS}}`,
      `.h{font-size:${ASK.titleSize}px;font-weight:700;fill:${c.heading}}`,
      `.p{font-size:${ASK.textSize}px;fill:${c.body}}`,
      `.c{font-size:12px;fill:${c.heading};text-anchor:middle}`,
      buttonStyle,
    ].join('');
    let y = ASK.padY;
    let body = card(height, theme) + `<text x="${ASK.padX}" y="${y + 15}" class="h">${esc(title)}</text>`;
    y += 20 + 8;
    body += lines.map((line, i) => `<text x="${ASK.padX}" y="${(y + i * ASK.line + 15).toFixed(1)}" class="p">${esc(line)}</text>`).join('');
    y += textHeight + 8;
    let x = ASK.padX;
    for (const chip of chips) {
      const label = fitLine(chip, { width: 300, size: 12 });
      const width = Math.ceil(textWidth(label, 12) + 18);
      body += `<rect x="${x}" y="${y.toFixed(1)}" width="${width}" height="${ASK.chip}" rx="10.5" fill="${c.chip}"/>`
        + `<text x="${x + width / 2}" y="${(y + 15).toFixed(1)}" class="c">${esc(label)}</text>`;
      x += width + 6;
    }
    body += button(action.label, action.color, WIDTH - 24, (height - BUTTON_HEIGHT) / 2);
    return svgDoc({ width: WIDTH, height, title, desc: `${text} ${chips.join(', ')}. ${action.label}`, style, body });
  };
  return { light: build('light'), dark: build('dark') };
}
