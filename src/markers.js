// Pure string logic for README marker blocks. No file access here.

function countOccurrences(text, needle) {
  let count = 0;
  let from = 0;
  for (;;) {
    const at = text.indexOf(needle, from);
    if (at === -1) return count;
    count += 1;
    from = at + needle.length;
  }
}

// Replace what sits between `<!-- auto:NAME:start -->` and `<!-- auto:NAME:end -->`.
// Markers are located with plain substring search, so NAME needs no escaping.
// The body goes on its own lines; the markers and all other text stay as they are.
export function replaceBlock(text, name, body) {
  if (typeof name !== 'string' || name === '') {
    throw new Error('marker name must be a non-empty string');
  }
  const start = `<!-- auto:${name}:start -->`;
  const end = `<!-- auto:${name}:end -->`;

  const starts = countOccurrences(text, start);
  const ends = countOccurrences(text, end);
  if (starts === 0 || ends === 0) {
    throw new Error(`marker pair "${name}" is missing`);
  }
  if (starts > 1 || ends > 1) {
    throw new Error(`marker pair "${name}" is duplicated`);
  }

  const startAt = text.indexOf(start);
  const endAt = text.indexOf(end);
  if (endAt < startAt) {
    throw new Error(`marker pair "${name}" is reversed`);
  }

  const inner = body.replace(/\n+$/, '');
  const middle = inner === '' ? '\n' : `\n${inner}\n`;
  return text.slice(0, startAt + start.length) + middle + text.slice(endAt);
}
