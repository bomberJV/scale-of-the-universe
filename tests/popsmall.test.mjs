// Nothing pops (hub #533, Brandon 2026-12-03: "i need that kinda smoothness for everything"): the
// ruler and the strip of wavelengths change a little at a time as the frame's width does.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import { rulerBars } from '../scale/ruler.js';

test('the ruler never jumps: each ruler fades in and out with the width, and one is always plain', () => {
  for (const w of [348, 390, 800, 1400]) {
    let prev = null;
    for (let lw = -35; lw < 1.2; lw += .0015) {
      const bars = rulerBars(10 ** lw, w), seen = new Map(bars.map(b => [b.len, b.a]));
      assert.ok(bars.some(b => b.a > .5), `a ruler shows at width 10^${lw.toFixed(3)} (${w} px)`);
      assert.ok(bars.filter(b => b.a > .1).length <= 2 && bars.reduce((t, b) => t + b.a, 0) < 1.8, `at most two rulers, and not both whole, at width 10^${lw.toFixed(3)} (${w} px)`);
      if (prev) for (const [len, a] of seen) assert.ok(Math.abs(a - (prev.get(len) ?? 0)) < .08, `a ruler of ${len} m changed from ${prev.get(len) ?? 0} to ${a} in a step of .0015 decades`);
      for (const [len, a] of prev || []) if (!seen.has(len)) assert.ok(a < .08, `a ruler of ${len} m vanished at ${a}`);
      prev = seen;
    }
  }
});

// The strip of wavelengths is drawn with a fake canvas that remembers the alpha of each word and
// stroke; the frame's width steps slowly and the clock runs at 60 frames a second.
test('the strip of wavelengths: no name, figure or wave appears or vanishes at one width', async () => {
  let t = 0; const realNow = performance.now.bind(performance);
  performance.now = () => t;
  try {
    vm.runInThisContext(fs.readFileSync(new URL('../home/red/ink.js', import.meta.url), 'utf8') + ';globalThis.redInk = redInk;');
    redInk.gentle(true);
    const { waves } = await import('../scale/waves.js');
    const makeCtx = log => { const state = { globalAlpha: 1, lineWidth: 1 }; return new Proxy({}, {
      get(_, k) {
        if (k === 'measureText') return s => ({ width: String(s).length * 6.4 });
        if (k === 'fillText' || k === 'strokeText') return s => log.push(['text:' + s, state.globalAlpha]);
        if (k === 'stroke') return () => log.push(['stroke:' + state.lineWidth, state.globalAlpha]);
        return k in state ? state[k] : () => {};
      },
      set(_, k, v) { state[k] = v; return true; } }); };
    for (const w of [348, 1000]) {
      let prev = null; const worst = [];
      for (let v = 0; v <= 580; v += .1) {
        t += 16;
        const log = [], cur = new Map(); waves(makeCtx(log), w, 180, 10 ** (Math.log10(1.616255e-35) + v * .0621), 0);
        for (const [key, a] of log) cur.set(key, Math.max(cur.get(key) || 0, a));
        if (prev) for (const key of new Set([...cur.keys(), ...prev.keys()])) { const d = Math.abs((cur.get(key) || 0) - (prev.get(key) || 0)); if (d > .3) worst.push(`${v.toFixed(1)} ${key} ${d.toFixed(2)}`); }
        prev = cur;
      }
      assert.deepEqual(worst, [], `jumps in the strip at ${w} px`);
    }
  } finally { performance.now = realNow; }
});
