import test from 'node:test';
import assert from 'node:assert/strict';
import { applyIssues, finishIssue, finishIssues, handleIssue, listIssues } from '../src/issue-run.js';

const emptyState = () => ({
  pokes: 0,
  lastPoke: {},
  board: Array.from({ length: 6 }, () => Array(7).fill(null)),
  turn: 'red',
  lastMover: null,
  moves: 0,
  games: 0,
  recent: [],
});

// In-memory stand-ins for the state file and the log, so no test touches the repo.
function harness(initial = emptyState()) {
  let current = structuredClone(initial);
  const lines = [];
  const saves = [];
  return {
    lines,
    saves,
    get state() {
      return current;
    },
    deps: {
      loadState: () => structuredClone(current),
      saveState: (s) => {
        saves.push(s);
        current = structuredClone(s);
      },
      log: (message, counts) => lines.push({ message, counts }),
    },
  };
}

const NOW = new Date('2026-12-18T06:00:00Z');
const event = (title, login = 'ada', number = 7) => ({ number, title, login, now: NOW });

test('unknown title changes nothing and closes the issue silently', () => {
  const h = harness();
  for (const title of ['hello', 'poke\n', 'connect4|drop|red|9', '', undefined, 42, 'x'.repeat(10000)]) {
    assert.deepEqual(handleIssue(event(title), h.deps), { changed: false, close: true, lock: false });
  }
  assert.equal(h.saves.length, 0);
  assert.deepEqual(h.state, emptyState());
});

test('valid poke updates state', () => {
  const h = harness();
  assert.deepEqual(handleIssue(event('poke'), h.deps), { changed: true, close: true, lock: true });
  assert.equal(h.state.pokes, 1);
  assert.equal(h.state.lastPoke.ada, NOW.toISOString());
});

test('a poke inside the cooldown changes nothing: the issue is closed but not locked', () => {
  const h = harness();
  handleIssue(event('poke'), h.deps);
  const again = handleIssue({ ...event('poke'), now: new Date(NOW.getTime() + 60_000) }, h.deps);
  assert.deepEqual(again, { changed: false, close: true, lock: false });
  assert.equal(h.state.pokes, 1);
  assert.equal(h.saves.length, 1);
});

test('a valid drop updates the board', () => {
  const h = harness();
  assert.deepEqual(handleIssue(event('connect4|drop|red|4'), h.deps), { changed: true, close: true, lock: true });
  assert.equal(h.state.board[0][3], 'red');
  assert.equal(h.state.turn, 'blue');
  assert.equal(h.state.lastMover, 'ada');
});

test('a drop that breaks a rule changes nothing', () => {
  const h = harness();
  assert.deepEqual(handleIssue(event('connect4|drop|blue|4'), h.deps), { changed: false, close: true, lock: false });
  handleIssue(event('connect4|drop|red|4'), h.deps);
  assert.deepEqual(handleIssue(event('connect4|drop|blue|5'), h.deps), { changed: false, close: true, lock: false });
  assert.equal(h.state.moves, 1);
});

test('two events in sequence apply in order', () => {
  const h = harness();
  handleIssue(event('connect4|drop|red|1', 'ada', 1), h.deps);
  handleIssue(event('connect4|drop|blue|1', 'bob', 2), h.deps);
  handleIssue(event('poke', 'ada', 3), h.deps);
  assert.equal(h.state.board[0][0], 'red');
  assert.equal(h.state.board[1][0], 'blue');
  assert.equal(h.state.moves, 2);
  assert.equal(h.state.pokes, 1);
  assert.deepEqual(h.state.recent.map((m) => m.login), ['ada', 'bob']);
});

test('an account that is not a plain GitHub user is treated as an unknown title', () => {
  const h = harness();
  assert.deepEqual(handleIssue(event('poke', 'some-app[bot]'), h.deps), { changed: false, close: true, lock: false });
  assert.deepEqual(handleIssue(event('poke', null), h.deps), { changed: false, close: true, lock: false });
  assert.equal(h.saves.length, 0);
});

test('a state file that cannot be read stops the run instead of closing the issue', () => {
  const deps = {
    loadState: () => {
      throw new Error('invalid state');
    },
    saveState: () => assert.fail('must not save'),
    log: () => {},
  };
  assert.throws(() => handleIssue(event('poke'), deps), { message: 'invalid state' });
});

test('no log line contains the title', () => {
  const h = harness();
  const secret = 'poke-SECRET-TITLE-7f3a';
  const seen = [];
  const original = console.log;
  console.log = (...args) => seen.push(args.join(' '));
  try {
    handleIssue(event(secret), h.deps);
    handleIssue(event('poke', 'secretlogin99'), h.deps);
    handleIssue(event('connect4|drop|red|2', 'secretlogin99'), h.deps);
  } finally {
    console.log = original;
  }
  const everything = JSON.stringify([h.lines, seen]);
  assert.doesNotMatch(everything, /SECRET|secretlogin|connect4|drop/);
  for (const { counts } of h.lines) {
    assert.ok(Object.values(counts).every((value) => typeof value === 'number'));
  }
});

// finishIssue talks to the GitHub API through an injected fetch.
function recorder(status = 200) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init });
    return new Response(null, { status: init.method === 'PUT' ? 204 : status });
  };
  fn.calls = calls;
  return fn;
}

test('finishIssue closes an issue that changed the state as completed and locks it', async () => {
  const doFetch = recorder();
  await finishIssue({ number: 7, completed: true }, { token: 'tok', fetch: doFetch, log: () => {} });
  assert.equal(doFetch.calls.length, 2);
  const [close, lock] = doFetch.calls;
  assert.equal(close.init.method, 'PATCH');
  assert.match(close.url, /^https:\/\/api\.github\.com\/repos\/rishichawda\/rishichawda\/issues\/7$/);
  assert.deepEqual(JSON.parse(close.init.body), { state: 'closed', state_reason: 'completed' });
  assert.equal(lock.init.method, 'PUT');
  assert.match(lock.url, /\/issues\/7\/lock$/);
  assert.deepEqual(JSON.parse(lock.init.body), { lock_reason: 'resolved' });
  assert.equal(new Headers(close.init.headers).get('authorization'), 'Bearer tok');
});

test('finishIssue closes an issue that changed nothing as not planned and does not lock it', async () => {
  const doFetch = recorder();
  await finishIssue({ number: 8, completed: false }, { token: 'tok', fetch: doFetch, log: () => {} });
  assert.equal(doFetch.calls.length, 1);
  assert.deepEqual(JSON.parse(doFetch.calls[0].init.body), { state: 'closed', state_reason: 'not_planned' });
});

test('finishIssue refuses a bad issue number and a missing token, and never echoes them', async () => {
  const doFetch = recorder();
  await assert.rejects(finishIssue({ number: '7/../x', completed: true }, { token: 'tok', fetch: doFetch }), {
    message: 'invalid issue number',
  });
  await assert.rejects(finishIssue({ number: 7, completed: true }, { token: '', fetch: doFetch }), {
    message: 'token required',
  });
  assert.equal(doFetch.calls.length, 0);
});

test('finishIssue fails with a fixed message when the API rejects the call', async () => {
  const doFetch = recorder(403);
  await assert.rejects(
    finishIssue({ number: 7, completed: true }, { token: 'super-secret-token', fetch: doFetch, log: () => {} }),
    (error) => error.message === 'github api error' && !/super-secret-token/.test(String(error.stack)),
  );
});

// The sweep: every run handles all open issues with a known title, oldest first.
const listing = (items, status = 200) => {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(items), { status });
  };
  fn.calls = calls;
  return fn;
};
const issue = (number, title, login = 'ada', extra = {}) => ({
  number, title, user: { login }, created_at: '2026-12-18T06:00:00Z', ...extra,
});

test('listIssues asks for the open issues, oldest first, with the token', async () => {
  const doFetch = listing([]);
  await listIssues({ number: 3 }, { token: 'tok', fetch: doFetch });
  const [call] = doFetch.calls;
  assert.equal(call.url, 'https://api.github.com/repos/rishichawda/rishichawda/issues?state=open&sort=created&direction=asc&per_page=100');
  assert.equal(call.init.method, 'GET');
  assert.equal(new Headers(call.init.headers).get('authorization'), 'Bearer tok');
  assert.equal(call.init.body, undefined);
});

test('listIssues keeps known titles and the issue that started the run, and drops the rest', async () => {
  const doFetch = listing([
    issue(1, 'poke'),
    issue(2, 'a real bug report from the owner'),
    issue(3, 'connect4|drop|red|4', 'bob'),
    issue(4, 'poke', 'ada', { pull_request: {} }),
    issue(5, 'free text that started the run'),
    issue(6, 'poke', 'cy'),
  ]);
  const list = await listIssues({ number: 5 }, { token: 'tok', fetch: doFetch });
  assert.deepEqual(list.map((i) => i.number), [1, 3, 5, 6]);
  assert.deepEqual(list[1], { number: 3, title: 'connect4|drop|red|4', login: 'bob', created: '2026-12-18T06:00:00Z' });
});

test('listIssues ignores entries of the wrong shape and fails with a fixed message', async () => {
  const odd = [null, 7, { number: 'x', title: 'poke', user: { login: 'a' } }, { number: 2, title: 5, user: { login: 'a' } }, { number: 3, title: 'poke' }, issue(4, 'poke')];
  const list = await listIssues({ number: 0 }, { token: 'tok', fetch: listing(odd) });
  assert.deepEqual(list.map((i) => i.number), [4]);
  await assert.rejects(listIssues({ number: 1 }, { token: 'tok', fetch: listing({}) }), { message: 'github api error' });
  await assert.rejects(listIssues({ number: 1 }, { token: 'tok', fetch: listing([], 403) }), { message: 'github api error' });
  await assert.rejects(listIssues({ number: 1 }, { token: '', fetch: listing([]) }), { message: 'token required' });
});

test('applyIssues applies the issues in order, each at the time it was opened, and reports which changed the state', () => {
  const h = harness();
  const list = [
    { number: 1, title: 'connect4|drop|red|1', login: 'ada', created: '2026-12-18T06:00:00Z' },
    { number: 2, title: 'connect4|drop|blue|1', login: 'bob', created: '2026-12-18T06:01:00Z' },
    { number: 3, title: 'connect4|drop|blue|2', login: 'cy', created: '2026-12-18T06:02:00Z' },
    { number: 4, title: 'poke', login: 'ada', created: '2026-12-18T06:03:00Z' },
    { number: 5, title: 'poke', login: 'ada', created: '2026-12-18T06:30:00Z' },
    { number: 6, title: 'poke', login: 'ada', created: '2026-12-18T07:04:00Z' },
  ];
  const outcomes = applyIssues(list, h.deps);
  assert.deepEqual(outcomes, [
    { number: 1, completed: true },
    { number: 2, completed: true },
    { number: 3, completed: false },
    { number: 4, completed: true },
    { number: 5, completed: false },
    { number: 6, completed: true },
  ]);
  assert.equal(h.state.moves, 2);
  assert.equal(h.state.pokes, 2);
  assert.deepEqual(h.lines.at(-1), { message: 'issues', counts: { open: 6, changed: 4 } });
});

test('applyIssues uses the current time when the opening time is not a date', () => {
  const h = harness();
  const outcomes = applyIssues([{ number: 1, title: 'poke', login: 'ada', created: 'undefined' }], h.deps);
  assert.deepEqual(outcomes, [{ number: 1, completed: true }]);
});

test('finishIssues closes every issue, and one that fails does not stop the others', async () => {
  const calls = [];
  const doFetch = async (url, init) => {
    calls.push(`${init.method} ${url.split('/issues/')[1]}`);
    return new Response(null, { status: url.endsWith('/issues/2') ? 500 : 200 });
  };
  const lines = [];
  await assert.rejects(
    finishIssues([{ number: 1, completed: true }, { number: 2, completed: true }, { number: 3, completed: false }], {
      token: 'tok', fetch: doFetch, log: (message, counts) => lines.push({ message, counts }),
    }),
    { message: 'github api error' },
  );
  assert.deepEqual(calls, ['PATCH 1', 'PUT 1/lock', 'PATCH 2', 'PATCH 3']);
  assert.deepEqual(lines.at(-1), { message: 'issues closed', counts: { closed: 2, failed: 1 } });
  await assert.rejects(finishIssues([], { token: '' }), { message: 'token required' });
});
