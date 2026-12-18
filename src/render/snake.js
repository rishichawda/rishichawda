// "GitHub activity": the last 40 weeks of the contribution calendar as a grid
// of squares (levels only) with a snake that eats its way through the lit ones, as
// in the design mock-up (green levels, an orange body, a white head). The snake
// heads for the nearest lit square, goes around its own body, and disappears after
// the last one; then every square fades back at the same moment and the loop
// starts again. Plain CSS keyframes, no script and no external resources. With
// reduced motion the grid is still and the snake sits at the start.
import { svgDoc } from './text.js';

const WEEKS = 40;
const DAYS = 7;
const CELL = 17;
const GAP = 2;
const PITCH = CELL + GAP;
const WIDTH = WEEKS * PITCH - GAP;
const HEIGHT = DAYS * PITCH - GAP;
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

const PALETTE = {
  dark: { l0: '#1E2A22', l1: '#235A3A', l2: '#2F8F57', l3: '#4ADE80', body: '#E8A33D', head: '#FFFFFF' },
  light: { l0: '#E6E8EC', l1: '#A7E3BF', l2: '#4FB67F', l3: '#15803D', body: '#E8A33D', head: '#7A4A0A' },
};

const levelOf = (value) => (Number.isInteger(value) && value >= 1 && value <= 3 ? value : 0);
const keyOf = (week, day) => week * DAYS + day;

// The shortest way from `head` to a lit square, as the cells after `head`, or null.
// `body` is oldest first (tail first). A body cell is free again once the tail has
// moved past it, so a path may cross a cell the snake will have left by then.
function routeToNearest(lit, head, body) {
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
      if (week < 0 || week >= WEEKS || day < 0 || day >= DAYS || seen.has(keyOf(week, day))) continue;
      const held = bodyIndex.get(keyOf(week, day));
      if (held !== undefined && held >= dist + 1) continue;
      seen.add(keyOf(week, day));
      nodes.push({ cell: [week, day], parent: q, dist: dist + 1 });
    }
  }
  return null;
}

// The snake's route as [week, day] cells, one per step, starting at the top left.
// Deterministic: the same calendar always gives the same route.
export function routeOf(levels) {
  const lit = levels.map((week) => week.map((value) => levelOf(value) > 0));
  let remaining = lit.flat().filter(Boolean).length;
  const path = [[0, 0]];
  if (lit[0][0]) {
    lit[0][0] = false;
    remaining -= 1;
  }
  while (remaining > 0 && path.length < MAX_STEPS) {
    const body = path.slice(-(BODY + 1));
    const next = routeToNearest(lit, path[path.length - 1], body);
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

function render(levels, path, theme) {
  const c = PALETTE[theme];
  const last = path.length - 1;
  const hideAt = (last + BODY + 1) * STEP_SECONDS;
  const fadeFrom = hideAt + PAUSE;
  const fadeTo = fadeFrom + FADE;
  const total = fadeTo + HOLD;
  const pct = (seconds) => +((seconds / total) * 100).toFixed(3);
  const px = ([week, day]) => `translate(${week * PITCH}px,${day * PITCH}px)`;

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
      const base = `<rect class="l${level}`;
      const geometry = `x="${week * PITCH}" y="${day * PITCH}" width="${CELL}" height="${CELL}" rx="1"`;
      const step = eatenAt.get(keyOf(week, day));
      if (step === undefined) {
        cells.push(`${base}" ${geometry}/>`);
        continue;
      }
      n += 1;
      const shade = c[`l${level}`];
      const eat = step === 0
        ? `0%,${pct(fadeFrom)}%{fill:${c.l0}}`
        : `0%,${pct(step * STEP_SECONDS)}%{fill:${shade}}${pct(step * STEP_SECONDS + 0.01)}%,${pct(fadeFrom)}%{fill:${c.l0}}`;
      keyframes.push(`@keyframes k${n}{${eat}${pct(fadeTo)}%,100%{fill:${shade}}}`);
      cells.push(`${base} a" ${geometry} style="animation-name:k${n}"/>`);
    }
  }

  // One shared route for all seven segments; segment j runs j steps behind the head.
  const moves = path.map((cell, step) => `${pct(step * STEP_SECONDS)}%{transform:${px(cell)}${step === 0 ? ';opacity:1' : ''}}`);
  moves.push(`${pct(hideAt)}%{transform:${px(path[last])};opacity:0}`);
  const segment = (j) => {
    const still = path[Math.min(BODY - j, last)];
    return `<rect class="sg ${j === 0 ? 'sh' : 'sb'}" x="0" y="0" width="${CELL}" height="${CELL}" rx="1"`
      + ` style="transform:${px(still)};animation-delay:${(j * STEP_SECONDS).toFixed(2)}s"/>`;
  };
  const snake = Array.from({ length: BODY + 1 }, (_, i) => segment(BODY - i));

  const style = [
    ...[0, 1, 2, 3].map((level) => `.l${level}{fill:${c[`l${level}`]}}`),
    `.a{animation-duration:${total.toFixed(2)}s;animation-timing-function:linear;animation-iteration-count:infinite}`,
    `.sg{animation:mv ${total.toFixed(2)}s steps(1,end) infinite both}`,
    `.sb{fill:${c.body}}.sh{fill:${c.head}}`,
    // After the rules above, with the same selectors, so it wins.
    '@media (prefers-reduced-motion: reduce){.a,.sg{animation:none}}',
    `@keyframes mv{${moves.join('')}}`,
    ...keyframes,
  ].join('');
  return svgDoc({
    width: WIDTH,
    height: HEIGHT,
    title: 'Contribution squares for the last 40 weeks, with a snake',
    style,
    body: cells.join('') + snake.join(''),
  });
}

// `levels`: 40 weeks of 7 levels (0 to 3), Sunday first, as fetchCalendar returns.
export function renderSnake(input) {
  if (!Array.isArray(input) || input.length !== WEEKS) throw new TypeError('levels must be 40 weeks');
  for (const week of input) {
    if (!Array.isArray(week) || week.length !== DAYS) throw new TypeError('each week must have 7 days');
  }
  const levels = input.map((week) => week.map(levelOf));
  const path = routeOf(levels);
  return { light: render(levels, path, 'light'), dark: render(levels, path, 'dark') };
}
