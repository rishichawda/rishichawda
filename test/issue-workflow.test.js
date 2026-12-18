import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readRepoText } from '../src/repo.js';

// Shape checks on the issue workflow text. No YAML parser: the repo has no
// dependencies, so these are line and regex checks on a fixed layout. The issue
// title is untrusted, so the checks that matter most are where it may appear.
const text = readRepoText('.github', 'workflows', 'issue.yml');
const daily = readRepoText('.github', 'workflows', 'daily.yml');
const lines = text.split('\n');

const indentOf = (line) => line.length - line.trimStart().length;

function blockAfter(index) {
  const base = indentOf(lines[index]);
  const out = [];
  for (let i = index + 1; i < lines.length; i += 1) {
    if (lines[i].trim() !== '' && indentOf(lines[i]) <= base) break;
    out.push(lines[i]);
  }
  return out;
}

function runBodies() {
  const bodies = [];
  lines.forEach((line, i) => {
    const m = line.match(/^\s*(?:-\s+)?run:\s*(.*)$/);
    if (!m) return;
    bodies.push(/^[|>]/.test(m[1]) ? blockAfter(i).join('\n') : m[1]);
  });
  return bodies;
}

function steps() {
  const at = lines.findIndex((l) => /^\s+steps:\s*$/.test(l));
  assert.ok(at >= 0, 'steps: not found');
  const out = [];
  for (const line of blockAfter(at)) {
    if (/^\s*-\s/.test(line) && (out.length === 0 || indentOf(line) === out[0].indent)) {
      out.push({ indent: indentOf(line), lines: [line] });
    } else if (out.length) {
      out[out.length - 1].lines.push(line);
    }
  }
  return out.map((s) => s.lines.join('\n'));
}

test('trigger: only issues opened', () => {
  const at = lines.findIndex((l) => /^on:\s*$/.test(l));
  assert.ok(at >= 0, 'on: missing');
  const block = blockAfter(at).filter((l) => l.trim() !== '');
  assert.deepEqual(block.map((l) => l.trim()), ['issues:', 'types: [opened]']);
});

test('permissions: exactly contents write and issues write, once, at workflow level', () => {
  const at = lines.findIndex((l) => /^permissions:\s*$/.test(l));
  assert.ok(at >= 0, 'top-level permissions block missing');
  const block = blockAfter(at).filter((l) => l.trim() !== '');
  assert.deepEqual(block.map((l) => l.trim()), ['contents: write', 'issues: write']);
  assert.equal(lines.filter((l) => /^\s*permissions:/.test(l)).length, 1);
});

test('concurrency: the same group as the daily workflow, no cancel', () => {
  const at = lines.findIndex((l) => /^concurrency:\s*$/.test(l));
  assert.ok(at >= 0, 'concurrency block missing');
  const block = blockAfter(at).map((l) => l.trim()).filter(Boolean);
  assert.deepEqual(block, ['group: profile', 'cancel-in-progress: false']);
  assert.match(daily, /^concurrency:\s*\n\s+group: profile\n\s+cancel-in-progress: false/m);
});

test('single job on ubuntu-latest with a timeout and no conditions', () => {
  const at = lines.findIndex((l) => /^jobs:\s*$/.test(l));
  assert.ok(at >= 0);
  assert.equal(blockAfter(at).filter((l) => /^ {2}\S.*:\s*$/.test(l)).length, 1);
  assert.match(text, /^\s+runs-on:\s*ubuntu-latest\s*$/m);
  assert.match(text, /^\s+timeout-minutes:\s*10\s*$/m);
  assert.ok(!/continue-on-error/.test(text), 'a failing step must stop the job');
  assert.ok(!/^\s*(?:-\s+)?if:/m.test(text), 'no step conditions');
});

test('actions are the same two pinned ones the daily workflow uses', () => {
  const pins = (source) => source.split('\n')
    .filter((l) => /^\s*(?:-\s+)?uses:/.test(l))
    .map((l) => l.trim().replace(/^-\s+/, ''));
  assert.equal(pins(text).length, 2);
  assert.deepEqual(pins(text), pins(daily));
  for (const pin of pins(text)) assert.match(pin, /^uses: actions\/(checkout|setup-node)@[0-9a-f]{40} # v\d+\.\d+\.\d+$/);
});

test('every ${{ expression sits in an env or with line, never in a run block', () => {
  for (const body of runBodies()) assert.ok(!body.includes('${{'), `expression in run: ${body}`);
  const expressions = lines.filter((l) => l.includes('${{')).map((l) => l.trim());
  assert.deepEqual(expressions, [
    'ISSUE_NUMBER: ${{ github.event.issue.number }}',
    'GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}',
    'GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}',
  ]);
  assert.ok(!/github\.event\.(?!issue\.number\b)/.test(text), 'only the issue number is read from the event');
  assert.ok(!/github\.event\.issue\.(body|title|user)/.test(text), 'the title and login come from the API, never from the event');
});

test('only the collect step gets the issue number, and no step gets a title or a login', () => {
  const [, , , collect, apply, commit, finish] = steps();
  assert.match(collect, /run:\s*node src\/issue-run\.js collect\s*$/m);
  assert.match(apply, /run:\s*node src\/issue-run\.js apply\s*$/m);
  assert.match(finish, /run:\s*node src\/issue-run\.js finish\s*$/m);
  assert.match(collect, /ISSUE_NUMBER:\s*\$\{\{\s*github\.event\.issue\.number\s*\}\}/);
  for (const step of [apply, commit, finish]) assert.ok(!step.includes('ISSUE_'), 'no other step has issue data');
  assert.equal(lines.filter((l) => /ISSUE_(TITLE|LOGIN)/.test(l)).length, 0);
});

test('GITHUB_TOKEN is set only on the collect and finish steps, which list, close and lock issues', () => {
  const [, , test_, collect, apply, commit, finish] = steps();
  for (const step of [test_, apply, commit]) assert.ok(!step.includes('GITHUB_TOKEN'));
  for (const step of [collect, finish]) assert.match(step, /^\s+GITHUB_TOKEN:\s*\$\{\{\s*secrets\.GITHUB_TOKEN\s*\}\}\s*$/m);
  assert.equal(text.match(/secrets\./g).length, 2);
  assert.equal(lines.filter((l) => l.includes('GITHUB_TOKEN')).length, 2);
});

test('step order: checkout, setup-node, test, collect, apply, commit, finish', () => {
  const all = steps();
  assert.equal(all.length, 7);
  assert.match(all[0], /actions\/checkout/);
  assert.match(all[0], /persist-credentials:\s*true/);
  assert.match(all[0], /fetch-depth:\s*1\b/);
  assert.match(all[1], /actions\/setup-node/);
  assert.match(all[1], /node-version:\s*['"]?22['"]?\s*$/m);
  assert.match(all[2], /run:\s*npm test\s*$/m);
  assert.match(all[3], /issue-run\.js collect/);
  assert.match(all[4], /issue-run\.js apply/);
  assert.match(all[6], /issue-run\.js finish/);
});

test('commit step stages only README.md, assets and the state file, then pushes before the issue is closed', () => {
  const commit = steps()[5];
  const adds = commit.split('\n').filter((l) => /\bgit add\b/.test(l));
  assert.equal(adds.length, 1);
  assert.match(adds[0], /git add README\.md assets data\/state\.json\s*$/);
  assert.match(commit, /git diff --cached --quiet/);
  assert.match(commit, /git config user\.name "github-actions\[bot\]"/);
  assert.match(commit, /git config user\.email "41898282\+github-actions\[bot\]@users\.noreply\.github\.com"/);
  assert.match(commit, /git commit -m "Update profile"/);
  assert.match(commit, /^\s+git push\s*$/m);
  assert.ok(commit.indexOf('git add') < commit.indexOf('git diff --cached'));
  assert.ok(commit.indexOf('git commit') < commit.indexOf('git push'));
  assert.ok(!/git add (-A|--all|\.)/.test(text));
  assert.ok(!/--force|-f\b/.test(commit));
});

test('no debug output, dumps, artifact upload or comment posting', () => {
  assert.ok(!/set\s+-\S*x/.test(text));
  assert.ok(!text.includes('ACTIONS_STEP_DEBUG'));
  assert.ok(!text.includes('upload-artifact'));
  for (const body of runBodies()) {
    assert.ok(!/\b(cat|env|printenv|curl|wget)\b/.test(body), `unexpected command in ${body}`);
    assert.ok(!/\becho\b(?!\s+["']no changes["'])/.test(body), 'echo other than "no changes"');
  }
});

test('no local path, foreign email or content repository reference', () => {
  const repoName = ['content', 'repository'].join('-');
  assert.ok(!text.includes(repoName));
  assert.ok(!text.includes('../'));
  for (const home of [['', 'Users', ''].join('/'), ['', 'home', ''].join('/'), '~/']) {
    assert.ok(!text.includes(home), `home path ${home}`);
  }
  for (const email of text.match(/[\w.+\[\]-]+@[\w-]+(?:\.[\w-]+)+/g) ?? []) {
    assert.equal(email, '41898282+github-actions[bot]@users.noreply.github.com');
  }
  assert.ok(!/\bgit (clone|submodule)\b/.test(text));
});
