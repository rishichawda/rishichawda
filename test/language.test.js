import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LANGUAGES, pickLanguage, loadSnippet } from '../src/language.js';

const expectedIds = [
  'python', 'ruby', 'go', 'c', 'cpp', 'swift',
  'typescript', 'java', 'csharp', 'php', 'chef', 'arm64',
];

test('LANGUAGES lists the 12 languages in board order with labels', () => {
  assert.deepEqual(LANGUAGES.map((l) => l.id), expectedIds);
  assert.ok(LANGUAGES.every((l) => typeof l.label === 'string' && l.label.length > 0));
  assert.equal(LANGUAGES[4].label, 'C++');
  assert.equal(LANGUAGES[11].label, 'ARM64 assembly (macOS)');
});

test('pickLanguage is stable within a UTC day', () => {
  const morning = pickLanguage(new Date('2026-03-10T00:00:00Z'));
  const night = pickLanguage(new Date('2026-03-10T23:59:59Z'));
  assert.deepEqual(morning, night);
  assert.notDeepEqual(morning, pickLanguage(new Date('2026-03-11T00:00:00Z')));
});

test('pickLanguage uses the UTC day, not the local one', () => {
  const lastSecond = pickLanguage(new Date('2026-03-10T23:59:59Z'));
  const nextSecond = pickLanguage(new Date('2026-03-11T00:00:00Z'));
  assert.notEqual(lastSecond.id, nextSecond.id);
});

test('pickLanguage cycles through all 12 over 12 days', () => {
  const ids = [];
  for (let day = 0; day < 12; day += 1) {
    ids.push(pickLanguage(new Date(Date.UTC(2026, 0, 1 + day, 12))).id);
  }
  assert.deepEqual([...ids].sort(), [...expectedIds].sort());
  assert.equal(new Set(ids).size, 12);
});

test('pickLanguage maps day-of-year to the board order modulo 12', () => {
  // 1 January is day-of-year 1; 12 January is day 12, which wraps to index 0.
  assert.equal(pickLanguage(new Date('2026-01-01T00:00:00Z')).id, expectedIds[1]);
  assert.equal(pickLanguage(new Date('2026-01-12T00:00:00Z')).id, expectedIds[0]);
  assert.equal(pickLanguage(new Date('2026-01-13T00:00:00Z')).id, expectedIds[1]);
});

test('pickLanguage returns an id and label from LANGUAGES', () => {
  const picked = pickLanguage(new Date('2026-06-15T10:00:00Z'));
  assert.ok(LANGUAGES.some((l) => l.id === picked.id && l.label === picked.label));
});

test('every id has a non-empty snippet file', () => {
  for (const { id } of LANGUAGES) {
    const text = loadSnippet(id);
    assert.ok(text.trim().length > 0, `${id} snippet is empty`);
    assert.ok(text.endsWith('\n') && !text.endsWith('\n\n'), `${id} must end with one newline`);
  }
});

test('every snippet contains the constructor error text and "strong"', () => {
  for (const { id } of LANGUAGES) {
    const text = loadSnippet(id);
    assert.ok(
      text.includes('favorite language rejected: strong opinions about all of them'),
      `${id} lacks the constructor error text`,
    );
    assert.ok(text.includes('strong'), `${id} lacks "strong"`);
  }
});

test('loadSnippet throws on an unknown id', () => {
  assert.throws(() => loadSnippet('cobol'), /unknown language/);
});

test('loadSnippet throws on ids with path characters', () => {
  assert.throws(() => loadSnippet('../x'), /unknown language/);
  assert.throws(() => loadSnippet('../config'), /unknown language/);
  assert.throws(() => loadSnippet('python/../go'), /unknown language/);
  assert.throws(() => loadSnippet(''), /unknown language/);
});
