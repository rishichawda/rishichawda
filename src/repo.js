// The only module allowed to touch the filesystem. Every path is resolved
// under the repository root so no caller can read or write outside it.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));

export function repoPath(...parts) {
  const full = resolve(root, ...parts);
  if (full !== root && !full.startsWith(root + sep)) {
    throw new Error('path outside repository');
  }
  return full;
}

export function readRepoText(...parts) {
  return readFileSync(repoPath(...parts), 'utf8');
}

export function writeRepoText(parts, text) {
  writeFileSync(repoPath(...parts), text);
}
