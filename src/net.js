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

// Fetches an allowlisted https URL. `init` (method, headers, body) is forwarded
// to fetch. Redirects are followed by hand so every hop is checked against the
// same allowlist. A hop to another origin drops the authorization header and the
// body, so a token never travels to a host it was not sent to.
export async function fetchPublic(value, init = {}) {
  let url = checkUrl(value);
  let method = init.method ?? 'GET';
  let body = init.body;
  const headers = new Headers(init.headers);
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const response = await fetch(url, { ...init, method, headers, body, redirect: 'manual' });
    const location = response.headers.get('location');
    if (response.status < 300 || response.status >= 400 || !location) return response;
    const next = checkUrl(new URL(location, url).href);
    if (next.origin !== url.origin) {
      headers.delete('authorization');
      body = undefined;
    }
    const upgradesToGet = [301, 302, 303].includes(response.status) && !['GET', 'HEAD'].includes(method.toUpperCase());
    if (upgradesToGet) {
      method = 'GET';
      body = undefined;
    }
    url = next;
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
