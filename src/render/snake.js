// "GitHub activity": the last 53 weeks of the contribution calendar drawn the
// way GitHub draws it (squares with 3 px gaps and 2 px corners, five levels, a
// Less to More legend), stretched to the width of the page, with a snake that
// eats its way through the lit squares. The snake heads for the nearest lit
// square, goes around its own body, and disappears after the last one; then
// every square fades back at the same moment and the loop starts again. Plain
// CSS keyframes, no script and no external resources. With reduced motion the
// grid is still and the snake sits at the start.
import { svgDoc } from './text.js';
import { FONT_SANS, PAGE_WIDTH } from './theme.js';

const WEEKS = 53;
const DAYS = 7;
// The image is as wide as the page, like the blocks above and below it, so the
// squares are not GitHub's 10 px but whatever fills that width with GitHub's 3 px gaps.
const WIDTH = PAGE_WIDTH;
const GAP = 3;
const PITCH = (WIDTH + GAP) / WEEKS;
const CELL = PITCH - GAP;
const GRID_HEIGHT = DAYS * PITCH - GAP;
const LEGEND_TOP = GRID_HEIGHT + 10;
const HEIGHT = Math.ceil(LEGEND_TOP + CELL + 2);
// Two decimals are plenty for positions and keep the file small.
const r2 = (value) => +value.toFixed(2);
// Squares behind the head.
const BODY = 6;
const STEP_SECONDS = 0.06;
// A route longer than this is cut, so a calendar that is lit everywhere stays small.
const MAX_STEPS = WEEKS * DAYS * 3;
// After the last segment has vanished: a pause, the fade back, and a pause with
// the whole grid showing before the snake starts over.
const PAUSE = 0.8;
const FADE = 0.8;
const HOLD = 2.5;
const MOVES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// GitHub's own greens, as measured on its profile page, and the legend text colour.
const PALETTE = {
  dark: { levels: ['#151B23', '#033A16', '#196C2E', '#2EA043', '#56D364'], text: '#8B949E', body: '#E8A33D', head: '#FFFFFF' },
  light: { levels: ['#EFF2F5', '#ACEEBB', '#4AC26B', '#2DA44E', '#116329'], text: '#59636E', body: '#E8A33D', head: '#7A4A0A' },
};

// A day with no square (null) stays null. Anything else that is not a level from
// 0 to 4 counts as an empty square.
const levelOf = (value) => {
  if (value === null || value === undefined) return null;
  return Number.isInteger(value) && value >= 0 && value <= 4 ? value : 0;
};
const keyOf = (week, day) => week * DAYS + day;

// The shortest way from `head` to a lit square, as the cells after `head`, or null.
// `body` is oldest first (tail first). A body cell is free again once the tail has
// moved past it, so a path may cross a cell the snake will have left by then.
function routeToNearest(levels, lit, head, body) {
  const bodyIndex = new Map(body.map(([week, day], i) => [keyOf(week, day), i]));
  const seen = new Set([keyOf(...head)]);
  const nodes = [{ cell: head, parent: -1, dist: 0 }];
  for (let q = 0; q < nodes.length; q += 1) {
    const { cell, dist } = nodes[q];
    if (dist > 0 && lit[cell[0]][cell[1]]) {
      const out = [];
      for (let i = q; nodes[i].parent !== -1; i = nodes[i].parent) out.push(nodes[i].cell);
      return out.reverse();
    }
    for (const [dw, dd] of MOVES) {
      const week = cell[0] + dw;
      const day = cell[1] + dd;
      if (week < 0 || week >= WEEKS || day < 0 || day >= DAYS || levels[week][day] === null || seen.has(keyOf(week, day))) continue;
      const held = bodyIndex.get(keyOf(week, day));
      if (held !== undefined && held >= dist + 1) continue;
      seen.add(keyOf(week, day));
      nodes.push({ cell: [week, day], parent: q, dist: dist + 1 });
    }
  }
  return null;
}

// The snake's route as [week, day] cells, one per step, starting at the first
// square (top left). Deterministic: the same calendar always gives the same route.
export function routeOf(levels) {
  const lit = levels.map((week) => week.map((value) => value !== null && value > 0));
  let remaining = lit.flat().filter(Boolean).length;
  const first = levels.flatMap((week, w) => week.map((value, d) => (value === null ? null : [w, d]))).find(Boolean);
  if (!first) return [];
  const path = [first];
  if (lit[first[0]][first[1]]) {
    lit[first[0]][first[1]] = false;
    remaining -= 1;
  }
  while (remaining > 0 && path.length < MAX_STEPS) {
    const body = path.slice(-(BODY + 1));
    // Boxed in by its own body (only in a very dense calendar): pass over it rather than stop.
    const next = routeToNearest(levels, lit, path[path.length - 1], body) ?? routeToNearest(levels, lit, path[path.length - 1], []);
    if (!next) break;
    for (const [week, day] of next) {
      path.push([week, day]);
      if (lit[week][day]) {
        lit[week][day] = false;
        remaining -= 1;
      }
    }
  }
  return path.slice(0, MAX_STEPS);
}

function legend(c) {
  const squares = c.levels.map((color, i) => `<rect x="${r2(i * PITCH)}" y="0" width="${r2(CELL)}" height="${r2(CELL)}" rx="2" fill="${color}"/>`).join('');
  const blockWidth = c.levels.length * PITCH - GAP;
  const left = WIDTH - 34 - blockWidth;
  const mid = LEGEND_TOP + CELL / 2;
  return `<text x="${r2(left - 4)}" y="${r2(mid)}" text-anchor="end" dominant-baseline="central">Less</text>`
    + `<g transform="translate(${r2(left)},${r2(LEGEND_TOP)})">${squares}</g>`
    + `<text x="${r2(left + blockWidth + 4)}" y="${r2(mid)}" dominant-baseline="central">More</text>`;
}

function render(levels, path, theme) {
  const c = PALETTE[theme];
  const last = path.length - 1;
  const hideAt = (last + BODY + 1) * STEP_SECONDS;
  const fadeFrom = hideAt + PAUSE;
  const fadeTo = fadeFrom + FADE;
  const total = fadeTo + HOLD;
  const pct = (seconds) => +((seconds / total) * 100).toFixed(3);
  const px = ([week, day]) => `translate(${r2(week * PITCH)}px,${r2(day * PITCH)}px)`;

  // The first step that reaches each lit square eats it.
  const eatenAt = new Map();
  path.forEach(([week, day], step) => {
    if (levels[week][day] > 0 && !eatenAt.has(keyOf(week, day))) eatenAt.set(keyOf(week, day), step);
  });

  const keyframes = [];
  const cells = [];
  let n = 0;
  for (let week = 0; week < WEEKS; week += 1) {
    for (let day = 0; day < DAYS; day += 1) {
      const level = levels[week][day];
      if (level === null) continue;
      const base = `<rect class="l${level}`;
      const geometry = `x="${r2(week * PITCH)}" y="${r2(day * PITCH)}" width="${r2(CELL)}" height="${r2(CELL)}" rx="2"`;
      const step = eatenAt.get(keyOf(week, day));
      if (step === undefined) {
        cells.push(`${base}" ${geometry}/>`);
        continue;
      }
      n += 1;
      const shade = c.levels[level];
      const empty = c.levels[0];
      const eat = step === 0
        ? `0%,${pct(fadeFrom)}%{fill:${empty}}`
        : `0%,${pct(step * STEP_SECONDS)}%{fill:${shade}}${pct(step * STEP_SECONDS + 0.01)}%,${pct(fadeFrom)}%{fill:${empty}}`;
      keyframes.push(`@keyframes k${n}{${eat}${pct(fadeTo)}%,100%{fill:${shade}}}`);
      cells.push(`${base} a" ${geometry} style="animation-name:k${n}"/>`);
    }
  }

  // One shared route for all seven segments; segment j runs j steps behind the head.
  const moves = path.map((cell, step) => `${pct(step * STEP_SECONDS)}%{transform:${px(cell)}${step === 0 ? ';opacity:1' : ''}}`);
  moves.push(`${pct(hideAt)}%{transform:${px(path[last])};opacity:0}`);
  const segment = (j) => {
    const still = path[Math.min(BODY - j, last)];
    return `<rect class="sg ${j === 0 ? 'sh' : 'sb'}" x="0" y="0" width="${r2(CELL)}" height="${r2(CELL)}" rx="2"`
      + ` style="transform:${px(still)};animation-delay:${(j * STEP_SECONDS).toFixed(2)}s"/>`;
  };
  const snake = Array.from({ length: BODY + 1 }, (_, i) => segment(BODY - i));

  const style = [
    ...c.levels.map((color, level) => `.l${level}{fill:${color}}`),
    `.a{animation-duration:${total.toFixed(2)}s;animation-timing-function:linear;animation-iteration-count:infinite}`,
    `.sg{animation:mv ${total.toFixed(2)}s steps(1,end) infinite both}`,
    `.sb{fill:${c.body}}.sh{fill:${c.head}}`,
    `text{font-family:${FONT_SANS};font-size:12px;fill:${c.text}}`,
    // After the rules above, with the same selectors, so it wins.
    '@media (prefers-reduced-motion: reduce){.a,.sg{animation:none}}',
    `@keyframes mv{${moves.join('')}}`,
    ...keyframes,
  ].join('');
  return svgDoc({
    width: WIDTH,
    height: HEIGHT,
    title: 'Contribution squares for the last year, with a snake',
    style,
    body: cells.join('') + legend(c) + snake.join(''),
  });
}

// `levels`: 53 weeks of 7 days, Sunday first, as fetchCalendar returns: a level
// from 0 to 4, or null for a day without a square.
export function renderSnake(input) {
  if (!Array.isArray(input) || input.length !== WEEKS) throw new TypeError('levels must be 53 weeks');
  for (const week of input) {
    if (!Array.isArray(week) || week.length !== DAYS) throw new TypeError('each week must have 7 days');
  }
  const levels = input.map((week) => week.map(levelOf));
  const path = routeOf(levels);
  if (path.length === 0) throw new TypeError('levels must have at least one day');
  return { light: render(levels, path, 'light'), dark: render(levels, path, 'dark') };
}
