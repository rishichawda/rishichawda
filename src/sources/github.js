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
