import test from 'node:test';
import assert from 'node:assert/strict';
import { finishIssue, handleIssue } from '../src/issue-run.js';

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

test('a poke inside the cooldown changes nothing but the issue is still closed and locked', () => {
  const h = harness();
  handleIssue(event('poke'), h.deps);
  const again = handleIssue({ ...event('poke'), now: new Date(NOW.getTime() + 60_000) }, h.deps);
  assert.deepEqual(again, { changed: false, close: true, lock: true });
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
  assert.deepEqual(handleIssue(event('connect4|drop|blue|4'), h.deps), { changed: false, close: true, lock: true });
  handleIssue(event('connect4|drop|red|4'), h.deps);
  assert.deepEqual(handleIssue(event('connect4|drop|blue|5'), h.deps), { changed: false, close: true, lock: true });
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

test('finishIssue closes a valid issue as completed and locks it', async () => {
  const doFetch = recorder();
  await finishIssue({ number: 7, title: 'poke' }, { token: 'tok', fetch: doFetch, log: () => {} });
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

test('finishIssue closes an unknown title as not planned and does not lock it', async () => {
  const doFetch = recorder();
  await finishIssue({ number: 8, title: 'free text' }, { token: 'tok', fetch: doFetch, log: () => {} });
  assert.equal(doFetch.calls.length, 1);
  assert.deepEqual(JSON.parse(doFetch.calls[0].init.body), { state: 'closed', state_reason: 'not_planned' });
});

test('finishIssue refuses a bad issue number and a missing token, and never echoes them', async () => {
  const doFetch = recorder();
  await assert.rejects(finishIssue({ number: '7/../x', title: 'poke' }, { token: 'tok', fetch: doFetch }), {
    message: 'invalid issue number',
  });
  await assert.rejects(finishIssue({ number: 7, title: 'poke' }, { token: '', fetch: doFetch }), {
    message: 'token required',
  });
  assert.equal(doFetch.calls.length, 0);
});

test('finishIssue fails with a fixed message when the API rejects the call', async () => {
  const doFetch = recorder(403);
  await assert.rejects(
    finishIssue({ number: 7, title: 'poke' }, { token: 'super-secret-token', fetch: doFetch, log: () => {} }),
    (error) => error.message === 'github api error' && !/super-secret-token/.test(String(error.stack)),
  );
});
