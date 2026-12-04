// One frame, from the quarks in a proton to the edge of the observable universe. The frame's
// width picks the scene: the small things (the zoom shared with red's homepage, /home/red/sizes.js,
// drawn by small.js), New York and the globe (earth.js), the homepage's
// pull back from the Earth to the Milky Way (cosmicZoom), then the galaxies beyond (far.js).
import { globe, below, tag, globeTurn, turnFor, TURN } from "./earth.js";
import { now as sunNow, sunDirection, earthInGalaxy } from "./sun.js";
import { prefetchLights, onLightsReady, lightsBusy, endLightsFrame } from "./night-lights.js";
import { frameMeter } from "./fps.js";
import { city as street, planCityLights, cityViews, handTarget, handFacing, TARGET } from "./city.js";
import { pinField } from "./building-field.js";
import { createSkinLayer } from "./skin-layer.js";
import { cityActivity } from "./city-activity.js";
import { daylight } from "./daylight.js";
import { prepareBoroughMap } from "./boroughs.js";
import { chromosomeFigure } from "./chromosome-figure.js";
import { WheelZoom, wheelTravel } from "./wheel-zoom.js";
import { SurfaceCamera, globeFrame, REGIONAL_WIDTH, blend } from "./surface-camera.js";
import { sound } from "./sound.js";
import { NOTES, STOP_NOTES, noteFor } from "./notes.js";
import { air } from "./small.js";
import { THEORY_STOPS, theoryCompanion, theoryFigure } from "./theory.js";
import { waves, waveNote, waveRoom, waveAt } from "./waves.js";
import { giants } from "./giants.js";
import { rulerBars } from "./ruler.js";
import { fullSwitches, fullFrameAvailable, frameDensity, placement, enlargePlan, blurRadius, createStreetBlur } from "./street-blur.js";
// The shared zoom's words keep clear of this frame's edges; it has no header or rail over it.
redInk.links(t => { const n = waveNote(t) || noteFor(t, cosmicZoom.galaxies || []); return !!(n && n.body); });
redInk.gentle(true); redSizes.layout({ chrome: 0, press: true }); redInk.fit(40, 40);                 // names keep off the frame's top line and the ruler at its foot (the readout is taken in draw)
import * as far from "./far.js";
import { viaCard, setPullBack } from "./pullback.js";

const Z = cosmicZoom, AU = far.AU, LY = far.LY, EARTH = 6.378137e6, PLANCK = 1.616255e-35;
// The pull back draws the Earth through this; here the Earth is always this page's globe. The
// explorer's globe faces Times Square toward the viewer, lit by the Sun where it really is (sun.js).
// Out in the pull back the frame looks from the solar system's side, so as the frame widens past
// the globe (before the Moon comes into it) the Earth turns to how it really stands from there:
// its day side faces the Sun that journey.js draws, the side the Moon's phase is lit from.
const mul = (a, b) => a.map(row => [0, 1, 2].map(j => row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j]));
globalThis.worldAtlas = { fold(ctx, w, h, { x, y, r, view, sunward }) {
  let A = null;
  const moonIn = Math.log10(3.844e8 * w / (2.4 * Math.max(w, h))), t = view && range ? ease((lw - range.globe) / Math.max(.12, moonIn - range.globe)) : 0;
  if (t > 0) {
    const real = turnFor(mul(view, earthInGalaxy(sunNow())));
    A = t >= 1 ? real : blend(globeTurn(V), real, t);
    // For the tests: the angle between the globe's Sun and the pull back's Sun, in degrees.
    const P = mul(real, TURN), u = sunDirection(sunNow()), s = P.map(row => row[0] * u[0] + row[1] * u[1] + row[2] * u[2]), j = view.map(row => row[0] * sunward[0] + row[1] * sunward[1] + row[2] * sunward[2]);
    globalThis.__sunAgreement = Math.acos(Math.max(-1, Math.min(1, s[0] * j[0] + s[1] * j[1] + s[2] * j[2]))) * 180 / Math.PI;
  }
  globe(ctx, w, h, x, y, r, 1, V, A ? { A } : {});
} };
const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

const $ = s => document.querySelector(s);
const benchmarkRequested = new URLSearchParams(location.search).has("benchmark");
// Diagnostic reads must not make Chrome silently migrate the benchmark's 2D canvases to CPU
// backing. Normal visits keep their original context options and never do these reads.
const canvasOptions = benchmarkRequested ? { willReadFrequently: false } : undefined;
const canvas = $("#view"), ctx = canvas.getContext("2d", canvasOptions), slider = $("#scale"), play = $("#play");
let soundLabelBounds = [], soundBoundsFrame = 0;
// The wavelengths have a strip of their own under the frame, as wide as it and at its scale.
const strip = $("#waves") || canvas.insertAdjacentElement("afterend", Object.assign(document.createElement("canvas"), { id: "waves" })), sctx = strip.getContext("2d", canvasOptions);
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mapPicker = $("#city-location"), cityTools = $("#city-tools"), cityTime = $("#city-time");
const localTime = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "2-digit", timeZoneName: "short" });
function updateCityTime() {
  const date = new Date(sunNow()), activity = cityActivity(date);
  const level = activity.boroughs[mapView.name || "Manhattan"];
  const traffic = level < .43 ? "light traffic" : level < .76 ? "moderate traffic" : "heavy traffic";
  cityTime.textContent = localTime.format(date);
  $("#city-pattern").textContent = "Typically " + traffic;
  redraw();
}
let mapView = cityViews.midtown, mapCentre = [...mapView.centre];
// The regional map and the close street view share a continuous camera move into the crossing.
const mapWeight = W => (1 - below(W, 1300, 14000)) * below(W, 1.2e5, 4e5);
function chooseMap(view) {
  mapView = view;
  updateCityTime();
  if (reduced) mapCentre = [...view.centre];
  lastWidth = null; redraw();
}
const camera = new SurfaceCamera();
let V = camera.orbit, turnedView = false;
function turnBy(dx, dy) {
  camera.turn(dx, dy, 10 ** lw);
  setTurned(true);
}
function setTurned(on) {
  if (!on) camera.reset();
  turnedView = on;
  $("#level").hidden = !on;
  redraw();
}
let w = 0, h = 0, range = null, lw = Math.log10(90), playing = false, dirty = true, last = 0, clock = startClock(), seenPuppy = null;
// Debug only, never set for visitors: `?clock=43` starts the street's clock (seconds) there, to
// check a moment of the signal cycle (as sun.js's `?time=` holds the Sun).
let VOID = false, HOLD = true; try { const q = new URLSearchParams(location.search); VOID = q.has('void'); HOLD = q.get('hold') !== 'off'; } catch { /* no address */ }
function startClock() { try { const c = Number(new URLSearchParams(location.search).get('clock')); return Number.isFinite(c) ? c : 0; } catch { return 0; } }
// A frame is asked for only while something changes: a travel, a gesture, the zoom playing, the
// visitor's hand, the street, the air and the map's traffic (which move by themselves), light's
// waves in their strip, a name fading in, or the sound while it plays. Under reduced motion
// nothing moves by itself, so the page asks for none until something changes. Nothing is drawn
// while the frame is scrolled out of view (as in the gravity views); it is drawn as it comes back.
let frameID = 0, inView = true, benchmarkHeld = false;
function wake() { if (!benchmarkHeld && !frameID) frameID = requestAnimationFrame(frame); }
function redraw() { dirty = true; wake(); }
// The graphics card (gpu/card.js, hub #533): preview switches under ?full= and the blurred street's
// canvas under #view (street-blur.js). Without the card the 2D drawing below is all there is.
const FULL = fullSwitches(typeof location === "undefined" ? "" : location.search);
const streetGL = createStreetBlur({ view: canvas, redraw: () => redraw(), full: FULL });
const nativeFrame = FULL.dpr && fullFrameAvailable(typeof studioCard === "undefined" ? null : studioCard, streetGL);
const skinLayer = createSkinLayer({ view: canvas, redraw });
globalThis.streetBlur = streetGL;                 // for the tests and the pictures (pacer.pin, stats)
let flight = null, gestureTarget = null, gestureRate = 18, sliding = false;
const wheelZoom = new WheelZoom();
let listenToStreet = null;
const field = { view: V, bee: null, stars: [], particles: [] };
function hearSource(id, x, y, depth, level) {
  if (x < 0 || x > w || y < 0 || y > h || level < .025) return;
  field.stars.push({ id, pan: 2 * x / w - 1, depth: clamp(depth, 0, 1), level: clamp(level, 0, 1) });
}

// Where the frame stops on the way: a name, the frame's width in meters, and what is in it.
// The small ones are the shared zoom's own stops (smallest first); their widths are set for the
// frame's shape in measure().
const SMALL = [...redSizes.explorerStops, ...THEORY_STOPS].filter(s => s.title).sort((a, b) => a.span - b.span);
const STOPS = [
  ...SMALL.map(s => [s.title, null, s.note]),
  ["Beagle puppy", 3.6, "A beagle on a lead at the Times Square crossing"],
  ["Man walking the puppy", 7, "The dog and his walker on the pedestrian refuge"],
  ["Cars", 22, "A yellow cab, a sedan, an SUV and a pickup, 4.6 to 5.9 m"],
  ["Trucks and buses", 55, "A van, box, garbage and tractor-trailer trucks, and buses, 6 to 18.5 m"], ["Times Square", 90, "Broadway at Seventh Avenue"], ["Titanic", 520, "269 m long, set down on Seventh Avenue for scale"], ["Midtown’s towers", 3200, "The Empire State Building, 443 m, and its tall neighbors"],
  ["Manhattan", 2.6e4, "The grid and Central Park"], ["New York", 7e4, "The five boroughs"], ["Earth", 3.2e7, "12,742 km across"],
  ["Moon", 1.3e9, "384,400 km away"], ["Giant stars", 3.2e12, "Betelgeuse and the largest star known, set where the Sun is"], ["Planets", 1.1e13, "Out to Neptune and Pluto"], ["Nearest stars", 3e17, "Within about 15 light-years"],
  ["Milky Way", null, "100,000 light-years across"], ["Local Group", 4.2e6 * LY, "Andromeda, 2.6 million light-years away"],
  ["Virgo Cluster", 1.3e8 * LY, "The nearest large cluster"], ["Laniakea", 1.5e9 * LY, "Our supercluster, 520 million light-years across"],
  ["Great walls", 4.2e9 * LY, "The CfA2 and Sloan Great Walls, and the Boötes Void"], ["Everything we can see", null, "93 billion light-years across"],
].map(([name, width, note]) => ({ name, width, note }));

const list = $("#stops");
let poreSelected = false, poreFocus = 0;
STOPS.forEach(s => {
  const li = document.createElement("li"), b = document.createElement("button");
  b.type = "button"; b.dataset.stop = s.name.toLowerCase().replace(/[^a-z]+/g, "-"); b.textContent = s.name;
  s.button = b;
  b.addEventListener("click", () => {
    poreSelected = s.name === "Nuclear pore";
    if (reduced) poreFocus = Number(poreSelected);
    lastWidth = null;
    if (mapView !== cityViews.midtown) { mapPicker.value = "midtown"; chooseMap(cityViews.midtown); }
    travel(s.logWidth);
  });
  li.append(b); list.prepend(li);
});

const two = n => Number(n.toPrecision(2)).toLocaleString("en-US");
const units = (n, unit) => { const t = two(n); return t + " " + unit + (t === "1" ? "" : "s"); };
function human(W) {
  const ly = W / LY;
  if (W < 1e-18) return two(W / 10 ** Math.floor(Math.log10(W))) + " × 10" + String(Math.floor(Math.log10(W))).replace("-", "⁻").replace(/\d/g, d => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]) + " meters";
  if (W < 1e-15) return units(W * 1e18, "attometer");
  if (W < 1e-12) return units(W * 1e15, "femtometer");
  if (W < 1e-9) return units(W * 1e12, "picometer");
  if (W < 1e-6) return units(W * 1e9, "nanometer");
  if (W < 1e-3) return units(W * 1e6, "micrometer");
  if (W < 1e-2) return units(W * 1e3, "millimeter");
  if (W < 1) return units(W * 100, "centimeter");
  if (W < 1e3) return units(W, "meter");
  if (W < 1e9) return two(W / 1e3) + " km";
  if (W < .05 * AU) return two(W / 1e9) + " million km";
  if (ly < .1) return two(W / AU) + " AU";
  if (ly < 1e6) return two(ly) + (two(ly) === "1" ? " light-year" : " light-years");
  if (ly < 1e9) return two(ly / 1e6) + " million light-years";
  return two(ly / 1e9) + " billion light-years";
}

// The pull back runs on its own measure, q. This is the frame's width at each q, to find q for a width.
function measure() {
  const table = new Float64Array(801);
  for (let i = 0; i <= 800; i++) table[i] = Math.log10(Z.span(w, h, i / 800) * AU);
  // The narrowest frame holds a sphere of one Planck length in radius, with room round it.
  range = { table, globe: table[0], galaxy: table[800], min: Math.log10(2 * PLANCK / .8 * Math.max(1, w / h)), max: Math.log10(far.widest(w, h) * LY) };
  STOPS.find(s => s.name === "Milky Way").width = 10 ** range.galaxy; STOPS[STOPS.length - 1].width = 10 ** range.max;
  // The shared zoom stops when the frame's shorter side is a stop's span.
  SMALL.forEach((s, i) => { STOPS[i].width = s.span * w / redSizes.short(w, h); });
  STOPS[0].width = Math.max(STOPS[0].width, 10 ** range.min);
  for (const stop of STOPS) stop.logWidth = Math.log10(stop.width);
  slider.min = 0; slider.max = 1000;
}
function qFor(l) {
  const t = range.table; let a = 0, b = 800;
  while (b - a > 1) { const m = (a + b) >> 1; if (t[m] < l) a = m; else b = m; }
  return (a + (t[b] > t[a] ? (l - t[a]) / (t[b] - t[a]) : 0)) / 800;
}

// Every piece of text drawn in the frame is kept with where it is, so pressing it can open its note.
// The pull back drawn on the card (pullback.js) reports its text here too, through `noteText`,
// since the card draws it without calling the canvas's own fillText.
let texts = [];
function noteText(c, t, x, y) {
  if (c.globalAlpha > .25) {
    const m = c.getTransform(), dpr = canvas.width / w || 1, size = parseFloat(/(\d+(?:\.\d+)?)px/.exec(c.font)?.[1] || 10), tw = c.measureText(t).width;
    const a = c.textAlign, b = c.textBaseline, x0 = a === "center" ? x - tw / 2 : a === "right" || a === "end" ? x - tw : x;
    const y0 = b === "middle" ? y - size / 2 : b === "top" || b === "hanging" ? y : b === "bottom" ? y - size : y - size * .8;
    const pts = [[x0, y0], [x0 + tw, y0], [x0, y0 + size], [x0 + tw, y0 + size]].map(([px, py]) => [(m.a * px + m.c * py + m.e) / dpr, (m.b * px + m.d * py + m.f) / dpr]);
    texts.push({ t: String(t), x0: Math.min(...pts.map(p => p[0])), x1: Math.max(...pts.map(p => p[0])), y0: Math.min(...pts.map(p => p[1])), y1: Math.max(...pts.map(p => p[1])) });
  }
}
{
  const fill = ctx.fillText.bind(ctx);
  ctx.fillText = (t, x, y, most) => {
    noteText(ctx, t, x, y);
    return most === undefined ? fill(t, x, y) : fill(t, x, y, most);
  };
}
setPullBack({ text: (c, t, x, y) => noteText(c, t, x, y) });
// What is at a point of the frame: a name or description written there, a thing in the street,
// or, in the zoom below 8 m, a named thing itself.
function thingAt(x, y) {
  if (lw >= Math.log10(24)) return textAt(x, y) || cityFound?.pick?.(x, y);
  const streetObject = cityFound?.pick?.(x, y);
  if (streetObject === "Beagle puppy" || streetObject === "Man walking the puppy") return streetObject;
  return textAt(x, y) || redSizes.pick(x, y) || streetObject;
}
// The text at a point: the whole name for either line of one written on two (red/ink.js).
// A figure written over a thing (a measure across it) leaves the press to the thing.
function textAt(x, y) {
  for (let i = texts.length - 1; i >= 0; i--) { const r = texts[i]; if (x > r.x0 - 6 && x < r.x1 + 6 && y > r.y0 - 6 && y < r.y1 + 6 && redInk.opens(redInk.whole(r.t))) return redInk.whole(r.t); }
  return null;
}

function draw() {
  const W = 10 ** lw;
  // Safari can lose and restore the canvas under memory pressure, which resets its transform:
  // set the device scale every frame, so a restored canvas never draws small in its corner.
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  if (W >= 1200 && W <= REGIONAL_WIDTH) prepareBoroughMap(wakeFrame);
  texts = []; redInk.begin(); redInk.take(0, 0, 220, 86);       // names keep off the frame-width readout
  V = camera.view(W);
  field.view = V; field.bee = null; field.stars.length = field.particles.length = 0;
  const source = sound.active ? hearSource : null;
  // The surveys' galaxies are fetched once the frame is out past the Earth, before they are needed.
  if (lw > range.globe) far.load(redraw);
  // Each scene leaves the context as it found it; the frame always starts opaque.
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.fillStyle = "#0c1512";
  // Where the card draws the blurred street, a canvas under this one, this one is left clear.
  const requestedPlace = streetGL?.ok && lw < range.globe ? placement(W, w, redSizes.short(w, h), { blur: FULL.blur }) : null;
  // Reserve and check the skin layer before selecting full blur, including before
  // the soft skin mask arrives. A failed layer keeps the complete existing fallback.
  const fullBlur = FULL.blur && !!requestedPlace && !document.hidden && skinLayer.prepare();
  if (!fullBlur) skinLayer.release();
  const place = fullBlur ? requestedPlace : streetGL?.ok && lw < range.globe ? placement(W, w, redSizes.short(w, h)) : null;
  streetGL?.show(!!place); if (!place) streetOnCard = false;
  if (place) ctx.clearRect(0, 0, w, h); else ctx.fillRect(0, 0, w, h);
  ctx.save();
  seenPuppy = null; cityFound = null; listenToStreet = null;
  if (lw < range.globe) {
    // Water round the city, down to where the frame is all street.
    const water = 1 - below(W, 40, 400);
    if (water > .01) { ctx.globalAlpha = water; ctx.fillStyle = "#0a1826"; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1; }
    // The street stays behind the small things, going out of focus the way it would behind a
    // macro lens, until it fades between a hair's width and a virus's.
    const streetLens = below(W, 3e3, 3e4), streetFocus = .65;
    // Below a few meters the camera closes on the back of the walker's hand, where the explorer
    // goes into his skin (the shared zoom takes over once the skin fills the frame).
    const onHand = below(W, .45, 5), hand = onHand > 0 ? handTarget(clock) : null;
    const aim = c => onHand > 0 ? [c[0] + (hand[0] - c[0]) * onHand, c[1] + (hand[1] - c[1]) * onHand, TARGET[2] + (hand[2] - TARGET[2]) * onHand] : c;
    // Close in, the camera keeps to the back of his hand, within 55° of facing it squarely, so a
    // view turned earlier never carries it through his hand to the target on the far side.
    const streetV = W < 1.5 ? onBack(camera.streetView(W), W) : V;
    // Behind his hand the street goes out of focus, the way it would behind a macro lens: soft is
    // the blur. Until it shows, the street is drawn as it is above, in one pass.
    const soft = W < streetFocus ? clamp(Math.log10(streetFocus / W) * 4.5, 0, 14) : 0;
    const streetShown = (W >= streetFocus || soft < .35) && W <= REGIONAL_WIDTH;
    // The skin of his hand covers the frame once it is 2.2 cm across (sizes.js draws it opaque
    // from 2.4 cm on the frame's shorter side), and nothing behind it is drawn from there down.
    const underSkin = W <= .022;
    const streetCentre = () => aim(cityViews.midtown.centre.map((v, i) => v + (mapCentre[i] - v) * mapWeight(W)));
    const earth = 1 - below(W, 6e4, 3e5);
    if (earth > .01) {
      const r = EARTH / W * w, frame = globeFrame(w, h, W, r, V);
      ctx.save(); ctx.globalAlpha = earth; studioScenes.field(ctx, w, h, "#10121c"); ctx.restore();
      // Under the regional chart (opaque from 2,000 km across) the night side is left out. Where
      // both are in the frame, the chart's lights are planned first, so night-lights.js renders
      // them with the globe's night side, once (city() plans them again, to the same result).
      const night = W > 1.9e6;
      if (night && streetShown) planCityLights(w, h, W, 1, streetV, streetLens, streetCentre());
      globe(ctx, w, h, frame.x, frame.y, r, earth, V, { night });
      if (W > REGIONAL_WIDTH) {
        const visible = below(W, 6e6, 1.2e7) * frame.visible;
        if (visible > .01) {
          ctx.save(); ctx.globalAlpha = visible; ctx.fillStyle = "#c4fa79"; ctx.beginPath();
          ctx.arc(frame.cityX, frame.cityY, 2.4, 0, Math.PI * 2); ctx.fill(); ctx.restore();
          tag(ctx, frame.cityX, frame.cityY, "New York City", visible, w);
        }
      }
    }
    if (streetShown) {
      cityFound = street(ctx, w, h, W, clock, 1, streetV, streetLens, barking(), false, streetCentre());
      seenPuppy = cityFound.puppy; listenToStreet = cityFound.listen;
    }
    else if (W < streetFocus && !underSkin) {
      // The blur is the street drawn small and enlarged smoothly, in two steps so a light spreads
      // round, not square: it is a blur in every browser (Safari has no canvas filter), and the
      // smaller the street is drawn the less it costs. Where it starts (soft .35) it is drawn at
      // two thirds of the frame's own resolution, so the picture softens without a step.
      const dpr = canvas.width / w, sharp = fullBlur, q = sharp ? dpr : Math.round(dpr * clamp(1 / (1 + soft / .7), .08, 1) * 32) / 32;
      const ow = Math.max(1, Math.round(w * q)), oh = Math.max(1, Math.round(h * q));
      // Only a device too slow to draw the blurred street inside a frame holds it, for one to
      // three frames (never where it is still nearly sharp): the sharp things in front keep the
      // full rate. A device that can draws it every frame, so its frames stay even.
      // Closer than about 8 cm the hand fills the frame but for its corners, and the camera's last
      // steps toward it leave the far street where it was on the screen: there the street is drawn
      // on every fourth frame, and closer than 5 cm on every sixth, on any device.
      const hold = sharp ? 0 : Math.max(soft > 5 ? 5 : soft > 4 ? 3 : 0, backCost > 9 && soft > 2 ? Math.min(3, Math.floor(backCost / 5)) : 0);
      // (The camera's distance from his hand: city.js lensFor.)
      const lensD = W * Math.max(w, h * .8) / 2 / Math.tan((30 + 32 * streetLens) * Math.PI / 360) / w;
      if (!back || !backFound || backHeld >= hold || !HOLD || sharp) {
        const t0 = performance.now();
        back ??= document.createElement("canvas"); if (back.width !== ow || back.height !== oh) { back.width = ow; back.height = oh; }
        const b = back.getContext("2d"); b.setTransform(ow / w, 0, 0, oh / h, 0, 0); b.globalAlpha = 1; b.fillStyle = "#0c1512"; b.fillRect(0, 0, w, h);
        backFound = street(b, w, h, W, clock, 1, streetV, streetLens, barking(), soft > 2, aim(cityViews.midtown.centre), 'nopair');
        const cost = performance.now() - t0; backCost += (cost - backCost) * (backCost ? .15 : 1); backHeld = 0; backD = lensD; backVersion++;
      } else backHeld++;
      cityFound = soft <= 2 ? backFound : null;
      seenPuppy = cityFound && cityFound.puppy; listenToStreet = backFound.listen;
      const grow = backHeld ? (.9 + backD) / (.9 + lensD) : 1;
      if (place) {
        // On the card: the same enlarging, in a shader (street-blur.js), or with the preview's lens.
        try {
          const fresh = !streetOnCard; streetOnCard = true;
          if (sharp) streetGL.blur(back, backVersion, blurRadius(soft), canvas.width, canvas.height, fresh);
          else streetGL.enlarge(back, backVersion, enlargePlan(dpr, q, w, h, back.width), grow, canvas.width, canvas.height, fresh);
        } catch (e) { console.warn("Street blur on the card failed; drawing it in 2D", e); streetGL.fail(); redraw(); }
      } else {
      streetOnCard = false;
      // Enlarged with plain (bilinear) smoothing, the same in every browser and cheap on a phone's
      // graphics chip. The small picture's edges are hard, and enlarged alone they show as steps:
      // so it is laid down several times half a small pixel apart, which turns each edge into a ramp.
      ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "low";
      const up = Math.min(dpr * .6, q * 2.6), ow0 = back.width;
      // A held picture: the camera has since moved toward his hand (or away), which enlarges what
      // is near behind it (the ground at his feet and the basket, about 0.9 m beyond) and hardly
      // moves the far street. It is enlarged as that ground is, so the corners of the frame keep
      // moving with the zoom between one drawing of the street and the next.
      const held = g => { if (grow < 1) g(); if (grow !== 1) { ctx.translate(w / 2, h / 2); ctx.scale(grow, grow); ctx.translate(-w / 2, -h / 2); } g(); };
      const spread = (g, gw, gh, o) => {
        g.globalAlpha = 1; g.drawImage(back, 0, 0, gw, gh);
        [[-o, -o], [o, o], [o, -o], [-o, o]].forEach(([x, y], k) => { g.globalAlpha = 1 / (k + 2); g.drawImage(back, x, y, gw, gh); });
        g.globalAlpha = 1;
      };
      if (up > q * 1.4) {
        const mw = Math.max(1, Math.round(w * up)), mh = Math.max(1, Math.round(h * up));
        backMid ??= document.createElement("canvas"); if (backMid.width !== mw || backMid.height !== mh) { backMid.width = mw; backMid.height = mh; }
        const m = backMid.getContext("2d"); m.imageSmoothingEnabled = true; m.imageSmoothingQuality = "low"; spread(m, mw, mh, .5 * mw / ow0);
        held(() => ctx.drawImage(backMid, 0, 0, w, h));
      } else held(() => spread(ctx, w, h, .5 * w / ow0));
      ctx.restore();
      }
      // A veil, so what is in focus stands out.
      ctx.save(); ctx.globalAlpha = clamp(soft / 14, 0, .45) * (1 - .5 * daylight().day); ctx.fillStyle = "#0a120f"; ctx.fillRect(0, 0, w, h); ctx.restore();
      // The walker and his dog stay sharp: the lens is focused on his hand. They are drawn whole
      // until the skin of his hand (drawn over them by the shared zoom) covers the frame, then
      // not at all: no fade, so no extra full-size layer for Safari to hold, and their hidden
      // sides never show through.
      const pair = street(ctx, w, h, W, clock, 1, streetV, streetLens, barking(), true, aim(cityViews.midtown.centre), 'pair');
      if (pair.objects?.length) { const base = cityFound; cityFound = { ...pair, pick: (x, y) => pair.pick(x, y) || (base && base.pick(x, y)) }; seenPuppy = pair.puppy || seenPuppy; }
    }
    else if (underSkin && VOID) { ctx.fillStyle = "#ff00ff"; ctx.fillRect(0, 0, w, h); }
    // Safari keeps a canvas's memory until it is resized; give the blur's canvases up when unused.
    if (back && (streetShown || underSkin)) { back.width = back.height = 0; back = null; backFound = null; if (backMid) { backMid.width = backMid.height = 0; backMid = null; } }
    if (W < 24) { ctx.save(); field.bee = air(ctx, w, h, W, clock, V, sound.active ? field.particles : null, poreFocus, fullBlur && place === "skin" ? skinLayer : null); ctx.restore(); }
  } else if (lw <= range.galaxy) {
    Z.beyond(0);
    // Move the focus along the disc as it comes into view. Both scenes rotate
    // about the core by the time the intergalactic view takes over.
    const galaxyWidth = 10 ** range.galaxy, focus = 1 - below(W, galaxyWidth / 5, galaxyWidth * .9);
    // Through the card (pullback.js) where it draws this faster; the stars and the field go in one picture.
    // On Scale, soften the dense star field directly behind the names as they fade.
    viaCard(ctx, c => { studioScenes.field(c, w, h, "#10121c"); Z.draw(c, w, h, 0, qFor(lw), null, 0, 1, 0, null, turnedView ? V : null, 1, source, focus, soundLabelBounds, true); });
    giants(ctx, w, h, W);
  } else far.draw(ctx, w, h, W / LY, V, source);
  if (field.stars.length > 16) {
    field.stars.sort((a, b) => b.level - a.level);
    field.stars.length = 16;
  }
  ctx.restore();
  // A layer/context can fail after preparation. The surface catches its own failure
  // without unbalancing the main context; redraw once through the complete fallback.
  if ((fullBlur && skinLayer.failed) || (place && !streetGL?.ok)) { backFound = null; streetOnCard = false; return draw(); }
  // Names no longer written fade out where they were (red/ink.js), instead of vanishing in a frame.
  redInk.ghosts?.(ctx);
  // A soft vignette, the same in every scene, and a shade behind the readout in the corner.
  if (!vignette || vignette.w !== w || vignette.h !== h) {
    const c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(h); const g = c.getContext("2d");
    if (g) {
    const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .45, w / 2, h / 2, Math.hypot(w, h) * .62); v.addColorStop(0, "#00000000"); v.addColorStop(1, "#00000070");
    g.fillStyle = v; g.fillRect(0, 0, w, h);
    const corner = g.createRadialGradient(0, 0, 0, 0, 0, 260); corner.addColorStop(0, "#00000080"); corner.addColorStop(1, "#00000000"); g.fillStyle = corner; g.fillRect(0, 0, 260, 260);
    }
    vignette = { w, h, c: g ? c : null };
  }
  if (vignette.c) ctx.drawImage(vignette.c, 0, 0, w, h);
  rule(W);
  // Fading labels, and skin tiles still being painted, keep the frame drawing.
  settling = redInk.settling() || redSizes.busy() || lightsBusy() || (lw > range.galaxy && far.busy());
  endLightsFrame(W);
  drawWaves();
}
// A street view turned, as the frame narrows from 60 to 15 cm, until its line of sight is within
// 55° of looking straight onto the back of the walker's hand. Rows: right, down, ahead, in
// east, south and down.
function onBack(view, W) {
  const k = below(W, .15, .6);
  if (k <= 0) return view;
  const [e, n, up] = handFacing(clock), into = [-e, n, up];          // into the back of the hand, in east, south, down
  const f = view[2], cos = clamp(f[0] * into[0] + f[1] * into[1] + f[2] * into[2], -1, 1), angle = Math.acos(cos), most = 55 * Math.PI / 180;
  if (angle <= most) return view;
  // Turn the line of sight toward the hand by the excess, on the great circle between them.
  const turn = (angle - most) * k, side = into.map((x, i) => x - cos * f[i]), sl = Math.hypot(...side);
  if (sl < 1e-9) return view;
  const ahead = f.map((x, i) => x * Math.cos(turn) + side[i] / sl * Math.sin(turn));
  let right = [-ahead[1], ahead[0], 0]; const rl = Math.hypot(...right) || 1; right = right.map(x => x / rl);
  const down = [ahead[1] * right[2] - ahead[2] * right[1], ahead[2] * right[0] - ahead[0] * right[2], ahead[0] * right[1] - ahead[1] * right[0]];
  return [right, down, ahead];
}
// The wavelengths that fit this frame, in their strip.
function drawWaves() { wavesMove = waves(sctx, w, stripTall, 10 ** lw, reduced ? 0 : clock, reduced); }
let streetOnCard = false, backVersion = 0, vignette = null, back = null, backMid = null, backFound = null, backCost = 0, backHeld = 0, backD = 0, cityFound = null, wavesMove = false, settling = false, stripTall = 0;
// The ruler in the corner (ruler.js): round lengths, each fading out as the next shorter fades in.
function rule(W) {
  const x = 16, y = h - 18, bars = rulerBars(W, w);
  // Where the figures and the units go: one place for all, so while two rulers cross-fade their words
  // lie over each other (a figure ends where the unit begins, in the weighted mean of the two).
  const ruled = bars.map(b => { const t = human(b.len).replace(/^1 (\w+)s$/, "1 $1").toUpperCase(), i = t.indexOf(" ") + 1; return { ...b, fig: (i ? t.slice(0, i - 1) : t), unit: t.slice(i) }; });
  ctx.save(); ctx.strokeStyle = "#dfe8dc"; ctx.fillStyle = "#dfe8dc"; ctx.lineWidth = 1; ctx.lineJoin = "round";
  ctx.font = "10px ui-monospace, Consolas, monospace"; if ("letterSpacing" in ctx) ctx.letterSpacing = ".9px";
  let at = 0, sum = 0, fw = 0; for (const b of ruled) { at += b.a * b.px; sum += b.a; fw += b.a * ctx.measureText(b.fig).width; }
  at = x + 8 + (sum ? at / sum : 0); fw = sum ? fw / sum : 0;
  const word = (t, px, a, align) => {
    ctx.textAlign = align; ctx.globalAlpha = .8 * a * .6; ctx.lineWidth = 2.6; ctx.strokeStyle = "#091210"; ctx.strokeText(t, px, y + 1);
    ctx.globalAlpha = .8 * a; ctx.lineWidth = 1; ctx.strokeStyle = "#dfe8dc"; ctx.fillText(t, px, y + 1);
  };
  for (const { fig, unit, px, a } of ruled) {
    ctx.globalAlpha = .8 * a; ctx.beginPath();
    ctx.moveTo(x + .5, y - 5); ctx.lineTo(x + .5, y + .5); ctx.lineTo(x + px - .5, y + .5); ctx.lineTo(x + px - .5, y - 5); ctx.stroke();
    word(fig, at + fw, a, "right"); word(unit, at + fw + 6, a, "left");
  }
  ctx.restore();
}

const widthText = $("#width"), powerText = document.createElement("sup"), here = $("#here"), hereNote = $("#here-note");
$("#power").append("10", powerText, " meters");
const companion = $("#theory-companion");
let companionKey = null;
function updateTheoryCompanion(width) {
  const short = redSizes.short(w, h);
  const key = theoryCompanion(width * short / w, short);
  if (key === companionKey) {
    companion.firstElementChild?.updateWidth(width);
    return;
  }
  companionKey = key;
  companion.replaceChildren();
  companion.hidden = !key;
  if (key) {
    const more = document.createElement("button");
    more.type = "button"; more.className = "more"; more.textContent = "About this diagram";
    more.addEventListener("click", () => openNote(noteFor(key)));
    companion.append(theoryFigure(key, width), more);
  }
}
let lastWidth, lastRange, activeStop, railStop;
function readout() {
  const resized = lastRange !== range;
  if (!resized && lw === lastWidth) return;
  lastWidth = lw; lastRange = range;
  const W = 10 ** lw;
  updateTheoryCompanion(W);
  noteModelFigure?.updateWidth(W);
  cityTools.hidden = W < 4 || W > 2e5;
  if (!flight && mapView.name && (W <= 1300 || W >= 4e5)) {
    mapPicker.value = "midtown";
    chooseMap(cityViews.midtown);
  }
  const width = human(W), power = lw.toFixed(1).replace("-", "−");
  if (widthText.textContent !== width) { widthText.textContent = width; slider.setAttribute("aria-valuetext", width + " across"); }
  if (powerText.textContent !== power) powerText.textContent = power;
  if (!sliding) slider.value = Math.round((lw - range.min) / (range.max - range.min) * 1000);
  let best = STOPS[0];
  for (const stop of STOPS) {
    if ((stop.name === "Nuclear pore" && !poreSelected) || (stop.name === "Chromatin loop" && poreSelected)) continue;
    if (Math.abs(stop.logWidth - lw) < Math.abs(best.logWidth - lw)) best = stop;
  }
  const returning = mapView.name && W < 14000 && W > 1300;
  const borough = mapView.name && (mapWeight(W) > .6 || returning) ? mapView : null;
  if (borough) best = STOPS.find(s => s.name === "New York");
  if (best !== activeStop) {
    activeStop?.button.removeAttribute("aria-current");
    best.button.setAttribute("aria-current", "true");
    activeStop = best;
  }
  const caption = borough || best;
  if (here.textContent !== caption.name) here.textContent = caption.name;
  const note = returning ? "The camera follows the route back toward the Times Square crossing." : caption.note;
  if (hereNote.textContent !== note) hereNote.textContent = note;
  if (!flight && (best !== railStop || resized)) {
    railStop = best;
    const b = best.button;
    if (list.scrollWidth > list.clientWidth) {
      const left = b.getBoundingClientRect().left - list.getBoundingClientRect().left - (list.clientWidth - b.offsetWidth) / 2;
      list.scrollBy({ left, behavior: reduced ? "instant" : "smooth" });
    }
  }
}

const now = () => performance.now() / 1000;
function bark() { lastBark = now(); sound.bark(); redraw(); }
// How open the puppy's mouth is, for the half second after a bark.
let lastBark = -10;
const barking = () => Math.max(0, 1 - (now() - lastBark) / .5);

// While the camera is moving at the scale of a country or closer, the galaxies' pictures wait
// (home/journey.js and home/galaxy.js build them in the gaps between frames, six milliseconds at
// a time, for the first seconds of a visit): that building cost a zoom into the street its even
// frames. They go on as soon as the camera rests, or once it is out past the Earth.
let movedAt = -1e9;
globalThis.studioHold = () => lw < 6 && performance.now() - movedAt < 500;
function set(l) { const to = clamp(l, range.min, range.max); if (to !== lw) movedAt = performance.now(); lw = to; redraw(); }
function stopGesture() { gestureTarget = null; sliding = false; wheelZoom.clear(); }
function travel(l) {
  if (!range) return;
  const to = clamp(l, range.min, range.max), distance = Math.abs(to - lw);
  stopGesture(); flight = null; setPlaying(false);
  if (reduced || distance < .002) { set(to); return; }
  flight = { from: lw, to, elapsed: 0, duration: Math.min(3.5, .28 + .5 * Math.sqrt(distance)) };
  wake();
}
function nudge(delta, rate, stepped = false, at = 0) {
  if (!range || !delta || !Number.isFinite(delta)) return;
  // Reversing direction catches the camera immediately, even during a long stop-to-stop trip.
  const pending = gestureTarget !== null && (gestureTarget - lw) * delta > 0;
  const to = clamp((pending ? gestureTarget : lw) + delta, range.min, range.max);
  flight = null; setPlaying(false);
  if (reduced) { stopGesture(); set(to); return; }
  if (stepped) wheelZoom.retarget(lw, to, at, pending);
  else wheelZoom.clear();
  gestureTarget = to; gestureRate = rate; sliding = false;
  wake();
}
function setPlaying(on) {
  if (playing === on) return;
  playing = on; play.setAttribute("aria-pressed", String(on)); play.querySelector("span").textContent = on ? "Pause" : "Zoom out";
  if (on) { flight = null; stopGesture(); if (lw > range.max - .05) set(range.min); wake(); }
}

let lastCityDraw = 0;
const stage = $("#stage");
let failedFrame = null;
function showStill() {
  stage.classList.remove("has-frame");
  queueSoundBounds();
}
// A canvas Safari takes back is usually restored within a moment: keep the last frame up, and
// fall back to the stills only if it stays lost.
let lostTimer = 0;
canvas.addEventListener("contextlost", event => {
  event.preventDefault();
  clearTimeout(lostTimer); lostTimer = setTimeout(showStill, 1500);
});
canvas.addEventListener("contextrestored", () => { clearTimeout(lostTimer); failedFrame = null; w = 0; resize(); redraw(); });
const meter = frameMeter(); let meterAt = 0;
function frame(now) {
  frameID = 0;
  const elapsed = last ? clamp((now - last) / 1000, 0, .15) : 0, dt = Math.min(.05, elapsed); last = now;
  if (!reduced) clock += dt;
  if (mapCentre.some((v, i) => v !== mapView.centre[i])) {
    const k = -Math.expm1(-5 * elapsed);
    mapCentre = mapCentre.map((v, i) => {
      const target = mapView.centre[i];
      return Math.abs(target - v) < 8 ? target : v + (target - v) * k;
    });
    dirty = true;
  }
  if (wheelZoom.target !== null) {
    set(wheelZoom.sample(now));
    if (wheelZoom.target === null) gestureTarget = null;
  } else if (gestureTarget !== null) {
    const d = gestureTarget - lw;
    if (Math.abs(d) < .0003) { set(gestureTarget); gestureTarget = null; sliding = false; }
    else set(lw + d * -Math.expm1(-gestureRate * elapsed));
  } else if (flight) {
    flight.elapsed += elapsed;
    const t = Math.min(1, flight.elapsed / flight.duration);
    if (t === 1) { set(flight.to); flight = null; }
    else set(flight.from + (flight.to - flight.from) * t * t * (3 - 2 * t));
  } else if (playing) { set(lw + .42 * dt); if (lw >= range.max) setPlaying(false); }
  // The pore and chromatin loop share a scale. The pore is a side trip to the
  // nuclear envelope; free zoom follows the chromosome through its highlighted loop.
  if (poreSelected && !flight && w) {
    const span = 10 ** lw * redSizes.short(w, h) / w;
    if (span < 70e-9 || span > 8e-6) { poreSelected = false; lastWidth = null; }
  }
  if (poreFocus !== Number(poreSelected)) {
    const target = Number(poreSelected), follow = -Math.expm1(-12 * elapsed);
    poreFocus = reduced || Math.abs(target - poreFocus) < .001 ? target : poreFocus + (target - poreFocus) * follow;
    dirty = true;
  }
  // The street and the air move continuously. The galaxy requests frames as its stars load and twinkle.
  const moving = !reduced && !document.hidden && (lw < 3 || (lw < 5.14 && now - lastCityDraw >= 80));
  // The puppy's mouth closes after a bark, under reduced motion too.
  if (barking() > 0) dirty = true;
  if (inView && w && range && (dirty || moving) && !(failedFrame && failedFrame.lw === lw && failedFrame.w === w && failedFrame.h === h)) {
    // draw() can request the next frame, including on the first jump to the Milky Way.
    dirty = false;
    try {
      const drawAt = meter ? performance.now() : 0;
      draw();
      if (meter) { meter(now - meterAt, performance.now() - drawAt, lw, now); meterAt = now; }
      lastCityDraw = now;
      readout();
      failedFrame = null;
      if (!ctx.isContextLost?.() && !stage.classList.contains("has-frame")) {
        stage.classList.add("has-frame");
        queueSoundBounds();
      }
    } catch (error) {
      failedFrame = {lw, w, h};
      showStill();
      console.error("Scale scene could not draw", error);
      return;
    }
    if (settling) dirty = true;
  } else if (inView && !failedFrame && w && range && wavesMove && !reduced && !document.hidden) drawWaves();
  // Out of view, the readout and the list beside it still follow a travel.
  else if (!inView && w && range && dirty) readout();
  sound.frame(lw, listenToStreet, !reduced, field);
  const easing = mapCentre.some((v, i) => v !== mapView.centre[i]) || poreFocus !== Number(poreSelected);
  const changing = wheelZoom.target !== null || gestureTarget !== null || flight || playing || easing;
  const animated = !reduced && !document.hidden && (lw < 5.14 || wavesMove);
  if (w && range && (changing || sound.active || (inView && (dirty || animated)))) wake();
}

function resize() {
  queueSoundBounds();
  const r = canvas.getBoundingClientRect(), dpr = frameDensity({ dpr: devicePixelRatio || 1, width: r.width, height: r.height, full: nativeFrame, largest: typeof studioCard !== "undefined" ? studioCard.largest : 4096, touch: matchMedia("(pointer: coarse)").matches });
  if (!r.width || !r.height) return;
  if (r.width === w && r.height === h && canvas.width === Math.round(w*dpr) && canvas.height === Math.round(h*dpr)) return;
  skinLayer.release();
  w = r.width; h = r.height; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  stripTall = waveRoom(w).tall; strip.style.height = stripTall + "px"; strip.width = Math.round(w * dpr); strip.height = Math.round(stripTall * dpr); sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  measure(); set(lw);
}

const soundButton = $("#sound");
// The phone places this control over the picture. Read its layout only when the
// layout, visibility or control text changes, never in the drawing loop.
function queueSoundBounds() {
  if (soundBoundsFrame) return;
  soundBoundsFrame = requestAnimationFrame(() => {
    soundBoundsFrame = 0;
    const r = canvas.getBoundingClientRect(), b = soundButton.getBoundingClientRect();
    let next = [];
    if (r.width && r.height && b.width && b.height && getComputedStyle(soundButton).visibility !== "hidden" &&
        b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top) {
      const x = w / r.width, y = h / r.height, pad = 4;
      next = [[Math.max(0, (b.left - r.left) * x - pad), Math.max(0, (b.top - r.top) * y - pad),
        Math.min(w, (b.right - r.left) * x + pad), Math.min(h, (b.bottom - r.top) * y + pad)]];
    }
    if (JSON.stringify(next) !== JSON.stringify(soundLabelBounds)) { soundLabelBounds = next; redraw(); }
  });
}
function showSound() {
  soundButton.setAttribute("aria-pressed", String(Boolean(sound.active)));
  soundButton.querySelector("span").textContent = sound.active ? "Sound on" : sound.on ? "Enable sound" : "Sound off";
  queueSoundBounds();
}
soundButton.addEventListener("click", () => sound.set(!sound.active));
sound.onChange(() => { showSound(); redraw(); });
showSound();
// Sound may start only after the visitor clicks, taps or presses a key.
// Phones need the sound to be unlocked inside a tap; try on every kind of press until it runs.
for (const type of ["pointerup", "touchend", "click", "keydown"]) {
  addEventListener(type, e => {
    if (e.isTrusted && !soundButton.contains(e.target)) sound.wake();
  }, { passive: true, capture: true });
}
document.addEventListener("visibilitychange", () => { sound.visibility(); if (document.hidden) skinLayer.release(); else { queueSoundBounds(); redraw(); } });
addEventListener("pagehide", event => { sound.hide(); if (event.persisted) skinLayer.release(); else skinLayer.dispose(); });
addEventListener("pageshow", () => { sound.restore(); queueSoundBounds(); });

// The side panel with a note.
const panel = $("#note");
let opener = null, noteShown = 0, noteModelFigure = null;
function openNote(note, label = "") {
  if (!note) return;
  const shown = ++noteShown, photo = $("#note-photo");
  const illustrated = note.key === "chromosome" || note.key === "reference radius" || note.kind.startsWith("Hypothesis") || note.kind === "Thought experiment";
  if (!illustrated && typeof labelPhoto !== "undefined") labelPhoto.fill(photo, note, label, () => shown === noteShown && !panel.hidden);
  else { photo.replaceChildren(); photo.hidden = true; }
  $("#note-kind").textContent = note.kind.toUpperCase();
  $("#note-title").textContent = note.title;
  const body = $("#note-body"); body.replaceChildren(...note.body.map(t => Object.assign(document.createElement("p"), { textContent: t })));
  if (note.key === "chromosome") body.firstElementChild.after(chromosomeFigure());
  noteModelFigure = theoryFigure(note.key, 10 ** lw);
  if (noteModelFigure) body.firstElementChild.after(noteModelFigure);
  const facts = $("#note-facts"); facts.replaceChildren(...note.facts.flatMap(([k, v]) => [Object.assign(document.createElement("dt"), { textContent: k }), Object.assign(document.createElement("dd"), { textContent: v })]));
  facts.hidden = !note.facts.length;
  const read = $("#note-read"), list = read.querySelector("ul");
  list.replaceChildren(...note.read.map(([text, href]) => { const li = document.createElement("li"), a = document.createElement("a"); a.href = href; a.textContent = text; a.rel = "noopener"; a.target = "_blank"; li.append(a); return li; }));
  read.hidden = !note.read.length;
  if (panel.hidden) opener = document.activeElement;
  panel.hidden = false; requestAnimationFrame(() => { if (shown === noteShown) panel.classList.add("open"); });
  panel.scrollTop = 0; $("#note-close").focus({ preventScroll: true });
  if (note.key === "moon" || note.title === "The Moon") sound.howl();
}
function closeNote() {
  // Invalidate both a pending open frame and an earlier close timer. A note can
  // be reopened before that timer fires, even if its next frame is delayed.
  const shown = ++noteShown;
  noteModelFigure = null;
  panel.classList.remove("open"); setTimeout(() => { if (shown === noteShown) panel.hidden = true; }, 220);
  (opener?.isConnected ? opener : canvas).focus({ preventScroll: true });
}
$("#note-close").addEventListener("click", closeNote);
addEventListener("keydown", e => { if (e.key === "Escape" && !panel.hidden) closeNote(); });
$("#here-more").addEventListener("click", () => { const name = here.textContent, key = STOP_NOTES[name] || name.toLowerCase(); if (NOTES[key]) openNote({ key, ...NOTES[key] }); });
mapPicker.addEventListener("change", () => {
  const view = cityViews[mapPicker.value];
  chooseMap(view); travel(Math.log10(view.width));
});
updateCityTime();
setInterval(updateCityTime, 30000);

// The slider's thousand steps are 15 percent of the width each: the frame glides to where the
// thumb is, as it does for a pinch, and the thumb is left alone until it arrives.
slider.addEventListener("input", () => {
  const to = clamp(range.min + slider.value / 1000 * (range.max - range.min), range.min, range.max);
  flight = null; setPlaying(false);
  if (reduced) { stopGesture(); set(to); return; }
  wheelZoom.clear(); gestureTarget = to; gestureRate = 12; sliding = true;
  wake();
});
play.addEventListener("click", () => setPlaying(!playing));
canvas.addEventListener("wheel", e => {
  e.preventDefault();
  const at = performance.now(), stepped = wheelZoom.isStepped(e, at);
  nudge(wheelTravel(e, h, stepped), e.ctrlKey ? 28 : 18, stepped, at);
}, { passive: false });
canvas.addEventListener("keydown", e => {
  const turn = { a: [-24, 0], d: [24, 0], w: [0, -24], s: [0, 24] }[e.key];
  if (turn) { turnBy(...turn); e.preventDefault(); return; }
  if (e.key === "0") { setTurned(false); e.preventDefault(); return; }
  if ((e.key === "b" || e.key === "B") && seenPuppy) { bark(); e.preventDefault(); return; }
  const step = { ArrowUp: -.15, "+": -.15, "=": -.15, ArrowDown: .15, "-": .15, PageUp: -1, PageDown: 1 }[e.key];
  if (step) { nudge(step, 20); e.preventDefault(); }
  else if (e.key === "Home") { travel(range.min); e.preventDefault(); } else if (e.key === "End") { travel(range.max); e.preventDefault(); }
});
// A drag turns the scene; two fingers pinch the frame. A double click or "Level view" undoes the turn.
const touches = new Map(); let pinch = 0;
let pressAt = null;
canvas.addEventListener("pointerdown", e => {
  canvas.setPointerCapture(e.pointerId); touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (touches.size === 2) { const [a, b] = touches.values(); pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
  pressAt = touches.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
});
canvas.addEventListener("pointermove", e => {
  const was = touches.get(e.pointerId); if (!was) return;
  touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (touches.size === 1) { if (e.clientX !== was[0] || e.clientY !== was[1]) turnBy(e.clientX - was[0], e.clientY - was[1]); return; }
  if (touches.size !== 2) return;
  const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
  if (pinch && d > 0) nudge(Math.log10(pinch / d), 32);
  pinch = d;
});
for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, e => {
  touches.delete(e.pointerId); pinch = 0;
  // A press that did not drag, on a name or a description, opens its note.
  if (type === "pointerup" && pressAt && Math.hypot(e.clientX - pressAt.x, e.clientY - pressAt.y) < 6 && performance.now() - pressAt.t < 600) {
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, hit = thingAt(x, y);
    if (hit) {
      const note = waveNote(hit) || noteFor(hit, cosmicZoom.galaxies || []);
      if (note?.key === "beagle puppy" && seenPuppy) bark();
      openNote(note, hit);
    }
  }
  pressAt = null;
});
canvas.addEventListener("pointermove", e => {
  if (e.pointerType !== "mouse" || e.buttons) return;
  const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, hit = thingAt(x, y);
  canvas.style.cursor = hit && (waveNote(hit) || noteFor(hit)) ? "pointer" : "";
});
canvas.addEventListener("dblclick", () => setTurned(false));
// Pressing a wave's lane opens its note.
const laneAt = e => { const r = strip.getBoundingClientRect(); return waveAt(e.clientX - r.left, e.clientY - r.top); };
strip.addEventListener("click", e => { const hit = laneAt(e); if (hit) openNote(waveNote(hit), hit); });
strip.addEventListener("pointermove", e => { strip.style.cursor = laneAt(e) ? "pointer" : ""; });
$("#level").addEventListener("click", () => setTurned(false));

function wakeFrame() { redraw(); }
Z.onFrame(wakeFrame);
// The night lights are fetched once the page has started, never before it.
onLightsReady(wakeFrame);
addEventListener("load", () => setTimeout(() => (globalThis.requestIdleCallback || (f => f()))(prefetchLights), 1200));
if (typeof pageTheme !== "undefined") pageTheme.onChange(() => {
  companion.firstElementChild?.redraw();
  noteModelFigure?.redraw();
  redraw();
});
resize();
if (typeof ResizeObserver !== "undefined") {
  new ResizeObserver(resize).observe(canvas);
  new ResizeObserver(queueSoundBounds).observe(soundButton);
}
else addEventListener("resize", resize);
new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; if (inView) redraw(); else skinLayer.release(); }, { rootMargin: "100px" }).observe(stage);

// Only tools/dev/benchmark.html asks for this hook. Ordinary visits have no benchmark API or
// timing readbacks. The runner holds one scene still and samples this same draw(),
// including the waves strip and the separate WebGL street layer where it is visible.
if (benchmarkRequested) {
  const pixel = new Uint8Array(4);
  const visible = () => {
    if (document.visibilityState !== "visible") throw Error("Keep the benchmark tab visible; hidden-tab samples are invalid.");
    if (!(w > 0 && h > 0 && range)) throw Error("The scene is not ready.");
  };
  const status = () => ({
    widthMeters: 10 ** lw, canvasCss: [w, h], canvasPixels: [canvas.width, canvas.height],
    devicePixelRatio, frameDensity: canvas.width / w, card: typeof studioCard === "undefined" ? [] : studioCard.report(),
    galaxyPositions: far.galaxyCard.bits, skinLayer: skinLayer.status(),
    ready: !settling && (lw <= range.globe || far.galaxyCard.bits.length === 2),
    streetLayer: streetGL?.ok && streetGL.canvas.style.display !== "none" ? "WebGL underlay" : "in main canvas",
  });
  globalThis.scaleBenchmark = {
    version: 1,
    setWidth(widthMeters) {
      visible();
      if (!(Number.isFinite(widthMeters) && widthMeters > 0)) throw Error("Frame width must be positive meters.");
      benchmarkHeld = true;
      if (frameID) cancelAnimationFrame(frameID); frameID = 0;
      stopGesture(); flight = null; setPlaying(false); camera.reset(); turnedView = false;
      mapView = cityViews.midtown; mapCentre = [...mapView.centre]; poreSelected = false; poreFocus = 0;
      // Readback stalls are not ordinary animation gaps and must never choose a weak-card step.
      pinField(0); far.galaxyCard.pin(0); streetGL?.pacer.pin(0);
      clock = startClock(); set(Math.log10(widthMeters));
      draw(); readout(); stage.classList.add("has-frame");
      return status();
    },
    sample() {
      visible();
      if (!benchmarkHeld) throw Error("Choose a benchmark width first.");
      const from = performance.now();
      draw();
      const scripted = performance.now();
      // Finish every independently composited drawing buffer. A read of #view alone omits the
      // street canvas beneath it at 50 cm and 20 cm. This is diagnostic only, never pacing.
      ctx.getImageData(0, 0, 1, 1);
      sctx.getImageData(0, 0, 1, 1);
      if (streetGL?.ok && streetGL.canvas.style.display !== "none") {
        const gl = streetGL.canvas.getContext("webgl2");
        if (!gl || gl.isContextLost()) throw Error("The street graphics context was lost during the benchmark.");
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      }
      const finished = performance.now();
      return { scriptMs: scripted - from, finishedMs: finished - from };
    },
    warm() { visible(); if (!benchmarkHeld) throw Error("Choose a benchmark width first."); draw(); return status(); },
    status,
    resume() { benchmarkHeld = false; redraw(); },
  };
}
wake();
