import { test } from 'node:test';
import assert from 'node:assert/strict';
import { replaceBlock } from '../src/markers.js';

const doc = [
  'intro',
  '<!-- auto:posts:start -->',
  'old posts',
  '<!-- auto:posts:end -->',
  'middle',
  '<!-- auto:stats:start -->',
  'old stats',
  '<!-- auto:stats:end -->',
  'outro',
  '',
].join('\n');

test('replaces only the named block', () => {
  const out = replaceBlock(doc, 'posts', '- one\n- two');
  assert.equal(
    out,
    [
      'intro',
      '<!-- auto:posts:start -->',
      '- one',
      '- two',
      '<!-- auto:posts:end -->',
      'middle',
      '<!-- auto:stats:start -->',
      'old stats',
      '<!-- auto:stats:end -->',
      'outro',
      '',
    ].join('\n'),
  );
});

test('throws when the pair is missing', () => {
  assert.throws(() => replaceBlock(doc, 'nope', 'x'), /nope/);
  assert.throws(() => replaceBlock('<!-- auto:a:start -->\nx', 'a', 'y'), /a/);
  assert.throws(() => replaceBlock('x\n<!-- auto:a:end -->', 'a', 'y'), /a/);
});

test('throws when duplicated', () => {
  const twice = `${doc}${doc}`;
  assert.throws(() => replaceBlock(twice, 'posts', 'x'), /posts/);
  const twoStarts = '<!-- auto:a:start -->\n<!-- auto:a:start -->\n<!-- auto:a:end -->';
  assert.throws(() => replaceBlock(twoStarts, 'a', 'x'), /a/);
});

test('throws when the pair is reversed', () => {
  const reversed = '<!-- auto:a:end -->\nx\n<!-- auto:a:start -->';
  assert.throws(() => replaceBlock(reversed, 'a', 'y'), /a/);
});

test('is idempotent', () => {
  const once = replaceBlock(doc, 'posts', '- one\n- two');
  const twice = replaceBlock(once, 'posts', '- one\n- two');
  assert.equal(twice, once);
});

test('treats regex-special characters in the name literally', () => {
  const text = 'a\n<!-- auto:x.*+?(y):start -->\nold\n<!-- auto:x.*+?(y):end -->\nb';
  const out = replaceBlock(text, 'x.*+?(y)', 'new');
  assert.equal(out, 'a\n<!-- auto:x.*+?(y):start -->\nnew\n<!-- auto:x.*+?(y):end -->\nb');
  assert.throws(() => replaceBlock(text, 'x.*', 'new'), /x\.\*/);
});

test('does not interpret replacement patterns in the body', () => {
  const out = replaceBlock(doc, 'posts', 'cost $& and $1 and $$');
  assert.match(out, /\ncost \$& and \$1 and \$\$\n/);
});
