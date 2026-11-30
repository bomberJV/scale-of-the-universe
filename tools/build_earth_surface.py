"""Prepare the globe's map from a local NASA WorldWind Blue Marble JPEG."""

import argparse
from pathlib import Path

import numpy as np
from PIL import Image


def noise(x, y, nx, ny, seed):
    grid = np.random.default_rng(seed).random((ny, nx))
    x, y = x * nx, y * ny
    ix, iy = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - ix, y - iy
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    top = grid[iy % ny, ix % nx] * (1 - fx) + grid[iy % ny, (ix + 1) % nx] * fx
    bottom = grid[(iy + 1) % ny, ix % nx] * (1 - fx) + grid[(iy + 1) % ny, (ix + 1) % nx] * fx
    return top * (1 - fy) + bottom * fy


def make_surface(source, destination):
    width, height = 1536, 768
    image = Image.open(source).convert("RGB").resize((width, height), Image.Resampling.LANCZOS)
    rgb = np.asarray(image, dtype=float)
    y, x = np.mgrid[0:height, 0:width]
    lon, lat = x * 360 / width - 180, 90 - y * 180 / height
    u, v = x / width, y / height
    # Illustrative weather. Twist midlatitude fronts about fixed centres before sampling
    # the same noise field, so their streaks wrap continuously around each hemisphere.
    for centre_lon, centre_lat, radius, twist in [
        (-43, 41, 13, 1.9), (-153, 38, 17, 1.8), (154, 49, 15, 2.1),
        (26, -49, 16, -1.9), (-109, -46, 17, -1.9), (88, -39, 14, -1.8),
    ]:
        cosine = np.cos(np.radians(centre_lat))
        dx = ((lon - centre_lon + 180) % 360 - 180) * cosine
        dy = lat - centre_lat
        angle = twist * np.exp(-(dx * dx + dy * dy) / (radius * radius))
        u += (np.cos(angle) * dx - np.sin(angle) * dy - dx) / (360 * cosine)
        v -= (np.sin(angle) * dx + np.cos(angle) * dy - dy) / 180

    bend = noise(u, v, 18, 9, 7)
    veil = .43 * noise(u, v + .05 * (bend - .5), 32, 33, 11)
    veil += .29 * noise(u, v + .022 * (bend - .5), 74, 77, 12)
    veil += .18 * noise(u, v, 180, 165, 13) + .10 * noise(u, v, 430, 330, 14)
    # The storm tracks and the tropical convergence band carry more cloud than the subtropics.
    storm_track = np.exp(-((np.abs(lat) - 46) / 17) ** 2)
    tropics = np.exp(-((lat - 6 - 5 * np.sin(np.radians(lon * 2))) / 11) ** 2)
    opacity = np.clip((veil - .51 + .040 * storm_track + .020 * tropics) * 3.0, 0, .80)
    opacity *= .42 + .50 * storm_track + .30 * tropics
    cloud = np.array([232, 238, 240])
    out = rgb * (1 - opacity[..., None]) + cloud * opacity[..., None]
    Image.fromarray(np.clip(out, 0, 255).astype("uint8")).save(destination, quality=83, method=6)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="BMNG_world.topo.bathy.200405.3.2048x1024.jpg from NASAWorldWind/WebWorldWind")
    parser.add_argument("destination", type=Path, nargs="?", default=Path(__file__).resolve().parents[1] / "scale/earth-surface.webp")
    args = parser.parse_args()
    make_surface(args.source, args.destination)
