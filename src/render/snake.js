// "GitHub activity": the last 40 weeks of the contribution calendar as a grid
// of squares (levels only) with a snake that eats its way through it, as in the
// design mock-up (green levels, an orange body, a white head). Plain CSS
// keyframes, no script and no external resources; with reduced motion the grid
// is still and the snake sits at the start.
import { svgDoc } from './text.js';

const WEEKS = 40;
const DAYS = 7;
const CELL = 17;
const GAP = 2;
const PITCH = CELL + GAP;
const WIDTH = WEEKS * PITCH - GAP;
const HEIGHT = DAYS * PITCH - GAP;
const BODY = 6;
const STEP_SECONDS = 0.06;
// Steps the grid stays whole at the end of a cycle, before the snake starts over.
const REST = 24;

const PALETTE = {
  dark: { l0: '#1E2A22', l1: '#235A3A', l2: '#2F8F57', l3: '#4ADE80', body: '#E8A33D', head: '#FFFFFF' },
  light: { l0: '#E6E8EC', l1: '#A7E3BF', l2: '#4FB67F', l3: '#15803D', body: '#E8A33D', head: '#7A4A0A' },
};

// Column by column, down then up, so the snake visits every square once.
function pathCells() {
  const cells = [];
  for (let week = 0; week < WEEKS; week += 1) {
    for (let i = 0; i < DAYS; i += 1) cells.push([week, week % 2 === 0 ? i : DAYS - 1 - i]);
  }
  return cells;
}

const pct = (steps, total) => +((steps / total) * 100).toFixed(4);

function render(levels, theme) {
  const c = PALETTE[theme];
  const path = pathCells();
  const total = path.length + BODY + 2 + REST;
  const eatenAt = pct(path.length + BODY + 2, total);
  const keyframes = [0, 1, 2, 3].map((level) => (
    `@keyframes e${level}{0%{fill:${c.head}}${pct(1, total)}%{fill:${c.body}}`
    + `${pct(BODY + 1, total)}%{fill:${c.l0}}${eatenAt}%{fill:${c[`l${level}`]}}}`
  ));
  const style = [
    ...[0, 1, 2, 3].map((level) => `.l${level}{fill:${c[`l${level}`]};animation:e${level} ${(total * STEP_SECONDS).toFixed(2)}s steps(1,end) infinite}`),
    '.st{display:none}',
    `.sb{fill:${c.body}}.sh{fill:${c.head}}`,
    // Same specificity as the .l rules above and later in the sheet, so it wins.
    '@media (prefers-reduced-motion: reduce){.l0,.l1,.l2,.l3{animation:none}.st{display:block}}',
    ...keyframes,
  ].join('');
  const cells = path.map(([week, day], step) => {
    const level = levels[week]?.[day] ?? 0;
    const cls = `l${Number.isInteger(level) && level >= 1 && level <= 3 ? level : 0}`;
    return `<rect class="${cls}" x="${week * PITCH}" y="${day * PITCH}" width="${CELL}" height="${CELL}" rx="1"`
      + ` style="animation-delay:${(step * STEP_SECONDS).toFixed(2)}s"/>`;
  });
  // The still snake for reduced motion: the first squares of the path.
  const still = path.slice(0, BODY + 1).map(([week, day], i) => (
    `<rect class="st ${i === BODY ? 'sh' : 'sb'}" x="${week * PITCH}" y="${day * PITCH}" width="${CELL}" height="${CELL}" rx="1"/>`
  ));
  return svgDoc({
    width: WIDTH,
    height: HEIGHT,
    title: 'Contribution squares for the last 40 weeks, with a snake',
    style,
    body: cells.join('') + still.join(''),
  });
}

// `levels`: 40 weeks of 7 levels (0 to 3), Sunday first, as fetchCalendar returns.
export function renderSnake(levels) {
  if (!Array.isArray(levels) || levels.length !== WEEKS) throw new TypeError('levels must be 40 weeks');
  for (const week of levels) {
    if (!Array.isArray(week) || week.length !== DAYS) throw new TypeError('each week must have 7 days');
  }
  return { light: render(levels, 'light'), dark: render(levels, 'dark') };
}
