// Banner: three short lines and a tagline cycle in place with CSS animation.
import { esc } from './escape.js';
import { svgDoc } from './text.js';
import { FONT_MONO, THEMES } from './theme.js';

const LINES = ['Engineer.', 'Photographer.', 'Seeker of Adventures.'];
// The tagline is too long for one line at the design size, so it is split by hand.
const TAGLINE = ['I build tools, photograph the light', 'and write down everything else.'];

const WIDTH = 760;
const HEIGHT = 96;
const CYCLE_S = 12;
const STEP_S = 3;

function render(theme) {
  const c = THEMES[theme];
  const style = [
    `text{font-family:${FONT_MONO};font-weight:600;fill:${c.heading};text-anchor:middle}`,
    '.big{font-size:28px}',
    '.tag{font-size:20px}',
    // Without animation support only the tagline shows; animated, every line
    // starts hidden (fill-mode both) and fades in on its own slot.
    '.c{opacity:0}',
    '.last{opacity:1}',
    `.c{animation:cyc ${CYCLE_S}s linear infinite both}`,
    ...[0, 1, 2, 3].map((i) => `.d${i}{animation-delay:${i * STEP_S}s}`),
    '@keyframes cyc{0%{opacity:0}5%{opacity:1}22%{opacity:1}27%{opacity:0}100%{opacity:0}}',
    '@media (prefers-reduced-motion: reduce){.c{animation:none;opacity:0}.last{opacity:1}}',
  ].join('');
  const lines = LINES.map(
    (line, i) => `<text x="${WIDTH / 2}" y="58" class="big c d${i}">${esc(line)}</text>`,
  ).join('');
  const tagline = `<g class="c last d3">${TAGLINE.map(
    (line, i) => `<text x="${WIDTH / 2}" y="${43 + i * 26}" class="tag">${esc(line)}</text>`,
  ).join('')}</g>`;
  const rules = `<rect x="0" y="0" width="${WIDTH}" height="1" fill="${c.rule}"/>`
    + `<rect x="0" y="${HEIGHT - 1}" width="${WIDTH}" height="1" fill="${c.rule}"/>`;
  return svgDoc({
    width: WIDTH,
    height: HEIGHT,
    title: [...LINES, TAGLINE.join(' ')].join(' '),
    style,
    body: rules + lines + tagline,
  });
}

export function renderBanner() {
  return { light: render('light'), dark: render('dark') };
}
