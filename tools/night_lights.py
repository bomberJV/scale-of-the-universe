# Turn NASA's Black Marble 2016 grayscale night-lights maps into the explorer's textures.
# Source: NASA Earth Observatory, Earth at Night (Black Marble) 2016 grayscale maps (public domain),
# equirectangular: https://visibleearth.nasa.gov/images/144897/earth-at-night-black-marble-2016-grayscale-maps
# Fetched (once, by a CI job since removed; the output is committed in data/night-lights/) with
#   base=https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144897
#   curl -fsSL -O $base/BlackMarble_2016_3km_gray.jpg; curl -fsSL -O $base/BlackMarble_2016_B1_geo_gray.tif
#   pip install pillow numpy tifffile imagecodecs; python tools/night_lights.py
# then the .webp files and night-lights.json moved into data/night-lights/.
import sys, json, numpy as np, tifffile
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
out = {}
g = np.asarray(Image.open('BlackMarble_2016_3km_gray.jpg').convert('L'))
out['global_shape'] = g.shape
for wdt in (4096, 8192):
    im = Image.fromarray(g).resize((wdt, wdt // 2), Image.LANCZOS)
    im.save(f'earth-lights-{wdt}.webp', quality=82, method=6)
t = tifffile.TiffFile('BlackMarble_2016_B1_geo_gray.tif')
tags = {k: str(v.value)[:300] for k, v in t.pages[0].tags.items() if k in (33550, 33922, 34735, 256, 257)}
out['b1_tags'] = tags
b = t.pages[0].asarray()
if b.ndim == 3: b = b[..., 0]
out['b1_shape'] = b.shape
# Tie point and pixel scale give the extent.
scale = t.pages[0].tags[33550].value; tie = t.pages[0].tags[33922].value
lon0, lat0, dx, dy = tie[3], tie[4], scale[0], scale[1]
out['b1_extent'] = [lon0, lat0, lon0 + dx * b.shape[1], lat0 - dy * b.shape[0]]
def crop(lonA, lonB, latA, latB, step, name):
    x0, x1 = int(round((lonA - lon0) / dx)), int(round((lonB - lon0) / dx))
    y0, y1 = int(round((lat0 - latB) / dy)), int(round((lat0 - latA) / dy))
    c = b[y0:y1, x0:x1]
    im = Image.fromarray(c)
    if step > 1: im = im.resize((c.shape[1] // step, c.shape[0] // step), Image.LANCZOS)
    im.save(name, quality=85, method=6)
    out[name] = [lonA, lonB, latA, latB, im.size]
crop(-80, -68, 37, 45, 1, 'ny-lights-500m.webp')
crop(-82, -66, 35, 47, 2, 'ny-lights-1km.webp')
json.dump(out, open('night-lights.json', 'w'), indent=1, default=str)
print(json.dumps(out, indent=1, default=str))
