// Contribution data as every visitor sees it: GitHub's public contribution
// pages, fetched without a token. The GraphQL API with a token only returns what
// that token may see, and drops contributions to organizations that require SSO,
// so its numbers are smaller than the ones on the profile page.
import { readRepoText } from '../repo.js';
import { fetchPublic } from '../net.js';

const config = JSON.parse(readRepoText('data', 'config.json'));

export const CALENDAR_WEEKS = 40;
const DAYS = 7;
const MIN_CELLS = 200;
const MS_PER_DAY = 86_400_000;
// GitHub draws five levels (0 to 4); the design has four shades, so the two
// strongest levels share the last one.
const SHADE = [0, 1, 2, 3, 3];

const html = (url, doFetch) => doFetch(url, { headers: { accept: 'text/html' } });

function pageUrl(query = '') {
  return `https://github.com/users/${encodeURIComponent(config.login)}/contributions${query}`;
}

async function pageText(url, doFetch) {
  const response = await html(url, doFetch);
  if (response.status !== 200) throw new Error('contributions error');
  return response.text();
}

// The day cells of a contribution page: [{ date: 'YYYY-MM-DD', level: 0..4 }].
export function parseDays(page) {
  const days = [];
  for (const tag of page.match(/<td\b[^>]*ContributionCalendar-day[^>]*>/g) ?? []) {
    const date = /\bdata-date="(\d{4}-\d{2}-\d{2})"/.exec(tag)?.[1];
    const level = /\bdata-level="(\d)"/.exec(tag)?.[1];
    if (!date || level === undefined || Number.isNaN(Date.parse(date))) throw new Error('contributions error');
    if (Number(level) > 4) throw new Error('contributions error');
    days.push({ date, level: Number(level) });
  }
  return days;
}

// The total in the page heading, e.g. "1,972 contributions in 2026".
export function parseTotal(page) {
  const heading = /<h2[^>]*id="js-contribution-activity-description"[^>]*>([\s\S]*?)<\/h2>/.exec(page)?.[1];
  const count = /([\d,]+)\s+contributions?\s+in\b/.exec(heading ?? '')?.[1];
  if (!count) throw new Error('contributions error');
  return Number(count.replace(/,/g, ''));
}

// Last 40 weeks as levels 0 to 3: one array of 7 per week, Sunday first. Days
// after the last one on the page stay 0.
export async function fetchCalendar(doFetch = fetchPublic) {
  const days = parseDays(await pageText(pageUrl(), doFetch));
  if (days.length < MIN_CELLS) throw new Error('contributions error');
  const weeks = new Map();
  for (const { date, level } of days) {
    const at = Date.parse(`${date}T00:00:00Z`);
    const weekday = new Date(at).getUTCDay();
    const start = at - weekday * MS_PER_DAY;
    if (!weeks.has(start)) weeks.set(start, Array(DAYS).fill(0));
    weeks.get(start)[weekday] = SHADE[level];
  }
  const grid = [...weeks.entries()].sort((a, b) => a[0] - b[0]).map(([, week]) => week);
  const recent = grid.slice(-CALENDAR_WEEKS);
  while (recent.length < CALENDAR_WEEKS) recent.unshift(Array(DAYS).fill(0));
  return recent;
}

// All contributions since the account was created: one page per calendar year,
// each with its own total.
export async function fetchTotal(now, doFetch = fetchPublic) {
  const user = await doFetch(`https://api.github.com/users/${encodeURIComponent(config.login)}`, {
    headers: { accept: 'application/vnd.github+json' },
  });
  if (user.status !== 200) throw new Error('contributions error');
  let created;
  try {
    created = new Date((await user.json()).created_at);
  } catch {
    throw new Error('contributions error');
  }
  if (Number.isNaN(created.getTime())) throw new Error('contributions error');
  const first = created.getUTCFullYear();
  const last = now.getUTCFullYear();
  if (last < first || last - first > 30) throw new Error('contributions error');
  const years = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const totals = await Promise.all(
    years.map(async (year) => parseTotal(await pageText(pageUrl(`?from=${year}-01-01&to=${year}-12-31`), doFetch))),
  );
  return totals.reduce((sum, n) => sum + n, 0);
}
