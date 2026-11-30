// A temporary steel crowd barrier at the south crosswalk. Coordinates match city.js:
// u across the avenue, v up it, and z above the pavement, all in metres.
export const PERCH = Object.freeze({ left: -1.06, right: .76, u: -.36, v: -9.28, top: 1.235, tube: .024 });
export const REFUGE = Object.freeze({ front: PERCH.v - .84, back: PERCH.v + 3.2, height: .105 });
const TAU = Math.PI * 2, REST = .104, DURATION = 7.4, APPROACH = 3.4, RELEASE = 9;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;
const heading = .32, cos = Math.cos(heading), sin = Math.sin(heading);

// Integrate the acceleration off the rail and the deceleration back onto it. The
// tangent at both ends points along the perched bird's beak.
function flight(age) {
  const accel = .62, brake = 1.12, t = clamp(age, 0, DURATION);
  let travel;
  if (t < accel) travel = t * t / (2 * accel);
  else if (t <= DURATION - brake) travel = t - accel / 2;
  else travel = DURATION - (accel + brake) / 2 - (DURATION - t) ** 2 / (2 * brake);
  const angle = TAU * travel / (DURATION - (accel + brake) / 2);
  const arc = Math.sin(angle), bend = 1 - Math.cos(angle), half = Math.sin(angle / 2);
  const x = 2.36 * arc, y = 3.18 * bend, dx = 2.36 * Math.cos(angle), dy = 3.18 * arc;
  const rise = 1.8 * half + .15 * arc * arc;
  const slope = (.9 * Math.cos(angle / 2) + .3 * arc * Math.cos(angle)) / Math.hypot(dx, dy);
  return { u: PERCH.u + x * cos - y * sin, v: PERCH.v + x * sin + y * cos,
    rise, yaw: heading + Math.atan2(dy, dx), pitch: Math.atan(slope) };
}

// Only the decision to take off depends on an approach. From that instant the
// clock determines the whole itinerary, even if the visitor backs away or leaves.
export function createPigeon() {
  let launch = null, close = false;
  return (time, width) => {
    if (width > RELEASE) close = false;
    if (width <= APPROACH && !close) {
      close = true;
      if (launch === null || time >= launch + DURATION + .5) launch = time + 2.4;
    }
    const age = launch === null ? -Infinity : time - launch;
    const airborne = age > 0 && age < DURATION;
    const crouch = age <= 0 ? smooth((age + .33) / .33) : 1 - smooth(age / .23);
    const touchdown = age > DURATION && age < DURATION + .48 ? Math.sin((age - DURATION) / .48 * Math.PI) ** 2 : 0;
    const low = .025 * crouch + .012 * touchdown;
    const tucked = smooth((age - .07) / .57) * (1 - smooth((age - DURATION + 1.05) / .78));
    const spread = smooth((age + .22) / .51) * (1 - smooth((age - DURATION + .06) / .49));
    const fly = airborne ? flight(age) : null;
    const u = fly ? fly.u : PERCH.u, v = fly ? fly.v : PERCH.v;
    const yaw = fly ? fly.yaw : heading;
    const posture = airborne ? smooth(age / .32) * smooth((DURATION - age) / .51) : 0;
    const pitch = mix(.17 - .11 * crouch, fly ? fly.pitch : .17, posture);
    const z = PERCH.top + REST + (fly ? fly.rise : 0) - low;
    const beat = Number.isFinite(age) ? .16 + .84 * Math.cos(age * TAU * 3.15 + .2) : 0;
    const toes = [-1, 1].map(side => {
      const along = -.010 + side * .009 - tucked * .071, across = side * .016;
      return [u + Math.cos(yaw) * along - Math.sin(yaw) * across, v + Math.sin(yaw) * along + Math.cos(yaw) * across, z - REST + low + tucked * .081];
    });
    return { u, v, z, yaw, pitch, bank: .34 * posture, spread, beat, tucked, toes,
      look: (1 - spread) * (.5 + .5 * Math.sin(time * 1.18)) };
  };
}

// Draw the pavement before the figures who stand on it. The handrail is a
// separate object, so it can pass in front of a figure when the visitor turns.
export function drawRefuge(ctx, at, path) {
  const {left, right, v} = PERCH;
  const sill = REFUGE.height;
  ctx.save();
  // A raised pedestrian refuge, between the traffic lanes and behind the crossing.
  // Its chamfered nose faces approaching traffic. The feet are bolted to the concrete.
  const {front, back} = REFUGE;
  const island = [[left + .10, front], [right - .10, front], [right + .89, v + .52], [right + .89, back - .22],
    [right + .67, back], [left - .07, back], [left - .24, back - .16], [left - .24, front + .30]];
  const surface = (points, ink) => {
    ctx.beginPath();
    if (path(points)) { ctx.fillStyle = ink; ctx.fill(); }
  };
  const base = island.map(([x, y]) => at(x, y, 0)), rim = island.map(([x, y]) => at(x, y, sill));
  const sides = island.map((_, i) => {
    const next = (i + 1) % island.length;
    return { depth: base[i][2] + base[next][2], points: [base[i], base[next], rim[next], rim[i]], i };
  });
  sides.sort((a, b) => b.depth - a.depth);
  for (const {points, i} of sides) surface(points, ['#ad976a', '#9e8e68', '#727b73', '#778279', '#7d897e', '#717d75', '#647269', '#978969'][i]);
  surface(rim, '#969e90');
  // A narrow yellow nose and two grooved, amber tactile panels at the crosswalk edge.
  const paving = (points, ink) => surface(points.map(([x, y]) => at(x, y, sill + .002)), ink);
  paving([[left + .10, front], [right - .10, front], [right - .018, front + .073], [left + .018, front + .073]], '#dbc071');
  for (const [l, r] of [[left + .03, (left + right) / 2 - .025], [(left + right) / 2 + .025, right - .03]]) {
    paving([[l,v+.19],[r,v+.19],[r,v+.43],[l,v+.43]], '#bc9d5b');
    for (let i = 1; i < 6; i++) {
      const x = mix(l, r, i / 6);
      paving([[x,v+.21],[x+.012,v+.21],[x+.012,v+.41],[x,v+.41]], '#9c8558');
    }
  }
  ctx.restore();
}

// Pipework in the same camera as the street, so a close crop shows just the part
// of the rail it actually intersects. Its upper surface is exactly PERCH.top.
export function drawPerch(ctx, at, scr, near, F, w, h) {
  const {left, right, v, top, tube} = PERCH, sill = REFUGE.height;
  ctx.save();
  function pipe(a, b, radius, shade, glint) {
    let p = at(...a), q = at(...b);
    if (p[2] <= near && q[2] <= near) return;
    const clipped = (s, e) => s.map((n, i) => n + (e[i] - n) * (near - s[2]) / (e[2] - s[2]));
    if (p[2] <= near) p = clipped(p, q);
    if (q[2] <= near) q = clipped(q, p);
    const [x, y] = scr(p), [xx, yy] = scr(q);
    const thick = Math.max(.15, 4 * radius * F / (p[2] + q[2]));
    if (Math.max(x, xx) < -thick || Math.min(x, xx) > w + thick || Math.max(y, yy) < -thick || Math.min(y, yy) > h + thick) return;
    ctx.strokeStyle = shade; ctx.lineWidth = thick;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(xx, yy); ctx.stroke();
    if (thick > 1.8) {
      const d = Math.hypot(xx - x, yy - y) || 1;
      let nx = -(yy - y) / d, ny = (xx - x) / d;
      if (nx * .48 + ny * .88 > 0) { nx = -nx; ny = -ny; }
      const dx = nx * thick * .23, dy = ny * thick * .23;
      ctx.lineWidth = thick * .23; ctx.strokeStyle = glint;
      ctx.beginPath(); ctx.moveTo(x + dx, y + dy); ctx.lineTo(xx + dx, yy + dy); ctx.stroke();
    }
  }
  ctx.lineCap = 'round';
  for (const u of [left, right]) {
    pipe([u, v - .21, sill + .03], [u, v + .21, sill + .03], .031, '#35413f', '#84918b');
    pipe([u, v, sill + .04], [u, v, top - tube], tube, '#586760', '#bac6ba');
  }
  for (let i = 1; i < 9; i++) {
    const u = mix(left, right, i / 9);
    pipe([u, v, .26], [u, v, top - tube], .010, '#63736d', '#adbcb5');
  }
  pipe([left, v, .26], [right, v, .26], .018, '#51605c', '#9caaa2');
  pipe([left, v, top - tube], [right, v, top - tube], tube, '#7d8980', '#e2e7d7');
  // Two short strips of reflective tape identify the rail from halfway up the street.
  for (const u of [left + .095, right - .18]) pipe([u, v, top - tube], [u + .075, v, top - tube], tube * 1.01, '#a19458', '#dfcf8c');
  ctx.restore();
}

// One bird, drawn in physical metres. Local x is forward, y is up and s is to
// the bird's left. The painter sorts its feathers, wings, body and feet in depth.
export function drawPigeon(ctx, pose, at, scr, near, F, w, h) {
  const centre = at(pose.u, pose.v, pose.z);
  if (centre[2] < near) return null;
  const scale = F / centre[2], radius = .32 * scale;
  const [cx, cy] = scr(centre);
  if (cx + radius < 0 || cx - radius > w || cy + radius < 0 || cy - radius > h || radius < .35) return null;
  const alpha = ctx.globalAlpha * smooth((radius - .35) / 1.4);
  const hi = smooth((radius - 4) / 16), parts = [];
  const yaw = pose.yaw, pitch = pose.pitch, bank = pose.bank;
  const cyaw = Math.cos(yaw), syaw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cb = Math.cos(bank), sb = Math.sin(bank);
  function world(x, y, s) {
    const up = y * cb - s * sb, left = y * sb + s * cb, fore = x * cp - up * sp;
    return [pose.u + cyaw * fore - syaw * left, pose.v + syaw * fore + cyaw * left, pose.z + x * sp + up * cp];
  }
  const local = (x, y, s) => at(...world(x, y, s));
  const screen = p => p[2] > near ? [...scr(p), p[2]] : null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  function bound(x, y, r = 0) {
    minX = Math.min(minX, x - r); minY = Math.min(minY, y - r); maxX = Math.max(maxX, x + r); maxY = Math.max(maxY, y + r);
  }
  function plate(vertices, ink, strength = 1) {
    const points = vertices.map(p => screen(local(...p))); if (points.some(p => !p)) return;
    const z = points.reduce((d, p) => d + p[2], 0) / points.length;
    for (const p of points) bound(p[0], p[1]);
    parts.push([z, () => {
      ctx.globalAlpha = alpha * strength; ctx.fillStyle = ink;
      ctx.beginPath(); points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill();
    }]);
  }
  function stroke(points, width, ink, strength = 1) {
    const s = points.map(screen); if (s.some(p => !p)) return;
    const z = s.reduce((d, p) => d + p[2], 0) / s.length;
    parts.push([z, () => {
      ctx.globalAlpha = alpha * strength; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(.26, width * F / z);
      ctx.beginPath(); s.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
    }]);
  }
  function oval(pos, radii, palette) {
    const c = screen(local(...pos)); if (!c) return;
    let xx = 0, xy = 0, yy = 0;
    for (let i = 0; i < 3; i++) {
      const e = [...pos]; e[i] += radii[i];
      const q = screen(local(...e)); if (!q) return;
      const x = q[0] - c[0], y = q[1] - c[1]; xx += x*x; xy += x*y; yy += y*y;
    }
    const mid = (xx + yy)/2, dif = Math.hypot((xx - yy)/2, xy), a = Math.sqrt(mid + dif);
    if (a < .28) return;
    const b = Math.sqrt(Math.max(.048, mid - dif)), angle = .5 * Math.atan2(2 * xy, xx - yy);
    bound(c[0], c[1], a);
    parts.push([c[2], () => {
      ctx.globalAlpha = alpha; ctx.save(); ctx.translate(c[0], c[1]); ctx.rotate(angle); ctx.scale(a, b);
      if (a < 2 || palette.length === 1) ctx.fillStyle = palette[0];
      else {
        const g = ctx.createRadialGradient(-.27,-.36,.04,0,0,1);
        g.addColorStop(0, palette[0]); g.addColorStop(.53, palette[1]); g.addColorStop(1, palette[2]); ctx.fillStyle = g;
      }
      ctx.beginPath(); ctx.arc(0,0,1,0,TAU); ctx.fill(); ctx.restore();
    }]);
  }
  const spread = pose.spread, neck = .007 * pose.look, head = .097 + neck;
  oval([-.018,.004,0],[.092,.052,.046],['#b3bbc1','#84919f','#525e70']);
  oval([.042,.002,0],[.063,.057,.049],['#acb3bd','#85919b','#576372']);
  oval([.069,.044,0],[.042,.048,.037],['#829aa1','#526f79','#405761']);
  oval([head,.074 + neck*.3,0],[.035,.034,.029],['#929faa','#6d7d8c','#435362']);
  for (const s of [-1,1]) {
    plate([[.052,.050,s*.028],[.070,.064,s*.032],[.092,.061,s*.028],[.098,.051,s*.027],
      [.084,.035,s*.038],[.063,.026,s*.036],[.052,.032,s*.034]], '#638782');
    if (hi > .01) {
      plate([[.045,.033,s*.033],[.069,.041,s*.039],[.083,.046,s*.036],[.070,.029,s*.038],[.052,.023,s*.033]], '#796c84', hi);
      oval([head+.012,.080,s*.025],[.007,.007,.0045],['#d98e3d']);
      oval([head+.013,.080,s*.028],[.0035,.004,.0023],['#201e22']);
    }
    plate([[head+.020,.068,s*.011],[head+.027,.075,s*.010],[.162+neck,.059,0],[head+.025,.061,s*.007]],'#4c5057');
    if (hi > .01) oval([head+.027,.071,s*.008],[.009,.0065,.005],['#dedad1','#c2c1ba','#818587']);
  }
  for (let k=-3;k<=3;k++) {
    const s=k*(.008+.003*spread), end=-.171+.002*Math.abs(k);
    plate([[-.05,-.003,s*.38-.006],[end+.014,-.009,s-.008],[end,-.010,s-.003],[end+.004,-.009,s+.007],[-.045,-.003,s*.4+.008]],k%2?'#757e8e':'#87909f');
    plate([[end+.028,-.008,s-.007],[end+.009,-.009,s-.006],[end+.006,-.009,s+.006],[end+.025,-.008,s+.007]],'#454e5b');
  }
  for (const side of [-1,1]) {
    const P = (x,u) => {
      const span = .027 + .262*u, sweep = pose.beat + .20*Math.sin(Math.PI*u) - .17*u*u;
      // A folded wing lies broad and flat against the flank, with its primaries trailing the tail.
      const folded = [.053-.191*u+x*.45, .013-.029*u+x*(.9-.4*u)+.018*Math.sin(Math.PI*u), side*(.042+.010*Math.sin(Math.PI*u)-.018*u-x*.09)];
      return [mix(folded[0],x,spread),mix(folded[1],.017+span*Math.sin(sweep),spread),mix(folded[2],side*span*Math.cos(sweep),spread)];
    };
    plate([P(.036,0),P(.059,.26),P(.041,.51),P(-.022,.69),P(-.085,.46),P(-.083,.20),P(-.049,0)],'#919ca9');
    for (let i=0;i<7;i++) {
      const f=i/6, a=.21+.34*f, b=.48+.52*f, tip=-.096+.050*f;
      plate([P(.039-.018*f,a),P(.004,(a+b)*.5+.035),P(tip+.014,b+.008),P(tip,b),P(tip+.005,b-.05),P(-.019,(a+b)*.5-.032)],
        ['#586274','#697587','#525e6f'][i%3]);
    }
    for (const u of [.28,.44]) stroke([local(...P(.033,u-.075)),local(...P(-.005,u)),local(...P(-.047,u+.065))],.0072,'#424c5c');
    const foot=pose.toes[(side+1)/2], knee=local(-.008,-.041,side*.022), ankle=at(...foot);
    stroke([knee, at(foot[0]-.009*cyaw,foot[1]-.009*syaw,foot[2]+.020),ankle],.006,'#a06e69');
    if (hi > .01) for (const [forward,left] of [[.023,.006],[.022,-.005],[-.012,.001]]) {
      const grip=1-pose.tucked, x=foot[0]+cyaw*forward-syaw*left, y=foot[1]+syaw*forward+cyaw*left;
      stroke([ankle,at(x,y,foot[2]-.002),at(x+.004*cyaw,y+.004*syaw,foot[2]-.007*grip)],.0032,'#b48273',hi);
    }
  }
  ctx.save();ctx.lineCap=ctx.lineJoin='round';
  parts.sort((a,b)=>b[0]-a[0]); for(const [,draw] of parts) draw();
  ctx.restore();
  return Number.isFinite(minX) ? [minX,minY,maxX,maxY] : null;
}
