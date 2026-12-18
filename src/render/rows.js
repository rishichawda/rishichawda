// Rows for the two lists (latest writing, recently shipped): a hairline on top,
// text on the left and a muted note on the right, as in the design mock-up.
// Each row is its own image so it can be its own link. Drawn for a phone, a row
// has two lines instead, because one line would leave the title only a few words.
import { esc } from './escape.js';
import { fitLine, svgDoc, textWidth, wrapLines } from './text.js';
import { FONT_SANS, THEMES, PAGE_WIDTH } from './theme.js';

const ROW_HEIGHT = 38;
const SIZE = 15;
const BASELINE = 25;
const GAP = 16;
// The shipped list leaves 6px of page between its rows.
const SHIPPED_GAP = 6;
// Under this width a row is drawn on two lines.
const PHONE = 400;
const PHONE_PAD = 11;
const PHONE_LINE = 20;
const PHONE_NOTE = 13;

function frame(theme, { title, left, right, height, width }) {
  const c = THEMES[theme];
  const style = [
    `text{font-family:${FONT_SANS};font-size:${SIZE}px;fill:${c.heading}}`,
    `.m{fill:${c.muted}}.b{font-weight:700}.r{text-anchor:end}`,
  ].join('');
  const body = `<rect width="${width}" height="1" fill="${c.rule}"/>${left}`
    + `<text x="${width}" y="${BASELINE}" class="m r">${esc(right)}</text>`;
  return svgDoc({ width, height, title, style, body });
}

// The phone row: lines at fixed steps under a hairline, a muted note under or beside the text.
function phoneFrame(theme, { title, width, height, body }) {
  const c = THEMES[theme];
  const style = [
    `text{font-family:${FONT_SANS};font-size:${SIZE}px;fill:${c.heading}}`,
    `.m{fill:${c.muted}}.b{font-weight:700}.r{text-anchor:end}.n{font-size:${PHONE_NOTE}px}`,
  ].join('');
  return svgDoc({ width, height, title, style, body: `<rect width="${width}" height="1" fill="${c.rule}"/>${body}` });
}

const baselineOf = (line) => PHONE_PAD + line * PHONE_LINE + 15;

// { title, meta }: a linked title and "note, 15 Nov".
export function renderListRow({ title, meta }, width = PAGE_WIDTH) {
  if (width < PHONE) {
    const lines = wrapLines(title, { width, size: SIZE }, 2);
    const height = PHONE_PAD * 2 + lines.length * PHONE_LINE + 4 + 16;
    const build = (theme) => phoneFrame(theme, {
      title: `${title}, ${meta}`,
      width,
      height,
      body: lines.map((line, i) => `<text x="0" y="${baselineOf(i)}">${esc(line)}</text>`).join('')
        + `<text x="0" y="${baselineOf(lines.length - 1) + 4 + 15}" class="m n">${esc(meta)}</text>`,
    });
    return { light: build('light'), dark: build('dark') };
  }
  const left = fitLine(title, { width: width - textWidth(meta, SIZE) - GAP, size: SIZE });
  const build = (theme) => frame(theme, {
    title: `${title}, ${meta}`,
    left: `<text x="0" y="${BASELINE}">${esc(left)}</text>`,
    right: meta,
    height: ROW_HEIGHT,
    width,
  });
  return { light: build('light'), dark: build('dark') };
}

// { name, description, meta }: a bold name, a muted description and "pushed 17 Dec".
export function renderShippedRow({ name, description, meta }, width = PAGE_WIDTH) {
  const full = description ? `${name} ${description}` : name;
  if (width < PHONE) {
    const metaWidth = textWidth(meta, PHONE_NOTE) + GAP;
    const head = fitLine(name, { width: width - metaWidth, size: SIZE, bold: true });
    const lines = description ? wrapLines(description, { width, size: SIZE }, 2) : [];
    const height = PHONE_PAD * 2 + (1 + lines.length) * PHONE_LINE + SHIPPED_GAP;
    const build = (theme) => phoneFrame(theme, {
      title: `${full}, ${meta}`,
      width,
      height,
      body: `<text x="0" y="${baselineOf(0)}" class="b">${esc(head)}</text>`
        + `<text x="${width}" y="${baselineOf(0)}" class="m r n">${esc(meta)}</text>`
        + lines.map((line, i) => `<text x="0" y="${baselineOf(i + 1)}" class="m">${esc(line)}</text>`).join(''),
    });
    return { light: build('light'), dark: build('dark') };
  }
  const fitted = fitLine(full, { width: width - textWidth(meta, SIZE) - GAP, size: SIZE });
  const bold = fitted.slice(0, name.length);
  const rest = fitted.slice(name.length);
  const build = (theme) => frame(theme, {
    title: `${full}, ${meta}`,
    left: `<text x="0" y="${BASELINE}"><tspan class="b">${esc(bold)}</tspan>`
      + `${rest ? `<tspan class="m" xml:space="preserve">${esc(rest)}</tspan>` : ''}</text>`,
    right: meta,
    height: ROW_HEIGHT + SHIPPED_GAP,
    width,
  });
  return { light: build('light'), dark: build('dark') };
}
