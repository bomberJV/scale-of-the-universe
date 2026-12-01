# Turn the TIGER/Line road graph of the New York area into the street-light textures of the night
# view (scale/night-lights.js): what glows from orbit at night is mostly the streets' lamps.
#
# Source: the US Census Bureau's TIGER/Line roads as published by the 9th DIMACS Implementation
# Challenge (the same graph as tools/build_borough_map.py): USA-road-d.NY.co (junctions, millionths of
# a degree), USA-road-d.NY.gr (arc lengths) and USA-road-t.NY.gr (arc travel times). DIMACS gave every
# TIGER feature class its own speed, so the length over the travel time sorts the arcs into classes:
# local streets, the arterials, and the expressways. Fetched once by a CI job (since removed):
#   base=http://www.diag.uniroma1.it/challenge9/data
#   curl -fsSLO $base/USA-road-d/USA-road-d.NY.co.gz; curl -fsSLO $base/USA-road-d/USA-road-d.NY.gr.gz
#   curl -fsSLO $base/USA-road-t/USA-road-t.NY.gr.gz; gunzip *.gz
#   pip install numpy opencv-python-headless pillow; python tools/street_lights.py
# Output (data/street-lights/), all square and a power of two so the GPU can mipmap them, rows from
# north to south, centered on Times Square (metres east and north, as the chart):
#   ny-streets-16m.webp   2048 px, 16 m a pixel (32.8 km): each street's share of the pixel times its
#                         class weight (local .42, arterial .72, expressway 1).
#   ny-streets-64m.webp   2048 px, 64 m a pixel (131 km): the same, averaged, times MID_GAIN.
#   ny-land-500m.webp     1024 px, 500 m a pixel (524 km): land (Census 2023 states, 1:500,000).
#   street-lights.json    extents, class speeds, counts.
import json, math, sys
from pathlib import Path
import cv2, numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
M_LON = 111320 * math.cos(math.radians(40.758))
WEIGHTS = (.42, .72, 1.0)
MID_GAIN = 2
out = {}


def metres(lon, lat):
    return (lon + 73.9855) * M_LON, (lat - 40.758) * 111200


def read_graph():
    ids, xs, ys = [], [], []
    for row in open('USA-road-d.NY.co', encoding='ascii'):
        if row.startswith('v '):
            _, k, lon, lat = row.split(); ids.append(int(k)); xs.append(int(lon) / 1e6); ys.append(int(lat) / 1e6)
    n = max(ids) + 1
    e = np.zeros(n); no = np.zeros(n)
    ex, ny = metres(np.array(xs), np.array(ys)); e[ids] = ex; no[ids] = ny
    out['nodes'] = len(ids); out['lon_lat_box'] = [min(xs), max(xs), min(ys), max(ys)]
    out['metre_box'] = [float(ex.min()), float(ex.max()), float(ny.min()), float(ny.max())]

    def arcs(name):
        d = {}
        for row in open(name, encoding='ascii'):
            if row.startswith('a '):
                _, a, b, w = row.split(); a, b = int(a), int(b)
                if a < b: d[(a, b)] = int(w)
        return d
    dist, time = arcs('USA-road-d.NY.gr'), arcs('USA-road-t.NY.gr')
    keys = [k for k in dist if k in time and time[k] > 0]
    A = np.array([k[0] for k in keys]); B = np.array([k[1] for k in keys])
    D = np.array([dist[k] for k in keys], float); T = np.array([time[k] for k in keys], float)
    return e, no, A, B, D, T


def classify(D, T):
    speed = np.round(D / T, 2)
    values, inverse = np.unique(speed, return_inverse=True)
    length = np.bincount(inverse, weights=D)
    order = np.argsort(-length)
    out['speed_clusters'] = [[float(values[i]), float(length[i] / length.sum())] for i in order[:16]]
    local = values[order[0]]
    ratio = speed / local
    cls = np.where(ratio < 1.3, 0, np.where(ratio < 2.0, 1, 2))
    out['class_share_of_length'] = [float(D[cls == c].sum() / D.sum()) for c in range(3)]
    out['local_speed'] = float(local)
    return cls


def render(e, n, A, B, cls, half, metres_px, widths):
    size = round(2 * half / metres_px)
    px = lambda x: np.int32(np.round((x + half) / metres_px * 16))
    py = lambda y: np.int32(np.round((half - y) / metres_px * 16))
    X, Y = px(e), py(n)
    value = np.zeros((size, size), np.float32)
    for c in range(3):
        layer = np.zeros((size, size), np.uint8)
        sel = np.nonzero(cls == c)[0]
        for k in sel:
            a, b = A[k], B[k]
            cv2.line(layer, (int(X[a]), int(Y[a])), (int(X[b]), int(Y[b])), 255, widths[c], cv2.LINE_AA, 4)
        value = np.maximum(value, layer.astype(np.float32) / 255 * WEIGHTS[c])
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
    half, mpp, size = 262144, 512, 1024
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
    e, n, A, B, D, T = read_graph()
    cls = classify(D, T)
    out['arcs'] = int(len(A))
    # 16 m: drawn at 8 m a pixel and averaged; streets 16 m wide, arterials 24 m, expressways 32 m.
    inner = down(render(e, n, A, B, cls, 16384, 8, (2, 3, 4)), 2)
    save(inner, 'ny-streets-16m')
    # 64 m: drawn at 16 m and averaged four by four.
    mid = down(render(e, n, A, B, cls, 65536, 16, (1, 2, 2)), 4) * MID_GAIN
    out['mid_clipped_share'] = float((mid > 1).mean())
    out['mid_p999'] = float(np.percentile(mid, 99.9))
    save(mid, 'ny-streets-64m')
    save(land(), 'ny-land-500m')
    out['boxes'] = {'ny-streets-16m': 16384, 'ny-streets-64m': 65536, 'ny-land-500m': 262144, 'mid_gain': MID_GAIN, 'weights': WEIGHTS}
    json.dump(out, open('street-lights.json', 'w'), indent=1, default=str)
    print(json.dumps(out, indent=1, default=str))


if __name__ == '__main__':
    main()
