// The ruler in the frame's corner: round lengths (1, 2, 5 times a power of ten) and how long each
// is at this width. A ruler grows with the zoom until it nears its longest and fades out as the
// next shorter round length (half or two fifths as long) fades in below it, so no ruler jumps to
// a new length and no figure swaps at one width (hub #533: nothing pops).
const smooth = u => (u = u < 0 ? 0 : u > 1 ? 1 : u) * u * (3 - 2 * u);
/** The rulers for a frame W meters wide drawn w pixels across: [{ len (m), px, a (0 to 1) }], longest first. */
export function rulerBars(W, w) {
  const most = Math.min(.22 * w, 150), top = Math.ceil(Math.log10(W * most / w)) + 1, out = [];
  for (let k = top; k >= top - 3; k--) for (const m of [5, 2, 1]) {
    const len = m * 10 ** k, px = len / W * w, a = smooth((px - .2 * most) / (.18 * most)) * (1 - smooth((px - .6 * most) / (.3 * most)));   // whole from .4 to .6 of the longest: only one at a time but in a hand-off
    if (a >= .01) out.push({ len, px, a });
  }
  return out;
}
