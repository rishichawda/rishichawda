import { readRepoText } from '../repo.js';
import { fetchPublic } from '../net.js';

const config = JSON.parse(readRepoText('data', 'config.json'));
const graphqlUrl = 'https://api.github.com/graphql';

const userQuery = 'query($login:String!){user(login:$login){createdAt}}';
const yearQuery =
  'query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){' +
  'contributionsCollection(from:$from,to:$to){contributionCalendar{totalContributions}}}}';

// All repos the account owns, most recently pushed first. No auth: public data only.
export async function fetchRepos(login, doFetch = fetchPublic) {
  const url = `https://api.github.com/users/${encodeURIComponent(login)}/repos?per_page=100&type=owner&sort=pushed`;
  const response = await doFetch(url, { headers: { accept: 'application/vnd.github+json' } });
  if (response.status !== 200) throw new Error('github error');
  const repos = await response.json();
  if (!Array.isArray(repos)) throw new Error('github error');
  return repos;
}

// Public, non-fork, non-archived repos other than the profile repo, newest push first.
export function pickShipped(repos, n, login) {
  return repos
    .filter(
      (repo) =>
        !repo.fork &&
        !repo.archived &&
        !repo.private &&
        repo.name.toLowerCase() !== login.toLowerCase(),
    )
    .sort((a, b) => Date.parse(b.pushed_at) - Date.parse(a.pushed_at) || a.name.localeCompare(b.name))
    .slice(0, n)
    .map((repo) => ({
      name: repo.name,
      description: repo.description ?? '',
      pushed: repo.pushed_at,
    }));
}

export function sumContributions(years) {
  return years.reduce((sum, count) => sum + count, 0);
}

async function graphql(token, query, variables, doFetch) {
  const response = await doFetch(graphqlUrl, {
    method: 'POST',
    headers: { authorization: `bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  if (response.status !== 200) throw new Error('graphql error');
  let body;
  try {
    body = await response.json();
  } catch {
    throw new Error('graphql error');
  }
  if (!body || body.errors || !body.data) throw new Error('graphql error');
  return body.data;
}

// Total contributions from account creation to now, one GraphQL query per calendar
// year because a contributions range may span at most one year.
export async function fetchContributions(token, doFetch = fetchPublic) {
  if (!token) throw new Error('token required');
  const { login } = config;
  const created = (await graphql(token, userQuery, { login }, doFetch)).user?.createdAt;
  const start = new Date(created);
  if (Number.isNaN(start.getTime())) throw new Error('graphql error');
  const now = new Date();
  const years = [];
  for (let year = start.getUTCFullYear(); year <= now.getUTCFullYear(); year += 1) {
    const from = year === start.getUTCFullYear() ? start : new Date(Date.UTC(year, 0, 1));
    const endOfYear = new Date(Date.UTC(year + 1, 0, 1) - 1);
    const to = endOfYear < now ? endOfYear : now;
    const data = await graphql(
      token,
      yearQuery,
      { login, from: from.toISOString(), to: to.toISOString() },
      doFetch,
    );
    const total = data.user?.contributionsCollection?.contributionCalendar?.totalContributions;
    if (!Number.isInteger(total)) throw new Error('graphql error');
    years.push(total);
  }
  return sumContributions(years);
}

const calendarQuery =
  'query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){' +
  'contributionsCollection(from:$from,to:$to){contributionCalendar{weeks{contributionDays{weekday contributionLevel}}}}}}';
const LEVELS = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 3 };
const WINDOW_DAYS = 300;
export const CALENDAR_WEEKS = 40;

// The contribution calendar for the last 40 weeks as levels only (0 to 3), one
// array of 7 per week (Sunday first). No counts, dates or repository names are
// read out of the response, so nothing but the level of each day is kept.
export async function fetchCalendar(token, now, doFetch = fetchPublic) {
  if (!token) throw new Error('token required');
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) throw new Error('invalid date');
  const from = new Date(now.getTime() - WINDOW_DAYS * 86_400_000);
  const data = await graphql(
    token,
    calendarQuery,
    { login: config.login, from: from.toISOString(), to: now.toISOString() },
    doFetch,
  );
  const weeks = data.user?.contributionsCollection?.contributionCalendar?.weeks;
  if (!Array.isArray(weeks)) throw new Error('graphql error');
  const grid = weeks.map((week) => {
    const column = Array(7).fill(0);
    if (!Array.isArray(week?.contributionDays)) throw new Error('graphql error');
    for (const day of week.contributionDays) {
      const level = day?.contributionLevel;
      if (!Number.isInteger(day?.weekday) || day.weekday < 0 || day.weekday > 6
        || typeof level !== 'string' || !Object.hasOwn(LEVELS, level)) {
        throw new Error('graphql error');
      }
      column[day.weekday] = LEVELS[level];
    }
    return column;
  });
  const recent = grid.slice(-CALENDAR_WEEKS);
  while (recent.length < CALENDAR_WEEKS) recent.unshift(Array(7).fill(0));
  return recent;
}
