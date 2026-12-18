// Pure parsing of the site search index, plus the daily quote pick. No network or file access here.

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function asText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

// Returns {essays, books, galleries, quotes: [{text, author}]}. Never throws on bad data.
// A quote keeps an empty author here; pickQuote is what skips those.
export function parseIndex(json) {
  const result = { essays: 0, books: 0, galleries: 0, quotes: [] };
  const items = json !== null && typeof json === 'object' ? json.items : undefined;
  if (!Array.isArray(items)) return result;
  for (const item of items) {
    if (item === null || typeof item !== 'object') continue;
    if (item.type === 'essay') result.essays += 1;
    else if (item.type === 'book') result.books += 1;
    else if (item.type === 'photo') result.galleries += 1;
    else if (item.type === 'quote') {
      const text = asText(item.title);
      if (text !== '') result.quotes.push({ text, author: asText(item.description) });
    }
  }
  return result;
}

// One quote per UTC day, the same all day and moving on at 00:00 UTC.
// Quotes with a blank author are never picked. Returns null when none qualify.
export function pickQuote(quotes, date) {
  if (!Array.isArray(quotes) || !(date instanceof Date)) return null;
  const day = Math.floor(date.getTime() / MS_PER_DAY);
  if (Number.isNaN(day)) return null;
  const usable = quotes.filter((quote) => asText(quote?.text) !== '' && asText(quote?.author) !== '');
  if (usable.length === 0) return null;
  const { text, author } = usable[((day % usable.length) + usable.length) % usable.length];
  return { text, author };
}
