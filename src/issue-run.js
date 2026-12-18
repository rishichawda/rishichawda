// Runs the open issues against the interactive state. Three steps, run by the
// issue workflow: `collect` lists the open issues, `apply` changes the state and
// rebuilds the README, `finish` (after the workflow has pushed) closes them. Every
// run handles all open issues with a known title, oldest first, and not only the
// one that started it: the workflow keeps one pending run per group and cancels
// older pending runs, so a run that was cancelled leaves its issue to the next one.
// The issue title is untrusted: it comes from the GitHub API, is matched by the
// strict parser, and is never logged.
import { pathToFileURL } from 'node:url';
import { readRepoText, writeRepoText } from './repo.js';
import { fetchPublic, log as logCounts } from './net.js';
import { applyDrop } from './connect4.js';
import { parseTitle } from './issue.js';
import { applyPoke, loadState, saveState } from './state.js';
import { runBuild } from './build.js';

const { login: OWNER } = JSON.parse(readRepoText('data', 'config.json'));

const UNKNOWN = { changed: false, close: true, lock: false };

// Returns what the workflow should do with the issue: whether the state changed,
// and whether to close and lock it. An issue that changed the state is closed as
// completed and locked. An unknown title (or an account that is not a plain GitHub
// user), and a move that breaks a rule, leave the state alone: they are closed as
// not planned and not locked, so the history shows they were not applied.
export function handleIssue(e, deps = {}) {
  const load = deps.loadState ?? loadState;
  const save = deps.saveState ?? saveState;
  const log = deps.log ?? logCounts;
  const action = parseTitle(e.title);
  if (!action) {
    log('issue', { valid: 0, changed: 0 });
    return { ...UNKNOWN };
  }
  const state = load();
  let next;
  try {
    next = action.kind === 'poke'
      ? applyPoke(state, e.login, e.now)
      : applyDrop(state, e.login, action.side, action.column);
  } catch {
    log('issue', { valid: 0, changed: 0 });
    return { ...UNKNOWN };
  }
  if (next) save(next);
  log('issue', { valid: 1, changed: next ? 1 : 0 });
  return { changed: next !== null, close: true, lock: next !== null };
}

const ISSUES = `https://api.github.com/repos/${OWNER}/${OWNER}/issues`;
const PAGE = 100;

async function call(doFetch, token, method, url, body) {
  const response = await doFetch(url, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'content-type': 'application/json',
      'x-github-api-version': '2022-11-28',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status >= 300) throw new Error('github api error');
  return response;
}

function needToken(deps) {
  if (typeof deps.token !== 'string' || deps.token === '') throw new Error('token required');
}

// The open issues this run handles, oldest first: every one with a known title, and the
// one that started the run whatever its title is (an unknown title is closed as not planned).
// e: { number }. Returns [{ number, title, login, created }].
export async function listIssues(e, deps = {}) {
  needToken(deps);
  const doFetch = deps.fetch ?? fetchPublic;
  const response = await call(doFetch, deps.token, 'GET', `${ISSUES}?state=open&sort=created&direction=asc&per_page=${PAGE}`);
  const items = JSON.parse(await response.text());
  if (!Array.isArray(items)) throw new Error('github api error');
  return items
    .filter((i) => i && !i.pull_request && Number.isSafeInteger(i.number) && i.number > 0
      && typeof i.title === 'string' && typeof i.user?.login === 'string'
      && (parseTitle(i.title) !== null || i.number === e.number))
    .map((i) => ({ number: i.number, title: i.title, login: i.user.login, created: String(i.created_at) }));
}

// Handles each listed issue in order, each at the time it was opened (the poke cooldown counts
// from there). Returns [{ number, completed }]: completed when the issue changed the state.
export function applyIssues(list, deps = {}) {
  const log = deps.log ?? logCounts;
  const outcomes = list.map(({ number, title, login, created }) => {
    const opened = new Date(created);
    const now = Number.isNaN(opened.getTime()) ? new Date() : opened;
    return { number, completed: handleIssue({ title, login, now }, deps).changed };
  });
  log('issues', { open: outcomes.length, changed: outcomes.filter((o) => o.completed).length });
  return outcomes;
}

// Closes the issue: completed and locked when it changed the state, not planned otherwise.
export async function finishIssue(e, deps = {}) {
  const doFetch = deps.fetch ?? fetchPublic;
  const log = deps.log ?? logCounts;
  if (!Number.isSafeInteger(e.number) || e.number < 1) throw new Error('invalid issue number');
  needToken(deps);
  await call(doFetch, deps.token, 'PATCH', `${ISSUES}/${e.number}`, {
    state: 'closed',
    state_reason: e.completed ? 'completed' : 'not_planned',
  });
  if (e.completed) await call(doFetch, deps.token, 'PUT', `${ISSUES}/${e.number}/lock`, { lock_reason: 'resolved' });
  log('issue closed', { locked: e.completed ? 1 : 0 });
}

// Closes every handled issue. One that fails does not stop the others (it stays open and the
// next run handles it again); the step still fails at the end.
export async function finishIssues(outcomes, deps = {}) {
  needToken(deps);
  let failed = 0;
  for (const outcome of outcomes) {
    try {
      await finishIssue(outcome, deps);
    } catch {
      failed += 1;
    }
  }
  (deps.log ?? logCounts)('issues closed', { closed: outcomes.length - failed, failed });
  if (failed > 0) throw new Error('github api error');
}

// The steps hand the list on in this file in the repository folder; it is never committed
// (the commit step stages named paths only, and .gitignore lists it).
const SWEEP_FILE = ['.sweep.json'];

const readSweep = () => {
  const list = JSON.parse(readRepoText(...SWEEP_FILE));
  if (!Array.isArray(list)) throw new Error('invalid sweep file');
  return list;
};

async function main(mode) {
  const token = process.env.GITHUB_TOKEN;
  if (mode === 'collect') {
    const list = await listIssues({ number: Number(process.env.ISSUE_NUMBER) }, { token });
    writeRepoText(SWEEP_FILE, JSON.stringify(list));
    logCounts('collect', { open: list.length });
  } else if (mode === 'apply') {
    const outcomes = applyIssues(readSweep());
    writeRepoText(SWEEP_FILE, JSON.stringify(outcomes));
    // The README is rebuilt when an issue changed the state, so a change shows up at once.
    if (outcomes.some((o) => o.completed)) await runBuild({ now: new Date() });
  } else if (mode === 'finish') {
    await finishIssues(readSweep(), { token });
  } else {
    throw new Error('unknown mode');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv[2]);
}
