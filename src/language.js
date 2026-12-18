// Language of the day: one of 12 snippets, chosen by the UTC day of the year.
import { readRepoText } from './repo.js';

export const LANGUAGES = JSON.parse(readRepoText('data', 'languages', 'index.json'));

const DAY_MS = 86_400_000;

export function pickLanguage(date) {
  const startOfYear = Date.UTC(date.getUTCFullYear(), 0, 0);
  const today = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const dayOfYear = Math.round((today - startOfYear) / DAY_MS);
  return LANGUAGES[dayOfYear % LANGUAGES.length];
}

export function loadSnippet(id) {
  // Only ids listed in the index are read, so an id can never carry a path.
  if (!LANGUAGES.some((language) => language.id === id)) {
    throw new Error('unknown language');
  }
  return readRepoText('data', 'languages', `${id}.txt`);
}
