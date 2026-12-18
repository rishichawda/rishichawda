import test from 'node:test';
import assert from 'node:assert/strict';
import { renderSnake, routeOf } from '../src/render/snake.js';

// A synthetic calendar: level = (week + day) % 4, so every level appears.
const levels = Array.from({ length: 40 }, (_, w) => Array.from({ length: 7 }, (_, d) => (w + d) % 4));
const calendar = (fn) => Array.from({ length: 40 }, (_, w) => Array.from({ length: 7 }, (_, d) => fn(w, d)));
const BODY = 6;

test('renderSnake draws 280 squares in a 40 by 7 grid and a seven-square snake, both themes, well formed', () => {
  const svgs = renderSnake(levels);
  for (const theme of ['light', 'dark']) {
    const svg = svgs[theme];
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="758" height="131" viewBox="0 0 758 131" role="img"><title>[^<]+<\/title>/);
    assert.equal(svg.match(/<svg/g).length, 1);
    assert.equal((svg.match(/<rect class="l[0-3]/g) ?? []).length, 280);
    assert.equal((svg.match(/<rect class="sg /g) ?? []).length, BODY + 1);
    assert.equal((svg.match(/class="sg sh"/g) ?? []).length, 1, 'one head');
    assert.doesNotMatch(svg, /href|url\(|@import|<image|<script|<animate|<set\b|http:\/\/(?!www\.w3\.org)/);
    const spots = [...svg.matchAll(/<rect class="l\d[^"]*" x="(\d+)" y="(\d+)"/g)];
    assert.equal(new Set(spots.map((m) => m[1])).size, 40);
    assert.equal(new Set(spots.map((m) => m[2])).size, 7);
  }
});

test('the route starts at the top left, moves one square at a time and visits every lit square', () => {
  const path = routeOf(levels);
  assert.deepEqual(path[0], [0, 0]);
  for (let i = 1; i < path.length; i += 1) {
    const step = Math.abs(path[i][0] - path[i - 1][0]) + Math.abs(path[i][1] - path[i - 1][1]);
    assert.equal(step, 1, `step ${i}`);
  }
  const seen = new Set(path.map(([w, d]) => `${w},${d}`));
  for (let w = 0; w < 40; w += 1) for (let d = 0; d < 7; d += 1) {
    if (levels[w][d] > 0) assert.ok(seen.has(`${w},${d}`), `lit square ${w},${d} visited`);
  }
  assert.deepEqual(routeOf(levels), path, 'deterministic');
});

test('the snake never runs into its own body', () => {
  for (const cal of [levels, calendar(() => 3), calendar((w, d) => (w === 39 && d === 6 ? 2 : 0))]) {
    const path = routeOf(cal);
    path.forEach((cell, j) => {
      const body = path.slice(Math.max(0, j - BODY), j).map(([w, d]) => `${w},${d}`);
      assert.ok(!body.includes(`${cell[0]},${cell[1]}`), `step ${j} enters the body`);
    });
  }
});

test('the route skips empty areas and is bounded for a calendar lit everywhere', () => {
  const sparse = routeOf(calendar((w, d) => (w === 30 && d === 3 ? 3 : 0)));
  assert.deepEqual(sparse.at(-1), [30, 3]);
  assert.equal(sparse.length, 30 + 3 + 1, 'straight to the only lit square');
  assert.ok(routeOf(calendar(() => 3)).length <= 840);
  assert.deepEqual(routeOf(calendar(() => 0)), [[0, 0]], 'nothing to eat: the snake stays');
});

test('every lit square is eaten once and all of them come back at the same moment', () => {
  const { dark } = renderSnake(levels);
  const lit = levels.flat().filter((v) => v > 0).length;
  const frames = [...dark.matchAll(/@keyframes k(\d+)\{([^@]*?)\}(?=@keyframes|<\/style>)/g)];
  assert.equal(frames.length, lit);
  assert.equal((dark.match(/class="l\d a"/g) ?? []).length, lit);
  assert.equal((dark.match(/animation-name:k\d+/g) ?? []).length, lit);
  // The last two stops of every square are the same: it fades back from the empty color
  // to its own at one shared time, so nothing is re-plotted while the snake is still eating.
  const tails = new Set(frames.map((f) => /([\d.]+)%,([\d.]+)%\{fill:#1E2A22\}([\d.]+)%,100%\{fill:#[0-9A-F]{6}\}$/.exec(f[2]).slice(2, 4).join('|')));
  assert.equal(tails.size, 1, 'one shared fade time');
});

test('the snake is gone before the squares fade back, and moves on one shared route', () => {
  const { dark } = renderSnake(levels);
  const moves = /@keyframes mv\{([^@]*)\}@keyframes k1\{/.exec(dark)[1];
  const stops = [...moves.matchAll(/([\d.]+)%\{transform:translate\((\d+)px,(\d+)px\)(;opacity:(\d))?\}/g)];
  const path = routeOf(levels);
  assert.equal(stops.length, path.length + 1);
  const hide = stops.at(-1);
  assert.equal(hide[5], '0', 'the last stop hides the snake');
  const [, firstFade] = /\{fill:#1E2A22\}([\d.]+)%,100%/.exec(dark);
  assert.ok(Number(firstFade) > Number(hide[1]), 'squares fade back after the snake is gone');
  assert.match(dark, /\.sg\{animation:mv [\d.]+s steps\(1,end\) infinite both\}/);
  // Segment j runs j steps behind the head.
  assert.deepEqual([...dark.matchAll(/class="sg s[bh]"[^>]*animation-delay:([\d.]+)s/g)].map((m) => m[1]), ['0.36', '0.30', '0.24', '0.18', '0.12', '0.06', '0.00']);
});

test('light and dark use different palettes and the reduced-motion rule stills everything', () => {
  const { light, dark } = renderSnake(levels);
  assert.notEqual(light, dark);
  for (const svg of [light, dark]) {
    assert.match(svg, /@media \(prefers-reduced-motion: reduce\)\{\.a,\.sg\{animation:none\}\}/);
    assert.ok(svg.indexOf('@media (prefers-reduced-motion') > svg.indexOf('.sg{animation'), 'media rule after the rules it overrides');
    assert.ok(svg.indexOf('@media (prefers-reduced-motion') > svg.indexOf('.a{animation-duration'));
  }
  assert.match(dark, /#E8A33D/);
  assert.match(dark, /#FFFFFF/);
});

test('renderSnake treats unknown levels as empty and rejects a wrong shape', () => {
  const odd = levels.map((week) => [...week]);
  odd[0][0] = 9;
  odd[0][1] = -1;
  odd[0][2] = 'x';
  const svg = renderSnake(odd).dark;
  assert.match(svg, /<rect class="l0" x="0" y="0"/);
  assert.match(svg, /<rect class="l0" x="0" y="19"/);
  assert.match(svg, /<rect class="l0" x="0" y="38"/);
  assert.throws(() => renderSnake(levels.slice(1)), TypeError);
  assert.throws(() => renderSnake(levels.map((w) => w.slice(1))), TypeError);
  assert.throws(() => renderSnake(null), TypeError);
});
