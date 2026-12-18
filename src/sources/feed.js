// Pure RSS parsing with string and regex code. No network and no file access here.

const NAMED_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function codePointToString(code) {
  if (!Number.isInteger(code) || code < 0 || code > 0x10ffff) return null;
  return String.fromCodePoint(code);
}

// One pass over the text, so "&amp;lt;" becomes "&lt;" and is not decoded twice.
function decodeEntities(text) {
  return text.replace(/&(?:#(\d+)|#[xX]([0-9a-fA-F]+)|([a-zA-Z]+));/g, (whole, dec, hex, name) => {
    if (dec !== undefined) return codePointToString(Number.parseInt(dec, 10)) ?? whole;
    if (hex !== undefined) return codePointToString(Number.parseInt(hex, 16)) ?? whole;
    return Object.hasOwn(NAMED_ENTITIES, name) ? NAMED_ENTITIES[name] : whole;
  });
}

// Text of a tag's content. A CDATA section is taken literally, anything else is entity-decoded.
function textOf(raw) {
  const cdata = /^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/.exec(raw);
  return (cdata ? cdata[1] : decodeEntities(raw)).trim();
}

function allTags(block, tag) {
  const pattern = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'g');
  return Array.from(block.matchAll(pattern), (match) => textOf(match[1]));
}

function firstTag(block, tag) {
  return allTags(block, tag)[0] ?? '';
}

// The section is the first path segment of the link. Only `bits` is a note.
function kindOf(link) {
  const section = /^[a-z][a-z0-9+.-]*:\/\/[^/]+\/([^/?#]+)/i.exec(link)?.[1];
  return section === 'bits' ? 'note' : 'article';
}

// Returns [{title, link, date, kind, tags, summary}] newest first. Never throws on bad data.
export function parseFeed(xml) {
  if (typeof xml !== 'string') return [];
  const items = [];
  for (const [, block] of xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/g)) {
    const title = firstTag(block, 'title');
    const link = firstTag(block, 'link');
    if (title === '' || link === '') continue;
    const time = new Date(firstTag(block, 'pubDate')).getTime();
    if (Number.isNaN(time)) continue;
    items.push({
      title,
      link,
      date: new Date(time).toISOString(),
      kind: kindOf(link),
      tags: [...new Set(allTags(block, 'category').filter((tag) => tag !== ''))],
      summary: firstTag(block, 'description'),
    });
  }
  return items.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
}
