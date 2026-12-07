"""Probe the store's own ImageKit folders for unused product photos.

The seed catalogue maps one image per product, but the CDN folders may
contain extra uploads (alternate angles, older front-facing shots). We
probe a numeric range and keep anything that is not already mapped to a
product, then build contact sheets for visual matching.
"""
from __future__ import annotations

import io
import json
import re
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
CACHE = HERE / "_library"
CAT = json.loads((HERE / "_catalogue.json").read_text(encoding="utf-8"))
BASE = "https://ik.imagekit.io/ml4gfkffl/Eyvora"
FOLDERS = ["eyeglasses", "frames", "sunglasses"]
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}


def mapped_slots() -> dict[tuple[str, int], int]:
    out = {}
    for pid, p in CAT["products"].items():
        url = p["image_url"]
        m = re.search(r"/Eyvora/(eyeglasses|frames|sunglasses)/images(?:\s|%20)?\((\d+)\)\.png", url)
        if m:
            out[(m.group(1), int(m.group(2)))] = int(pid)
    return out


def url_for(folder: str, n: int) -> str:
    if n == 0:
        return f"{BASE}/{folder}/images.png"
    return f"{BASE}/{folder}/images%20({n}).png"


def fetch(folder: str, n: int) -> tuple[str, int, bytes] | None:
    url = url_for(folder, n)
    try:
        req = urllib.request.Request(url, headers=UA)
        with urllib.request.urlopen(req, timeout=30) as r:
            ctype = r.headers.get("Content-Type", "")
            data = r.read()
        if not ctype.startswith("image") or len(data) < 1500:
            return None
        return folder, n, data
    except Exception:  # noqa: BLE001
        return None


def main() -> int:
    CACHE.mkdir(parents=True, exist_ok=True)
    used = mapped_slots()
    jobs = [(f, n) for f in FOLDERS for n in range(0, 141)]
    print(f"probing {len(jobs)} urls ...")
    found = []
    with ThreadPoolExecutor(max_workers=16) as pool:
        for res in pool.map(lambda a: fetch(*a), jobs):
            if res:
                folder, n, data = res
                found.append((folder, n, data))
    print(f"found {len(found)} images")

    unused = []
    for folder, n, data in found:
        key = (folder, n)
        if key in used:
            continue
        pid = used.get(key)
        try:
            im = Image.open(io.BytesIO(data)).convert("RGB")
        except Exception:  # noqa: BLE001
            continue
        dest = CACHE / f"{folder}_{n}.png"
        im.save(dest)
        unused.append((folder, n, im))
    print(f"unused images: {len(unused)}")
    for folder, n, im in sorted(unused):
        print(f"  {folder}/images ({n}).png {im.size}")

    # Contact sheets, 6 per row.
    cols, cell, label_h = 6, 230, 24
    per_sheet = 36
    try:
        font = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 13)
    except OSError:
        font = ImageFont.load_default()
    for s in range(0, len(unused), per_sheet):
        chunk = unused[s : s + per_sheet]
        rows = (len(chunk) + cols - 1) // cols
        sheet = Image.new("RGB", (cols * cell, rows * (cell + label_h)), (244, 242, 237))
        draw = ImageDraw.Draw(sheet)
        for i, (folder, n, im) in enumerate(chunk):
            thumb = im.copy()
            thumb.thumbnail((cell - 10, cell - 10))
            x = (i % cols) * cell
            y = (i // cols) * (cell + label_h)
            sheet.paste(thumb, (x + (cell - thumb.width) // 2, y + (cell - thumb.height) // 2))
            draw.text((x + 6, y + cell + 3), f"{folder[:2]} ({n})", fill=(20, 30, 28), font=font)
        out = CACHE / f"unused_{s // per_sheet + 1}.png"
        sheet.save(out)
        print(f"sheet: {out}")
    (CACHE / "unused.json").write_text(
        json.dumps([{"folder": f, "n": n} for f, n, _ in unused], indent=1), encoding="utf-8"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
