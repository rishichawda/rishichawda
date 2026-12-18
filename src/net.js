import { readRepoText } from './repo.js';

const config = JSON.parse(readRepoText('data', 'config.json'));
const maxRedirects = 5;

function checkUrl(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:') throw new Error('https required');
  if (url.username || url.password) throw new Error('credentials not allowed');
  if (!config.allowedHosts.includes(url.hostname)) throw new Error('host not allowed');
  return url;
}

// Fetches an allowlisted https URL. Redirects are followed by hand so every
// hop is checked against the same allowlist.
export async function fetchPublic(value) {
  let url = checkUrl(value);
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const response = await fetch(url, { redirect: 'manual' });
    const location = response.headers.get('location');
    if (response.status < 300 || response.status >= 400 || !location) return response;
    url = checkUrl(new URL(location, url).href);
  }
  throw new Error('too many redirects');
}

// Prints the message and numeric counts only, never other values.
export function log(msg, counts = {}) {
  const pairs = Object.entries(counts)
    .filter(([, value]) => typeof value === 'number' && Number.isFinite(value))
    .map(([key, value]) => `${key}=${value}`);
  console.log([msg, ...pairs].join(' '));
}
