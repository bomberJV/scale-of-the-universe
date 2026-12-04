"""Rank neighboring screenshot changes for inspection; a flag is not a proven pop.

Usage: python3 tools/dev/popscan.py OUTDIR [TOP=20]
Needs Pillow and NumPy. Writes summary.json and contact sheets beside scan.json.
The local median separates isolated jumps from steady zoom motion. It cannot
register perspective changes or prove continuity between the sampled widths.
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter


def run():
    root = Path(sys.argv[1])
    top = int(sys.argv[2]) if len(sys.argv) > 2 else 20
    scan = json.loads((root / "scan.json").read_text())
    samples = scan["samples"]
    frames = []
    for sample in samples:
        with Image.open(root / sample["file"]) as image:
            image.thumbnail((320, 240))
            image = image.convert("RGB").filter(ImageFilter.GaussianBlur(.65))
            frames.append(np.asarray(image, dtype=np.float32))
    if len(frames) < 3:
        raise ValueError("At least three screenshots are needed")
    delta = [0.] + [float(np.abs(b - a).mean()) for a, b in zip(frames, frames[1:])]
    events = []
    for index in range(1, len(samples)):
        # Exclude the ranked edge and its next edge: one flash can affect both.
        neighbors = delta[max(1, index - 6):index] + delta[index + 2:min(len(delta), index + 8)]
        baseline = float(np.median(neighbors)) if neighbors else 0.
        ratio = delta[index] / max(.35, baseline)
        transient = (float(np.maximum(0., np.abs(frames[index] - frames[index - 1]) +
                                       np.abs(frames[index + 1] - frames[index]) -
                                       np.abs(frames[index + 1] - frames[index - 1])).mean() / 2)
                     if index + 1 < len(samples) else None)
        events.append({"index": index, "value": samples[index]["value"],
                       "width": samples[index]["width"], "here": samples[index]["here"],
                       "meanDelta": round(delta[index], 5), "localMedian": round(baseline, 5),
                       "ratio": round(ratio, 5), "transient": round(transient, 5) if transient is not None else None,
                       "score": round(max(0., delta[index] - baseline) * max(1., ratio), 5)})
    # Keep separate candidates so one broad handover does not fill every row.
    ranked = []
    for event in sorted(events, key=lambda e: e["score"], reverse=True):
        if all(abs(event["index"] - other["index"]) > 2 for other in ranked):
            ranked.append(event)
            if len(ranked) >= top:
                break
    summary = {"scope": {key: scan.get(key) for key in ("url", "device", "light", "from", "to", "step", "complete", "sourceCommit", "renderer", "scene")},
               "recordedRange": {"from": samples[0]["value"], "to": samples[-1]["value"]},
               "sampleCount": len(samples), "errors": scan["errors"], "failedRequests": scan["failedRequests"],
               "warning": "Candidates require visual review. Zoom, projection, cached images and labels can cause a high score. These samples do not prove no pop-in.",
               "meanAdjacentDelta": float(np.mean(delta[1:])), "candidates": ranked, "allEdges": events}
    (root / "summary.json").write_text(json.dumps(summary, indent=2))
    for page in range(math.ceil(len(ranked) / 6)):
        group = ranked[page * 6:(page + 1) * 6]
        tile_w = 320
        tile_h = frames[0].shape[0] + 44
        sheet = Image.new("RGB", (tile_w * 3, tile_h * len(group)), (245, 245, 245))
        pen = ImageDraw.Draw(sheet)
        for row, event in enumerate(group):
            for col, index in enumerate((event["index"] - 1, event["index"], min(len(samples) - 1, event["index"] + 1))):
                sample = samples[index]
                with Image.open(root / sample["file"]) as image:
                    image.thumbnail((tile_w, tile_h - 44))
                    sheet.paste(image, (col * tile_w, row * tile_h + 44))
                pen.text((col * tile_w + 4, row * tile_h + 3), f'{sample["value"]:.3f} | {sample["width"]}', fill="black")
                pen.text((col * tile_w + 4, row * tile_h + 19),
                         f'{sample["here"][:26]} | ratio {event["ratio"]:.1f}', fill="black")
        sheet.save(root / f"candidates-{page + 1}.jpg", quality=92)
    print(json.dumps({"samples": len(samples), "errors": len(scan["errors"]),
                      "candidates": ranked[:10]}, indent=2))


if __name__ == "__main__":
    run()
