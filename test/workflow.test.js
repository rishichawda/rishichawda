import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readRepoText } from '../src/repo.js';

// Shape checks on the workflow text. No YAML parser: the repo has no
// dependencies, so these are line and regex checks on a fixed layout.
const text = readRepoText('.github', 'workflows', 'daily.yml');
const lines = text.split('\n');

const indentOf = (line) => line.length - line.trimStart().length;

// Lines of the block that follows the line at `index`, until indentation
// returns to the header's level.
function blockAfter(index) {
  const base = indentOf(lines[index]);
  const out = [];
  for (let i = index + 1; i < lines.length; i += 1) {
    if (lines[i].trim() !== '' && indentOf(lines[i]) <= base) break;
    out.push(lines[i]);
  }
  return out;
}

// Body lines of every `run:` entry, single-line or block scalar.
function runBodies() {
  const bodies = [];
  lines.forEach((line, i) => {
    const m = line.match(/^\s*(?:-\s+)?run:\s*(.*)$/);
    if (!m) return;
    bodies.push(/^[|>]/.test(m[1]) ? blockAfter(i).join('\n') : m[1]);
  });
  return bodies;
}

// Steps as { start, lines } using the "- " items under `steps:`.
function steps() {
  const at = lines.findIndex((l) => /^\s+steps:\s*$/.test(l));
  assert.ok(at >= 0, 'steps: not found');
  const body = blockAfter(at);
  const out = [];
  for (const line of body) {
    if (/^\s*-\s/.test(line) && (out.length === 0 || indentOf(line) === out[0].indent)) {
      out.push({ indent: indentOf(line), lines: [line] });
    } else if (out.length) {
      out[out.length - 1].lines.push(line);
    }
  }
  return out.map((s) => s.lines.join('\n'));
}

test('triggers: one daily cron and workflow_dispatch', () => {
  assert.match(text, /^on:\s*$/m);
  assert.equal(lines.filter((l) => /^\s*-\s*cron:/.test(l)).length, 1);
  assert.match(text, /^\s+-\s*cron:\s*['"]?\d{1,2} \d{1,2} \* \* \*['"]?\s*$/m);
  assert.match(text, /^\s+workflow_dispatch:/m);
  for (const other of ['push:', 'pull_request', 'issues:', 'issue_comment']) {
    assert.ok(!text.includes(other), `unexpected trigger ${other}`);
  }
});

test('permissions: exactly contents: write, once, at workflow level', () => {
  const at = lines.findIndex((l) => /^permissions:\s*$/.test(l));
  assert.ok(at >= 0, 'top-level permissions block missing');
  const block = blockAfter(at).filter((l) => l.trim() !== '');
  assert.deepEqual(block.map((l) => l.trim()), ['contents: write']);
  assert.equal(lines.filter((l) => /^\s*permissions:/.test(l)).length, 1);
});

test('concurrency: group profile, no cancel', () => {
  const at = lines.findIndex((l) => /^concurrency:\s*$/.test(l));
  assert.ok(at >= 0, 'concurrency block missing');
  const block = blockAfter(at).map((l) => l.trim()).filter(Boolean);
  assert.deepEqual(block, ['group: profile', 'cancel-in-progress: false']);
});

test('single job on ubuntu-latest with a timeout', () => {
  const at = lines.findIndex((l) => /^jobs:\s*$/.test(l));
  assert.ok(at >= 0);
  const jobHeaders = blockAfter(at).filter((l) => /^ {2}\S.*:\s*$/.test(l));
  assert.equal(jobHeaders.length, 1);
  assert.match(text, /^\s+runs-on:\s*ubuntu-latest\s*$/m);
  assert.match(text, /^\s+timeout-minutes:\s*10\s*$/m);
});

test('every uses: is pinned to a 40-hex SHA and only two actions are allowed', () => {
  const uses = lines.filter((l) => /^\s*(?:-\s+)?uses:/.test(l));
  assert.equal(uses.length, 2);
  const allowed = ['actions/checkout', 'actions/setup-node'];
  const seen = [];
  for (const line of uses) {
    const m = line.match(/uses:\s*([\w.-]+\/[\w.-]+)@([0-9a-f]{40})\s+#\s*v\d+\.\d+\.\d+\s*$/);
    assert.ok(m, `not pinned to a full SHA with a version comment: ${line.trim()}`);
    assert.ok(allowed.includes(m[1]), `action not allowed: ${m[1]}`);
    seen.push(m[1]);
  }
  assert.deepEqual([...seen].sort(), allowed);
});

test('checkout and setup-node inputs', () => {
  const [checkout, setup] = [
    steps().find((s) => s.includes('actions/checkout')),
    steps().find((s) => s.includes('actions/setup-node')),
  ];
  assert.match(checkout, /persist-credentials:\s*true/);
  assert.match(checkout, /fetch-depth:\s*1\b/);
  assert.match(setup, /node-version:\s*['"]?22['"]?\s*$/m);
  assert.ok(!/cache/.test(setup), 'setup-node must not cache');
});

test('no ${{ expression inside any run block', () => {
  const bodies = runBodies();
  assert.ok(bodies.length >= 3);
  for (const body of bodies) {
    assert.ok(!body.includes('${{'), `expression interpolated in run: ${body}`);
  }
});

test('no debug output, dumps or artifact upload', () => {
  assert.ok(!/set\s+-\S*x/.test(text), 'set -x found');
  assert.ok(!text.includes('ACTIONS_STEP_DEBUG'));
  assert.ok(!text.includes('ACTIONS_RUNNER_DEBUG'));
  assert.ok(!text.includes('upload-artifact'));
  for (const body of runBodies()) {
    assert.ok(!/\bcat\b/.test(body), 'cat in run block');
    assert.ok(!/\becho\b(?!\s+["']no changes["'])/.test(body), 'echo other than "no changes"');
    assert.ok(!/\b(env|printenv)\b/.test(body), 'environment dump');
  }
});

test('GITHUB_TOKEN appears only in the build step env', () => {
  const hits = lines.filter((l) => l.includes('GITHUB_TOKEN'));
  assert.equal(hits.length, 1, 'exactly one line mentions the token');
  const build = steps().find((s) => /run:\s*npm run build\s*$/m.test(s));
  assert.ok(build, 'build step missing');
  assert.match(build, /^\s+env:\s*\n\s+GITHUB_TOKEN:\s*\$\{\{\s*secrets\.GITHUB_TOKEN\s*\}\}\s*$/m);
  assert.equal(build.split('\n').filter((l) => l.includes('GITHUB_TOKEN')).length, 1);
  assert.equal(text.match(/secrets\./g).length, 1, 'only one secrets reference allowed');
});

test('step order: checkout, setup-node, test, build, commit', () => {
  const all = steps();
  assert.equal(all.length, 5);
  assert.match(all[0], /actions\/checkout/);
  assert.match(all[1], /actions\/setup-node/);
  assert.match(all[2], /run:\s*npm test\s*$/m);
  assert.match(all[3], /run:\s*npm run build\s*$/m);
});

test('commit step stages only README.md and assets, then pushes', () => {
  const commit = steps()[4];
  const adds = commit.split('\n').filter((l) => /\bgit add\b/.test(l));
  assert.equal(adds.length, 1);
  assert.match(adds[0], /git add README\.md assets\s*$/);
  assert.match(commit, /git diff --cached --quiet/);
  assert.match(commit, /echo "no changes"/);
  assert.match(commit, /exit 0/);
  assert.match(commit, /git config user\.name "\$GITHUB_REPOSITORY_OWNER"/);
  assert.match(commit, /git config user\.email "\$\{GITHUB_REPOSITORY_OWNER_ID\}\+\$\{GITHUB_REPOSITORY_OWNER\}@users\.noreply\.github\.com"/);
  assert.match(commit, /git commit -m "Update profile"/);
  assert.match(commit, /^\s+git push\s*$/m);
  assert.ok(commit.indexOf('git add') < commit.indexOf('git diff --cached'));
  assert.ok(commit.indexOf('git diff --cached') < commit.indexOf('git commit'));
  assert.ok(commit.indexOf('git commit') < commit.indexOf('git push'));
  assert.ok(!/git add (-A|--all|\.)/.test(text));
});

test('no local path, foreign email or content repository reference', () => {
  const repoName = ['content', 'repository'].join('-');
  assert.ok(!text.includes(repoName));
  assert.ok(!text.includes('docs/'));
  assert.ok(!text.includes('../'));
  for (const home of [['', 'Users', ''].join('/'), ['', 'home', ''].join('/'), '~/']) {
    assert.ok(!text.includes(home), `home path ${home}`);
  }
  const emails = text.match(/[\w.+\[\]-]+@[\w-]+(?:\.[\w-]+)+/g) ?? [];
  assert.deepEqual(emails, [], 'no address is written out in the file');
  assert.ok(!/\bgit (clone|submodule)\b/.test(text));
  assert.ok(!/github\.com\/[\w.-]+\/[\w.-]+/.test(text.replace(/users\.noreply\.github\.com/g, '')));
});
