import test from 'node:test';
import assert from 'node:assert/strict';
import { applyDrop, isDraw, winner } from '../src/connect4.js';
import { COLUMNS, ROWS, renderConnect4 } from '../src/render/connect4.js';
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

const COPY = { title: 'Play Connect Four with me', intro: 'Click a column number to drop your disc. 3 moves so far, 0 games finished.' };
const size = (svg) => /^<svg [^>]*width="(\d+)" height="(\d+)" viewBox="0 0 \1 \2" role="img">/.exec(svg).slice(1).map(Number);

test('renderConnect4 cuts the 838 by 244 card into an edge, seven slices, a join and the text', () => {
  const card = renderConnect4(stateWith(), COPY);
  assert.equal(card.columns.length, COLUMNS);
  for (const theme of ['light', 'dark']) {
    assert.deepEqual(size(card.edge[theme]), [20, 244]);
    assert.deepEqual(size(card.text[theme]), [588, 244]);
    assert.deepEqual(size(card.join[theme]), [20, 244]);
    assert.deepEqual(size(card.joinNarrow[theme]), [20, 244]);
    for (const slice of card.columns) assert.deepEqual(size(slice[theme]), [30, 244]);
  }
  assert.equal(20 + COLUMNS * 30 + 20 + 588, 838);
});

test('renderConnect4 draws row 0 at the bottom of each slice, with its own column of discs', () => {
  const s = stateWith({ turn: 'blue', moves: 3 });
  s.board[0][0] = 'red';
  s.board[0][1] = 'blue';
  s.board[1][0] = 'red';
  const card = renderConnect4(s, COPY);
  for (const theme of ['light', 'dark']) {
    const discs = card.columns.map((slice) => [...slice[theme].matchAll(/<circle class="(\w+)" cx="(-?[\d.]+)" cy="([\d.]+)"/g)]
      .map((m) => ({ cls: m[1], cx: Number(m[2]), cy: Number(m[3]) })));
    // A slice also draws the discs that spill in from its neighbours; its own column is the
    // one whose discs are centred inside it.
    const own = discs.map((slice) => slice.filter((d) => d.cx > 0 && d.cx < 30));
    for (const column of own) {
      assert.equal(column.length, ROWS);
      // The discs of one column share an x; the top row is drawn first, row 0 last.
      assert.equal(new Set(column.map((d) => d.cx)).size, 1);
      const ys = column.map((d) => d.cy);
      assert.deepEqual(ys, [...ys].sort((a, b) => a - b), 'listed from the top down');
    }
    assert.deepEqual(own[0].map((d) => d.cls), ['e', 'e', 'e', 'e', 'red', 'red']);
    assert.deepEqual(own[1].map((d) => d.cls), ['e', 'e', 'e', 'e', 'e', 'blue']);
    for (const column of own.slice(2)) assert.ok(column.every((d) => d.cls === 'e'));
    // The discs sit at the pitch of the board in the mock-up, 28.7px apart, across slices.
    const centers = own.map((column, i) => column[0].cx + i * 30);
    for (let i = 1; i < centers.length; i += 1) assert.ok(Math.abs(centers[i] - centers[i - 1] - 28.71) < 0.05);
    // Every disc is drawn whole: each slice it reaches into also draws it. Without this the
    // outer columns lose a sliver of a disc at the slice boundary.
    const radius = Number(card.columns[0][theme].match(/<circle[^>]* r="([\d.]+)"/)[1]);
    centers.forEach((center, column) => {
      const first = Math.floor((center - radius) / 30);
      const last = Math.floor((center + radius) / 30);
      for (let slice = first; slice <= last; slice += 1) {
        assert.ok(Math.abs(slice - column) <= 1, `column ${column + 1}'s disc reaches slice ${slice + 1}`);
        const drawn = discs[slice].some((d) => Math.abs(d.cx + slice * 30 - center) < 0.01);
        assert.ok(drawn, `slice ${slice + 1} draws column ${column + 1}'s disc`);
      }
    });
  }
});

test('each slice carries its column number, a link-ready title and the state in words', () => {
  const s = stateWith({ turn: 'blue' });
  s.board[0][0] = 'red';
  const card = renderConnect4(s, COPY);
  card.columns.forEach((slice, i) => {
    for (const theme of ['light', 'dark']) {
      assert.match(slice[theme], new RegExp(`<text [^>]*>${i + 1}</text>`));
      assert.match(slice[theme], new RegExp(`<title>Drop a disc in column ${i + 1}</title>`));
      assert.match(slice[theme], /<desc>1 red discs, 0 yellow discs, yellow to drop next<\/desc>/);
      // The frame is one 210px rectangle cut by the image edge, so only the ends are rounded.
      assert.match(slice[theme], new RegExp(`<rect x="${-30 * i}" y="\\d+" width="210"`));
      assert.doesNotMatch(slice[theme], /href|url\(|@import|<image|<script|http:\/\/(?!www\.w3\.org)/);
    }
  });
});

test('the card text escapes its copy and wraps inside the right-hand piece', () => {
  const card = renderConnect4(stateWith(), { title: 'A <b> & "q"', intro: 'word '.repeat(80) });
  for (const theme of ['light', 'dark']) {
    const svg = card.text[theme];
    assert.ok(svg.includes('A &lt;b&gt; &amp; &quot;q&quot;'));
    assert.doesNotMatch(svg, /<b>/);
    assert.ok((svg.match(/class="p"/g) ?? []).length <= 3);
    assert.match(svg, /…<\/text>/);
  }
});

test('the edge and text pieces round the outer corners of the card', () => {
  const card = renderConnect4(stateWith(), COPY);
  assert.match(card.edge.dark, /<path d="M20 0H10A10 10 0 0 0 0 10V234A10 10 0 0 0 10 244H20Z"/);
  assert.match(card.text.dark, /<path d="M0 0H578A10 10 0 0 1 588 10V234A10 10 0 0 1 578 244H0Z"/);
  // The join is plain card color on a wide screen and closes the board's card on a narrower one.
  assert.match(card.join.dark, /<rect width="20" height="244" fill="#1E222A"\/>/);
  assert.match(card.joinNarrow.dark, /<path d="M0 0H10A10 10 0 0 1 20 10V234A10 10 0 0 1 10 244H0Z" fill="#1E222A"\/>/);
});

test('the stacked text card has its own rounded card, a gap above it and a height that follows the lines', () => {
  const card = renderConnect4(stateWith(), COPY);
  for (const theme of ['light', 'dark']) {
    for (const [key, width] of [['textNarrow', 588], ['textPhone', 340]]) {
      const svg = card[key][theme];
      const [w, h] = size(svg);
      assert.equal(w, width);
      const lines = (svg.match(/class="p"/g) ?? []).length;
      assert.equal(h, 12 + 48 + 28 + lines * 21, `${key}: 12 px gap, 24 px padding, title, ${lines} lines`);
      assert.match(svg, new RegExp(`<rect y="12" width="${width}" height="${h - 12}" rx="10"`));
    }
  }
  const phone = (card.textPhone.dark.match(/class="p"/g) ?? []).length;
  const narrow = (card.textNarrow.dark.match(/class="p"/g) ?? []).length;
  assert.ok(phone > narrow, 'the phone card is narrower, so the intro takes more lines');
});
