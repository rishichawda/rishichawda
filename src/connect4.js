// Connect Four rules on the State board: 6 rows x 7 columns, row 0 is the
// bottom. Every function is pure; a state is never changed in place.
import { validateState } from './state.js';

const ROWS = 6;
const COLUMNS = 7;
const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const RECENT_LENGTH = 5;
// Right, up, up-right, down-right: each four-in-a-row is found from its first cell.
const DIRECTIONS = [[0, 1], [1, 0], [1, 1], [-1, 1]];

const isSide = (value) => value === 'red' || value === 'blue';

export function winner(board) {
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLUMNS; col += 1) {
      const side = board[row][col];
      if (!side) continue;
      for (const [dRow, dCol] of DIRECTIONS) {
        let run = 1;
        while (run < 4) {
          const r = row + dRow * run;
          const c = col + dCol * run;
          if (r < 0 || r >= ROWS || c >= COLUMNS || board[r][c] !== side) break;
          run += 1;
        }
        if (run === 4) return side;
      }
    }
  }
  return null;
}

export function isDraw(board) {
  return board.every((row) => row.every((cell) => cell !== null)) && winner(board) === null;
}

// Returns the new state, or null when the move is not allowed: not this side's
// turn, the same account moved last, or the column is full. A finished game
// (win or full board) resets the board and counts one game.
export function applyDrop(s, login, side, column) {
  if (typeof login !== 'string' || !LOGIN.test(login)) throw new Error('invalid login');
  if (!isSide(side)) throw new Error('invalid side');
  if (!Number.isInteger(column) || column < 1 || column > COLUMNS) throw new Error('invalid column');
  validateState(s);
  if (side !== s.turn || login === s.lastMover) return null;
  const board = s.board.map((row) => [...row]);
  const row = board.findIndex((cells) => cells[column - 1] === null);
  if (row === -1) return null;
  board[row][column - 1] = side;
  const recent = [...s.recent.map((move) => ({ ...move })), { side, column, login }].slice(-RECENT_LENGTH);
  const next = {
    ...structuredClone({ pokes: s.pokes, lastPoke: s.lastPoke }),
    board,
    turn: side === 'red' ? 'blue' : 'red',
    lastMover: login,
    moves: s.moves + 1,
    games: s.games,
    recent,
  };
  if (winner(board) === null && !isDraw(board)) return next;
  return {
    ...next,
    board: Array.from({ length: ROWS }, () => Array(COLUMNS).fill(null)),
    turn: 'red',
    lastMover: null,
    moves: 0,
    games: s.games + 1,
  };
}
