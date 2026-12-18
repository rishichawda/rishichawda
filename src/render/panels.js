// Two full-width cards from the design mock-up, each one image that is a link:
// the poke counter with its button, and the "Ask me anything" card.
import { esc } from './escape.js';
import { fitLine, svgDoc, textWidth, wrapLines } from './text.js';
import { FONT_SANS, THEMES, PAGE_WIDTH } from './theme.js';

const RADIUS = 10;
const BUTTON_HEIGHT = 33;
const BUTTON_SIZE = 14;
const BUTTON_PAD = 16;

function card(width, height, theme) {
  return `<rect width="${width}" height="${height}" rx="${RADIUS}" fill="${THEMES[theme].surface}"/>`;
}

const buttonWidth = (label) => Math.ceil(textWidth(label, BUTTON_SIZE, true)) + BUTTON_PAD * 2;

// `right` is the button's right edge, or its left edge when `fromLeft` is set.
function button(label, fill, right, top, fromLeft = false) {
  const width = buttonWidth(label);
  const x = fromLeft ? right : right - width;
  return `<rect x="${x}" y="${top}" width="${width}" height="${BUTTON_HEIGHT}" rx="6" fill="${fill}"/>`
    + `<text x="${x + width / 2}" y="${top + 21}" class="btn">${esc(label)}</text>`;
}

const buttonStyle = `.btn{font-size:${BUTTON_SIZE}px;font-weight:600;fill:#FFFFFF;text-anchor:middle}`;

// { before, count, after, button: { label, color } }. When the text and the button do not
// fit one row (a phone), the button goes under the text.
export function renderPoke({ before, count, after, button: action }, WIDTH = PAGE_WIDTH) {
  const sentence = textWidth(`${before} ${after}`, 15) + textWidth(String(count), 22, true) + 8;
  const stacked = 24 + sentence + 16 + buttonWidth(action.label) + 24 > WIDTH;
  const height = stacked ? 103 : 69;
  const build = (theme) => {
    const c = THEMES[theme];
    const style = [
      `text{font-family:${FONT_SANS}}`,
      `.t{font-size:15px;fill:${c.heading}}.n{font-size:22px;font-weight:700;fill:${c.accent}}`,
      buttonStyle,
    ].join('');
    const body = card(WIDTH, height, theme)
      + `<text x="24" y="${stacked ? 38 : 40}" class="t">${esc(before)} <tspan class="n">${esc(String(count))}</tspan> ${esc(after)}</text>`
      + (stacked ? button(action.label, action.color, 24, 52, true) : button(action.label, action.color, WIDTH - 24, 18));
    return svgDoc({ width: WIDTH, height, title: `${before} ${count} ${after}`, desc: action.label, style, body });
  };
  return { light: build('light'), dark: build('dark') };
}

const ASK = { padX: 24, padY: 20, textWidth: 507, titleSize: 17, textSize: 14, line: 21.7, chip: 21 };

const CHIP_GAP = 6;
const PHONE = 400;

// The chips in rows no wider than `room`: each is { label, x, row, width }.
function chipRows(chips, room) {
  const out = [];
  let x = 0;
  let row = 0;
  for (const chip of chips) {
    const label = fitLine(chip, { width: Math.min(300, room), size: 12 });
    const width = Math.ceil(textWidth(label, 12) + 18);
    if (x > 0 && x + width > room) {
      x = 0;
      row += 1;
    }
    out.push({ label, x, row, width });
    x += width + CHIP_GAP;
  }
  return out;
}

// { title, text, chips: [label], button: { label, color } }. Narrow, the button goes under
// the chips and the text may use the whole width and more lines.
export function renderAsk({ title, text, chips, button: action }, WIDTH = PAGE_WIDTH) {
  const stacked = WIDTH < PHONE;
  const room = Math.min(ASK.textWidth, WIDTH - ASK.padX * 2 - buttonWidth(action.label) - 24);
  const textRoom = stacked ? WIDTH - ASK.padX * 2 : room;
  // The text column is narrower than the wide one, so it may take more lines; it is never cut.
  const lines = wrapLines(text, { width: textRoom, size: ASK.textSize }, textRoom < ASK.textWidth ? 6 : 4);
  const textHeight = lines.length * ASK.line;
  const placed = chipRows(chips, textRoom);
  const chipHeight = (placed.at(-1)?.row ?? 0) * (ASK.chip + CHIP_GAP) + ASK.chip;
  const height = Math.ceil(ASK.padY * 2 + 20 + 8 + textHeight + 8 + chipHeight + (stacked ? 12 + BUTTON_HEIGHT - ASK.padY + ASK.padY : 0));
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
    let body = card(WIDTH, height, theme) + `<text x="${ASK.padX}" y="${y + 15}" class="h">${esc(title)}</text>`;
    y += 20 + 8;
    body += lines.map((line, i) => `<text x="${ASK.padX}" y="${(y + i * ASK.line + 15).toFixed(1)}" class="p">${esc(line)}</text>`).join('');
    y += textHeight + 8;
    for (const chip of placed) {
      const top = y + chip.row * (ASK.chip + CHIP_GAP);
      const x = ASK.padX + chip.x;
      body += `<rect x="${x}" y="${top.toFixed(1)}" width="${chip.width}" height="${ASK.chip}" rx="10.5" fill="${c.chip}"/>`
        + `<text x="${x + chip.width / 2}" y="${(top + 15).toFixed(1)}" class="c">${esc(chip.label)}</text>`;
    }
    body += stacked
      ? button(action.label, action.color, ASK.padX, height - ASK.padY - BUTTON_HEIGHT, true)
      : button(action.label, action.color, WIDTH - 24, (height - BUTTON_HEIGHT) / 2);
    return svgDoc({ width: WIDTH, height, title, desc: `${text} ${chips.join(', ')}. ${action.label}`, style, body });
  };
  return { light: build('light'), dark: build('dark') };
}
