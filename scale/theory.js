// Independent examples below collider scales. A compact radius and a drawn loop radius are
// choices for these illustrations. The seesaw and unification lengths come from ħc/E.
const HBAR_C = 1.973269804e-16; // GeV m, CODATA 2022
const TAU = 2 * Math.PI, COMPACT_RADIUS = 1e-24, LOOP_RADIUS = 1e-34;
const SEESAW_LENGTH = HBAR_C / 1e14;
export const THEORY_STOPS = [
  { key: 'compact', title: 'Compact dimension', span: 6.4 * COMPACT_RADIUS, note: 'Hypothesis · Example radius of a circular direction, 10⁻²⁴ m' },
  { key: 'seesaw', title: 'Seesaw neutrino', span: 4 * SEESAW_LENGTH, note: 'Hypothesis · A heavy partner could explain light neutrino masses' },
  { key: 'string', title: 'Closed string', span: 5.5 * LOOP_RADIUS, note: 'Hypothesis · A standing wave with a chosen loop radius of about 6.2 Planck lengths' },
];

const clamp = x => Math.max(0, Math.min(1, x));
export const THEORY_RADII = [
  { size: COMPACT_RADIUS, name: ['Compact dimension · chosen radius'], figure: 'R = 10⁻²⁴ m', kind: 't' },
  { size: SEESAW_LENGTH, name: ['Seesaw neutrino · mass scale'], figure: 'ħ/Mc ≈ 2 × 10⁻³⁰ m', kind: 't' },
  { size: LOOP_RADIUS, comparePlanck: true, name: ['Closed string · chosen loop radius'], figure: 'R = 10⁻³⁴ m', kind: 't' },
];
export function theoryCompanion(span, side) {
  if (span > 2e-20 || span < 8e-35) return null;
  const mark = redSizes.referenceAt(span, THEORY_RADII, side);
  if (mark === THEORY_RADII[1]) return 'seesaw neutrino';
  if (mark?.size === redSizes.SIZES.gut) return 'where the forces may unite';
  if (mark?.kind === 'r') return 'probe wavelength';
  return null;
}

// The geometry has its own opening angle. A visitor's rotation is applied on top of it.
function projection(view, turn, radius, yaw, pitch, roll) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  const u = [cr*cy - sr*sp*sy, sr*cy + cr*sp*sy, -cp*sy];
  const v = [-sr*cp, cr*cp, sp];
  const n = [cr*sy + sr*sp*cy, sr*sy - cr*sp*cy, cp*cy];
  const spin = a => [0, 3, 6].map(i => turn[i]*a[0] + turn[i+1]*a[1] + turn[i+2]*a[2]);
  const [a, b, c] = [u, v, n].map(spin);
  return (x, y, z) => [view.cx + radius*(a[0]*x + b[0]*y + c[0]*z),
    view.cy - radius*(a[1]*x + b[1]*y + c[1]*z), a[2]*x + b[2]*y + c[2]*z];
}

function stroke(ctx, points, ink, width) {
  ctx.strokeStyle = ink; ctx.lineWidth = width; ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.stroke();
}
function dot(ctx, x, y, radius, ink) {
  ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(x, y, radius, 0, TAU); ctx.fill();
}
function text(ctx, value, x, y, color, align = 'center') {
  ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(value, x, y);
}
const circle = Array.from({length: 81}, (_, i) => [Math.cos(TAU*i/80), Math.sin(TAU*i/80)]);
const teal = '#90d9ce', gold = '#f3ca85', violet = '#c9afe7';

function compact(ctx, view, time, turn, alpha) {
  const radius = COMPACT_RADIUS * view.px;
  const at = projection(view, turn, radius, -.48, -.24, .16);
  const extent = 1.9;
  const left = at(-extent, 0, 0), right = at(extent, 0, 0);
  const shade = ctx.createLinearGradient(left[0], left[1], right[0], right[1]);
  shade.addColorStop(0, '#43867900'); shade.addColorStop(.23, '#519d92'); shade.addColorStop(.77, '#519d92'); shade.addColorStop(1, '#43867900');
  const ring = (x, theta) => at(x, Math.cos(theta), Math.sin(theta));
  for (let j = 0; j < 24; j++) {
    const angle = TAU*j/24, next = TAU*(j+1)/24;
    const corners = [ring(-extent, angle), ring(extent, angle), ring(extent, next), ring(-extent, next)];
    ctx.globalAlpha = alpha*(.04 + .12*clamp((ring(0, angle)[2]+1)/2));
    ctx.fillStyle = shade; ctx.beginPath(); corners.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y)); ctx.closePath(); ctx.fill();
    if (j % 3 === 0) { ctx.globalAlpha = .45*alpha; stroke(ctx, corners.slice(0,2), shade, 1.1); }
  }
  for (let j = -4; j <= 4; j++) {
    const middle = j === 0;
    ctx.globalAlpha = alpha * (middle ? 1 : (.35 - .055*Math.abs(j)));
    stroke(ctx, circle.map(([y,z]) => at(j*extent/4.8, y, z)), middle ? gold : teal, middle ? 2.1 : .85);
  }
  // A marker makes one full circuit of the identified coordinate.
  const marker = ring(0, .8 + time * .7);
  ctx.globalAlpha = alpha; dot(ctx, marker[0], marker[1], 6, '#2a2625'); dot(ctx, marker[0], marker[1], 3.4, '#ffe2a9');
  return { edge: ring(0, .4), anchor: ring(0, .4 + Math.PI) };
}

function seesaw(ctx, view, alpha) {
  // Tree-level exchange of one heavy Majorana state between two lepton-Higgs vertices.
  const size = Math.min(view.w * .45, view.h * .4, 265), x = view.cx, y = view.cy - 2;
  const point = (u, v) => [x+u*size, y+v*size];
  ctx.globalAlpha = alpha;
  for (const sign of [-1, 1]) {
    const vertex = point(sign*.38, 0), lepton = point(sign*.89, -.39), higgs = point(sign*.89, .39);
    stroke(ctx, [lepton, vertex], teal, 2.1);
    const ax = .6*sign, ay = -.17;
    stroke(ctx, [point(ax+.075*sign, ay+.004), point(ax,ay), point(ax+.025*sign,ay-.063)], teal, 1.6);
    ctx.setLineDash([5, 5]); stroke(ctx, [higgs, vertex], violet, 1.7); ctx.setLineDash([]);
    text(ctx, 'lepton', lepton[0], lepton[1]-9, teal);
    text(ctx, 'Higgs', higgs[0], higgs[1]+16, violet);
  }
  const a = point(-.38, 0), b = point(.38, 0);
  ctx.globalAlpha = alpha*.12; stroke(ctx, [a,b], gold, 10);
  ctx.globalAlpha = alpha; stroke(ctx, [a,b], gold, 2.4);
  for (const v of [a,b]) { dot(ctx, v[0], v[1], 7, '#2e2b29'); dot(ctx, v[0], v[1], 3.2, '#fbdeb0'); }
  text(ctx, 'heavy N', x, y-13, gold);
}

// One-loop Standard Model running with SU(5)-normalized hypercharge. The input inverse
// couplings are rounded values at Mz. The coefficients and benchmarks are from PDG §93.
const GAUGE = [
  { name: 'Hypercharge', start: 59.0, beta: 41/10, color: gold },
  { name: 'Weak', start: 29.6, beta: -19/6, color: teal },
  { name: 'Strong', start: 8.5, beta: -7, color: violet },
];
const LOG_Z = Math.log10(91.1876);
function inverseCoupling(force, logEnergy) {
  return force.start - force.beta * (logEnergy - LOG_Z) * Math.LN10 / TAU;
}
function unification(ctx, view, alpha) {
  const left = 34, right = view.w-22, top = 32, bottom = view.h-29;
  const width = right-left, height = bottom-top;
  const x = log => left + (log-LOG_Z)/(18-LOG_Z)*width, y = inverse => bottom - inverse/64*height;
  ctx.globalAlpha = alpha;
  for (const k of [0, 20, 40, 60]) {
    stroke(ctx, [[left,y(k)],[right,y(k)]], '#38414c', .7);
    text(ctx, String(k), left-6, y(k)+3, '#a6b2bc', 'right');
  }
  text(ctx, 'inverse coupling  1/α', left, top-15, '#d1dae1', 'left');
  for (const [v, name] of [[2,'10²'], [8,'10⁸'], [16,'10¹⁶ GeV']]) {
    const xx=x(v); stroke(ctx, [[xx,bottom],[xx,bottom+4]], '#70828e', 1);
    text(ctx, name, xx, bottom+15, '#b0bec7');
  }
  const energy = Math.max(LOG_Z, Math.min(18, Math.log10(HBAR_C / view.W)));
  const cursor = x(energy);
  ctx.setLineDash([3,4]); stroke(ctx, [[cursor,top],[cursor,bottom]], '#a3acb0', .8); ctx.setLineDash([]);
  for (const line of GAUGE) {
    stroke(ctx, [[left, y(line.start)], [right, y(inverseCoupling(line,18))]], line.color, 1.8);
    dot(ctx, cursor, y(inverseCoupling(line, energy)), 3.1, line.color);
    const labelX = LOG_Z+.65;
    // A rising line should clear the entire width of the letters beside its starting point.
    const labelEnd = labelX + ctx.measureText(line.name).width/width*(18-LOG_Z);
    const labelY = Math.min(y(inverseCoupling(line,labelX)), y(inverseCoupling(line,labelEnd)));
    text(ctx, line.name, x(labelX), labelY-5, line.color, 'left');
  }
}

function stringMode(ctx, view, time, turn, alpha) {
  const at = projection(view, turn, LOOP_RADIUS*view.px, -.18, 1.02, .14);
  const phase = time*1.3 + .28;
  const loop = amplitude => circle.map(([x,y], i) => at(x, y, .36*Math.sin(3*TAU*i/80)*amplitude));
  ctx.globalAlpha = alpha*.32;
  ctx.setLineDash([3,5]); stroke(ctx, loop(0), teal, 1); ctx.setLineDash([]);
  ctx.globalAlpha = alpha*.13;
  stroke(ctx, loop(1), violet, .9); stroke(ctx, loop(-1), violet, .9);
  const wave = loop(Math.cos(phase));
  ctx.globalAlpha = alpha*.13; stroke(ctx, wave, violet, 8);
  // Shade by depth so the near and far strands can still be followed in an edge-on view.
  for (let i=0; i<wave.length-1; i+=4) {
    const near = clamp((wave[i+2][2]+1)/2);
    ctx.globalAlpha = alpha*(.48 + .52*near);
    stroke(ctx, wave.slice(i,i+5), '#e3c5f5', 1.65 + .9*near);
  }
  for (let i=0; i<6; i++) {
    const angle = Math.PI*i/3, p=at(Math.cos(angle), Math.sin(angle), 0);
    ctx.globalAlpha = alpha*(.8 + .2*clamp((p[2]+1)/2));
    dot(ctx, p[0], p[1], 2.5, gold);
  }
  // Opposite nodes stay fixed while the wave oscillates and turn with the visitor.
  return { edge: at(-.5, -Math.sqrt(3)/2, 0), anchor: at(.5, Math.sqrt(3)/2, 0) };
}

// The panel plots three periods on the same length interval as the main frame.
function probeWave(ctx, view, alpha) {
  const lambda = view.w/3, amplitude = Math.min(35, view.h*.14);
  const points = Array.from({length: 121}, (_, i) => {
    const x = view.w*i/120;
    return [x, view.cy-amplitude*Math.sin(TAU*(x-view.cx)/lambda)];
  });
  ctx.globalAlpha = alpha*.16; stroke(ctx, [[0,view.cy],[view.w,view.cy]], teal, 1);
  ctx.globalAlpha = alpha*.43; stroke(ctx, points, teal, 1.6);
  ctx.globalAlpha = alpha; stroke(ctx, points.slice(40,81), '#abdcd7', 2);
  const base=view.cy+amplitude+12, left=view.w/3, right=view.w*2/3;
  stroke(ctx, [[left,base-4],[left,base],[right,base],[right,base-4]], '#9abfbb', 1);
  text(ctx, 'λ', view.cx, base+16, '#abdcd7');
}

export function drawTheory(ctx, view, time, turn, mark, alpha) {
  if (mark !== THEORY_RADII[0] && mark !== THEORY_RADII[2]) return null;
  ctx.save();
  const anchors = mark === THEORY_RADII[0] ? compact(ctx, view, time, turn, alpha) : stringMode(ctx, view, time, turn, alpha);
  ctx.restore();
  return anchors;
}

export function theoryFigure(key, frameWidth) {
  if (!['seesaw neutrino', 'where the forces may unite', 'probe wavelength'].includes(key)) return null;
  const figure = document.createElement('figure'), canvas = document.createElement('canvas');
  const caption = document.createElement('figcaption'), w = 292, h = 154;
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  canvas.width = w*dpr; canvas.height = h*dpr;
  figure.className = 'theory-figure';
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0); ctx.font = '14px ui-monospace, Consolas, monospace';
  const view = { cx:w/2, cy:h/2, w, h, W:frameWidth };
  let paint, updateCaption;
  if (key === 'seesaw neutrino') {
    view.h = h*1.65;
    paint = () => seesaw(ctx, view, 1);
    caption.textContent = 'A proposed heavy neutrino N connects the two lepton–Higgs interactions.';
  } else if (key === 'where the forces may unite') {
    paint = () => unification(ctx, view, 1);
    caption.textContent = 'Inverse couplings in the one-loop Standard Model. The dots mark the energy ħc divided by your frame width.';
  } else {
    paint = () => probeWave(ctx, view, 1);
    updateCaption = () => {
      const [value, power] = (3*TAU*HBAR_C/view.W).toExponential(1).split('e');
      const exponent = String(Number(power)).replace('-', '⁻').replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);
      const line = 'The highlighted cycle spans a third of your frame. Photon energy at this wavelength is ' + value + ' × 10' + exponent + ' GeV.';
      if (caption.textContent !== line) { caption.textContent = line; canvas.setAttribute('aria-label', line); }
    };
    updateCaption();
  }
  // The site theme remaps both ink and paper when a visitor changes appearance.
  // Painting the background here keeps it in the same palette as the plotted lines.
  figure.redraw = () => {
    ctx.globalAlpha = 1; ctx.fillStyle = '#10131b'; ctx.fillRect(0,0,w,h);
    paint();
  };
  figure.updateWidth = width => {
    if (!(width > 0 && Number.isFinite(width)) || width === view.W) return;
    view.W = width;
    if (updateCaption) updateCaption();
    else if (key === 'where the forces may unite') figure.redraw();
  };
  figure.redraw();
  canvas.setAttribute('role','img'); canvas.setAttribute('aria-label',caption.textContent);
  figure.append(canvas,caption);
  return figure;
}
