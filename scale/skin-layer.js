// One optional 2D layer for the skin's soft arrival over the independent GL street.
// Its dimensions always match the already-budgeted main frame; it never allocates on
// the GPU-off/default path. The app releases it when the blur interval is left or hidden.
export function createSkinLayer({ view, redraw = () => {}, makeCanvas = () => document.createElement('canvas') } = {}) {
  let canvas = null, context = null, failed = false, disposed = false, why = '';
  const lost = () => fail('context lost');
  function release() {
    if (canvas) {
      canvas.removeEventListener('contextlost', lost);
      // Safari retains a canvas's backing store until its dimensions are reset.
      try { canvas.width = canvas.height = 1; } catch { /* already unavailable */ }
    }
    context = canvas = null;
  }
  function fail(reason = 'drawing failed') {
    if (failed || disposed) return;
    failed = true; why = reason; release(); redraw();
  }
  function prepare() {
    if (failed || disposed) return false;
    try {
      const width = view?.width, height = view?.height;
      if (!(Number.isInteger(width) && width > 0 && Number.isInteger(height) && height > 0)) { release(); return false; }
      if (context?.isContextLost?.()) { fail('context lost'); return false; }
      if (canvas && canvas.width === width && canvas.height === height) return true;
      release();
      canvas = makeCanvas(); canvas.width = width; canvas.height = height;
      canvas.addEventListener('contextlost', lost);
      context = canvas.getContext('2d', { alpha: true, willReadFrequently: false });
      if (!context) { fail('no 2D layer'); return false; }
      // Validate the allocation once, before choosing the GL underlay. Some browsers
      // return a context whose backing store could not be allocated. This one-pixel 2D
      // probe is only on allocation/resize, never a GL read or a per-frame read.
      context.fillStyle = '#081018'; context.fillRect(0, 0, 1, 1);
      const pixel = context.getImageData(0, 0, 1, 1).data;
      // Themes may transform RGB; the opaque probe must still have an alpha of one.
      if (pixel[3] !== 255 || context.isContextLost?.()) {
        fail('unavailable backing store'); return false;
      }
      context.clearRect(0, 0, width, height);
      return true;
    } catch { fail('allocation failed'); return false; }
  }
  function paint(output, draw) {
    if (!context || failed || disposed) return false;
    try {
      if (context.isContextLost?.()) { fail('context lost'); return false; }
      context.setTransform(1, 0, 0, 1, 0, 0); context.clearRect(0, 0, canvas.width, canvas.height);
      context.setTransform(output.getTransform()); context.globalAlpha = 1; context.globalCompositeOperation = 'source-over';
      if ('imageSmoothingQuality' in context) context.imageSmoothingQuality = output.imageSmoothingQuality;
      draw(context);
      if (context.isContextLost?.()) { fail('context lost'); return false; }
      return true;
    } catch { fail(); return false; }
  }
  return {
    prepare, paint, release,
    dispose() { release(); disposed = true; },
    get failed() { return failed; },
    status: () => ({ allocated: !!context, failed, disposed, why, pixels: canvas ? canvas.width * canvas.height : 0 }),
  };
}
