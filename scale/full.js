// The preview switches for removing a drawing compromise, all under one address parameter:
// ?full=lod,windows turns on those, ?full=all every one (hub #533, parent #523). Every switch is
// off by default and the default picture does not change. A page parses it once; the 2D drawings
// keep their compromises whatever it says.
export function parseFull(search) {
  const found = /[?&]full=([^&#]*)/.exec(search || '');
  const names = new Set();
  if (found) for (const part of decodeURIComponent(found[1].replace(/\+/g, ' ')).split(',')) { const name = part.trim().toLowerCase(); if (name) names.add(name); }
  return names;
}
const asked = parseFull(typeof location === 'undefined' ? '' : location.search);
/** Whether the preview switch `name` is on (`?full=name`, or `?full=all`). */
export const fullOn = name => asked.has('all') || asked.has(name);
/** Whether the switch `name` is typed itself (not just through `?full=all`). */
export const fullNamed = name => asked.has(name);
