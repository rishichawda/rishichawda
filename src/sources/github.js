import { fetchPublic } from '../net.js';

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
