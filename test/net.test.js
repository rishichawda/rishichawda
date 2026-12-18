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

function recordFetch(t, responses) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({ url: String(url), init });
    return responses[calls.length - 1];
  });
  return calls;
}

const redirect = (status, location) => new Response(null, { status, headers: { location } });

test('forwards method, headers and body on the first request', async (t) => {
  const calls = recordFetch(t, [new Response('ok')]);
  await fetchPublic('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: 'bearer tok', 'content-type': 'application/json' },
    body: '{"a":1}',
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.github.com/graphql');
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].init.body, '{"a":1}');
  assert.equal(calls[0].init.redirect, 'manual');
  assert.equal(new Headers(calls[0].init.headers).get('authorization'), 'bearer tok');
  assert.equal(new Headers(calls[0].init.headers).get('content-type'), 'application/json');
});

test('keeps authorization and body on a same-host 307 redirect', async (t) => {
  const calls = recordFetch(t, [
    redirect(307, '/other'),
    new Response('ok'),
  ]);
  await fetchPublic('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: 'bearer tok' },
    body: 'payload',
  });
  assert.equal(calls[1].url, 'https://api.github.com/other');
  assert.equal(calls[1].init.method, 'POST');
  assert.equal(calls[1].init.body, 'payload');
  assert.equal(new Headers(calls[1].init.headers).get('authorization'), 'bearer tok');
});

test('drops authorization and body on a cross-host redirect hop', async (t) => {
  const calls = recordFetch(t, [
    redirect(307, 'https://raw.githubusercontent.com/x'),
    new Response('ok'),
  ]);
  await fetchPublic('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: 'bearer tok', accept: 'application/json' },
    body: 'payload',
  });
  assert.equal(calls[1].url, 'https://raw.githubusercontent.com/x');
  assert.equal(new Headers(calls[1].init.headers).get('authorization'), null);
  assert.equal(new Headers(calls[1].init.headers).get('accept'), 'application/json');
  assert.equal(calls[1].init.body, undefined);
});

test('switches POST to GET without a body on a 302', async (t) => {
  const calls = recordFetch(t, [redirect(302, '/moved'), new Response('ok')]);
  await fetchPublic('https://api.github.com/graphql', { method: 'POST', body: 'payload' });
  assert.equal(calls[1].init.method, 'GET');
  assert.equal(calls[1].init.body, undefined);
});

test('still checks the allowlist on every hop with init set', async (t) => {
  recordFetch(t, [redirect(307, 'https://example.com/')]);
  await assert.rejects(
    fetchPublic('https://api.github.com/graphql', { method: 'POST', body: 'x' }),
    { message: 'host not allowed' },
  );
});
