import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fetchRepos, pickShipped } from '../src/sources/github.js';

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'));
const repos = fixture('repos.json');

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
