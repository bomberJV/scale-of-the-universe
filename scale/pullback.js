// The pull back (home/journey.js's cosmicZoom.draw: the Milky Way, its stars, the Moon and planets,
// the galaxies round it) drawn on the graphics card through studioCanvas2D (gpu/canvas2d.js, the
// way the homepage's film draws its shots, #530) in place of the 2D context. Hub #533.
//
// Why: journey.js switches its homepage improvements on only when the scene is drawn through that
// stand-in (`ctx.direct`): the haze and arm light straight into the frame at full resolution
// (`?full=haze`), each star its own color from its B-V (`starcolor`), each galaxy its own picture
// (`galaxies`), the lanes stroked from the model (`lanes`). The Milky Way's stars themselves
// (`milkyway`, `core`, `stars`) are drawn by journey.js on a card canvas of their own, on either
// path. The rows are read from the address, or from `data-full-default` on <html> where the
// address names none (scale/index.html declares milkyway, haze and starcolor, as the homepage
// does).
//
// The surface is named `pullback`: `?pullback=2d` keeps the 2D drawing, `?pullback=gpu` forces the
// card, `?gpu=off` turns every card surface off. Without a card (no WebGL 2, software WebGL, the
// stand-in's context lost) and in Safari's engine, where laying a WebGL canvas into a 2D canvas
// stalls, `viaCard` just calls the drawing with the page's own 2D context, as before.
let surface;                         // undefined until asked, then the card surface or null
let hooks = {};
// What the page wants told about the stand-in's text and images (the page keeps its text so a
// press on a name can open its note): { text(ctx, text, x, y, maxWidth) }.
export function setPullBack(h) { hooks = h || {}; }

function card() {
  if (surface === undefined) {
    try { surface = typeof studioCanvas2D !== 'undefined' ? studioCanvas2D.surface('pullback') : null; } catch (e) { surface = null; }
    if (typeof studioCard !== 'undefined') studioCard.surface('pullback', () => ({
      on: !!surface && surface.ok, level: 0,
      why: !studioCard.wanted('pullback') ? 'switched off' : surface ? 'context lost' : typeof studioCanvas2D === 'undefined' ? 'no card module'
        : studioCanvas2D.copyStalls && !studioCard.forced('pullback') ? 'Safari: 2D unless ?pullback=gpu' : 'no card',
    }));
  }
  return surface && surface.ok ? surface : null;
}

/** Whether the pull back is being drawn on the card now (false before the first frame asks). */
export const onCard = () => !!(surface && surface.ok);

/**
 * Calls `draw(c)` with a stand-in for `ctx` that draws on the card, and lays the picture into `ctx`
 * when it returns; without a card `draw(ctx)`. The picture is opaque from `#0c1512`, the page's
 * own ground, so a 'lighter' blend adds to that ground as it does on the canvas.
 */
export function viaCard(ctx, draw) {
  const on = card();
  if (!on) return draw(ctx);
  const c = on.begin(ctx, hooks.text ? { text: hooks.text } : {});
  try {
    const { width, height } = ctx.canvas;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.fillStyle = '#0c1512'; c.fillRect(0, 0, width, height); c.restore();
    return draw(c);
  } finally { on.end(); }
}
