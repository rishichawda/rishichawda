import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fetchContributions, fetchRepos, pickShipped, sumContributions } from '../src/sources/github.js';

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'));
const repos = fixture('repos.json');
const contrib = fixture('contrib.json');

// The profile repo in the fixture is named after this login, which is not the configured one.
const login = 'octo-user';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

test('pickShipped skips forks and archived', () => {
  const names = pickShipped(repos, 100, login).map((repo) => repo.name);
  assert.ok(!names.includes('forked-thing'));
  assert.ok(!names.includes('old-archive'));
  assert.ok(names.includes('alpha-tool'));
});

test('pickShipped handles null description', () => {
  const beta = pickShipped(repos, 100, login).find((repo) => repo.name === 'beta-lib');
  assert.deepEqual(beta, { name: 'beta-lib', description: '', pushed: '2026-12-10T08:30:00Z' });
});

test('pickShipped drops the profile repo and private repos', () => {
  const names = pickShipped(repos, 100, login).map((repo) => repo.name);
  assert.ok(!names.includes('octo-user'));
  assert.ok(!names.includes('secret-project'));
  assert.equal(names.length, 5);
  // Another login keeps that repo, so the drop is keyed on the login.
  assert.ok(pickShipped(repos, 100, 'someone-else').some((repo) => repo.name === 'octo-user'));
});

test('pickShipped orders newest push first and breaks ties by name', () => {
  assert.deepEqual(
    pickShipped(repos, 100, login).map((repo) => repo.name),
    ['beta-lib', 'alpha-tool', 'gamma-same-time', 'zeta-same-time', 'delta-oldest'],
  );
  assert.deepEqual(
    pickShipped([...repos].reverse(), 100, login).map((repo) => repo.name),
    ['beta-lib', 'alpha-tool', 'gamma-same-time', 'zeta-same-time', 'delta-oldest'],
  );
});

test('pickShipped honours n', () => {
  assert.deepEqual(
    pickShipped(repos, 2, login).map((repo) => repo.name),
    ['beta-lib', 'alpha-tool'],
  );
  assert.deepEqual(pickShipped(repos, 0, login), []);
});

test('sumContributions adds years', () => {
  assert.equal(sumContributions([11, 220, 3300]), 3531);
  assert.equal(sumContributions([]), 0);
});

test('fetchRepos requests the owner repos from the GitHub REST API', async () => {
  const calls = [];
  const result = await fetchRepos('octo-user', async (url, init) => {
    calls.push({ url, init });
    return json(repos);
  });
  assert.deepEqual(result, repos);
  assert.equal(calls.length, 1);
  assert.equal(
    calls[0].url,
    'https://api.github.com/users/octo-user/repos?per_page=100&type=owner&sort=pushed',
  );
  assert.equal(calls[0].init.headers.accept, 'application/vnd.github+json');
  assert.equal(calls[0].init.headers.authorization, undefined);
});

test('fetchRepos throws without leaking the body on a failed response', async () => {
  await assert.rejects(
    fetchRepos('octo-user', async () => new Response('secret-body', { status: 500 })),
    (error) => error.message === 'github error' && !error.message.includes('secret-body'),
  );
});

// Fake GraphQL endpoint built from the fixture: answers the createdAt query and one query per year.
function fakeGraphql(calls) {
  return async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ url, init, body });
    if (!body.variables.from) return json(contrib.user);
    return json(contrib.years[body.variables.from.slice(0, 4)]);
  };
}

test('fetchContributions sums every year since creation with one query per year', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-18T12:00:00Z') });
  const calls = [];
  const total = await fetchContributions('tok', fakeGraphql(calls));
  assert.equal(total, 11 + 220 + 3300);
  // One createdAt query plus 2024, 2025 and 2026.
  assert.equal(calls.length, 4);
  const yearCalls = calls.filter((call) => call.body.variables.from);
  assert.deepEqual(
    yearCalls.map((call) => call.body.variables.from.slice(0, 4)),
    ['2024', '2025', '2026'],
  );
  for (const call of yearCalls) {
    const span = Date.parse(call.body.variables.to) - Date.parse(call.body.variables.from);
    assert.ok(span > 0 && span <= 366 * 24 * 3600 * 1000, 'range is at most one year');
  }
  assert.equal(yearCalls[0].body.variables.from, '2024-06-15T10:00:00.000Z');
  for (const call of calls) {
    assert.equal(call.url, 'https://api.github.com/graphql');
    assert.equal(call.init.method, 'POST');
    assert.equal(call.init.headers.authorization, 'bearer tok');
    assert.equal(call.body.variables.login, 'rishichawda');
  }
});

test('fetchContributions throws when the token is missing', async () => {
  const doFetch = async () => assert.fail('must not fetch without a token');
  await assert.rejects(fetchContributions(undefined, doFetch), { message: 'token required' });
  await assert.rejects(fetchContributions('', doFetch), { message: 'token required' });
});

test('fetchContributions throws on a graphql error body without leaking it', async () => {
  await assert.rejects(
    fetchContributions('tok', async () => json(contrib.error)),
    (error) => error.message === 'graphql error' && !error.message.includes('synthetic'),
  );
});

test('fetchContributions throws on a non-200 status', async () => {
  await assert.rejects(
    fetchContributions('tok', async () => new Response('secret-body', { status: 401 })),
    { message: 'graphql error' },
  );
});

test('fetchContributions throws when a later year fails', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-18T12:00:00Z') });
  let count = 0;
  const doFetch = async (url, init) => {
    count += 1;
    return count === 3 ? json(contrib.error) : fakeGraphql([])(url, init);
  };
  await assert.rejects(fetchContributions('tok', doFetch), { message: 'graphql error' });
});
