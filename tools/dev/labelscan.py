"""Review recorded label transitions; flags require visual review, not automatic failure.

python3 labelscan.py labels.json [W H] [--json report.json]
Uses the recorded canvas CSS size when W/H are omitted. Legacy JSON without metadata
keeps the original phone default (348 by 358). Explicit W/H still support old reports.
"""
import argparse
import collections
import json
import math
from pathlib import Path


def analyze(data, width, height):
    def instances(frame):
        out = collections.defaultdict(list)
        for record in frame:
            if len(record) < 5:
                continue
            kind, text, x, y, alpha = record[:5]
            if (kind == "f" and x is not None and y is not None
                    and -4 <= x <= width + 4 and -4 <= y <= height + 4
                    and not (y >= height - 22 and x < (200 if height < 400 else 260))):
                out[text].append((x, y, alpha))
        return out

    # Preserve traversal order, including a reverse zoom. A sorted reverse scan would
    # mislabel appearances as disappearances and ignore the label placement history.
    keys = list(data)
    previous = None
    events = []
    for key in keys:
        current = instances(data[key])
        if previous is not None:
            for text, old in previous.items():
                if text not in current:
                    point = max(old, key=lambda p: p[2])
                    alpha = point[2]
                    edge = point[0] < 12 or point[0] > width - 12 or point[1] < 12 or point[1] > height - 12
                    if alpha >= .25:
                        events.append((float(key), "VANISH", text, "alpha %.2f at (%d,%d)%s" % (alpha, point[0], point[1], " edge" if edge else "")))
                else:
                    for point in old:
                        next_point = min(current[text], key=lambda p: (p[0] - point[0]) ** 2 + (p[1] - point[1]) ** 2)
                        distance = math.hypot(next_point[0] - point[0], next_point[1] - point[1])
                        if abs(next_point[2] - point[2]) > .4:
                            events.append((float(key), "ALPHA", text, "%.2f -> %.2f" % (point[2], next_point[2])))
                        elif distance > 90 and point[2] >= .1 and next_point[2] >= .1:
                            events.append((float(key), "MOVE", text, "%d px (%d,%d)->(%d,%d)" % (distance, point[0], point[1], next_point[0], next_point[1])))
            for text, new in current.items():
                if text not in previous:
                    point = max(new, key=lambda p: p[2])
                    alpha = point[2]
                    edge = point[0] < 12 or point[0] > width - 12 or point[1] < 12 or point[1] > height - 12
                    if alpha >= .45:
                        events.append((float(key), "APPEAR", text, "alpha %.2f at (%d,%d)%s" % (alpha, point[0], point[1], " edge" if edge else "")))
        previous = current
    return events


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("width", type=float, nargs="?")
    parser.add_argument("height", type=float, nargs="?")
    parser.add_argument("--json", dest="report", type=Path)
    args = parser.parse_args()
    data = json.loads(args.input.read_text())
    if not isinstance(data, dict) or not data:
        parser.error("the label scan has no samples")
    meta_path = args.input.with_suffix(".meta.json")
    meta = json.loads(meta_path.read_text()) if meta_path.exists() else {}
    frame = meta.get("frame", {})
    width = args.width if args.width is not None else frame.get("width", 348)
    height = args.height if args.height is not None else frame.get("height", 358)
    if not all(math.isfinite(v) and v > 0 for v in [width, height]):
        parser.error("frame dimensions must be finite and positive")
    warnings = []
    if frame and (abs(width - frame["width"]) > 1 or abs(height - frame["height"]) > 1):
        warnings.append("Explicit frame bounds differ from the recorded canvas; some visible labels may be excluded. Recorded: %.2f by %.2f CSS pixels." % (frame["width"], frame["height"]))
    if meta and (not meta.get("completed") or meta.get("errors")):
        warnings.append("The scan is incomplete or recorded rendering errors; this is diagnostic output, not a completed scan.")
    keys = list(data)
    events = analyze(data, width, height)
    counts = dict(collections.Counter(event[1] for event in events))
    print(len(keys), "steps", keys[0], keys[-1], "events", len(events))
    print(counts)
    for warning in warnings:
        print("WARNING:", warning)
    for event in events:
        print("%7.2f %-6s %-44s %s" % event)
    if args.report:
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(json.dumps({
            "source": str(args.input), "width": width, "height": height,
            "samples": len(keys), "from": float(keys[0]), "to": float(keys[-1]),
            "event_count": len(events), "counts": counts, "warnings": warnings,
            "metadata": meta,
            "events": [{"slider": v, "kind": kind, "text": text, "detail": detail} for v, kind, text, detail in events],
        }, indent=2, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
