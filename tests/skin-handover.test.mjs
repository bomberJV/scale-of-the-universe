// Exercise the renderer's actual tile-selection block with forced arrival orders.
// Each completed tile is represented by an independent color: continuity means
// cache insertion alone cannot suddenly transfer its weight to a coarse ancestor.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync(new URL('../home/red/sizes.js', import.meta.url), 'utf8');
const begin = source.indexOf('    OPS.length = 0; let bare = relief <= .004'), end = source.indexOf('    if (MISSING.length > 1)', begin);
assert.ok(begin >= 0 && end > begin);
const select = new Function('TILES', 'coming', 'outward', 'tileFrame', 'FADE_STEP', 'CHILD_BACKING', `
  const L=5, TILE=256, T=1, OPS=[], MISSING=[], TILE_STATS={bare:0};
  const relief=1, a0=0, a1=0, b0=0, b1=0, M=[1,0,0,1,0,0], w=1, h=1, cx=0, cy=0;
  const tileKey=(L,i,j)=>[L,i,j].join(':'), squareShows=()=>true;
  ${source.slice(begin, end)}
  return { OPS, MISSING, bare };
`);
const key = (L, i = 0, j = 0) => [L, i, j].join(':');
const tile = (id, fade = 1) => ({ id, fade, seen: -1, used: 0 });
const children = () => new Map([0, 1, 2, 3].map(c => [key(6, c & 1, c >> 1), tile('child-' + c)]));
function weights(map, { coming = .2, outward = true, frame = 1, step = 0, backing = new Map() } = {}) {
  const { OPS, bare } = select(map, coming, outward, frame, step, backing);
  const result = {}; let remaining = 1;
  // A point inside the first child avoids shared tile edges/gutters. OPS is the
  // front-to-back order used by destination-over (or reversed source-over).
  for (let o = 0; o < OPS.length; o += 9) {
    const [x, y, w] = OPS.slice(o + 4, o + 7);
    if (!(x <= .25 && .25 < x + w && y <= .25 && .25 < y + w)) continue;
    const a = OPS[o + 7];
    assert.ok(Number.isFinite(a) && a >= 0 && a <= 1, 'every emitted alpha is valid for Canvas (which ignores out-of-range assignments)');
    result[OPS[o].id] = (result[OPS[o].id] || 0) + a * remaining; remaining *= 1 - a;
  }
  result.tone = remaining;
  assert.equal(bare, false);
  return result;
}
const near = (a, b, message) => assert.ok(Math.abs(a - b) < 1e-10, `${message}: ${a} != ${b}`);

test('a newly arriving LOD parent blends from the existing detail, without exposing a distant ancestor', () => {
  const cache = new Map([[key(5), tile('current')], [key(3), tile('distant')]]);
  assert.deepEqual(weights(cache, { outward: false }), { current: 1, tone: 0 });
  cache.set(key(4), tile('parent', 0));
  const first = weights(cache, { outward: false, frame: 2, step: .1 });
  near(first.current, .92, 'fine detail retains the complement of the arriving parent');
  near(first.parent, .08, 'only the parent fade transfers LOD weight');
  near(first.distant || 0, 0, 'the distant fallback cannot flash into an already-covered picture');
});

test('outward missing/current tiles keep complete finer children until their replacement arrives', () => {
  const cache = children(); cache.set(key(4), tile('parent'));
  assert.deepEqual(weights(cache), { 'child-0': 1, tone: 0 });
  cache.set(key(5), tile('current', .1));
  const first = weights(cache);
  near(first.current, .02, 'the target mixture fades in as a whole');
  near(first.parent, .08, 'the LOD parent is part of that same mixture');
  near(first['child-0'], .9, 'the previous fine image remains underneath');
});

test('children disappear continuously as an incoming tile reaches full fade, even during its own LOD blend', () => {
  const cache = children(); cache.set(key(4), tile('parent')); cache.set(key(5), tile('current', 1 - 1e-6));
  const before = weights(cache);
  cache.get(key(5)).fade = 1;
  const after = weights(cache, { frame: 2 });
  near(before['child-0'], 1e-6, 'only the unfinished handover still uses the children');
  assert.deepEqual(after, { current: .2, parent: .8, tone: 0 }, 'fully-ready rendering keeps the exact original weights');
  for (const id of ['current', 'parent']) assert.ok(Math.abs(before[id] - after[id]) <= 1e-6);
});

test('an already-ready target ignores cached children and keeps ordinary inward LOD weights', () => {
  const cache = children(); cache.set(key(4), tile('parent')); cache.set(key(5), tile('current'));
  for (const outward of [false, true]) {
    assert.deepEqual(weights(cache, { outward }), { current: .2, parent: .8, tone: 0 });
    assert.deepEqual(weights(cache, { outward, coming: 1 }), { current: 1, tone: 0 });
  }
});

test('reversing a gesture keeps the child backdrop through the unfinished handover', () => {
  const cache = children(), backing = new Map(); cache.set(key(4), tile('parent'));
  weights(cache, { backing });
  cache.set(key(5), tile('current', .1));
  const reversed = weights(cache, { backing, outward: false, frame: 2 });
  near(reversed['child-0'], .9, 'a direction change does not discard the prior image');
  weights(cache, { backing, outward: false, frame: 10 });
  assert.equal(backing.size, 0, 'stale bookkeeping is released without retaining canvases');
});

test('partial tile/parent handovers keep a convex mixture, including near their endpoints', () => {
  for (const f of [0, 1e-12, .1, .7, 1 - 1e-12, 1]) for (const pf of [0, 1e-12, .1, .8, 1]) for (const coming of [0, .2, .99, 1]) {
    const cache = children(); cache.set(key(5), tile('current', f)); cache.set(key(4), tile('parent', pf)); cache.set(key(3), tile('distant'));
    const result = weights(cache, { coming });
    near(Object.values(result).reduce((sum, value) => sum + value, 0), 1, 'all weights sum to one');
    near(result.tone, 0, 'completed child coverage never reveals plain tone');
    near(result.distant || 0, 0, 'normalization never exposes a distant ancestor');
  }
});
