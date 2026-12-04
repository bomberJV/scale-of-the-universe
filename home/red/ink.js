// Red's homepage: one way of writing on the film's canvases, used by every scene (the engine's
// part names, the flight through the intake, the car, the street, the zoom into a person and
// the reel). One font, size and tracking; capitals that keep units as they are written (mm,
// µm, keV); words on a dark plate with the same padding everywhere; leaders from a dot on the
// thing named; captions at the page's own margin, stacked above the frame-width rail; the
// header and the rail kept clear. Colours are written in the green design, like everywhere
// else; the page's theme (theme.js) turns them for each colour and for light mode.
const redInk = (() => {
  'use strict';
  const TAU = Math.PI * 2;
  const TRACK = '1px', GAP = 8;
  let FONT = '10px ui-monospace, Consolas, monospace', LINE = 16, PX = 8, PY = 3;   // line height; a plate's padding across and up; between stacked plates
  // A size for the words that follow, as a share of the usual (the zoom writes a big thing's
  // name bigger than a small one's); in steps of a twentieth, so a name grows without jitter.
  let K = 1;
  // The scale page asks for `gentle` (a name never changes size in visible steps, appears from
  // nothing and fades out where it loses its place); red's film keeps its own way.
  let GENTLE = false;
  const gentle = on => { GENTLE = !!on; };
  function scale(s = 1) {
    const k = GENTLE ? Math.round(clamp(s, .8, 1.8) * 200) / 200 : Math.round(clamp(s, .8, 1.8) * 20) / 20; if (k === K) return; K = k;
    FONT = (10 * k).toFixed(1) + 'px ui-monospace, Consolas, monospace'; LINE = 16 * k; PX = 8 * k; PY = 3 * k;
  }
  const INK = '#f2f1e7', DIM = '#a9b7ae', SOFT = '#c3d1c5', PLATE = '#091210', LEADER = '#d9efd7', ACCENT = '#c4fa79';
  const PLATE_ALPHA = .8, LEADER_ALPHA = .45;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // The page's side margin (style.css --pad), so captions line up with the header and the rail.
  const margin = w => clamp(w * .056, 22, 100);
  // The frame's free height: below the header and above the rail, in pixels from each edge.
  // red/story.js measures them; these are for the stills without motion.
  const room = { top: 84, bottom: 64 };
  function fit(top, bottom) { room.top = top; room.bottom = bottom; }

  // What is written in this frame, so later words keep off earlier ones: boxes as x, y, w, h.
  const MAX = 320, taken = new Float32Array(MAX * 4);
  let count = 0, footUsed = 0, headUsed = 0, now = 0, before = 0, frames = 0, fading = false;
  function begin() { count = 0; footUsed = 0; headUsed = 0; before = now || performance.now(); now = performance.now(); frames++; fading = false; }
  // Whether a name is still fading in, so the scene asks for another frame.
  const settling = () => fading;
  // Words never cover words: a name that finds no free place is not written. So that names do
  // not jump about or blink, each keeps the place it had while that stays free, and fades in
  // over a quarter of a second when it comes back. Kept per text.
  const kept = new Map();
  // What a name remembers (its place, its fade) is kept under all its lines on the scale page, so two
  // names that begin alike (the Nitrogen-14 nucleus in the atom and in its own frame, a quark's note
  // and its name) do not take over each other's fade and place.
  const keyOf = lines => GENTLE && lines.length > 1 ? lines.join('\n') : lines[0];
  function keptOf(key) {
    let k = kept.get(key);
    if (!k) { if (kept.size > 800) kept.clear(); k = { at: 0, last: -9, f: 0, kind: 0, drawn: -1, t: 0, A: 0, lines: null, tw: 0, strong: 1, L: 0, Y: 0, ax: 0, ay: 0, tone: SOFT, align: 'left', font: '', base: 'alphabetic', mark: null }; kept.set(key, k); }
    return k;
  }
  // How far a name has faded in. It starts at .15 and takes a quarter of a second, but never more
  // than a third of that in one frame, so a slow frame does not make it a jump. A name written last
  // frame goes on from its level; one that was fading out (ghosts, below) picks up from where it
  // had got to, instead of starting again or jumping to full.
  function shown(k) {
    if (k.last === frames) return k.f;
    const step = Math.min((now - before) / 260, .34);
    let f;
    if (k.last === frames - 1) f = Math.min(1, k.f + step);
    else { const u = (now - k.t) / GHOST, f0 = k.kind && u < 1 ? k.f * (1 - ease(u)) : 0; f = Math.min(1, Math.max(.15, f0) + step * .25); }
    k.last = frames; k.f = f; if (f < 1) fading = true; return f;
  }
  // On the scale page a name never brightens or dims faster than over about a fifth of a second, however
  // fast the zoom moves the thing it names (some names came up or went in three steps of the slider).
  function level(k, a) {
    if (!GENTLE) return a;
    // A temporarily displaced label may still be visible as a ghost when it finds room
    // again. Continue from that visible opacity, even after several missing draw calls.
    const previous = k.lvlAt === frames - 1 ? k.lvl : k.kind && now - k.t < GHOST ? k.A * (1 - ease((now - k.t) / GHOST)) : null;
    if (previous !== null) { const up = Math.min((now - before) / 260, .34) * 1.4; if (a > previous + up) { a = previous + up; fading = true; } else if (a < previous - up) { a = previous - up; fading = true; } }
    k.lvl = a; k.lvlAt = frames; return a;
  }
  // A name whose point or place jumps far in one frame (another thing has taken its name, or the place
  // it kept was taken) slides there from where it was, over about a fifth of a second: the jump is
  // taken into an offset that dies away. Ordinary tracking, a few pixels a frame, passes untouched.
  const JUMP = 70;
  function absorb(k, ax, ay, L, Y) {
    let s = k.ab; const t = [ax, ay, L, Y];
    if (!s || (frames - k.abAt > 2 && !(k.kind && now - k.t < GHOST))) s = k.ab = { t, o: [0, 0, 0, 0] };
    else {
      const dec = Math.exp(-Math.max(0, now - before) / 90);
      for (const [i, j] of [[0, 1], [2, 3]]) {
        if (Math.hypot(t[i] - s.t[i], t[j] - s.t[j]) > JUMP) { s.o[i] += s.t[i] - t[i]; s.o[j] += s.t[j] - t[j]; }
        s.o[i] *= dec; s.o[j] *= dec;
      }
      s.t = t;
    }
    k.abAt = frames;
    if (Math.abs(s.o[0]) + Math.abs(s.o[1]) + Math.abs(s.o[2]) + Math.abs(s.o[3]) > 1) fading = true;
    return [ax + s.o[0], ay + s.o[1], L + s.o[2], Y + s.o[3]];
  }
  // A name that is no longer written (no free place, or it left the picture) does not vanish in a
  // frame: it stays where it was and fades out over a fifth of a second. The page calls ghosts()
  // once everything else of the frame is drawn. A name that comes back first gets its level back.
  const GHOST = 220, ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  function ghosts(ctx) {
    for (const k of kept.values()) {
      if (!k.kind || k.drawn === frames) continue;
      const u = (now - k.t) / GHOST;
      if (u >= 1) { k.kind = 0; continue; }
      const a = k.A * (1 - ease(u)); if (a < .01) { k.kind = 0; continue; }
      if (k.inline === frames) continue;                                   // it is already fading out where it lost its place (ghost, below)
      const was = K; if (k.K && k.K !== K) scale(k.K);   // at the size it was written, not at the one of the words that happen to follow
      fading = true; ctx.save(); style(ctx);
      if (k.kind === 1) {
        const BX = k.L - PX, end = k.L < k.ax ? BX + k.tw + 2 * PX : BX;
        leader(ctx, k.ax, k.ay, end + (k.L < k.ax ? 8 : -8), k.Y, end, a); dot(ctx, k.ax, k.ay, a); lines_(ctx, k.lines, k.L, k.Y, a, k.strong, k.tw);
      } else if (k.kind === 4) lines_(ctx, k.lines, k.L, k.Y, a, k.strong, k.tw, k.plain);
      else if (k.kind === 3) { ctx.font = k.font; ctx.textAlign = k.align; ctx.textBaseline = k.base; ctx.globalAlpha = a; ctx.fillStyle = k.tone; ctx.fillText(k.lines[0], k.L, k.Y); if (k.mark) { ctx.beginPath(); ctx.arc(k.L + k.mark[0], k.Y, k.mark[1], 0, TAU); ctx.fill(); } }
      else { ctx.textAlign = k.align; ctx.globalAlpha = a; ctx.fillStyle = k.tone; ctx.fillText(k.lines[0], k.L, k.Y); }
      ctx.restore(); if (K !== was) scale(was);
    }
  }
  function take(x, y, w, h) { if (count >= MAX) return; const o = count++ * 4; taken[o] = x; taken[o + 1] = y; taken[o + 2] = w; taken[o + 3] = h; }
  function free(x, y, w, h) {
    for (let i = 0; i < count; i++) { const o = i * 4; if (x < taken[o] + taken[o + 2] && taken[o] < x + w && y < taken[o + 1] + taken[o + 3] && taken[o + 1] < y + h) return false; }
    return true;
  }

  // Capitals, keeping units as written after a number (76.4 mm, 40 µm, 248 keV, 24 GB) and µ
  // (its capital would be the Greek Μ). Remembered, so a frame makes no new strings.
  const UNIT = /([\d⁰¹²³⁴⁵⁶⁷⁸⁹])([\s ]?)(mm|cm|km|µm|nm|pm|fm|m|keV|GB|ms|rpm|kg)(?![A-Za-zµ])/g;
  const capsMemo = new Map();
  function caps(text) {
    let out = capsMemo.get(text);
    if (out === undefined) {
      out = text.toUpperCase().replace(/Μ/g, 'µ');
      for (const m of text.matchAll(UNIT)) { const at = m.index + m[1].length + m[2].length; out = out.slice(0, at) + m[3] + out.slice(at + m[3].length); }
      if (capsMemo.size > 600) capsMemo.clear();
      capsMemo.set(text, out);
    }
    return out;
  }
  function style(ctx) { ctx.font = FONT; if ('letterSpacing' in ctx) ctx.letterSpacing = TRACK; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; }
  // Widths, remembered per text (the font never changes).
  const widths = new Map();
  function measure(ctx, text) {
    const key = K === 1 ? text : K + text;
    let v = widths.get(key);
    if (v === undefined) { if (widths.size > 900) widths.clear(); v = ctx.measureText(text).width; widths.set(key, v); }
    return v;
  }
  function widest(ctx, lines) { let m = 0; for (let i = 0; i < lines.length; i++) m = Math.max(m, measure(ctx, lines[i])); return m; }
  // A plate's box for lines whose first starts at x, middle at y.
  const plateH = n => n * LINE + 2 * PY;

  // Two kinds of words (Brandon, 2026-11-21: "i would like to see distance labels and angle
  // labels and others labels differently if they're not clickable"). Words that open a note when
  // pressed sit on a plate with a bar of the accent at its left, like a button. Words that
  // open nothing (a measure along a line, an angle, a figure) have no plate: they are written bare
  // with a dark edge, as part of the drawing. A page says which words
  // open a note with links(); without it, names do and figures do not.
  let linked = null; const linkMemo = new Map();
  function links(fn) { linked = fn; linkMemo.clear(); }
  function opens(text) {
    if (!linked) return true;
    let v = linkMemo.get(text);
    if (v === undefined) { if (linkMemo.size > 900) linkMemo.clear(); v = !!linked(text); linkMemo.set(text, v); }
    return v;
  }
  // Lines (already in capitals), the first `strong` in full ink and the rest dimmer.
  // x, y: where the first line starts and its middle. Expects style(ctx) and ctx.save().
  function lines_(ctx, lines, x, y, alpha, strong, tw, plain = false) {
    if (plain || !opens(lines[0])) {
      ctx.globalAlpha = alpha; ctx.lineJoin = 'round'; ctx.lineWidth = 3.2; ctx.strokeStyle = PLATE; ctx.fillStyle = plain ? INK : SOFT;
      for (let i = 0; i < lines.length; i++) { ctx.strokeText(lines[i], x, y + LINE * i); ctx.fillText(lines[i], x, y + LINE * i); }
      return;
    }
    const top = y - LINE / 2 - PY, tall = plateH(lines.length);
    ctx.globalAlpha = alpha * PLATE_ALPHA; ctx.fillStyle = PLATE; ctx.fillRect(x - PX, top, tw + 2 * PX, tall);
    ctx.globalAlpha = alpha * .9; ctx.fillStyle = ACCENT; ctx.fillRect(x - PX, top, 2, tall);
    ctx.globalAlpha = alpha;
    for (let i = 0; i < lines.length; i++) { ctx.fillStyle = i < strong ? INK : DIM; ctx.fillText(lines[i], x, y + LINE * i); }
  }
  function dot(ctx, x, y, alpha) { ctx.globalAlpha = alpha; ctx.fillStyle = ACCENT; ctx.beginPath(); ctx.arc(x, y, 2, 0, TAU); ctx.fill(); }
  // A leader: from the dot on the thing, to an elbow, along to the plate.
  function leader(ctx, ax, ay, ex, ey, tx, alpha) {
    ctx.globalAlpha = alpha * LEADER_ALPHA; ctx.strokeStyle = LEADER; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ex, ey); ctx.lineTo(tx, ey); ctx.stroke();
  }

  // One line too wide for the room is written on two: the name, then what follows its " · ".
  // On a narrow frame (a phone) the room is three fifths of its width, so that a name does not
  // run across the whole picture. Remembered per line; `whole` gives back the full line for
  // either half (a press on the second line opens the same note as the first).
  const splitMemo = new Map(), wholes = new Map();
  const roomIn = (w, m) => w < 600 ? Math.min(w - 2 * m - 2 * PX, w * .6) : w - 2 * m - 2 * PX;
  const whole = t => wholes.get(t) || t;
  function fitted(ctx, lines, room) {
    if (lines.length !== 1 || room <= 0 || measure(ctx, lines[0]) <= room) return lines;
    let two = splitMemo.get(lines[0]);
    if (two === undefined) { const at = lines[0].indexOf(' · '); two = at > 0 ? [lines[0].slice(0, at), lines[0].slice(at + 3)] : null; if (splitMemo.size > 400) { splitMemo.clear(); wholes.clear(); } splitMemo.set(lines[0], two); }
    if (two) { wholes.set(two[0], lines[0]); wholes.set(two[1], lines[0]); }   // the one written last owns a tail two names share
    return two || lines;
  }
  // Words (in any case) on a plate at x, y (first line's start and middle); align 'center'
  // centres them on x. Returns false where they would cover words already written, if `avoid`.
  // within: the frame's width, to keep the plate inside it.
  function block(ctx, words, x, y, alpha, { strong = 1, align = 'left', avoid = false, within = 0, plain = false } = {}) {
    if (alpha < .02) return true;
    ctx.save(); style(ctx);
    const lines = fitted(ctx, capsAll(words), within ? roomIn(within, 10) : 0), tw = widest(ctx, lines);
    let left = align === 'center' ? x - tw / 2 : x;
    if (within) left = clamp(left, 10 + PX, within - 10 - PX - tw);
    const bx = left - PX, by = y - LINE / 2 - PY, bw = tw + 2 * PX, bh = plateH(lines.length);
    if (avoid && !free(bx, by, bw, bh)) { if (GENTLE) ghost(ctx, keptOf(keyOf(lines)), alpha); ctx.restore(); return false; }
    const k = avoid ? keptOf(keyOf(lines)) : null;
    take(bx, by, bw, bh); const a = k ? level(k, alpha * shown(k)) : alpha;
    const [, , dl, dy] = k && GENTLE ? absorb(k, 0, 0, left, y) : [0, 0, left, y];
    if (k && GENTLE) { k.ghost = { lines, left: dl, y: dy, strong, tw, plain, a, ax: NaN }; k.lost = undefined; }
    if (k && GENTLE) { k.kind = 4; k.K = K; k.drawn = frames; k.t = now; k.A = a; k.lines = lines; k.L = dl; k.Y = dy; k.tw = tw; k.strong = strong; k.plain = plain; }
    lines_(ctx, lines, dl, dy, a, strong, tw, plain); ctx.restore(); return true;
  }
  // A name that has just lost its place (another name has the room, or the frame's edge has taken
  // it) fades out where it stood over a fifth of a second instead of vanishing in a frame. It
  // takes no room, so what has taken its place is not moved by it. Expects style(ctx) and ctx.save().
  function ghost(ctx, k, alpha) {
    const g = k.ghost; if (!g || frames - k.seen > 3 && frames - k.last > 3) return;
    if (k.lost === undefined) k.lost = now;
    const u = (now - k.lost) / 200; if (u >= 1 || alpha < .02) { k.ghost = null; return; }
    fading = true; k.inline = frames;
    const a = g.a * (1 - u);
    if (g.ax === g.ax) { leader(ctx, g.ax, g.ay, g.end, g.y, g.plate, a); dot(ctx, g.ax, g.ay, a); }
    lines_(ctx, g.lines, g.left, g.y, a, g.strong, g.tw, g.plain);
  }
  // A name for a point on the picture (ax, ay): a dot, a leader and the words on a plate beside
  // it, up and to the right where there is room, else in the next free place round it. Within
  // the frame's free height. Returns whether it found a place.
  const SIDES = [[1, -1], [1, 1], [-1, -1], [-1, 1]];
  // Eight places, each side near then farther; a name keeps its place while it is free.
  const PLACES = [[1, -1, 1], [1, 1, 1], [-1, -1, 1], [-1, 1, 1], [1, -1, 2.2], [1, 1, 2.2], [-1, -1, 2.2], [-1, 1, 2.2]];
  function tag(ctx, words, ax, ay, w, h, alpha, { strong = 1, reach = 18, rise = 24 } = {}) {
    if (alpha < .02) return true;
    ctx.save(); style(ctx);
    reach *= K; rise *= K;
    const m = 10, lines = fitted(ctx, capsAll(words), roomIn(w, m)), tw = widest(ctx, lines), bw = tw + 2 * PX, bh = plateH(lines.length), Kept = keptOf(keyOf(lines));
    for (let n = 0; n < PLACES.length; n++) {
      const k = (Kept.at + n) % PLACES.length, [sx, sy, far] = PLACES[k], left = clamp(sx > 0 ? ax + reach * far + PX : ax - reach * far - PX - tw, m + PX, w - m - PX - tw);
      const y = clamp(ay + sy * rise * far, room.top + LINE / 2 + PY, h - room.bottom - bh + LINE / 2 + PY);
      const bx = left - PX, by = y - LINE / 2 - PY;
      if (!free(bx, by, bw, bh)) continue;
      take(bx, by, bw, bh);
      // A name that has to change sides (another name has taken its place, or the frame's edge
      // has) glides to its new place over a fifth of a second: it used to jump there in a frame.
      const ox = left - ax, oy = y - ay, was = Kept.seen !== undefined && (frames - Kept.seen <= 3 || (Kept.kind === 1 && now - Kept.t < GHOST)); let gx = 0, gy = 0;
      if (was && Kept.at !== k) { Kept.fromX = Kept.dx; Kept.fromY = Kept.dy; Kept.moved = now; }
      if (was && Kept.moved !== undefined && now - Kept.moved < 220) { const u = (now - Kept.moved) / 220, e = 1 - u * u * (3 - 2 * u); gx = (Kept.fromX - ox) * e; gy = (Kept.fromY - oy) * e; fading = true; }
      Kept.at = k; Kept.dx = ox + gx; Kept.dy = oy + gy; Kept.seen = frames;
      const [bax, bay, L, Y] = GENTLE ? absorb(Kept, ax, ay, left + gx, y + gy) : [ax, ay, left + gx, y + gy], BX = L - PX;
      const a = level(Kept, alpha * shown(Kept)), end = L < bax ? BX + bw : BX;         // the plate's near side
      if (GENTLE) { Kept.ghost = { lines, left: L, y: Y, strong, tw, plain: false, a, ax: bax, ay: bay, end: end + (L < bax ? 8 : -8), plate: end }; Kept.lost = undefined; }
      leader(ctx, bax, bay, end + (L < bax ? 8 : -8), Y, end, a); dot(ctx, bax, bay, a);
      lines_(ctx, lines, L, Y, a, strong, tw);
      Kept.kind = 1; Kept.K = K; Kept.drawn = frames; Kept.t = now; Kept.A = a; Kept.lines = lines; Kept.tw = tw; Kept.strong = strong; Kept.L = L; Kept.Y = Y; Kept.ax = bax; Kept.ay = bay;
      ctx.restore(); return true;
    }
    if (GENTLE) ghost(ctx, Kept, alpha);
    ctx.restore(); return false;
  }
  // A name in a column beside the picture (the engine apart): a leader from the part's dot to
  // the column, the words at x (their start) and y.
  function aside(ctx, words, ax, ay, x, y, right, alpha) {
    if (alpha < .02) return;
    ctx.save(); style(ctx);
    const t = caps(words), tw = measure(ctx, t), end = right ? x - PX : x + tw + PX;
    leader(ctx, ax, ay, end + (right ? -14 : 14), y, end, alpha); dot(ctx, ax, ay, alpha);
    take(x - PX, y - LINE / 2 - PY, tw + 2 * PX, plateH(1));
    lines_(ctx, [t], x, y, alpha, 1, tw); ctx.restore();
  }
  // A caption at the page's margin: at the foot of the frame above the rail (stacked over any
  // caption already there), or at its head under the header. Each of `words` is one line,
  // wrapped to the room; the first `strong` lines in full ink.
  function caption(ctx, w, h, words, alpha, { strong = 1, head = false, max = 560 } = {}) {
    if (alpha < .02) return;
    ctx.save(); style(ctx);
    const x = margin(w), wrapped = wrap(ctx, words, Math.min(max, w - 2 * x), strong), lines = wrapped.lines, tall = plateH(lines.length);
    const y = head ? room.top + headUsed + LINE / 2 + PY : h - room.bottom - 10 - footUsed - tall + LINE / 2 + PY;
    if (head) headUsed += tall + GAP; else footUsed += tall + GAP;
    const tw = widest(ctx, lines);
    take(x - PX, y - LINE / 2 - PY, tw + 2 * PX, tall);
    lines_(ctx, lines, x, y, alpha, wrapped.strong, tw); ctx.restore();
  }
  // Text without a plate, for names on a map and notes on a drawing.
  // keep: later words keep off it too.
  // keep: later words keep off it too, and it is not written where words already are.
  function note(ctx, words, x, y, alpha, align = 'left', tone = SOFT, keep = false) {
    if (alpha < .02) return;
    ctx.save(); style(ctx); ctx.textAlign = align;
    const t = caps(words);
    if (keep) {
      const tw = measure(ctx, t), left = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
      if (!free(left - 4, y - LINE / 2, tw + 8, LINE)) { ctx.restore(); return; }
      const k = keptOf(t); take(left - 4, y - LINE / 2, tw + 8, LINE); alpha *= shown(k);
      k.kind = 2; k.K = K; k.drawn = frames; k.t = now; k.A = alpha; k.lines = k.lines && k.lines[0] === t ? k.lines : [t]; k.L = x; k.Y = y; k.tone = tone; k.align = align;
    }
    ctx.globalAlpha = alpha; ctx.fillStyle = tone; ctx.fillText(t, x, y);
    ctx.restore();
  }
  // A name a scene writes in its own style (the map's place names, in the font, color and opacity the scene
  // has set): written only where no words are yet, faded in over a quarter of a second, and faded out where
  // it was when it finds no room or its scene stops writing it. `lead` is room kept for a dot to its left.
  function put(ctx, text, x, y, align, lead = 0, mark = null) {
    const tw = ctx.measureText(text).width, left = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
    if (!free(left - 4 - lead, y - 8, tw + 8 + lead, 16)) return false;
    take(left - 4 - lead, y - 8, tw + 8 + lead, 16);
    const k = keptOf('\u0001' + text + (lead ? '+' : '')), f = shown(k), a = ctx.globalAlpha * f;
    k.kind = 3; k.drawn = frames; k.t = now; k.A = a; k.lines = k.lines && k.lines[0] === text ? k.lines : [text]; k.L = x; k.Y = y; k.tone = ctx.fillStyle; k.align = ctx.textAlign; k.font = ctx.font; k.base = ctx.textBaseline;
    k.mark = mark;
    const keep = ctx.globalAlpha; ctx.globalAlpha = a; ctx.fillText(text, x, y);
    if (mark) { ctx.beginPath(); ctx.arc(x + mark[0], y, mark[1], 0, TAU); ctx.fill(); }
    ctx.globalAlpha = keep; return true;
  }
  // A measured figure on a dimension line, centred on x, y.
  const figureLines = new Map();
  function figure(ctx, text, x, y, alpha, within = 0) { let l = figureLines.get(text); if (!l) { if (figureLines.size > 300) figureLines.clear(); l = [text]; figureLines.set(text, l); } return block(ctx, l, x, y, alpha, { align: 'center', within, avoid: true, plain: true }); }
  const figureWidth = (ctx, text) => { ctx.save(); style(ctx); const v = measure(ctx, caps(text)) + 2 * PX; ctx.restore(); return v; };

  // Lines in capitals, remembered per array of words (the scenes keep theirs).
  const capsLines = new WeakMap();
  function capsAll(words) {
    let out = capsLines.get(words);
    if (!out || out.length !== words.length || out.some((t, i) => t !== caps(words[i]))) { out = words.map(caps); capsLines.set(words, out); }
    return out;
  }
  // Wrapped lines, remembered per words and room.
  const wrapMemo = new Map();
  function wrap(ctx, words, room_, strong) {
    const key = words.join('\n') + '|' + Math.round(room_) + '|' + strong;
    let out = wrapMemo.get(key);
    if (out) return out;
    const lines = []; let strongOut = 0;
    words.forEach((line, i) => {
      let now = '';
      for (const word of caps(line).split(' ')) {
        const next = now ? now + ' ' + word : word;
        if (now && measure(ctx, next) > room_) { lines.push(now.replace(/ ·$/, '')); if (i < strong) strongOut++; now = word === '·' ? '' : word; }
        else now = next;
      }
      if (now) { lines.push(now.replace(/^· /, '')); if (i < strong) strongOut++; }
    });
    if (wrapMemo.size > 200) wrapMemo.clear();
    out = { lines, strong: strongOut }; wrapMemo.set(key, out); return out;
  }

  return { FONT, LINE, PX, PY, scale, gentle, links, opens, whole, INK, DIM, SOFT, PLATE, LEADER, ACCENT, PLATE_ALPHA, LEADER_ALPHA, room, fit, margin, begin, settling, take, free, caps, style, measure,
    block, tag, aside, caption, note, figure, figureWidth, dot, leader, ghosts, put };
})();
