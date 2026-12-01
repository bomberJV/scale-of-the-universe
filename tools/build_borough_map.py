"""Build the NYC street atlas from DIMACS TIGER/Line nodes/arcs and 2020 NYC Planning NTAs.

Pass the USA-road-d.NY.co and .gr files, NYC's shoreline-clipped 2020 NTA GeoJSON,
and an output WebP. Requires numpy, opencv-python and Pillow. The road network is
historical and is used for city-scale cartography, not routing or current counts.
"""
import argparse
import json
import math
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

WEST, NORTH, SPAN, HEIGHT = -26000, 20000, 52000, 51000
SCALE = 1 / 18
NX, NY = round(SPAN * SCALE), round(HEIGHT * SCALE)
M_LON = 111320 * math.cos(math.radians(40.758))


def meters(lon, lat):
    return (lon + 73.9855) * M_LON, (lat - 40.758) * 111200


def pixel(e, n):
    return round((e - WEST) * SCALE), round((NORTH - n) * SCALE)


def draw_map(coordinates, arcs, features, routes, output):
    road = np.zeros((NY, NX), np.uint8)
    junctions = np.zeros_like(road)
    nodes = {}
    for coordinates_path in coordinates:
        with open(coordinates_path, encoding="ascii") as stream:
            for row in stream:
                if not row.startswith("v "):
                    continue
                _, key, lon, lat = row.split()
                p = pixel(*meters(int(lon) / 1e6, int(lat) / 1e6))
                if 0 <= p[0] < NX and 0 <= p[1] < NY:
                    nodes[int(key)] = p
                    junctions[p[1], p[0]] = 255
    count = 0
    with open(arcs, encoding="ascii") as stream:
        for row in stream:
            if not row.startswith("a "):
                continue
            _, left, right, _ = row.split()
            a, b = int(left), int(right)
            if a >= b or a not in nodes or b not in nodes:
                continue
            cv2.line(road, nodes[a], nodes[b], 255, 1, cv2.LINE_AA)
            count += 1

    district = np.zeros_like(road)
    borough = np.zeros_like(road)
    land = np.zeros_like(road)
    shoreline = np.zeros_like(road)
    ids = {"Manhattan": 1, "Brooklyn": 2, "Queens": 3, "Bronx": 4, "Staten Island": 5}
    for feature in features:
        prop = feature["properties"]
        geo = feature["geometry"]
        polygons = geo["coordinates"] if geo["type"] == "MultiPolygon" else [geo["coordinates"]]
        for polygon in polygons:
            contours = [np.int32([pixel(*meters(*p[:2])) for p in ring]) for ring in polygon]
            cv2.fillPoly(land, contours, 255)
            cv2.fillPoly(borough, contours, ids[prop["boroname"]])
            cv2.fillPoly(district, contours, int(prop["ntatype"]))
    contours = cv2.findContours(land, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)[0]
    cv2.drawContours(shoreline, contours, -1, 225, 1, cv2.LINE_AA)
    # Local density of actual road junctions distinguishes the tight Manhattan grid,
    # airport aprons, cemeteries and wooded neighborhoods of Staten Island.
    density = cv2.GaussianBlur(junctions.astype(np.float32), (0, 0), 7.0)
    density = np.clip(density / 8, 0, 1)
    local = np.uint8(np.clip(cv2.GaussianBlur(road, (0, 0), 4.5).astype(np.float32)*4.5, 0, 255))
    context = cv2.GaussianBlur(cv2.dilate(local, np.ones((21, 21), np.uint8)), (0, 0), 9)
    # Extend the land itself into New Jersey and Long Island. Preserve the finer
    # shoreline-clipped city boundary where it meets the more generalized state map.
    boundary_file = Path(__file__).resolve().parents[1] / 'scale/boundaries.js'
    states = json.loads(boundary_file.read_text(encoding='utf8').split('export const BOUNDARIES = ')[1].strip().rstrip(';'))
    hinterland = np.zeros_like(road)
    for state in states['states']:
        if state['abbr'] not in ('NY','NJ'):
            continue
        rings = []
        for ring in state['rings']:
            pts = np.cumsum(np.array(ring).reshape(-1, 2), axis=0)*states['unit']
            rings.append(np.int32([pixel(e, n) for e, n in pts]))
        cv2.fillPoly(hinterland, rings, 255)
    buffer = cv2.GaussianBlur(cv2.dilate(land, np.ones((49,49),np.uint8)),(0,0),7)
    hinterland = np.minimum(hinterland, 255 - buffer)
    alpha = np.maximum(land, np.maximum(np.uint8(context * .83), np.uint8(hinterland * .9)))
    park = ((district == 7) | (district == 9))
    airport = district == 8
    palettes = np.array([[44,50,47],[70,69,65],[63,63,59],[60,64,59],[52,60,53],[47,57,48]],np.float32)
    rgb = palettes[borough]
    rgb += (density[...,None]-.33) * [18,14,12]
    # Color the actual enclosed street blocks, with the same stable shade at every zoom.
    _, blocks = cv2.connectedComponents(np.uint8((road < 105) & (land > 0)))
    rng = np.random.default_rng(792)
    shade = rng.uniform(-5,6,int(blocks.max())+1).astype(np.float32)
    shade[0] = 0
    rgb += shade[blocks,None]
    foliage = cv2.resize(rng.uniform(-1,1,(NY//25, NX//25)).astype(np.float32),(NX,NY),interpolation=cv2.INTER_CUBIC)
    fine = cv2.resize(rng.uniform(-1,1,(NY//5, NX//5)).astype(np.float32),(NX,NY),interpolation=cv2.INTER_CUBIC)
    rgb[park] = [40,68,51] + (foliage[park]*7 + fine[park]*3)[:,None] * [0.7,1,.7]
    rgb[airport] = [57,65,70]
    woods = (borough == 5) & (density < .31) & ~park
    rgb[woods] += (1 - density[woods,None]/.31) * [-7,8,-4]
    rgb[woods] += (foliage[woods]*3.2 + fine[woods]*1.8)[:,None]
    line = (road.astype(np.float32)/255)[...,None]
    rgb += line * [34,32,26]
    rgb += (shoreline.astype(np.float32)/255)[...,None] * [19,33,32]
    rgb = np.uint8(rgb.clip(0,255))

    for route in routes:
        pts = np.int32([pixel(*p) for p in route["points"]])
        cv2.polylines(rgb,[pts],False,(95,82,58),4,cv2.LINE_AA)
        cv2.polylines(rgb,[pts],False,(175,144,93),2,cv2.LINE_AA)
        cv2.polylines(alpha,[pts],False,255,3,cv2.LINE_AA)
    # FAA runway endpoints, latitude minutes north of 40° and longitude minutes west of 73°.
    for la,lo,lb,lp in [(38.90168,49.002883,37.679665,46.306845), (37.321257,47.135048,39.030563,45.799327),
                          (39.465867,47.414343,38.623475,45.556363),(37.525697,46.220735,38.714218,45.291712),
                          (46.149755,53.047142,47.126200,52.240402),(46.937752,52.711150,46.324287,51.426695)]:
        a,b = [pixel(*meters(-73-lon/60,40+lat/60)) for lat,lon in [(la,lo),(lb,lp)]]
        cv2.line(rgb,a,b,(142,155,151),3,cv2.LINE_AA)
        cv2.line(rgb,a,b,(208,207,180),1,cv2.LINE_AA)
    # Fade the regional road context toward the rectangular extent, only outside NYC.
    yy = np.minimum(np.arange(NY),np.arange(NY)[::-1])[:,None]
    xx = np.minimum(np.arange(NX),np.arange(NX)[::-1])[None,:]
    edge = np.clip(np.minimum(xx,yy)/85,0,1)
    alpha = np.maximum(land, np.uint8(alpha * edge))
    Image.fromarray(np.dstack((rgb,alpha))).save(output,quality=80,method=6)
    print(f"{len(nodes):,} junctions, {count:,} undirected arcs; {NX} x {NY}; {Path(output).stat().st_size:,} bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--coordinates", nargs="+", required=True)
    parser.add_argument("--arcs", required=True)
    parser.add_argument("--nta", required=True)
    parser.add_argument("--out", default="scale/borough-map.webp")
    args = parser.parse_args()
    route_file = Path(__file__).resolve().parents[1] / 'scale/borough-roads.js'
    routes = [json.loads(line.strip().rstrip(",")) for line in route_file.read_text(encoding='utf8').splitlines() if line.lstrip().startswith("{")]
    draw_map(args.coordinates, args.arcs, json.loads(Path(args.nta).read_text(encoding="utf8"))["features"], routes, args.out)
