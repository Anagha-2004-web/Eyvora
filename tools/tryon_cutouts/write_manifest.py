"""Rebuild frontend/src/data/tryonFrames.json from validated cutouts.

A frame is listed only when its PNG is genuinely transparent, wider than
it is tall and large enough to texture a 3D plane. This is the allowlist
TryOn.jsx uses to decide whether a product can be tried on.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
FRAMES_DIR = REPO / "frontend" / "public" / "frames"
MANIFEST = REPO / "frontend" / "src" / "data" / "tryonFrames.json"
CAT = json.loads((HERE / "_catalogue.json").read_text(encoding="utf-8"))

# Cutouts that must never be offered, even if a PNG exists.
BLOCKED = {
    55: "Getty Images watermark banner over the frame",
}


def validate(path: Path) -> tuple[bool, dict]:
    im = Image.open(path).convert("RGBA")
    a = np.asarray(im)[:, :, 3]
    ratio = float((a > 8).mean())
    aspect = im.width / max(im.height, 1)
    reasons = []
    if ratio < 0.02:
        reasons.append("empty")
    if ratio > 0.9:
        reasons.append("no-transparency")
    if aspect < 1.08:
        reasons.append("not-wide")
    if im.width < 90 or im.height < 40:
        reasons.append("too-small")
    return (not reasons), {
        "size": list(im.size),
        "fg": round(ratio, 3),
        "aspect": round(aspect, 2),
        "reasons": reasons,
    }


def main() -> int:
    active = set(CAT["active"])
    rows = []
    rejected = []
    for path in sorted(FRAMES_DIR.glob("*.png"), key=lambda p: int(p.stem) if p.stem.isdigit() else 0):
        if not path.stem.isdigit():
            continue
        pid = int(path.stem)
        if pid not in active:
            rejected.append((pid, {"reasons": ["not-active"]}))
            continue
        if pid in BLOCKED:
            rejected.append((pid, {"reasons": [BLOCKED[pid]]}))
            continue
        ok, meta = validate(path)
        rows.append((pid, ok, meta))
        if not ok:
            rejected.append((pid, meta))

    good = [pid for pid, ok, _ in rows if ok]
    MANIFEST.write_text(json.dumps(good, indent=0) + "\n", encoding="utf-8")

    print(f"active products : {len(active)}")
    print(f"cutout files    : {len(rows)}")
    print(f"try-on ready    : {len(good)}")
    print(f"coverage        : {len(good)}/{len(active)} ({len(good) / max(len(active), 1):.0%})")
    if rejected:
        print("needs attention:")
        for pid, meta in rejected:
            print(f"  pid {pid}: {meta['reasons']} {meta.get('size', '')} fg={meta.get('fg', '')}")
    missing = sorted(active - set(good))
    print(f"without try-on  : {len(missing)} -> {missing}")
    print(f"wrote {MANIFEST}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
