// Issue titles are untrusted input from anyone on the internet. Only two exact
// shapes are accepted; everything else becomes null. The title is never logged.
const MAX_TITLE_LENGTH = 64;
const DROP = /^connect4\|drop\|(red|blue)\|([1-7])$/;

export function parseTitle(title) {
  if (typeof title !== 'string') return null;
  // Guard before matching so a huge or multi-line title never reaches a regex.
  if (title.length > MAX_TITLE_LENGTH || /[\r\n]/.test(title)) return null;
  if (title === 'poke') return { kind: 'poke' };
  const match = DROP.exec(title);
  if (!match) return null;
  return { kind: 'drop', side: match[1], column: Number(match[2]) };
}
