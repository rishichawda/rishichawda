import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { repoPath, readRepoText } from '../src/repo.js';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));

test('repoPath rejects a parent traversal', () => {
  assert.throws(() => repoPath('..', 'x'), /outside repository/);
  assert.throws(() => repoPath('data', '..', '..', 'x'), /outside repository/);
});

test('repoPath rejects an absolute path part', () => {
  assert.throws(() => repoPath(sep + 'etc', 'passwd'), /outside repository/);
  assert.throws(() => repoPath('data', sep + 'etc'), /outside repository/);
});

test('repoPath rejects a sibling directory that shares the root prefix', () => {
  assert.throws(() => repoPath('..', root.split(sep).pop() + '-evil', 'x'), /outside repository/);
});

test('repoPath resolves a nested path under the repository root', () => {
  assert.equal(repoPath('data', 'languages', 'python.txt'), resolve(root, 'data', 'languages', 'python.txt'));
  assert.ok(repoPath('data', 'config.json').startsWith(root + sep));
  assert.equal(repoPath(), root);
});

test('readRepoText reads data/config.json', () => {
  const config = JSON.parse(readRepoText('data', 'config.json'));
  assert.equal(config.login, 'rishichawda');
  assert.equal(config.cutoffHour, 18);
});

test('readRepoText refuses to read outside the repository', () => {
  assert.throws(() => readRepoText('..', 'x'), /outside repository/);
});
