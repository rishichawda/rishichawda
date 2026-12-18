// Runs one opened issue against the interactive state. Two steps, run by the
// issue workflow: `apply` changes the state and rebuilds the README, `finish`
// (after the workflow has pushed) closes the issue and locks it. The issue title
// is untrusted: it reaches this file only through an environment variable, is
// matched by the strict parser, and is never logged.
import { pathToFileURL } from 'node:url';
import { readRepoText } from './repo.js';
import { fetchPublic, log as logCounts } from './net.js';
import { applyDrop } from './connect4.js';
import { parseTitle } from './issue.js';
import { applyPoke, loadState, saveState } from './state.js';
import { runBuild } from './build.js';

const { login: OWNER } = JSON.parse(readRepoText('data', 'config.json'));

const UNKNOWN = { changed: false, close: true, lock: false };

// Returns what the workflow should do with the issue: whether the state changed,
// and whether to close and lock it. An unknown title (or an account that is not a
// plain GitHub user) is closed without a lock. A move that breaks a rule leaves
// the state alone and is still closed and locked.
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
  return { changed: next !== null, close: true, lock: true };
}

async function call(doFetch, token, method, path, body) {
  const response = await doFetch(`https://api.github.com/repos/${OWNER}/${OWNER}/issues/${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'content-type': 'application/json',
      'x-github-api-version': '2022-11-28',
    },
    body: JSON.stringify(body),
  });
  if (response.status >= 300) throw new Error('github api error');
}

// Closes the issue (completed for a known title, not planned for anything else)
// and locks it when the title was a known one.
export async function finishIssue(e, deps = {}) {
  const doFetch = deps.fetch ?? fetchPublic;
  const log = deps.log ?? logCounts;
  if (!Number.isSafeInteger(e.number) || e.number < 1) throw new Error('invalid issue number');
  if (typeof deps.token !== 'string' || deps.token === '') throw new Error('token required');
  const known = parseTitle(e.title) !== null;
  await call(doFetch, deps.token, 'PATCH', `${e.number}`, {
    state: 'closed',
    state_reason: known ? 'completed' : 'not_planned',
  });
  if (known) await call(doFetch, deps.token, 'PUT', `${e.number}/lock`, { lock_reason: 'resolved' });
  log('issue closed', { locked: known ? 1 : 0 });
}

function eventFromEnv() {
  return {
    number: Number(process.env.ISSUE_NUMBER),
    title: process.env.ISSUE_TITLE,
    login: process.env.ISSUE_LOGIN,
    now: new Date(),
  };
}

async function main(mode) {
  const e = eventFromEnv();
  if (mode === 'apply') {
    const { changed } = handleIssue(e);
    // The README is rebuilt on every opened issue, so a change shows up at once.
    if (changed) await runBuild({ now: e.now, token: process.env.GITHUB_TOKEN });
  } else if (mode === 'finish') {
    await finishIssue(e, { token: process.env.GITHUB_TOKEN });
  } else {
    throw new Error('unknown mode');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv[2]);
}
