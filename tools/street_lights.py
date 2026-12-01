# Turn the Census Bureau's TIGER/Line roads of the New York area into the street-light textures of
# the night view (scale/night-lights.js): what glows from orbit at night is mostly the streets' lamps.
#
# Source: US Census Bureau, TIGER/Line Shapefiles 2023, All Roads by county (public domain),
# https://www2.census.gov/geo/tiger/TIGER2023/ROADS/ , for the counties within about 70 km of Times
# Square (COUNTIES below). Each road carries its MAF/TIGER feature class (MTFCC), which sets its
# weight: primary roads (expressways) 1, secondary roads (arterials) .72, ramps .8, local streets
# .42, private roads and parking-lot roads .3, alleys .25; walkways, stairs, bike and bridle paths
# and trails are left out (most of a park is dark from orbit), and so are tunnels. Fetched once by a CI job (since removed):
#   pip install numpy opencv-python-headless pillow pyshp
#   for c in $COUNTIES; do curl -fsSLO https://www2.census.gov/geo/tiger/TIGER2023/ROADS/tl_2023_${c}_roads.zip; done
#   python tools/street_lights.py
# Output (data/street-lights/), all square and a power of two so the GPU can mipmap them, rows from
# north to south, centered on Times Square (metres east and north, as the chart):
#   ny-streets-16m.webp   2048 px, 16 m a pixel (32.8 km): each road's share of the pixel times its
#                         class weight (drawn 16 m wide, arterials 24 m, expressways 32 m).
#   ny-streets-64m.webp   2048 px, 64 m a pixel (131 km): the same, averaged, times MID_GAIN.
#   ny-land-500m.webp     1024 px, 512 m a pixel (524 km), lossless: red is land (Census 2023 states,
#                         1:500,000); green is where these roads are known (3 km inside their edge).
#   street-lights.json    extents, counts.
import json, math, re, sys
from pathlib import Path
import cv2, numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
M_LON = 111320 * math.cos(math.radians(40.758))
MID_GAIN = 2
out = {}


def metres(lon, lat):
    return (lon + 73.9855) * M_LON, (lat - 40.758) * 111200


# New York: the five boroughs, Nassau, Westchester, Rockland, Suffolk, Putnam, Orange, Dutchess.
# New Jersey: Bergen, Essex, Hudson, Hunterdon, Mercer, Middlesex, Monmouth, Morris, Ocean, Passaic,
# Somerset, Sussex, Union. Connecticut's
# Western and Greater Bridgeport planning regions (the 2023 files' county equivalents).
COUNTIES = ('36005 36047 36061 36081 36085 36059 36119 36087 36103 36079 36071 36027 '
            '34003 34013 34017 34019 34021 34023 34025 34027 34029 34031 34035 34037 34039 09190 09120').split()
CLASS = {'S1100': (2, 1.0), 'S1200': (1, .72), 'S1630': (1, .8), 'S1400': (0, .42), 'S1640': (0, .42),
         'S1740': (0, .3), 'S1780': (0, .3), 'S1730': (0, .25)}


# The river tunnels' portals (Lincoln, Holland, Queens-Midtown, Brooklyn-Battery), roughly, for the parts
# of their routes that TIGER names by route number or not at all: an expressway's or arterial's points
# within 400 m of the line between them, where the road runs along it.
TUNNELS = [((-74.0216, 40.7637), (-73.9965, 40.7606)), ((-74.0371, 40.7272), (-74.0075, 40.7259)),
           ((-73.9750, 40.7466), (-73.9520, 40.7428)), ((-74.0145, 40.7036), (-74.0000, 40.6800))]
def in_tunnel(pts):
    """For each step between two points: True where both ends are within 400 m of a tunnel's line and
    the step runs within 45 degrees of it (the riverside drives that cross a tunnel stay)."""
    e, n = metres(pts[:, 0], pts[:, 1]); p = np.stack([e, n], 1); out = np.zeros(len(p) - 1, bool)
    for a, b in TUNNELS:
        a, b = np.array(metres(*a)), np.array(metres(*b)); ab = b - a
        t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
        near = np.hypot(*(p - (a + t[:, None] * ab)).T) < 400
        d = np.diff(p, axis=0); c = np.abs(d @ ab) / (np.hypot(*d.T) * np.hypot(*ab) + 1e-9)
        out |= near[:-1] & near[1:] & (c > math.cos(math.radians(45)))
    return out


def read_tiger():
    import shapefile
    lines = {}
    count, skipped, box = 0, 0, [999, -999, 999, -999]
    tunnels, primaries = set(), set()
    for c in COUNTIES:
        name = f'tl_2023_{c}_roads.zip'
        if not Path(name).exists():
            print('missing', name); continue
        r = shapefile.Reader(name)
        names = [f[0] for f in r.fields[1:]]
        field, named = names.index('MTFCC'), names.index('FULLNAME')
        for sr in r.iterShapeRecords():
            k = CLASS.get(sr.record[field])
            if not k: skipped += 1; continue
            # Tunnels are dark from above.
            name = sr.record[named] or ''
            pts = np.array(sr.shape.points, float)
            if re.search(r'\bTunl\b|Tunnel \(', name): tunnels.add(name); continue
            if c == '36061' and k[0] == 2: primaries.add(name)
            parts = list(sr.shape.parts) + [len(pts)]
            runs = [pts[a:b] for a, b in zip(parts[:-1], parts[1:])]
            if k[0] >= 1:
                # Expressways and arterials near a tunnel keep only their runs of points outside it.
                cut = []
                for p in runs:
                    under = in_tunnel(p) if len(p) > 1 else np.zeros(0, bool)
                    if not under.any(): cut.append(p); continue
                    tunnels.add(name or '(unnamed)')
                    start = 0
                    for i in np.flatnonzero(under):
                        if i > start: cut.append(p[start:i + 1])
                        start = i + 1
                    if start < len(p) - 1: cut.append(p[start:])
                runs = cut
            for p in runs:
                box = [min(box[0], p[:, 0].min()), max(box[1], p[:, 0].max()), min(box[2], p[:, 1].min()), max(box[3], p[:, 1].max())]
                e, n = metres(p[:, 0], p[:, 1])
                lines.setdefault(k, []).append(np.stack([e, n], 1))
                count += 1
    out['polylines'] = count; out['skipped_features'] = skipped; out['lon_lat_box'] = box
    out['tunnels_left_out'] = sorted(tunnels); out['manhattan_primary_names'] = sorted(primaries)
    out['per_class'] = {f'{k[0]}:{k[1]}': len(v) for k, v in lines.items()}
    return lines


def render(lines, half, metres_px, widths):
    size = round(2 * half / metres_px)
    value = np.zeros((size, size), np.float32)
    for (c, weight), polys in sorted(lines.items()):
        layer = np.zeros((size, size), np.uint8)
        pts = []
        for p in polys:
            x = (p[:, 0] + half) / metres_px; y = (half - p[:, 1]) / metres_px
            if x.max() < -2 or x.min() > size + 2 or y.max() < -2 or y.min() > size + 2: continue
            pts.append(np.int32(np.round(np.stack([x, y], 1) * 16)))
        cv2.polylines(layer, pts, False, 255, widths[c], cv2.LINE_AA, 4)
        value = np.maximum(value, layer.astype(np.float32) / 255 * weight)
    return value


def down(v, k):
    s = v.shape[0] // k
    return v[:s * k, :s * k].reshape(s, k, s, k).mean(axis=(1, 3))


def save(arr, name):
    img = Image.fromarray(np.uint8(np.clip(np.round(arr * 255), 0, 255)))
    lossy, lossless = f'{name}.webp', f'{name}-lossless.webp'
    img.save(lossy, quality=90, method=6); img.save(lossless, lossless=True, quality=100, method=6)
    out[name] = {'size': img.size, 'lossy_bytes': Path(lossy).stat().st_size, 'lossless_bytes': Path(lossless).stat().st_size}


def land():
    s = json.loads((ROOT / 'scale/boundaries.js').read_text(encoding='utf8').split('export const BOUNDARIES = ')[1].strip().rstrip(';'))
    half, mpp, size = 262144, 512, 1024  # 524 km
    sup = 4
    mask = np.zeros((size * sup, size * sup), np.uint8)
    for st in s['states']:
        rings = []
        for ring in st['rings']:
            pts = np.cumsum(np.array(ring).reshape(-1, 2), axis=0) * s['unit']
            rings.append(np.int32(np.stack([(pts[:, 0] + half) / mpp * sup, (half - pts[:, 1]) / mpp * sup], 1)))
        cv2.fillPoly(mask, rings, 255)
    return down(mask.astype(np.float32) / 255, sup)


def main():
    lines = read_tiger()
    # 16 m: drawn at 8 m a pixel and averaged; streets 16 m wide, arterials 24 m, expressways 32 m.
    inner = down(render(lines, 16384, 8, (2, 3, 4)), 2)
    save(inner, 'ny-streets-16m')
    # 64 m: drawn at 16 m and averaged four by four.
    mid = down(render(lines, 65536, 16, (1, 2, 2)), 4) * MID_GAIN
    out['mid_clipped_share'] = float((mid > 1).mean())
    out['mid_p999'] = float(np.percentile(mid, 99.9))
    save(mid, 'ny-streets-64m')
    # Where the roads are known: any road within 5 km, closed over, then 3 km in from that edge.
    full = down(mid, 8)                               # 512 m a pixel, the middle 256 of the land map's 1024
    known = np.zeros((1024, 1024), np.uint8)
    known[384:640, 384:640] = np.uint8(full > 0) * 255
    known = cv2.dilate(known, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (21, 21)))
    known = cv2.erode(known, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (33, 33)))
    known = cv2.GaussianBlur(known.astype(np.float32) / 255, (0, 0), 3)
    rgb = np.dstack([land(), known, np.zeros_like(known)])
    Image.fromarray(np.uint8(np.clip(np.round(rgb * 255), 0, 255))).save('ny-land-500m.webp', lossless=True, quality=100, method=6)
    out['land_bytes'] = Path('ny-land-500m.webp').stat().st_size
    out['boxes'] = {'ny-streets-16m': 16384, 'ny-streets-64m': 65536, 'ny-land-500m': 262144, 'mid_gain': MID_GAIN}
    json.dump(out, open('street-lights.json', 'w'), indent=1, default=str)
    print(json.dumps(out, indent=1, default=str))


if __name__ == '__main__':
    main()
