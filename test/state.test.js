import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadState, validateState } from '../src/state.js';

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

function rejects(mutate) {
  const state = emptyState();
  mutate(state);
  assert.throws(() => validateState(state), (error) => {
    assert.equal(error.message, 'invalid state');
    return true;
  });
}

// The workflows commit a new state after every poke and move, so the committed file is whatever
// game is in progress: it must be valid and written the way saveState writes it, never a fixed game.
test('the committed state validates', () => {
  const state = loadState();
  assert.deepEqual(validateState(state), state);
  assert.deepEqual(validateState(emptyState()), emptyState());
});

test('the committed state file is pretty-printed JSON with a trailing newline', () => {
  const text = readFileSync(new URL('../data/state.json', import.meta.url), 'utf8');
  assert.equal(text, `${JSON.stringify(loadState(), null, 2)}\n`);
});

test('validateState accepts a played position', () => {
  const state = emptyState();
  state.pokes = 4;
  state.lastPoke = { octocat: '2026-12-18T10:00:00.000Z' };
  state.board[0][0] = 'red';
  state.board[1][0] = 'blue';
  state.turn = 'red';
  state.lastMover = 'hubot';
  state.moves = 2;
  state.recent = [{ side: 'blue', column: 1, login: 'hubot' }];
  assert.deepEqual(validateState(state), state);
});

test('validateState rejects a board with 5 rows', () => {
  rejects((s) => s.board.pop());
});

test('validateState rejects a board with 7 rows, or a row of 6 or 8 cells', () => {
  rejects((s) => s.board.push(Array(7).fill(null)));
  rejects((s) => s.board[2].pop());
  rejects((s) => s.board[2].push(null));
});

test('validateState rejects a cell value of green', () => {
  rejects((s) => { s.board[0][0] = 'green'; });
  rejects((s) => { s.board[0][0] = 'Red'; });
  rejects((s) => { s.board[0][0] = 0; });
  rejects((s) => { s.board[0][0] = undefined; });
});

test('validateState rejects bad turn, counts and lastMover', () => {
  rejects((s) => { s.turn = 'green'; });
  rejects((s) => { s.turn = null; });
  rejects((s) => { s.pokes = -1; });
  rejects((s) => { s.pokes = 1.5; });
  rejects((s) => { s.pokes = '3'; });
  rejects((s) => { s.moves = Number.NaN; });
  rejects((s) => { s.games = Infinity; });
  rejects((s) => { s.lastMover = 4; });
  rejects((s) => { s.lastMover = undefined; });
});

test('validateState rejects a malformed lastPoke', () => {
  rejects((s) => { s.lastPoke = null; });
  rejects((s) => { s.lastPoke = []; });
  rejects((s) => { s.lastPoke = { octocat: 5 }; });
  rejects((s) => { s.lastPoke = { octocat: 'yesterday' }; });
  rejects((s) => { s.lastPoke = { octocat: '2026-12-18' }; });
});

test('validateState rejects a malformed recent list', () => {
  rejects((s) => { s.recent = {}; });
  rejects((s) => { s.recent = [null]; });
  rejects((s) => { s.recent = [{ side: 'green', column: 1, login: 'a' }]; });
  rejects((s) => { s.recent = [{ side: 'red', column: '1', login: 'a' }]; });
  rejects((s) => { s.recent = [{ side: 'red', column: 1, login: 7 }]; });
  rejects((s) => { s.recent = [{ side: 'red', column: 1 }]; });
});

test('validateState rejects non-objects and missing keys', () => {
  for (const value of [null, undefined, 4, 'state', [], () => 1]) {
    assert.throws(() => validateState(value), { message: 'invalid state' });
  }
  const state = emptyState();
  delete state.games;
  assert.throws(() => validateState(state), { message: 'invalid state' });
});

test('validateState error carries no state content', () => {
  const state = emptyState();
  state.lastMover = 'secret-login';
  state.turn = 'secret-turn';
  assert.throws(() => validateState(state), (error) => {
    assert.ok(!error.message.includes('secret'));
    return true;
  });
});
