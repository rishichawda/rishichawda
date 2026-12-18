// Text fitting and the SVG document frame shared by the renderers.
import { esc } from './escape.js';

// Glyph width estimates as a fraction of the font size. Fonts are never
// measured: the system font differs per viewer, so each character falls into a
// width class with a deliberately generous value for common sans-serif system
// fonts. Bold text is BOLD_FACTOR wider. Monospace glyphs are 0.6em in common
// monospace fonts. Anything wider than the estimate is still clipped by the
// card's clip path.
export const CHAR_WIDTH = {
  narrow: 0.3, // i j l I ! . , : ; ' | and space
  slim: 0.4, // f r t ( ) [ ] -
  wide: 0.85, // m w
  widest: 0.98, // M W @ %
  upper: 0.72, // other capitals
  other: 0.58, // lowercase, digits, everything else
  mono: 0.6,
};
export const BOLD_FACTOR = 1.08;

const NARROW = new Set("ijlI!.,:;'| ");
const SLIM = new Set('frt()[]-');
const WIDE = new Set('mw');
const WIDEST = new Set('MW@%');

function charWidth(ch) {
  if (NARROW.has(ch)) return CHAR_WIDTH.narrow;
  if (SLIM.has(ch)) return CHAR_WIDTH.slim;
  if (WIDE.has(ch)) return CHAR_WIDTH.wide;
  if (WIDEST.has(ch)) return CHAR_WIDTH.widest;
  if (ch >= 'A' && ch <= 'Z') return CHAR_WIDTH.upper;
  return CHAR_WIDTH.other;
}

// Estimated rendered width in px of `text` at `size` px; `bold` widens it.
export function textWidth(text, size, bold = false) {
  let em = 0;
  for (const ch of String(text)) em += charWidth(ch);
  return em * size * (bold ? BOLD_FACTOR : 1);
}

const ELLIPSIS = '…';

function clean(text) {
  return String(text).replace(/\s+/g, ' ').trim();
}

function fits(text, font) {
  return textWidth(text, font.size, font.bold) <= font.width;
}

function withEllipsis(text, font) {
  let chars = [...text];
  while (chars.length && !fits(chars.join('').trimEnd() + ELLIPSIS, font)) chars.pop();
  return chars.join('').trimEnd() + ELLIPSIS;
}

// Cuts one line to fit `font.width` px, ending with an ellipsis when cut.
// font: { width, size, bold }
export function fitLine(text, font) {
  const line = clean(text);
  return fits(line, font) ? line : withEllipsis(line, font);
}

// Greedy word wrap into at most `maxLines` lines that each fit `font.width` px.
// Words longer than a line are broken; the last kept line ends with an
// ellipsis when text was dropped.
export function wrapLines(text, font, maxLines) {
  const lines = [];
  let line = '';
  for (const word of clean(text).split(' ').filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (fits(candidate, font)) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = word;
    while (!fits(line, font)) {
      const chars = [...line];
      let n = chars.length - 1;
      while (n > 1 && !fits(chars.slice(0, n).join(''), font)) n -= 1;
      lines.push(chars.slice(0, n).join(''));
      line = chars.slice(n).join('');
    }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = withEllipsis(kept[maxLines - 1], font);
  return kept;
}

export function formatCount(n) {
  if (!Number.isFinite(n)) throw new TypeError('count must be a finite number');
  return String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function svgDoc({ width, height, title, desc, style, body }) {
  const description = desc ? `<desc>${esc(desc)}</desc>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">`
    + `<title>${esc(title)}</title>${description}<style>${style}</style>${body}</svg>`;
}
