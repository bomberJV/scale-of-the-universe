import { PERCH, REFUGE } from './pigeon.js';

// The walker pauses on the pedestrian island while his beagle investigates a scent.
// The dog's heading follows his nose around the patch, including during a zoom reversal.
export function dogWalk(time) {
  const t = time * .52, angle = t - .78 * Math.sin(t);
  const dx = .12 * Math.cos(angle), dy = -.20 * Math.sin(angle), length = Math.hypot(dx, dy);
  const u = -.95, v = PERCH.v + 1.52, sway = .018 * Math.sin(time * .98);
  const hand = [u + .31 + sway, v - .18, REFUGE.height + .89 + .008 * Math.sin(time * .72)];
  return {
    walker: {kind:'walker', u, v, z:REFUGE.height, sway, hand},
    dog: {kind:'dog', u:1.20 + .12 * Math.sin(angle), v:PERCH.v + .74 + .20 * Math.cos(angle), z:REFUGE.height,
      way:dx / length, side:dy / length, gait:angle * 6, speed:length * .52 * (1 - .78 * Math.cos(t)),
      sniff:(1 + Math.cos(t)) / 2, hand}
  };
}

// Rounded volumes with a soft upper highlight. When an animal turns toward the
// viewer its projected length shortens while the width of its body remains.
export function drawVolume(ctx, a, b, radius, light, middle, shade) {
  const dx = b[0] - a[0], dy = b[1] - a[1], r = Math.max(.45,radius);
  ctx.save(); ctx.translate((a[0]+b[0])/2,(a[1]+b[1])/2); ctx.rotate(Math.atan2(dy,dx));
  ctx.scale(Math.hypot(dx,dy)/2 + r,r);
  if (r < 1.9) ctx.fillStyle = middle;
  else {
    const fill = ctx.createRadialGradient(-.17,-.36,.035,0,0,1);
    fill.addColorStop(0,light); fill.addColorStop(.58,middle); fill.addColorStop(1,shade); ctx.fillStyle = fill;
  }
  ctx.beginPath(); ctx.arc(0,0,1,0,Math.PI*2); ctx.fill(); ctx.restore();
}

// The hand that holds the lead: its forearm's direction, the way the back of the hand faces
// (outward and up), and across the knuckles. The explorer zooms into the back of this hand.
const unit3 = v => { const n = Math.hypot(...v); return v.map(x => x / n); };
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export function handFrame(actor) {
  const { u, v, z, hand } = actor, elbow = [u + .225, v - .064, z + 1.12];
  const a = unit3(hand.map((x, i) => x - elbow[i])), n0 = [.45, -.7, .55], k = n0.reduce((t, x, i) => t + x * a[i], 0);
  const n = unit3(n0.map((x, i) => x - k * a[i])), b = cross3(n, a);
  return { a, b, n, at: (x, y, zn) => hand.map((h, i) => h + a[i] * x + b[i] * y + n[i] * zn) };
}
// The middle of the back of his hand, on the skin, in street coordinates (u, v, height).
export const handPoint = actor => handFrame(actor).at(-.036, 0, .021);

// A fist round the lead, about 8.5 cm across the knuckles, seen from any side: the back of the
// hand, four knuckles and the curled fingers under them, the thumb, the cuff of the sleeve.
// Close up, its veins and the creases over the knuckles.
function drawHand(ctx, actor, at, scr, focal, alpha) {
  const H = handFrame(actor), parts = [], P = (x, y, zn) => at(...H.at(x, y, zn));
  const vol = (p, q, r, light, middle, shade, bias = 0) => {
    if (p[2] <= 0 || q[2] <= 0) return;
    const s = focal / ((p[2] + q[2]) / 2);
    parts.push({ d: (p[2] + q[2]) / 2 - bias, draw: () => drawVolume(ctx, scr(p), scr(q), r * s, light, middle, shade) });
  };
  const SKIN3 = ['#e6b996', '#d3a27f', '#a8775a'], plate = P(-.036, 0, .012);
  if (plate[2] <= 0) return;
  const big = focal * .085 / plate[2];
  vol(P(-.13, 0, -.002), P(-.083, 0, 0), .043, '#5d7b90', '#38566b', '#243b4b', -.01);
  vol(P(-.088, 0, .0), P(-.066, 0, .004), .031, ...SKIN3);
  vol(P(-.066, 0, .006), P(-.006, 0, .009), .037, ...SKIN3, .002);
  for (const y of [-.029, -.0095, .0095, .028]) {
    vol(P(.002, y, .011), P(.022, y * 1.02, -.012), .0098, ...SKIN3);
    vol(P(.022, y * 1.02, -.012), P(.008, y, -.031), .0089, '#dcab88', '#c99674', '#9c6c50');
    vol(P(-.001, y, .014), P(.003, y, .012), .0105, '#efc6a4', '#d9a985', '#b28061', .004);
  }
  vol(P(-.054, .036, -.006), P(-.022, .047, -.004), .0125, ...SKIN3);
  vol(P(-.022, .047, -.004), P(.004, .036, -.016), .0105, ...SKIN3, .003);
  parts.sort((p, q) => q.d - p.d);
  ctx.save(); ctx.globalAlpha = alpha;
  for (const part of parts) part.draw();
  // The thumbnail.
  const nail = [P(-.004, .039, -.013), P(.003, .035, -.017)].map(scr);
  if (big > 40) { ctx.globalAlpha = alpha * .8; ctx.strokeStyle = '#efd6c9'; ctx.lineCap = 'round'; ctx.lineWidth = big * .07; ctx.beginPath(); ctx.moveTo(...nail[0]); ctx.lineTo(...nail[1]); ctx.stroke(); }
  if (big > 90) {
    const fine = Math.min(1, (big - 90) / 200);
    ctx.lineCap = 'round';
    // Veins between the bones of the back of the hand.
    ctx.strokeStyle = '#7b8db0'; ctx.globalAlpha = alpha * .2 * fine; ctx.lineWidth = Math.max(1, big * .028);
    for (const y of [-.019, .001, .02]) { ctx.beginPath(); for (let k = 0; k <= 6; k++) { const q = scr(P(-.07 + k * .01, y + .0025 * Math.sin(k * 1.7 + y * 300), .0205)); if (k) ctx.lineTo(...q); else ctx.moveTo(...q); } ctx.stroke(); }
    // Creases over each knuckle.
    ctx.strokeStyle = '#9c6a4f'; ctx.globalAlpha = alpha * .4 * fine; ctx.lineWidth = Math.max(.8, big * .006);
    for (const y of [-.029, -.0095, .0095, .028]) for (const x of [-.004, -.0005, .003]) { const a = scr(P(x, y - .006, .0215)), b = scr(P(x + .0012, y + .006, .0215)); ctx.beginPath(); ctx.moveTo(...a); ctx.quadraticCurveTo(...scr(P(x - .0015, y, .022)), ...b); ctx.stroke(); }
    // The fine lines of the skin, crossing, which the explorer takes over from close in.
    if (big > 400) {
      ctx.strokeStyle = '#a7765b'; ctx.globalAlpha = alpha * .22 * Math.min(1, (big - 400) / 600); ctx.lineWidth = Math.max(.7, big * .0012);
      for (const [dx, dy] of [[1, .35], [-.3, 1], [.8, -.7]]) for (let k = -12; k <= 12; k++) {
        const o = k * .0042, c = [-.036 + dy * o, dx * o];
        ctx.beginPath(); ctx.moveTo(...scr(P(c[0] - dx * .03, c[1] - dy * .03, .021))); ctx.lineTo(...scr(P(c[0] + dx * .03, c[1] + dy * .03, .021))); ctx.stroke();
      }
    }
  }
  ctx.restore();
}

// A wool cap, field jacket and canvas shoes. Limbs and the hand holding the lead
// are street coordinates, so the same body can be seen from either sidewalk.
export function drawWalker(ctx, actor, at, scr, near, focal, w, h, alpha) {
  const {u, v, z, sway, hand} = actor;
  const world = (x, y, height) => at(u + x, v + y, z + height);
  const foot = world(0, 0, 0), cap = world(sway, 0, 1.75);
  if (Math.min(foot[2], cap[2]) <= near) return null;
  const size = focal / foot[2], heel = scr(foot), crown = scr(cap), reach = size * .36;
  if (Math.max(heel[0], crown[0]) + reach < 0 || Math.min(heel[0], crown[0]) - reach > w ||
      Math.max(heel[1], crown[1]) + reach < 0 || Math.min(heel[1], crown[1]) - reach > h) return null;
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  function point(p, pad) {
    const s = scr(p);
    bounds[0] = Math.min(bounds[0], s[0] - pad); bounds[1] = Math.min(bounds[1], s[1] - pad);
    bounds[2] = Math.max(bounds[2], s[0] + pad); bounds[3] = Math.max(bounds[3], s[1] + pad);
    return s;
  }
  function stroke(points, diameter, color) {
    const width = Math.max(.65, diameter * size);
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
    points.forEach((p, i) => { const s = point(p,width / 2); if (i) ctx.lineTo(...s); else ctx.moveTo(...s); });
    ctx.stroke();
  }
  function disc(p, radius, color) {
    const r = Math.max(.5, focal * radius / p[2]);
    ctx.fillStyle = color;ctx.beginPath();ctx.arc(...point(p,r),r,0,Math.PI * 2);ctx.fill();
  }
  ctx.save(); ctx.globalAlpha = alpha; ctx.lineJoin = ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const x = side * .095, step = side * .075;
    stroke([world(x + sway,0,.9),world(x + .015,step - .03,.47),world(x,step,.10)], .145,
      side < 0 ? '#333a45' : '#444e5c');
    stroke([world(x - .025,step,.065),world(x + .068,step - .065,.055)], .10, '#abac9d');
    stroke([world(x - .022,step,.083),world(x + .061,step - .059,.071)], .094, '#443b36');
  }
  drawVolume(ctx,point(world(sway,0,.96),size*.20),point(world(sway,0,1.34),size*.20),size*.20,'#738a98','#4b657a','#344a5d');
  stroke([world(sway + .08,-.164,.87),world(sway + .08,-.152,1.43)], .014, '#97a5a2');
  stroke([world(sway - .16,0,1.36),world(-.19,-.056,1.13),world(-.11,-.121,1.01)], .11, '#455f74');
  stroke([world(sway + .16,0,1.37),world(.225,-.064,1.12),at(...handFrame(actor).at(-.11, 0, 0))], .10, '#38566b');
  ctx.restore();
  drawHand(ctx, actor, at, scr, focal, alpha);
  ctx.save(); ctx.globalAlpha = alpha; ctx.lineJoin = ctx.lineCap = 'round';
  point(at(...hand), focal * .05 / Math.max(.01, at(...hand)[2]));
  stroke([world(sway,-.012,1.46),world(sway + .018,-.039,1.53)],.135,'#a67457');
  const jaw = point(world(sway + .025,-.033,1.575),.105*size), brow = point(world(sway + .012,-.024,1.624),.105*size);
  drawVolume(ctx,jaw,brow,.103*size,'#e5bb97','#c99b7a','#aa7c63');
  disc(world(sway + .091,-.089,1.585),.025,'#c99370');
  disc(world(sway + .052,-.11,1.617),.009,'#453736');
  const crownLeft = point(world(sway - .065,.004,1.68),.067*size), crownRight = point(world(sway + .059,-.034,1.677),.067*size);
  drawVolume(ctx,crownLeft,crownRight,.067*size,'#aa6349','#884732','#643725');
  stroke([world(sway - .09,-.039,1.666),world(sway + .145,-.084,1.649)],.032,'#562f28');
  ctx.restore();
  return bounds;
}
