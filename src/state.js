// Interactive state: poke counter and the Connect Four game. The file holds
// counts and public GitHub logins only, never issue titles or bodies.
import { readRepoText, writeRepoText } from './repo.js';

const STATE_PATH = ['data', 'state.json'];
const ROWS = 6;
const COLUMNS = 7;
const POKE_COOLDOWN_MS = 3_600_000;
const POKE_RETENTION_MS = 86_400_000;
const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const KEYS = ['pokes', 'lastPoke', 'board', 'turn', 'lastMover', 'moves', 'games', 'recent'];

const isCount = (value) => Number.isSafeInteger(value) && value >= 0;
const isSide = (value) => value === 'red' || value === 'blue';
const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isIsoUtc = (value) => typeof value === 'string' && ISO_UTC.test(value) && !Number.isNaN(Date.parse(value));

function isValid(s) {
  if (!isPlainObject(s)) return false;
  const keys = Object.keys(s);
  if (keys.length !== KEYS.length || !KEYS.every((key) => keys.includes(key))) return false;
  if (!isCount(s.pokes) || !isCount(s.moves) || !isCount(s.games)) return false;
  if (!isSide(s.turn)) return false;
  if (s.lastMover !== null && typeof s.lastMover !== 'string') return false;
  if (!isPlainObject(s.lastPoke)) return false;
  if (!Object.entries(s.lastPoke).every(([login, time]) => LOGIN.test(login) && isIsoUtc(time))) return false;
  if (!Array.isArray(s.board) || s.board.length !== ROWS) return false;
  const boardOk = s.board.every((row) => (
    Array.isArray(row) && row.length === COLUMNS && row.every((cell) => cell === null || isSide(cell))
  ));
  if (!boardOk) return false;
  return Array.isArray(s.recent) && s.recent.every((move) => (
    isPlainObject(move) && isSide(move.side) && Number.isInteger(move.column) && typeof move.login === 'string'
  ));
}

// Throws a fixed message so a bad file never leaks its content into logs.
export function validateState(s) {
  if (!isValid(s)) throw new Error('invalid state');
  return s;
}

export function loadState() {
  let parsed;
  try {
    parsed = JSON.parse(readRepoText(...STATE_PATH));
  } catch {
    throw new Error('invalid state');
  }
  return validateState(parsed);
}

export function saveState(s) {
  validateState(s);
  writeRepoText(STATE_PATH, `${JSON.stringify(s, null, 2)}\n`);
}

// Returns a new state with the poke counted, or null when this login poked
// less than an hour before `now`. Entries older than 24 hours are dropped.
export function applyPoke(s, login, now) {
  if (typeof login !== 'string' || !LOGIN.test(login)) throw new Error('invalid login');
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) throw new Error('invalid date');
  validateState(s);
  const nowMs = now.getTime();
  if (Object.hasOwn(s.lastPoke, login) && nowMs - Date.parse(s.lastPoke[login]) < POKE_COOLDOWN_MS) {
    return null;
  }
  const lastPoke = Object.fromEntries(
    Object.entries(s.lastPoke).filter(([, time]) => nowMs - Date.parse(time) <= POKE_RETENTION_MS),
  );
  lastPoke[login] = now.toISOString();
  return { ...structuredClone(s), pokes: s.pokes + 1, lastPoke };
}
