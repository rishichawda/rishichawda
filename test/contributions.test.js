import test from 'node:test';
import assert from 'node:assert/strict';
import { CALENDAR_WEEKS, fetchCalendar, fetchTotal, parseDays, parseTotal } from '../src/sources/contributions.js';

// A synthetic contribution page in GitHub's markup: 53 weeks ending on the Sunday
// after `lastDate`, cells in the order GitHub writes them (by weekday, then week).
function cell(date, level) {
  return `<td tabindex="0" data-ix="0" aria-selected="false" style="width: 10px" data-date="${date}" id="c-${date}" data-level="${level}" role="gridcell" class="ContributionCalendar-day"></td>`;
}
function page({ total = 1992, label = 'in the last year', lastDate = '2026-12-12', levelOf = () => 0 } = {}) {
  const last = Date.parse(`${lastDate}T00:00:00Z`);
  const days = [];
  for (let i = 52 * 7 + new Date(last).getUTCDay(); i >= 0; i -= 1) {
    days.push(new Date(last - i * 86_400_000).toISOString().slice(0, 10));
  }
  return `<h2 tabindex="-1" id="js-contribution-activity-description" class="f4">\n  ${total.toLocaleString('en-US')}\n  contributions\n    ${label}\n</h2>`
    + `<table><tbody><tr>${days.map((d) => cell(d, levelOf(d))).join('')}</tr></tbody></table>`;
}
const html = (body, status = 200) => new Response(body, { status, headers: { 'content-type': 'text/html' } });

test('parseDays reads every day cell regardless of attribute order', () => {
  const days = parseDays(`${cell('2026-01-04', 3)}<td data-level="4" class="ContributionCalendar-day" data-date="2026-01-05"></td><td class="other" data-date="2026-01-06" data-level="1"></td>`);
  assert.deepEqual(days, [{ date: '2026-01-04', level: 3 }, { date: '2026-01-05', level: 4 }]);
});

test('parseDays rejects a cell without a date or with a level above 4', () => {
  assert.throws(() => parseDays('<td data-level="1" class="ContributionCalendar-day"></td>'), { message: 'contributions error' });
  assert.throws(() => parseDays(cell('2026-01-04', 9)), { message: 'contributions error' });
  assert.throws(() => parseDays(cell('2026-13-45', 1)), { message: 'contributions error' });
});

test('parseTotal reads the heading and strips thousands separators', () => {
  assert.equal(parseTotal(page({ total: 1992 })), 1992);
  assert.equal(parseTotal(page({ total: 12, label: 'in 2017' })), 12);
  assert.equal(parseTotal(page({ total: 10559, label: 'in 2026' })), 10559);
  assert.throws(() => parseTotal('<h2>nothing</h2>'), { message: 'contributions error' });
  assert.throws(() => parseTotal('<h2 id="js-contribution-activity-description">many contributions in 2026</h2>'), { message: 'contributions error' });
});

test('fetchCalendar returns the last 53 weeks as levels 0 to 4, Sunday first', async () => {
  const calls = [];
  const levelOf = (date) => (date === '2026-12-12' ? 4 : date === '2026-12-11' ? 3 : date === '2026-12-10' ? 2 : date === '2026-12-09' ? 1 : 0);
  const grid = await fetchCalendar(async (url, init) => {
    calls.push({ url, init });
    return html(page({ levelOf }));
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://github.com/users/rishichawda/contributions');
  assert.equal(calls[0].init.headers.authorization, undefined);
  assert.equal(grid.length, CALENDAR_WEEKS);
  assert.equal(CALENDAR_WEEKS, 53);
  assert.ok(grid.every((week) => week.length === 7));
  // 2026-12-12 is a Saturday; the last week is Sun 6 Dec to Sat 12 Dec.
  assert.deepEqual(grid[52], [0, 0, 0, 1, 2, 3, 4]);
  assert.deepEqual(grid[51], [0, 0, 0, 0, 0, 0, 0]);
});

test('fetchCalendar leaves the days after the last one on the page as null', async () => {
  // 2026-12-11 is a Friday: the current week has no Saturday yet.
  const grid = await fetchCalendar(async () => html(page({ lastDate: '2026-12-11', levelOf: (date) => (date === '2026-12-11' ? 2 : 0) })));
  assert.equal(grid.length, 53);
  assert.deepEqual(grid[52], [0, 0, 0, 0, 0, 2, null]);
});

test('fetchCalendar pads on the left with days that have no square when the page has fewer than 53 weeks', async () => {
  // 30 weeks of cells (210 cells, above the sanity floor).
  const days = Array.from({ length: 210 }, (_, i) => cell(new Date(Date.parse('2026-05-17T00:00:00Z') + i * 86_400_000).toISOString().slice(0, 10), 1)).join('');
  const grid = await fetchCalendar(async () => html(`<table>${days}</table>`));
  assert.equal(grid.length, 53);
  assert.deepEqual(grid[0], [null, null, null, null, null, null, null]);
  assert.deepEqual(grid[22], [null, null, null, null, null, null, null]);
  assert.deepEqual(grid[23], [1, 1, 1, 1, 1, 1, 1]);
});

test('fetchCalendar throws a fixed message for a failed or implausible page', async () => {
  await assert.rejects(fetchCalendar(async () => html('secret body', 500)), (e) => e.message === 'contributions error');
  await assert.rejects(fetchCalendar(async () => html('<html>login wall</html>')), { message: 'contributions error' });
  await assert.rejects(fetchCalendar(async () => html(`<table>${cell('2026-01-04', 1)}</table>`)), { message: 'contributions error' });
});

test('fetchTotal sums one page per year since the account was created, without credentials', async () => {
  const calls = [];
  const totals = { 2024: 708, 2025: 1077, 2026: 1972 };
  const total = await fetchTotal(new Date('2026-12-18T12:00:00Z'), async (url, init) => {
    calls.push({ url, init });
    if (url === 'https://api.github.com/users/rishichawda') return new Response(JSON.stringify({ created_at: '2024-03-02T10:00:00Z' }));
    const year = /from=(\d{4})-01-01&to=\1-12-31$/.exec(url)?.[1];
    assert.ok(year, `unexpected url ${url}`);
    return html(page({ total: totals[year], label: `in ${year}` }));
  });
  assert.equal(total, 708 + 1077 + 1972);
  assert.equal(calls.length, 4);
  assert.deepEqual(calls.slice(1).map((c) => c.url.match(/from=(\d{4})/)[1]).sort(), ['2024', '2025', '2026']);
  for (const call of calls) assert.equal(call.init.headers.authorization, undefined);
});

test('fetchTotal throws a fixed message when the user lookup or a year page fails', async () => {
  const now = new Date('2026-12-18T12:00:00Z');
  await assert.rejects(fetchTotal(now, async () => new Response('secret', { status: 403 })), (e) => e.message === 'contributions error');
  await assert.rejects(fetchTotal(now, async () => new Response('not json')), { message: 'contributions error' });
  await assert.rejects(fetchTotal(now, async () => new Response(JSON.stringify({ created_at: 'never' }))), { message: 'contributions error' });
  await assert.rejects(
    fetchTotal(now, async (url) => (url.includes('/users/rishichawda/contributions')
      ? html('boom', 500)
      : new Response(JSON.stringify({ created_at: '2025-01-01T00:00:00Z' })))),
    { message: 'contributions error' },
  );
});
