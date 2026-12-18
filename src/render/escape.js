// Escapes text for SVG/XML text content and attribute values.
const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (ch) => ENTITIES[ch]);
}
