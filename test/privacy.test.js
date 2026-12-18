import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const srcDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');

function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? sourceFiles(full) : [full];
  });
}

const files = sourceFiles(srcDir).map((file) => ({
  name: file.slice(srcDir.length + 1),
  text: readFileSync(file, 'utf8'),
}));

// Forbidden strings are built from parts so this file does not trip its own scan.
const contentRepoName = ['content', 'repository'].join('-');
const homePaths = [['', 'Users', ''].join('/'), ['', 'home', ''].join('/'), ['~', ''].join('/')];

test('source files never mention the content repository', () => {
  assert.ok(files.length > 0);
  for (const { name, text } of files) {
    assert.ok(!text.includes(contentRepoName), `${name} mentions the content repository`);
    for (const home of homePaths) {
      assert.ok(!text.includes(home), `${name} contains a home path`);
    }
  }
});

test('source files never read outside the repo', () => {
  const fsImport = /(?:from\s+|import\s*\(\s*|require\s*\(\s*)['"](?:node:)?fs(?:\/promises)?['"]/;
  for (const { name, text } of files) {
    if (name === 'repo.js') continue;
    assert.ok(!fsImport.test(text), `${name} imports fs; only repo.js may`);
  }
});
