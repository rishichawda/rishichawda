// Rows for the two lists (latest writing, recently shipped): a hairline on top,
// text on the left and a muted note on the right, as in the design mock-up.
// Each row is its own image so it can be its own link.
import { esc } from './escape.js';
import { fitLine, svgDoc, textWidth } from './text.js';
import { FONT_SANS, THEMES, PAGE_WIDTH } from './theme.js';

const WIDTH = PAGE_WIDTH;
const ROW_HEIGHT = 38;
const SIZE = 15;
const BASELINE = 25;
const GAP = 16;
// The shipped list leaves 6px of page between its rows.
const SHIPPED_GAP = 6;

function frame(theme, { title, left, right, height }) {
  const c = THEMES[theme];
  const style = [
    `text{font-family:${FONT_SANS};font-size:${SIZE}px;fill:${c.heading}}`,
    `.m{fill:${c.muted}}.b{font-weight:700}.r{text-anchor:end}`,
  ].join('');
  const body = `<rect width="${WIDTH}" height="1" fill="${c.rule}"/>${left}`
    + `<text x="${WIDTH}" y="${BASELINE}" class="m r">${esc(right)}</text>`;
  return svgDoc({ width: WIDTH, height, title, style, body });
}

const room = (right) => WIDTH - textWidth(right, SIZE) - GAP;

// { title, meta }: a linked title and "note, 15 Nov".
export function renderListRow({ title, meta }) {
  const left = fitLine(title, { width: room(meta), size: SIZE });
  const build = (theme) => frame(theme, {
    title: `${title}, ${meta}`,
    left: `<text x="0" y="${BASELINE}">${esc(left)}</text>`,
    right: meta,
    height: ROW_HEIGHT,
  });
  return { light: build('light'), dark: build('dark') };
}

// { name, description, meta }: a bold name, a muted description and "pushed 17 Dec".
export function renderShippedRow({ name, description, meta }) {
  const full = description ? `${name} ${description}` : name;
  const fitted = fitLine(full, { width: room(meta), size: SIZE });
  const bold = fitted.slice(0, name.length);
  const rest = fitted.slice(name.length);
  const build = (theme) => frame(theme, {
    title: `${full}, ${meta}`,
    left: `<text x="0" y="${BASELINE}"><tspan class="b">${esc(bold)}</tspan>`
      + `${rest ? `<tspan class="m" xml:space="preserve">${esc(rest)}</tspan>` : ''}</text>`,
    right: meta,
    height: ROW_HEIGHT + SHIPPED_GAP,
  });
  return { light: build('light'), dark: build('dark') };
}
