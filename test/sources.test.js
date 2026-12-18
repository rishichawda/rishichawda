import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseFeed } from '../src/sources/feed.js';
import { parseIndex, pickQuote } from '../src/sources/index.js';

const fixture = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
const feedXml = fixture('feed.xml');
const indexJson = JSON.parse(fixture('index.json'));

test('parseFeed orders newest first', () => {
  const items = parseFeed(feedXml);
  assert.deepEqual(
    items.map((item) => item.link),
    [
      'https://rishikc.com/patterns/newest-pattern/',
      'https://rishikc.com/articles/cdata-title/',
      'https://rishikc.com/bits/middle-note/',
      'https://rishikc.com/articles/older-essay/',
    ],
  );
  assert.deepEqual(
    items.map((item) => item.date),
    [
      '2026-12-10T00:00:00.000Z',
      '2026-12-01T00:00:00.000Z',
      '2026-11-29T00:00:00.000Z',
      '2026-11-02T00:00:00.000Z',
    ],
  );
});

test('parseFeed maps sections to kind: bits is a note, everything else an article', () => {
  const byLink = Object.fromEntries(parseFeed(feedXml).map((item) => [item.link, item.kind]));
  assert.equal(byLink['https://rishikc.com/bits/middle-note/'], 'note');
  assert.equal(byLink['https://rishikc.com/patterns/newest-pattern/'], 'article');
  assert.equal(byLink['https://rishikc.com/articles/older-essay/'], 'article');
});

test('parseFeed decodes entities once in title and summary', () => {
  const [pattern, cdata, , older] = parseFeed(feedXml);
  assert.equal(pattern.title, 'Newest pattern & its "quoted" name');
  assert.equal(pattern.summary, "It's a <b>pattern</b> & more A");
  assert.equal(older.summary, 'First & second thoughts');
  assert.equal(cdata.title, 'Cdata title & more');
  assert.equal(cdata.summary, '&lt; stays literal');
});

test('parseFeed collects tags, deduplicated, empty when there are none', () => {
  const [pattern, cdata, note, older] = parseFeed(feedXml);
  assert.deepEqual(older.tags, ['alpha', 'beta']);
  assert.deepEqual(pattern.tags, ['gamma']);
  assert.deepEqual(cdata.tags, ['alpha']);
  assert.deepEqual(note.tags, []);
});

test('parseFeed skips items missing title or link and returns the documented shape', () => {
  const items = parseFeed(feedXml);
  assert.equal(items.length, 4);
  for (const item of items) {
    assert.deepEqual(Object.keys(item).sort(), ['date', 'kind', 'link', 'summary', 'tags', 'title']);
  }
});

test('parseFeed returns [] on malformed xml', () => {
  assert.deepEqual(parseFeed('<rss><channel><item><title>broken'), []);
  assert.deepEqual(parseFeed('not xml at all'), []);
  assert.deepEqual(parseFeed(''), []);
  assert.deepEqual(parseFeed(undefined), []);
  assert.deepEqual(parseFeed(null), []);
  assert.deepEqual(parseFeed(42), []);
  assert.deepEqual(parseFeed('<rss><channel></channel></rss>'), []);
});

test('parseFeed skips an item whose date cannot be read', () => {
  const xml = [
    '<item><title>Bad date</title><link>https://rishikc.com/articles/bad/</link>',
    '<pubDate>not a date</pubDate></item>',
    '<item><title>Good</title><link>https://rishikc.com/articles/good/</link>',
    '<pubDate>Thu, 10 Dec 2026 00:00:00 GMT</pubDate></item>',
  ].join('');
  assert.deepEqual(
    parseFeed(xml).map((item) => item.title),
    ['Good'],
  );
});

test('parseIndex counts by type', () => {
  const result = parseIndex(indexJson);
  assert.equal(result.essays, 3);
  assert.equal(result.books, 2);
  assert.equal(result.galleries, 1);
  assert.equal(result.quotes.length, 5);
});

test('parseIndex reads quote text from title and author from description', () => {
  const { quotes } = parseIndex(indexJson);
  assert.deepEqual(quotes[0], { text: 'Synthetic quote alpha', author: 'Author A' });
  assert.deepEqual(quotes[1], { text: 'Synthetic quote beta', author: '' });
});

test('parseIndex returns zero counts and no quotes on malformed input', () => {
  const empty = { essays: 0, books: 0, galleries: 0, quotes: [] };
  assert.deepEqual(parseIndex(null), empty);
  assert.deepEqual(parseIndex(undefined), empty);
  assert.deepEqual(parseIndex('text'), empty);
  assert.deepEqual(parseIndex([]), empty);
  assert.deepEqual(parseIndex({}), empty);
  assert.deepEqual(parseIndex({ items: 'nope' }), empty);
  assert.deepEqual(parseIndex({ items: [null, 3, 'x', {}, { type: 'quote' }, { type: 'quote', title: 7 }] }), empty);
});

const quotes = [
  { text: 'one', author: 'A' },
  { text: 'two', author: '' },
  { text: 'three', author: 'C' },
  { text: 'four', author: '   ' },
  { text: 'five', author: 'E' },
];

test('pickQuote skips blank author', () => {
  const allowed = new Set(['one', 'three', 'five']);
  for (let day = 0; day < 30; day += 1) {
    const picked = pickQuote(quotes, new Date(Date.UTC(2026, 11, 1 + day, 12)));
    assert.ok(allowed.has(picked.text), `day ${day} picked ${picked.text}`);
    assert.notEqual(picked.author.trim(), '');
  }
});

test('pickQuote returns null when nothing qualifies', () => {
  const date = new Date(Date.UTC(2026, 11, 18));
  assert.equal(pickQuote([], date), null);
  assert.equal(pickQuote([{ text: 'x', author: '' }, { text: 'y', author: ' ' }], date), null);
  assert.equal(pickQuote(undefined, date), null);
  assert.equal(pickQuote(quotes, new Date('invalid')), null);
});

test('pickQuote is stable within a UTC day and changes the next day', () => {
  const start = pickQuote(quotes, new Date('2026-12-18T00:00:00.000Z'));
  const end = pickQuote(quotes, new Date('2026-12-18T23:59:59.999Z'));
  const next = pickQuote(quotes, new Date('2026-12-19T00:00:00.000Z'));
  assert.deepEqual(end, start);
  assert.notDeepEqual(next, start);
});

test('pickQuote uses the UTC day, not the local day', () => {
  const lateUtc = pickQuote(quotes, new Date('2026-12-18T23:30:00.000Z'));
  const sameDay = pickQuote(quotes, new Date('2026-12-18T01:00:00.000-05:00'));
  // 01:00 at UTC-5 is 06:00 UTC on the 18th, the same UTC day as lateUtc.
  assert.deepEqual(sameDay, lateUtc);
  const lateAtMinus5 = pickQuote(quotes, new Date('2026-12-18T20:00:00.000-05:00'));
  // 20:00 at UTC-5 is 01:00 UTC on the 19th, the next UTC day.
  assert.notDeepEqual(lateAtMinus5, lateUtc);
});
