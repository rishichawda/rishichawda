import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchPublic, log } from '../src/net.js';

test('rejects a host outside the allowlist', async () => {
  await assert.rejects(fetchPublic('https://example.com/data.json'), {
    message: 'host not allowed',
  });
});

test('rejects http scheme', async () => {
  await assert.rejects(fetchPublic('http://rishikc.com/rss.xml'), Error);
});

test('rejects a redirect to a host outside the allowlist', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    new Response(null, { status: 302, headers: { location: 'https://example.com/' } }),
  );
  await assert.rejects(fetchPublic('https://rishikc.com/rss.xml'), {
    message: 'host not allowed',
  });
});

test('log drops non-numeric values', (t) => {
  const lines = [];
  t.mock.method(console, 'log', (line) => lines.push(line));
  log('done', { posts: 3, title: 'secret', nested: { a: 1 }, nan: NaN });
  assert.deepEqual(lines, ['done posts=3']);
});

test('log prints only the message without counts', (t) => {
  const lines = [];
  t.mock.method(console, 'log', (line) => lines.push(line));
  log('start');
  assert.deepEqual(lines, ['start']);
});
