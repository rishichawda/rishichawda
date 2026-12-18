import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTitle } from '../src/issue.js';
import { applyPoke } from '../src/state.js';

const HOUR_MS = 3_600_000;

function emptyState() {
  return {
    pokes: 0,
    lastPoke: {},
    board: Array.from({ length: 6 }, () => Array(7).fill(null)),
    turn: 'red',
    lastMover: null,
    moves: 0,
    games: 0,
    recent: [],
  };
}

test('parseTitle accepts poke', () => {
  assert.deepEqual(parseTitle('poke'), { kind: 'poke' });
});

test('parseTitle accepts a valid drop', () => {
  assert.deepEqual(parseTitle('connect4|drop|red|1'), { kind: 'drop', side: 'red', column: 1 });
  assert.deepEqual(parseTitle('connect4|drop|blue|7'), { kind: 'drop', side: 'blue', column: 7 });
  assert.equal(typeof parseTitle('connect4|drop|blue|4').column, 'number');
});

test('parseTitle rejects shell metacharacters', () => {
  for (const title of [
    'poke; rm -rf /',
    'poke && id',
    '$(poke)',
    '`poke`',
    'poke|',
    'connect4|drop|red|1; id',
    'connect4|drop|red|$(1)',
    'connect4|drop|red|1 | cat',
    'connect4|drop|red|1>out',
  ]) {
    assert.equal(parseTitle(title), null, title);
  }
});

test('parseTitle rejects a title with a newline', () => {
  assert.equal(parseTitle('poke\n'), null);
  assert.equal(parseTitle('poke\nextra'), null);
  assert.equal(parseTitle('connect4|drop|red|1\n'), null);
  assert.equal(parseTitle('connect4|drop|red|1\r\n'), null);
  assert.equal(parseTitle('\npoke'), null);
});

test('parseTitle rejects a 10000-character title', () => {
  assert.equal(parseTitle('a'.repeat(10_000)), null);
  assert.equal(parseTitle(`poke${' '.repeat(9_996)}`), null);
  assert.equal(parseTitle(`connect4|drop|red|1${'|1'.repeat(5_000)}`), null);
});

test('parseTitle rejects column 8', () => {
  assert.equal(parseTitle('connect4|drop|red|8'), null);
  assert.equal(parseTitle('connect4|drop|blue|9'), null);
});

test('parseTitle rejects column 0, extra fields and multi-digit columns', () => {
  assert.equal(parseTitle('connect4|drop|red|0'), null);
  assert.equal(parseTitle('connect4|drop|red|1|extra'), null);
  assert.equal(parseTitle('connect4|drop|red|10'), null);
  assert.equal(parseTitle('connect4|drop|red|'), null);
  assert.equal(parseTitle('connect4|drop|red'), null);
});

test('parseTitle rejects uppercase, padding and unknown sides', () => {
  assert.equal(parseTitle('Poke'), null);
  assert.equal(parseTitle('POKE'), null);
  assert.equal(parseTitle('Connect4|drop|red|1'), null);
  assert.equal(parseTitle('connect4|drop|RED|1'), null);
  assert.equal(parseTitle('connect4|drop|green|1'), null);
  assert.equal(parseTitle(' poke'), null);
  assert.equal(parseTitle('poke '), null);
  assert.equal(parseTitle(' connect4|drop|red|1'), null);
  assert.equal(parseTitle('connect4|drop|red|1 '), null);
  assert.equal(parseTitle('poke\t'), null);
  assert.equal(parseTitle(''), null);
});

test('parseTitle rejects unicode digits', () => {
  assert.equal(parseTitle('connect4|drop|red|١'), null);
  assert.equal(parseTitle('connect4|drop|red|１'), null);
});

test('parseTitle rejects non-strings', () => {
  for (const value of [undefined, null, 4, 0, true, ['poke'], { toString: () => 'poke' }, () => 'poke', Symbol('poke'), 10n]) {
    assert.equal(parseTitle(value), null);
  }
  assert.equal(parseTitle(), null);
});

test('parseTitle never throws and never echoes the title', () => {
  const logs = [];
  const original = console.log;
  console.log = (...args) => logs.push(args);
  try {
    parseTitle('secret title');
    parseTitle(Object.create(null));
  } finally {
    console.log = original;
  }
  assert.deepEqual(logs, []);
});

test('applyPoke counts a first poke and records the time', () => {
  const now = new Date('2026-12-18T10:00:00Z');
  const next = applyPoke(emptyState(), 'octocat', now);
  assert.equal(next.pokes, 1);
  assert.equal(next.lastPoke.octocat, '2026-12-18T10:00:00.000Z');
});

test('applyPoke does not mutate its input', () => {
  const state = emptyState();
  state.lastPoke.octocat = '2026-12-18T08:00:00.000Z';
  const before = structuredClone(state);
  const next = applyPoke(state, 'octocat', new Date('2026-12-18T10:00:00Z'));
  assert.deepEqual(state, before);
  assert.notEqual(next, state);
  assert.notEqual(next.lastPoke, state.lastPoke);
  assert.notEqual(next.board, state.board);
});

test('applyPoke blocks a second poke within an hour', () => {
  const first = applyPoke(emptyState(), 'octocat', new Date('2026-12-18T10:00:00Z'));
  assert.equal(applyPoke(first, 'octocat', new Date('2026-12-18T10:30:00Z')), null);
});

test('applyPoke counts after an hour', () => {
  const first = applyPoke(emptyState(), 'octocat', new Date('2026-12-18T10:00:00Z'));
  const second = applyPoke(first, 'octocat', new Date('2026-12-18T11:00:01Z'));
  assert.equal(second.pokes, 2);
});

test('applyPoke allows exactly one hour later and blocks one millisecond short', () => {
  const t0 = new Date('2026-12-18T10:00:00Z');
  const first = applyPoke(emptyState(), 'octocat', t0);
  assert.equal(applyPoke(first, 'octocat', new Date(t0.getTime() + HOUR_MS)).pokes, 2);
  assert.equal(applyPoke(first, 'octocat', new Date(t0.getTime() + HOUR_MS - 1)), null);
});

test('applyPoke allows a different login immediately', () => {
  const t0 = new Date('2026-12-18T10:00:00Z');
  const first = applyPoke(emptyState(), 'octocat', t0);
  const second = applyPoke(first, 'hubot', t0);
  assert.equal(second.pokes, 2);
  assert.equal(second.lastPoke.octocat, t0.toISOString());
  assert.equal(second.lastPoke.hubot, t0.toISOString());
});

test('applyPoke rejects an invalid login with a fixed message', () => {
  const now = new Date('2026-12-18T10:00:00Z');
  for (const login of ['', '-bad', 'a'.repeat(40), 'bad name', 'bad\nname', 'a/b', '__proto__', 'ünï', undefined, null, 5, ['a']]) {
    assert.throws(() => applyPoke(emptyState(), login, now), (error) => {
      assert.equal(error.message, 'invalid login');
      return true;
    });
  }
  assert.doesNotThrow(() => applyPoke(emptyState(), 'a'.repeat(39), now));
  assert.doesNotThrow(() => applyPoke(emptyState(), 'a-b-1', now));
});

test('applyPoke rejects an invalid date with a fixed message', () => {
  for (const now of [new Date('nope'), new Date(Number.NaN), '2026-12-18', 0, undefined, null]) {
    assert.throws(() => applyPoke(emptyState(), 'octocat', now), (error) => {
      assert.equal(error.message, 'invalid date');
      return true;
    });
  }
});

test('applyPoke drops lastPoke entries older than 24 hours', () => {
  const now = new Date('2026-12-18T12:00:00Z');
  const state = emptyState();
  state.lastPoke = {
    stale: '2026-12-17T11:59:59.000Z',
    edge: '2026-12-17T12:00:00.000Z',
    fresh: '2026-12-18T11:30:00.000Z',
  };
  const next = applyPoke(state, 'octocat', now);
  assert.deepEqual(Object.keys(next.lastPoke).sort(), ['edge', 'fresh', 'octocat']);
  assert.equal(Object.keys(state.lastPoke).length, 3);
});

test('applyPoke keeps the rest of the state', () => {
  const state = emptyState();
  state.turn = 'blue';
  state.lastMover = 'hubot';
  state.moves = 3;
  state.games = 2;
  state.recent = [{ side: 'red', column: 3, login: 'hubot' }];
  state.board[0][3] = 'red';
  const next = applyPoke(state, 'octocat', new Date('2026-12-18T10:00:00Z'));
  assert.equal(next.turn, 'blue');
  assert.equal(next.lastMover, 'hubot');
  assert.equal(next.moves, 3);
  assert.equal(next.games, 2);
  assert.deepEqual(next.recent, state.recent);
  assert.deepEqual(next.board, state.board);
});
