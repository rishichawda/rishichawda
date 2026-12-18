// Banner: three short lines and a tagline cycle in place with CSS animation.
import { esc } from './escape.js';
import { svgDoc } from './text.js';
import { FONT_MONO, THEMES, PAGE_WIDTH } from './theme.js';

const LINES = ['Engineer.', 'Photographer.', 'Seeker of Adventures.'];
// The tagline is too long for one line at the design size, so it is split by hand.
const TAGLINE = ['I build tools, photograph the light', 'and write down everything else.'];

// Below this width the lines are smaller and the tagline wraps to more lines, so
// the text keeps its size when the image is drawn for a phone.
const PHONE = 400;
const HEIGHT = 96;
const PHONE_HEIGHT = 112;
// Four slots of two seconds. A line fades in over about 0.3s, stays, and is gone
// again before the next slot starts, so two lines never overlap.
const CYCLE_S = 8;
const STEP_S = 2;

// The tagline wrapped to `chars` monospace columns.
function wrapMono(text, chars) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line && line.length + 1 + word.length > chars) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  return [...lines, line];
}

function render(theme, WIDTH) {
  const phone = WIDTH < PHONE;
  const HEIGHT_ = phone ? PHONE_HEIGHT : HEIGHT;
  const bigSize = phone ? 22 : 28;
  const tagSize = phone ? 15 : 20;
  const tagLines = phone ? wrapMono(TAGLINE.join(' '), Math.floor((WIDTH - 24) / (0.6 * tagSize))) : TAGLINE;
  const tagStep = phone ? 24 : 26;
  const tagTop = phone ? HEIGHT_ / 2 - ((tagLines.length - 1) * tagStep) / 2 + 5 : 43;
  const c = THEMES[theme];
  const style = [
    `text{font-family:${FONT_MONO};font-weight:600;fill:${c.heading};text-anchor:middle}`,
    `.big{font-size:${bigSize}px}`,
    `.tag{font-size:${tagSize}px}`,
    // Without animation support only the tagline shows; animated, every line
    // starts hidden (fill-mode both) and fades in on its own slot.
    '.c{opacity:0}',
    '.last{opacity:1}',
    `.c{animation:cyc ${CYCLE_S}s linear infinite both}`,
    ...[0, 1, 2, 3].map((i) => `.d${i}{animation-delay:${i * STEP_S}s}`),
    '@keyframes cyc{0%{opacity:0}4%{opacity:1}20%{opacity:1}25%{opacity:0}100%{opacity:0}}',
    '@media (prefers-reduced-motion: reduce){.c{animation:none;opacity:0}.last{opacity:1}}',
  ].join('');
  const lines = LINES.map(
    (line, i) => `<text x="${WIDTH / 2}" y="${phone ? HEIGHT_ / 2 + 8 : 58}" class="big c d${i}">${esc(line)}</text>`,
  ).join('');
  const tagline = `<g class="c last d3">${tagLines.map(
    (line, i) => `<text x="${WIDTH / 2}" y="${tagTop + i * tagStep}" class="tag">${esc(line)}</text>`,
  ).join('')}</g>`;
  const rules = `<rect x="0" y="0" width="${WIDTH}" height="1" fill="${c.rule}"/>`
    + `<rect x="0" y="${HEIGHT_ - 1}" width="${WIDTH}" height="1" fill="${c.rule}"/>`;
  return svgDoc({
    width: WIDTH,
    height: HEIGHT_,
    title: [...LINES, TAGLINE.join(' ')].join(' '),
    style,
    body: rules + lines + tagline,
  });
}

export function renderBanner(width = PAGE_WIDTH) {
  return { light: render('light', width), dark: render('dark', width) };
}
