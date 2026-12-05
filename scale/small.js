// The small things, from a honey bee down to the Planck length: the zoom red's homepage shares
// with this page (/home/red/sizes.js, with its sizes, sources and drawings), drawn in this
// frame. Words and dimension lines are /home/red/ink.js's, as on the homepage.
//
// V turns the scene in this page's axes (x right, y down, z away from the viewer); the shared
// zoom's turn is in its own (x right, y up, z toward the viewer), so it is V seen with y and z
// turned round.
import { drawTheory, THEORY_RADII } from './theory.js';
import { fullOn, fullNamed } from './full.js';

// Preview, waiting for Brandon's OK (?full=sizes, or ?full=all): the zoom's solids (ellipsoids,
// rods, plates, lines and glows) drawn on the card with a depth buffer and lighting, by red's
// renderer (home/red/sizes-gl.js, #531), unchanged. Surface `redzoom` (?redzoom=2d keeps the 2D
// drawing; ?gpu=off too). Where the browser would draw WebGL in software the renderer is null
// and the 2D drawing is used. Safari's engine lays each run of solids into the 2D canvas, a copy
// that stalls there until it is measured on an iPhone, so ?full=all leaves it off there and
// only naming it (?full=sizes) turns it on, as on red's homepage.
const copyStalls = (() => {
  try {
    const ua = navigator.userAgent;
    return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) || (/AppleWebKit/.test(ua) && !/Chrome|Chromium|Edg|OPR|Firefox/.test(ua));
  } catch { return false; }
})();
// Not in ?full=all on this page: on the card the DNA loses its blurred neighbors and glow and the
// proton its glassy look (2026-12-03), so it would lower the highest-quality version. Named, it is on.
const sizesWanted = fullNamed('sizes');
let asked = false;
const card = () => {
  if (!sizesWanted || typeof redSizesGL === 'undefined') return null;
  const gl = redSizesGL.get();
  if (!asked && typeof studioCard !== 'undefined') { asked = true; studioCard.surface('redzoom', () => ({ on: !!gl && !gl.lost, why: gl ? (gl.lost ? 'context lost' : '') : 'no card' })); }
  return gl;
};

export function air(ctx, w, h, W, time, V, particles, poreFocus = 0, surfaceLayer = null, handTurn = null, drawHand = null) {
  const F = [1, -1, -1], turn = [0, 1, 2].flatMap(i => [0, 1, 2].map(j => F[i] * V[i][j] * F[j]));
  return redSizes.zoom(ctx, w, h, W, time, turn, { explorer: true, particles, drawTheory, theoryRadii: THEORY_RADII, poreFocus, surfaceLayer, handTurn, drawHand, gl: card() });
}
