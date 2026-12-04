// Orthographic map coordinates are meters east and north of Times Square. The street
// camera projects this same ground plane during the transition to the regional map.
export { BOROUGH_ROUTES } from './borough-roads.js';
const WEST = -26000, NORTH = 20000, WIDTH = 52000, HEIGHT = 51000;
// The map's extent and, once loaded, the map itself: its alpha is the land (night-lights.js keeps
// the city's lights off the rivers with it).
export const BOROUGH_MAP_EXTENT = { WEST, NORTH, WIDTH, HEIGHT };
export const boroughMapImage = () => map;
let map = null, started = false;
let retryAfter = 0;
let projection = null, previousKey = '';

export function prepareBoroughMap(redraw) {
  if (started || typeof Image === 'undefined' || Date.now() < retryAfter) return;
  started = true;
  const image = new Image();
  // Maps may be redirected to a CDN; their pixels are also read by night lights.
  image.crossOrigin = 'anonymous';
  image.onload = () => { map = image; redraw(); };
  image.onerror = () => { started = false; retryAfter = Date.now() + 30000; };
  image.src = new URL('./borough-map.webp', import.meta.url).href;
}

// Divide only where perspective bends the fourth corner away from the affine fit.
// At regional scale the entire map is a single image draw. Near the horizon, cull
// outside patches in camera space before dividing, including those behind the eye.
export function drawBoroughMap(ctx, view, scr, near, focal, w, h, opacity) {
  if (!map || opacity < .005) return;
  const point = (u, v) => view(WEST + u * WIDTH, NORTH - v * HEIGHT, 0);
  const mx = w / 2 + 3, my = h / 2 + 3;
  // Composite the translucent shore once. Repeated traffic frames share this
  // projected image while the camera, pixel density and viewport stay still.
  const screen = ctx, transform = screen.getTransform(), density = Math.hypot(transform.a,transform.b);
  const key = [w,h,density,focal,near,...point(0,0),...point(1,0),...point(0,1)].join(',');
  function present() {
    screen.save(); screen.globalAlpha = opacity;
    screen.drawImage(projection,0,0,w,h); screen.restore();
  }
  if (previousKey === key) { present(); return; }
  projection ??= document.createElement('canvas');
  const pw = Math.max(1, Math.round(w*density)), ph = Math.max(1, Math.round(h*density));
  if (projection.width !== pw || projection.height !== ph) { projection.width=pw; projection.height=ph; }
  ctx = projection.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(pw/w,0,0,ph/h,0,0); ctx.clearRect(0,0,w,h);
  ctx.globalCompositeOperation = 'copy';
  function patch(u, v, du, dv, depth) {
    const corners = [point(u,v), point(u+du,v), point(u,v+dv), point(u+du,v+dv)];
    if (corners.every(p => p[2] < near) ||
        corners.every(p => p[0]*focal < -mx*p[2]) || corners.every(p => p[0]*focal > mx*p[2]) ||
        corners.every(p => p[1]*focal < -my*p[2]) || corners.every(p => p[1]*focal > my*p[2])) return;
    const front = corners.every(p => p[2] > near);
    const projected = front && corners.map(scr);
    if (front) {
      const [a,b,c,d] = projected;
      const error = Math.hypot(b[0]+c[0]-a[0]-d[0], b[1]+c[1]-a[1]-d[1]);
      if (error < 5 || depth === 7) {
        const sx = u*map.width, sy = v*map.height, sw = du*map.width, sh = dv*map.height;
        if (depth === 0 && error < .02) {
          ctx.save();
          ctx.transform((b[0]-a[0])/sw, (b[1]-a[1])/sw, (c[0]-a[0])/sh, (c[1]-a[1])/sh, a[0], a[1]);
          ctx.drawImage(map,0,0);
          ctx.restore();
        } else {
          // Both triangles meet at the exact projected corners. Expand the clipping
          // edge by a screen pixel to cover antialiasing on the shared diagonal.
          const triangle = (tri, x, y, dx, dy, ex, ey) => {
            const cx=(tri[0][0]+tri[1][0]+tri[2][0])/3, cy=(tri[0][1]+tri[1][1]+tri[2][1])/3;
            ctx.save(); ctx.beginPath();
            for(let i=0;i<3;i++){
              const vx=tri[i][0]-cx, vy=tri[i][1]-cy, factor=1+1.7/Math.max(1,Math.hypot(vx,vy));
              if(i) ctx.lineTo(cx+vx*factor,cy+vy*factor); else ctx.moveTo(cx+vx*factor,cy+vy*factor);
            }
            ctx.clip(); ctx.transform(dx/sw,dy/sw,ex/sh,ey/sh,x,y);
            const bleedX = Math.min(sw/4, 3*sw/Math.max(1,Math.hypot(dx,dy)));
            const bleedY = Math.min(sh/4, 3*sh/Math.max(1,Math.hypot(ex,ey)));
            ctx.drawImage(map,sx-bleedX,sy-bleedY,sw+2*bleedX,sh+2*bleedY,-bleedX,-bleedY,sw+2*bleedX,sh+2*bleedY);
            ctx.restore();
          };
          triangle([a,b,c],a[0],a[1],b[0]-a[0],b[1]-a[1],c[0]-a[0],c[1]-a[1]);
          triangle([d,c,b],c[0]+b[0]-d[0],c[1]+b[1]-d[1],d[0]-c[0],d[1]-c[1],d[0]-b[0],d[1]-b[1]);
        }
        return;
      }
    } else if (depth === 7) return;
    const halfU = du/2, halfV = dv/2;
    patch(u,v,halfU,halfV,depth+1); patch(u+halfU,v,halfU,halfV,depth+1);
    patch(u,v+halfV,halfU,halfV,depth+1); patch(u+halfU,v+halfV,halfU,halfV,depth+1);
  }
  ctx.save(); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = true;
  patch(0,0,1,1,0);
  ctx.restore(); previousKey = key;
  present();
}
