// Newest-article card: eyebrow with the date, title, summary and tags.
import { esc } from './escape.js';
import { fitLine, svgDoc, wrapLines } from './text.js';
import { FONT_SANS, THEMES, PAGE_WIDTH } from './theme.js';

const PAD_Y = 18;
const GAP = 6;
// Under this width the card has less padding and the title and summary may take a line more.
const PHONE = 400;
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

// Each block: font size, line height, weight, and the most lines it may use.
const BLOCKS = {
  eyebrow: { size: 12, lineHeight: 15, bold: false, lines: 1 },
  title: { size: 19, lineHeight: 24.7, bold: true, lines: 2, phoneLines: 3 },
  summary: { size: 14, lineHeight: 21.7, bold: false, lines: 2, phoneLines: 3 },
  tags: { size: 13, lineHeight: 16, bold: false, lines: 1 },
};
const font = (b, inner) => ({ width: inner, size: b.size, bold: b.bold });

function eyebrow(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) throw new TypeError('article date is not a valid ISO date');
  return `NEWEST ARTICLE, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

function layout(a, WIDTH) {
  const phone = WIDTH < PHONE;
  const inner = WIDTH - (phone ? 16 : 20) * 2;
  const lines = (b) => (phone ? b.phoneLines ?? b.lines : b.lines);
  const text = {
    eyebrow: [eyebrow(a.date)],
    title: wrapLines(a.title, font(BLOCKS.title, inner), lines(BLOCKS.title)),
    summary: wrapLines(a.summary, font(BLOCKS.summary, inner), lines(BLOCKS.summary)),
    tags: [fitLine(a.tags.join(' · '), font(BLOCKS.tags, inner))].filter(Boolean),
  };
  const out = [];
  let y = PAD_Y;
  for (const [cls, lines] of Object.entries(text)) {
    if (!lines.length) continue;
    const b = BLOCKS[cls];
    if (y > PAD_Y) y += GAP;
    for (const line of lines) {
      const baseline = y + (b.lineHeight - b.size) / 2 + b.size * 0.8;
      out.push({ cls, line, y: +baseline.toFixed(1) });
      y += b.lineHeight;
    }
  }
  return { lines: out, height: Math.ceil(y + PAD_Y) };
}

function render(a, theme, WIDTH) {
  const c = THEMES[theme];
  const PAD_X = WIDTH < PHONE ? 16 : 20;
  const { lines, height } = layout(a, WIDTH);
  const style = [
    `text{font-family:${FONT_SANS}}`,
    `.eyebrow{font-size:12px;fill:${c.muted};letter-spacing:0.72px}`,
    `.title{font-size:19px;font-weight:700;fill:${c.heading}}`,
    `.summary{font-size:14px;fill:${c.body}}`,
    `.tags{font-size:13px;fill:${c.accent}}`,
  ].join('');
  const body = `<clipPath id="card"><rect width="${WIDTH}" height="${height}" rx="10"/></clipPath>`
    + `<g clip-path="url(#card)"><rect width="${WIDTH}" height="${height}" fill="${c.surface}"/>`
    + lines.map((l) => `<text x="${PAD_X}" y="${l.y}" class="${l.cls}">${esc(l.line)}</text>`).join('')
    + '</g>';
  return svgDoc({
    width: WIDTH,
    height,
    title: `Newest article: ${fitLine(a.title, { width: 2000, size: 10 })}`,
    desc: fitLine(a.summary, { width: 4000, size: 10 }),
    style,
    body,
  });
}

export function renderCard(a, width = PAGE_WIDTH) {
  return { light: render(a, 'light', width), dark: render(a, 'dark', width) };
}
