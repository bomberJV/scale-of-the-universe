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
  stroke([world(sway + .16,0,1.37),world(.225,-.064,1.12),at(...hand)], .10, '#38566b');
  disc(at(...hand),.049,'#d4a582');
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
