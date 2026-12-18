import test from 'node:test';
import assert from 'node:assert/strict';
import { applyDrop, isDraw, winner } from '../src/connect4.js';
import { renderBoard, renderColumnChip } from '../src/render/connect4.js';
import { validateState } from '../src/state.js';

const emptyBoard = () => Array.from({ length: 6 }, () => Array(7).fill(null));

function stateWith(overrides = {}) {
  return {
    pokes: 0,
    lastPoke: {},
    board: emptyBoard(),
    turn: 'red',
    lastMover: null,
    moves: 0,
    games: 0,
    recent: [],
    ...overrides,
  };
}

// Builds a board from strings, top row first; 'r' red, 'b' blue, '.' empty.
function boardFrom(rows) {
  const parsed = rows.map((row) => [...row].map((ch) => ({ r: 'red', b: 'blue', '.': null })[ch]));
  return parsed.reverse();
}

// Plays moves from alternating logins so the same-account rule never interferes.
function play(state, moves) {
  let s = state;
  moves.forEach(([side, column], i) => {
    s = applyDrop(s, `player${i % 2}`, side, column);
    assert.ok(s, `move ${i} must be accepted`);
  });
  return s;
}

const WINNING_GAME = [
  ['red', 1], ['blue', 2], ['red', 1], ['blue', 2], ['red', 1], ['blue', 2], ['red', 1],
];

test('a disc falls to the lowest empty row', () => {
  let s = applyDrop(stateWith(), 'ada', 'red', 4);
  assert.equal(s.board[0][3], 'red');
  s = applyDrop(s, 'bob', 'blue', 4);
  assert.equal(s.board[1][3], 'blue');
  assert.equal(s.board[0][3], 'red');
  assert.equal(s.moves, 2);
  assert.equal(s.turn, 'red');
  assert.equal(s.lastMover, 'bob');
  validateState(s);
});

test('wrong side is rejected', () => {
  assert.equal(applyDrop(stateWith({ turn: 'red' }), 'ada', 'blue', 1), null);
  assert.equal(applyDrop(stateWith({ turn: 'blue' }), 'ada', 'red', 1), null);
});

test('same account twice is rejected', () => {
  const s = applyDrop(stateWith(), 'ada', 'red', 1);
  assert.equal(applyDrop(s, 'ada', 'blue', 2), null);
  assert.ok(applyDrop(s, 'bob', 'blue', 2));
});

test('full column is rejected', () => {
  let s = stateWith();
  const logins = ['ada', 'bob'];
  for (let i = 0; i < 6; i += 1) {
    s = applyDrop(s, logins[i % 2], s.turn, 3);
    assert.ok(s, `drop ${i} fits`);
  }
  assert.equal(s.board.every((row) => row[2] !== null), true);
  assert.equal(applyDrop(s, logins[0], s.turn, 3), null);
  assert.ok(applyDrop(s, logins[0], s.turn, 4));
});

test('horizontal, vertical and both diagonal fours win', () => {
  const horizontal = boardFrom(['.......', '.......', '.......', '.......', '.......', '.rrrr..']);
  const vertical = boardFrom(['.......', '.......', 'b......', 'b......', 'b......', 'b......']);
  const rising = boardFrom(['.......', '.......', '...r...', '..rb...', '.rbb...', 'rbbr...']);
  const falling = boardFrom(['.......', '.......', 'b......', 'rb.....', 'rrb....', 'rrrb...']);
  assert.equal(winner(horizontal), 'red');
  assert.equal(winner(vertical), 'blue');
  assert.equal(winner(rising), 'red');
  assert.equal(winner(falling), 'blue');
});

test('winner is null without four in a row and for three in a row', () => {
  assert.equal(winner(emptyBoard()), null);
  assert.equal(winner(boardFrom(['.......', '.......', '.......', '.......', '.......', '.rrr...'])), null);
  assert.equal(winner(boardFrom(['.......', '.......', '.......', '.......', '.......', 'rrrbrrr'])), null);
});

test('four in a row also wins on the last column and the top row', () => {
  assert.equal(winner(boardFrom(['.......', '.......', '.......', '.......', '.......', '...rrrr'])), 'red');
  assert.equal(winner(boardFrom(['rrrr...', '.......', '.......', '.......', '.......', '.......'])), 'red');
});

test('a win resets the board and counts a finished game', () => {
  const s = play(stateWith(), WINNING_GAME);
  assert.equal(s.games, 1);
  assert.equal(s.moves, 0);
  assert.equal(s.turn, 'red');
  assert.equal(s.lastMover, null);
  assert.equal(s.board.flat().every((cell) => cell === null), true);
  assert.equal(new Set(s.board).size, 6);
  assert.equal(s.recent.length, 5);
  assert.deepEqual(s.recent.at(-1), { side: 'red', column: 1, login: 'player0' });
  validateState(s);
});

test('moves after a win start from an empty board for red', () => {
  const won = play(stateWith(), WINNING_GAME);
  const next = applyDrop(won, 'player0', 'red', 5);
  assert.ok(next, 'the account that won may start the next game');
  assert.equal(next.board[0][4], 'red');
  assert.equal(next.games, 1);
  assert.equal(applyDrop(won, 'player1', 'blue', 5), null);
});

test('a full board without a winner is a draw and resets', () => {
  // A full board with no four in a row anywhere.
  const full = boardFrom(['rrbbrrb', 'bbrrbbr', 'rrbbrrb', 'bbrrbbr', 'rrbbrrb', 'bbrrbbr']);
  assert.equal(winner(full), null);
  assert.equal(isDraw(full), true);
  // One empty cell left at the top of column 7; the last disc completes the draw.
  const almost = full.map((row) => [...row]);
  const side = almost[5][6];
  almost[5][6] = null;
  assert.equal(isDraw(almost), false);
  const s = applyDrop(
    stateWith({ board: almost, turn: side, lastMover: 'ada', moves: 41, games: 2 }),
    'bob',
    side,
    7,
  );
  assert.ok(s);
  assert.equal(s.games, 3);
  assert.equal(s.moves, 0);
  assert.equal(s.board.flat().every((cell) => cell === null), true);
  assert.equal(s.turn, 'red');
});

test('isDraw is false for an empty board and for a full board with a winner', () => {
  assert.equal(isDraw(emptyBoard()), false);
  const full = boardFrom(['rrrrbbb', 'bbbbrrr', 'rrrrbbb', 'bbbbrrr', 'rrrrbbb', 'bbbbrrr']);
  assert.notEqual(winner(full), null);
  assert.equal(isDraw(full), false);
});

test('applyDrop does not mutate its input and returns distinct rows', () => {
  const input = stateWith();
  const before = structuredClone(input);
  const s = applyDrop(input, 'ada', 'red', 2);
  assert.deepEqual(input, before);
  assert.equal(new Set(s.board).size, 6);
  assert.notEqual(s.board[1], input.board[1]);
  assert.notEqual(s.recent, input.recent);
});

test('recent keeps the last five moves', () => {
  const s = play(stateWith(), [
    ['red', 1], ['blue', 2], ['red', 3], ['blue', 4], ['red', 5], ['blue', 6], ['red', 7],
  ]);
  assert.equal(s.recent.length, 5);
  assert.deepEqual(s.recent.map((m) => m.column), [3, 4, 5, 6, 7]);
});

test('applyDrop throws fixed messages for an invalid side, column, login or state', () => {
  const s = stateWith();
  assert.throws(() => applyDrop(s, 'ada', 'green', 1), { message: 'invalid side' });
  assert.throws(() => applyDrop(s, 'ada', 'red', 0), { message: 'invalid column' });
  assert.throws(() => applyDrop(s, 'ada', 'red', 8), { message: 'invalid column' });
  assert.throws(() => applyDrop(s, 'ada', 'red', 1.5), { message: 'invalid column' });
  assert.throws(() => applyDrop(s, 'ada', 'red', '1'), { message: 'invalid column' });
  assert.throws(() => applyDrop(s, 'a b', 'red', 1), { message: 'invalid login' });
  assert.throws(() => applyDrop(s, 'ada\n', 'red', 1), { message: 'invalid login' });
  assert.throws(() => applyDrop(s, undefined, 'red', 1), { message: 'invalid login' });
  assert.throws(() => applyDrop({ nope: true }, 'ada', 'red', 1), { message: 'invalid state' });
});

test('renderBoard draws row 0 at the bottom and is well formed', () => {
  const s = stateWith({ turn: 'blue', moves: 3 });
  s.board[0][0] = 'red';
  s.board[0][1] = 'blue';
  s.board[1][0] = 'red';
  for (const theme of ['light', 'dark']) {
    const svg = renderBoard(s)[theme];
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="238" height="\d+" viewBox="0 0 238 \d+" role="img">/);
    assert.match(svg, /<title>[^<]+<\/title>/);
    assert.equal(svg.match(/<svg/g).length, 1);
    assert.doesNotMatch(svg, /href|url\(|@import|<image|<script|http:\/\/(?!www\.w3\.org)/);
    const discs = [...svg.matchAll(/<circle class="(\w+)" cx="([\d.]+)" cy="([\d.]+)"/g)]
      .map((m) => ({ cls: m[1], cx: Number(m[2]), cy: Number(m[3]) }));
    assert.equal(discs.length, 42);
    const xs = discs.map((d) => d.cx);
    const ys = discs.map((d) => d.cy);
    const at = (column, fromBottom) => discs.find((d) => d.cx === Math.min(...xs) + column * 34
      && d.cy === Math.max(...ys) - fromBottom * 34);
    assert.equal(at(0, 0).cls, 'red');
    assert.equal(at(1, 0).cls, 'blue');
    assert.equal(at(0, 1).cls, 'red');
    assert.equal(at(1, 1).cls, 'empty');
    assert.equal(discs.filter((d) => d.cls === 'red').length, 2);
    assert.equal(discs.filter((d) => d.cls === 'blue').length, 1);
    assert.equal(discs.filter((d) => d.cls === 'empty').length, 39);
  }
});

test('renderBoard title states disc counts and whose turn it is, in words', () => {
  const s = stateWith({ turn: 'blue' });
  s.board[0][0] = 'red';
  const title = /<title>([^<]*)<\/title>/.exec(renderBoard(s).light)[1];
  assert.match(title, /1 red/);
  assert.match(title, /0 yellow/);
  assert.match(title, /yellow to drop next/);
});

test('renderColumnChip is a fixed-width themed chip with its digit', () => {
  for (const column of [1, 7]) {
    const chip = renderColumnChip(column);
    for (const theme of ['light', 'dark']) {
      assert.match(chip[theme], /width="34" height="\d+"/);
      assert.match(chip[theme], new RegExp(`>${column}</text>`));
      assert.doesNotMatch(chip[theme], /href|url\(|<script|<image/);
    }
  }
  assert.throws(() => renderColumnChip(0), RangeError);
  assert.throws(() => renderColumnChip(8), RangeError);
});
