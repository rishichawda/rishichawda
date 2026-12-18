import test from 'node:test';
import assert from 'node:assert/strict';
import { renderSnake } from '../src/render/snake.js';
import { fetchCalendar, CALENDAR_WEEKS } from '../src/sources/github.js';

// A synthetic calendar: level = (week + day) % 4, so every level appears.
const levels = Array.from({ length: 40 }, (_, w) => Array.from({ length: 7 }, (_, d) => (w + d) % 4));
const NOW = new Date('2026-12-18T06:00:00Z');
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

function calendarBody(weeks) {
  return { data: { user: { contributionsCollection: { contributionCalendar: { weeks } } } } };
}
const LEVEL_NAMES = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE'];
const fakeWeeks = (count) => Array.from({ length: count }, (_, w) => ({
  contributionDays: Array.from({ length: 7 }, (_, d) => ({ weekday: d, contributionLevel: LEVEL_NAMES[(w + d) % 4] })),
}));

test('renderSnake draws 280 squares in a 40 by 7 grid, both themes, well formed', () => {
  const svgs = renderSnake(levels);
  for (const theme of ['light', 'dark']) {
    const svg = svgs[theme];
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="758" height="131" viewBox="0 0 758 131" role="img"><title>[^<]+<\/title>/);
    assert.equal(svg.match(/<svg/g).length, 1);
    assert.equal((svg.match(/<rect class="l[0-3]"/g) ?? []).length, 280);
    assert.equal((svg.match(/<rect class="st /g) ?? []).length, 7);
    assert.doesNotMatch(svg, /href|url\(|@import|<image|<script|<animate|<set\b|http:\/\/(?!www\.w3\.org)/);
    const xs = new Set([...svg.matchAll(/<rect class="l\d" x="(\d+)" y="(\d+)"/g)].map((m) => m[1]));
    const ys = new Set([...svg.matchAll(/<rect class="l\d" x="(\d+)" y="(\d+)"/g)].map((m) => m[2]));
    assert.equal(xs.size, 40);
    assert.equal(ys.size, 7);
  }
});

test('each square carries its level and its own animation delay along a serpentine path', () => {
  const svg = renderSnake(levels).dark;
  const rects = [...svg.matchAll(/<rect class="l(\d)" x="(\d+)" y="(\d+)"[^>]*animation-delay:([\d.]+)s/g)]
    .map((m) => ({ level: Number(m[1]), x: Number(m[2]), y: Number(m[3]), delay: Number(m[4]) }));
  assert.equal(rects.length, 280);
  rects.forEach((r, i) => assert.equal(r.delay, +(i * 0.06).toFixed(2), `delay ${i}`));
  // First column goes down, the second goes up.
  assert.deepEqual(rects.slice(0, 3).map((r) => [r.x, r.y]), [[0, 0], [0, 19], [0, 38]]);
  assert.deepEqual(rects.slice(7, 9).map((r) => [r.x, r.y]), [[19, 114], [19, 95]]);
  const at = (week, day) => rects.find((r) => r.x === week * 19 && r.y === day * 19);
  assert.equal(at(3, 2).level, levels[3][2]);
  assert.equal(at(39, 6).level, levels[39][6]);
});

test('light and dark use different palettes and the reduced-motion rule stills the grid', () => {
  const { light, dark } = renderSnake(levels);
  assert.notEqual(light, dark);
  for (const svg of [light, dark]) {
    // The rule must target the same selectors that set the animation, or a class rule outranks it.
    assert.match(svg, /@media \(prefers-reduced-motion: reduce\)\{\.l0,\.l1,\.l2,\.l3\{animation:none\}\.st\{display:block\}\}/);
    assert.ok(svg.indexOf('@media (prefers-reduced-motion') > svg.indexOf('.l3{fill:'), 'media rule after the class rules');
    assert.match(svg, /\.st\{display:none\}/);
    for (const level of [0, 1, 2, 3]) assert.match(svg, new RegExp(`@keyframes e${level}\\{`));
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

test('fetchCalendar keeps the last 40 weeks as levels 0 to 3', async () => {
  const calls = [];
  const doFetch = async (url, init) => {
    calls.push({ url, init });
    return json(calendarBody(fakeWeeks(41)));
  };
  const grid = await fetchCalendar('tok', NOW, doFetch);
  assert.equal(grid.length, CALENDAR_WEEKS);
  assert.ok(grid.every((week) => week.length === 7));
  assert.equal(grid[0][0], (1 + 0) % 4);
  assert.equal(grid[39][6], (40 + 6) % 4);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.github.com/graphql');
  const sent = JSON.parse(calls[0].init.body);
  assert.match(sent.query, /contributionLevel/);
  assert.doesNotMatch(sent.query, /contributionCount|totalContributions|repository/);
  assert.equal(sent.variables.to, NOW.toISOString());
});

test('fetchCalendar maps the fourth quartile to level 3 and pads missing weeks and days', async () => {
  const weeks = [{ contributionDays: [{ weekday: 2, contributionLevel: 'FOURTH_QUARTILE' }] }];
  const grid = await fetchCalendar('tok', NOW, async () => json(calendarBody(weeks)));
  assert.equal(grid.length, 40);
  assert.deepEqual(grid[39], [0, 0, 3, 0, 0, 0, 0]);
  assert.deepEqual(grid[0], [0, 0, 0, 0, 0, 0, 0]);
});

test('fetchCalendar rejects bad responses with fixed messages', async () => {
  const bad = [
    calendarBody('nope'),
    calendarBody([{ contributionDays: [{ weekday: 7, contributionLevel: 'NONE' }] }]),
    calendarBody([{ contributionDays: [{ weekday: 1, contributionLevel: 'constructor' }] }]),
    calendarBody([{ contributionDays: [{ weekday: 1, contributionLevel: 'SIXTH_QUARTILE' }] }]),
    calendarBody([{}]),
    { errors: [{ message: 'secret server text' }] },
    { data: { user: null } },
  ];
  for (const body of bad) {
    await assert.rejects(fetchCalendar('tok', NOW, async () => json(body)), { message: 'graphql error' });
  }
  await assert.rejects(fetchCalendar('tok', NOW, async () => json({}, 502)), { message: 'graphql error' });
  await assert.rejects(fetchCalendar('', NOW, async () => assert.fail('no call')), { message: 'token required' });
  await assert.rejects(fetchCalendar('tok', new Date('x'), async () => assert.fail('no call')), { message: 'invalid date' });
});
