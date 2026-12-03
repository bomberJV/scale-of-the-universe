// The graphics card, shared by every surface of the site that draws on it (#528). A classic script
// (the site has no bundler) that defines `studioCard`; load it before the scripts that use it.
//
//   context(canvas, {name, smooth, force, options, lost, restored})
//       WebGL 2 for a surface, or null when the card is switched off for it or unavailable. Unless
//       forced, the browser is asked to fail rather than draw WebGL in software
//       (failIfMajorPerformanceCaveat): a surface's 2D drawing is faster there. Every context asks
//       for the faster card (powerPreference 'high-performance'); a surface can pass
//       options.powerPreference to ask otherwise. Where a computer has two cards and the browser
//       can switch between them (Macs with two, some Linux setups), this picks the dedicated one; on
//       Windows the browser stays on the card Windows gave it at startup.
//   pacer({steps, slow, frames, onStep})
//       Weak-card steps judged by the gaps between a surface's own frames (below).
//   density(width, height)
//       The device's real pixels per CSS pixel for a card surface of that CSS size, limited only by
//       the largest drawing buffer this card allows. 2D drawings keep their own, lower caps.
//   timer(gl)
//       Time on the card from EXT_disjoint_timer_query_webgl2, where the browser has it, for ?perf
//       and tests. Never used to choose a step.
//   report()
//       One line per surface for the ?perf meter: on or off, step, typical gap, card time.
//
// Switches, kept for the visit (sessionStorage):
//   ?gpu=off   every card surface off: each draws its 2D version or is not offered
//   ?gpu=on    the card everywhere, even where the browser would draw WebGL in software (tests)
//   ?gpu=auto  back to the usual choice
//   ?<surface>=2d|gpu   one surface, e.g. ?globe=2d (kept as it was before this module)
//   ?tier=off   no device tier: every device gets the page's approved defaults (the tier is on otherwise)
//   ?tier=high|medium|low   the tier fixed by hand; ?tier=auto back to sorting the device
//   ?approve=all   with ?tier=, treat every preview as approved (to see what each tier would get)
//
// Device tier (#523). Each approved full-detail row is shown where the device can afford it:
// `ROWS` below says which tier each row needs, and `APPROVED` lists the approved ones (the
// homepage also declares its own on <html data-full-default>). A device's tier comes from what the
// browser says about it (whether it has a hardware card, the card's name, memory, a phone's small
// screen), and is lowered for the rest of the visit when a surface's pacer has to step down, which
// covers a laptop moved to power saver. Each row's own switch already lives in the page's address,
// so the tier writes the allowed ones there as the page starts; the pages read them as if typed.
// On for every visitor since December 3, 2026; ?tier=off turns it off for the visit.
const studioCard = (() => {
  // A switch from the address, remembered for the visit.
  const remembered = (param, key, values) => {
    const query = new RegExp('[?&]' + param + '=(' + values + ')(?=&|$)').exec(location.search);
    const explicit = query ? query[1] : null;
    try {
      if (explicit !== null) sessionStorage.setItem(key, explicit);
      return explicit ?? sessionStorage.getItem(key);
    } catch (e) { return explicit; }
  };
  const site = (() => { const v = remembered('gpu', 'studio-gpu', 'off|on|auto'); return v === 'auto' ? null : v; })();
  // The globe's switch was ?globe= with its own key before this module; both are kept.
  const keys = {globe: 'globe-renderer'};
  const asks = {};
  const asked = name => name in asks ? asks[name] : (asks[name] = remembered(name, keys[name] || 'card-' + name, 'gpu|2d'));
  const wanted = name => site !== 'off' && asked(name) !== '2d';
  const forced = name => site === 'on' || asked(name) === 'gpu';
  const perf = (() => { try { return /[?&]perf\b/.test(location.search); } catch (e) { return false; } })();

  // ---- Device tier (see the top of this file). ----
  const RANK = {low: 0, medium: 1, high: 2};
  const NAMES = ['low', 'medium', 'high'];
  // Which tier each full-detail preview needs, by the address switch that turns it on. `low`: it
  // paces itself to the device (the film's and the Milky Way's renderers); `medium`: sharper or a
  // little more of the same; `high`: much more drawing, data or requests.
  const ROWS = {
    full: {
      film: 'low', ribs: 'medium', milkyway: 'low', haze: 'medium', starcolor: 'medium', galaxies: 'high',
      lanes: 'high', core: 'high', universe: 'medium', production: 'medium',
      stars: 'high', land: 'medium', boroughs: 'medium', photos: 'medium',
      sats: 'medium', drift: 'high', arcs: 'medium', traced: 'high', history: 'high', paths: 'medium',
      phone: 'medium', wisps: 'high', wakes: 'medium', alpha: 'medium', texture: 'medium', grid: 'medium',
      sizes: 'high', density: 'medium', lines: 'medium', lights: 'medium', blur: 'high', crowd: 'high',
      meshes: 'high', turn: 'medium',
      exact: 'high', counts: 'medium', tracers: 'medium', dpr: 'medium',
      nebula: 'medium', fade: 'medium', depth: 'medium', light: 'high', halls: 'medium', detail: 'high',
      trail: 'medium', order: 'medium', shadow: 'high', map: 'medium',
    },
    skyfull: {disc: 'medium', rough: 'medium', patch: 'medium', night: 'medium', feather: 'medium', pulse: 'medium',
      tiles: 'high', ground: 'medium', sheet: 'high'},
    'garage-full': {elevations: 'medium', pan: 'high', zoom: 'high', bulbs: 'medium', light: 'high', textile: 'medium',
      density: 'medium'},
    fulldpr: {film: 'medium', line: 'medium', puck: 'medium'},
  };
  // Previews Brandon has approved, as 'switch:name'. The homepage also declares its approved rows on
  // its <html> element (data-full-default, #585: film, milkyway, haze, starcolor, texture); with a
  // tier those are kept only where the tier allows them, like every approved row.
  const APPROVED = ['full:film', 'full:milkyway', 'full:haze', 'full:starcolor', 'full:texture'];
  // Safari's engine stalls when a WebGL canvas is laid into a 2D canvas, so the previews that do
  // that every frame stay off there until they are measured on an iPhone (#530, #531).
  const COPIES = new Set(['full:sizes', 'full:lights', 'full:blur', 'full:turn', 'full:film']);
  const tier = (() => {
    const mode = remembered('tier', 'studio-tier', 'auto|high|medium|low|off') || 'auto';
    const demo = remembered('approve', 'studio-approve', 'all|none') === 'all';
    const state = {name: null, why: '', renderer: '', gating: false, added: [], removed: [], dropped: false};
    if (typeof document === 'undefined' || typeof navigator === 'undefined' || typeof history === 'undefined') return state;
    if (!mode || mode === 'off') return state;
    state.gating = true;
    let ua = '', webkit = false, phone = false;
    try {
      ua = navigator.userAgent;
      const apple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
      webkit = apple || (/AppleWebKit/.test(ua) && !/Chrome|Chromium|Edg|OPR|Firefox/.test(ua));
      phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
    } catch (e) { /* older browsers */ }
    let name;
    if (RANK[mode] != null) { name = mode; state.why = 'set by ?tier=' + mode; }
    else {
      // The same test every card surface uses: a browser that would draw WebGL in software refuses a
      // context asked with failIfMajorPerformanceCaveat, and then the device is low.
      let hardware = false;
      try {
        const c = document.createElement('canvas');
        const g = c.getContext('webgl2', {powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true});
        hardware = !!g;
        if (g) {
          const d = g.getExtension('WEBGL_debug_renderer_info');
          state.renderer = String(d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER));
          const lose = g.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
        }
      } catch (e) { /* no WebGL */ }
      const r = state.renderer, mem = navigator.deviceMemory || 0;
      if (!hardware && site !== 'on') { name = 'low'; state.why = 'no hardware card'; }
      else if (/NVIDIA|GeForce|Quadro|RTX|Radeon\s*(\(TM\)\s*)?(RX|Pro)|Arc\(TM\) A|Apple M\d/i.test(r)) { name = 'high'; state.why = 'dedicated or Apple silicon card'; }
      else if (/Apple GPU/i.test(r)) { name = 'medium'; state.why = 'Apple card (Safari hides which)'; }
      else { name = 'medium'; state.why = 'built-in card'; }
      if (name !== 'low' && mem && mem < 4) { name = 'low'; state.why += ', under 4 GB of memory'; }
      if (phone && name === 'high') { name = 'medium'; state.why += ', phone'; }
    }
    // A surface that had to step down earlier in the visit lowers the tier one step.
    try { if (sessionStorage.getItem('studio-tier-drop') && name !== 'low' && RANK[mode] == null) { name = NAMES[RANK[name] - 1]; state.why += ', lowered after a slow stretch'; state.dropped = true; } } catch (e) { /* storage */ }
    state.name = name;
    // Add the allowed previews to the address before the page's scripts read it.
    try {
      const url = new URL(location.href);
      let changed = false;
      for (const [param, rows] of Object.entries(ROWS)) {
        const typed = url.searchParams.get(param);
        // Rows typed in the address are kept as typed. Otherwise the page's own approved defaults
        // (data-full-default on <html>, the homepage's `full` rows) are the starting point, and
        // the tier keeps those, and adds the approved rows, only where it allows them.
        if (typed != null) continue;
        const defaults = param === 'full' ? (document.documentElement.dataset.fullDefault || '').split(',').filter(Boolean) : [];
        const keep = [];
        for (const [row, need] of Object.entries(rows)) {
          const key = param + ':' + row;
          if (!(demo || APPROVED.includes(key) || defaults.includes(row))) continue;
          if (RANK[name] < RANK[need]) { if (defaults.includes(row)) state.removed.push(key); continue; }
          if (webkit && COPIES.has(key)) { if (defaults.includes(row)) state.removed.push(key); continue; }
          keep.push(row); if (!defaults.includes(row)) state.added.push(key);
        }
        for (const row of defaults) if (!(row in rows) && !keep.includes(row)) keep.push(row);
        const same = keep.length === defaults.length && keep.every(r => defaults.includes(r));
        if (same) continue;
        url.searchParams.set(param, keep.length ? keep.join(',') : 'off'); changed = true;
      }
      if (changed) history.replaceState(history.state, '', url.pathname + url.search.replace(/%2C/gi, ',') + url.hash);
    } catch (e) { /* the address stays as it was */ }
    return state;
  })();
  // Called by the pacers when a surface steps down: the next page of the visit is one tier lower.
  function dropTier() {
    if (!tier.gating || tier.dropped) return;
    tier.dropped = true;
    try { sessionStorage.setItem('studio-tier-drop', '1'); } catch (e) { /* storage */ }
  }

  // The largest drawing buffer side the card allows, once a context has said (WebGL 2 promises at
  // least 2048; 4096 is assumed until one has been made).
  let largest = 4096, measured = false;
  const surfaces = new Map();

  function context(canvas, {name = 'card', smooth = true, force = forced(name), options = {}, lost = null, restored = null} = {}) {
    if (!wanted(name)) return null;
    const gl = canvas.getContext('webgl2', {alpha: true, premultipliedAlpha: true, antialias: smooth, depth: false, stencil: false,
      preserveDrawingBuffer: false, powerPreference: 'high-performance', ...options, failIfMajorPerformanceCaveat: !force});
    if (!gl) return null;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (lost) lost(); });
    canvas.addEventListener('webglcontextrestored', () => { if (restored) restored(); });
    if (!measured) {
      const view = gl.getParameter(gl.MAX_VIEWPORT_DIMS), buffer = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
      const side = Math.min(view?.[0] ?? largest, view?.[1] ?? largest, buffer || largest);
      if (side > 0) { largest = side; measured = true; }
    }
    return gl;
  }

  // Pixels per CSS pixel for a card surface: the device's own, unless the surface would then be
  // larger than the card can draw.
  function density(width = 1, height = 1) {
    const dpr = (typeof devicePixelRatio === 'number' && devicePixelRatio > 0) ? devicePixelRatio : 1;
    return Math.max(1 / 8, Math.min(dpr, largest / Math.max(1, width), largest / Math.max(1, height)));
  }

  // Weak-card steps. A surface lists its steps in order (the globe: smoothing off, half resolution,
  // a third of the satellites) and is told the new level through onStep at the start of a frame,
  // when it calls take(). It calls frame() once a frame, after drawing.
  //
  // The steps go by the gaps between the surface's frames, measured while it is on screen. Timing
  // the card by reading a pixel back did not work: the read waits for everything else the browser
  // has queued for the card, and on Brandon's PC (Iris Xe) it took 13 to 17 ms for marks the card
  // draws in about 1 ms, so the globe fell to its weakest step for nothing (#521). A surface is drawn
  // only while something moves, so the gaps are gathered across those stretches; gaps over `ignore`
  // ms (a hidden or throttled page, a pause), the frames just after a surface rebuilt its buffers,
  // and frames while the page is hidden are left out. If the typical gap of `frames` frames is over
  // `slow` ms the surface steps down; a step that does not shorten the gap by a tenth is taken back
  // and the check stops, since then the card was not what held the frames up.
  function pacer({steps = [], slow = 24, frames = 30, ignore = 400, onStep = null} = {}) {
    const most = steps.length;
    const pace = {last: 0, gaps: [], skip: 12, from: -1, before: 0, typical: 0, done: false};
    let level = 0, pending = null;
    function frame(rebuilt) {
      const now = performance.now(), gap = now - pace.last; pace.last = now;
      if (pace.done || pending != null) return;
      if (rebuilt || gap > ignore || document.visibilityState !== 'visible') { pace.skip = Math.max(pace.skip, 3); return; }
      if (pace.skip > 0) { pace.skip--; return; }
      pace.gaps.push(gap);
      if (pace.gaps.length < frames) return;
      const sorted = pace.gaps.sort((a, b) => a - b), typical = sorted[sorted.length >> 1];
      pace.gaps = []; pace.typical = typical;
      if (pace.from >= 0) {
        if (typical > pace.before * .9) { pending = pace.from; pace.done = true; return; }
        pace.from = -1;
      }
      if (typical > slow && level < most) { pace.from = level; pace.before = typical; pending = level + 1; pace.skip = 8; }
      else pace.done = true;
    }
    const clampLevel = v => Math.max(0, Math.min(most, v | 0));
    return {
      frame,
      // At the start of a frame: a step decided after the last frame takes effect now.
      take() { if (pending == null) return false; const was = level; level = clampLevel(pending); pending = null; if (level > was) dropTier(); if (onStep) onStep(level); return true; },
      // Fixes the level by hand (tests, or a person trying a weaker card's steps); stops the check.
      pin(v) { pace.done = true; pending = null; level = clampLevel(v); if (onStep) onStep(level); },
      get level() { return level; },
      get step() { return level ? steps[level - 1] : null; },
      get info() { return {typical: +pace.typical.toFixed(1), done: pace.done, trying: pace.from >= 0}; },
      pace,
    };
  }

  function timer(gl) {
    const ext = gl && gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if (!ext) return null;
    const waiting = []; let open = null, ms = null;
    function poll() {
      const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
      while (waiting.length) {
        const q = waiting[0];
        if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
        waiting.shift();
        if (!disjoint) ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
        gl.deleteQuery(q);
      }
      if (disjoint) { for (const q of waiting) gl.deleteQuery(q); waiting.length = 0; }
    }
    return {
      begin() { if (open || waiting.length > 4) return; open = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, open); },
      end() { if (!open) return; gl.endQuery(ext.TIME_ELAPSED_EXT); waiting.push(open); open = null; poll(); },
      get ms() { return ms; },
    };
  }

  // A surface tells the meter how it is doing: () => ({on, level, step, typical, ms, density}).
  function surface(name, state) { surfaces.set(name, state); }
  function report() {
    const lines = [];
    if (site) lines.push('card switch ?gpu=' + site);
    if (tier.gating) lines.push('tier ' + tier.name + ' (' + tier.why + (tier.renderer ? '; ' + tier.renderer : '') + ')' +
      (tier.added.length ? '  added ' + tier.added.length : '') + (tier.removed.length ? '  held back ' + tier.removed.join(',') : '') + (tier.dropped ? '  lowered next page' : ''));
    for (const [name, state] of surfaces) {
      let s; try { s = state(); } catch (e) { s = {on: false}; }
      if (!s.on) { lines.push(name + ' card off' + (s.why ? ' (' + s.why + ')' : '')); continue; }
      lines.push(name + ' card on  level ' + s.level + (s.step ? ' (' + s.step + ')' : '') + '  typical gap ' + (s.typical ? s.typical.toFixed(1) + ' ms' : '–') +
        '  card ' + (s.ms == null ? '–' : s.ms.toFixed(2) + ' ms') + (s.density ? '  density ' + (+s.density.toFixed(2)) : ''));
    }
    return lines;
  }

  return {context, pacer, density, timer, surface, report, wanted, forced, asked, get perf() { return perf; }, get switch() { return site; },
    get largest() { return largest; }, tier, ROWS, APPROVED};
})();
