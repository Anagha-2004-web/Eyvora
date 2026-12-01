#!/usr/bin/env python3
"""Generate transparent try-on overlays from the product photos.

Product photos are studio shots on a coloured background (white, grey, cyan...).
Painting one straight onto a face shows a coloured rectangle, so this script:

  1. estimates the background colour from the image border,
  2. turns every pixel close to it transparent (with a soft edge),
  3. removes detached thin blobs such as the soft shadow under a frame,
  4. crops to the frame so it scales correctly against the face.

Output: frontend/public/frames/<pid>.png plus frontend/src/data/tryonFrames.json
(the manifest the try-on page uses to offer only cleanly cut frames).

Usage:
    mysql ... -e "SELECT pid, image_url FROM products" > products.tsv
    python scripts/generate_tryon_overlays.py products.tsv
"""
import json
import os
import sys
import urllib.request
from collections import deque
from concurrent.futures import ThreadPoolExecutor

from PIL import Image, ImageChops, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "frontend", "public", "frames")
MANIFEST = os.path.join(ROOT, "frontend", "src", "data", "tryonFrames.json")
CACHE = os.path.join(ROOT, ".tryon-cache")

# Photos that cannot be cut cleanly (lifestyle shots, baked-in text, patterned
# backgrounds). They stay in the catalog but are not offered for try-on.
EXCLUDED = {4, 8, 11, 19, 23, 30, 38, 40, 42, 47, 52, 57, 59, 71, 84, 94}


def background_colour(im):
    w, h = im.size
    px = im.load()
    step = max(1, min(w, h) // 60)
    samples = []
    for x in range(0, w, step):
        samples.append(px[x, 0])
        samples.append(px[x, h - 1])
    for y in range(0, h, step):
        samples.append(px[0, y])
        samples.append(px[w - 1, y])
    counts = {}
    for r, g, b in samples:
        key = (r >> 4, g >> 4, b >> 4)
        counts[key] = counts.get(key, 0) + 1
    key = max(counts, key=counts.get)
    chosen = [(r, g, b) for r, g, b in samples if (r >> 4, g >> 4, b >> 4) == key]
    n = len(chosen)
    return (sum(c[0] for c in chosen) // n,
            sum(c[1] for c in chosen) // n,
            sum(c[2] for c in chosen) // n)


def blobs(mask, w, h, threshold=24):
    visited = bytearray(w * h)
    found = []
    for y in range(h):
        base = y * w
        for x in range(w):
            i = base + x
            if visited[i] or mask[i] <= threshold:
                continue
            queue = deque([i])
            visited[i] = 1
            area = 0
            minx = maxx = x
            miny = maxy = y
            while queue:
                ci = queue.popleft()
                cy, cx = divmod(ci, w)
                area += 1
                if cx < minx: minx = cx
                if cx > maxx: maxx = cx
                if cy < miny: miny = cy
                if cy > maxy: maxy = cy
                for ni, ok in ((ci - 1, cx > 0), (ci + 1, cx < w - 1),
                               (ci - w, cy > 0), (ci + w, cy < h - 1)):
                    if ok and not visited[ni] and mask[ni] > threshold:
                        visited[ni] = 1
                        queue.append(ni)
            found.append((area, minx, miny, maxx, maxy))
    return found


def cut(im):
    im = im.convert("RGB")
    solid = Image.new("RGB", im.size, background_colour(im))
    diff = ImageChops.difference(im, solid)
    r, g, b = diff.split()
    strongest = ImageChops.lighter(ImageChops.lighter(r, g), b)
    strongest = strongest.filter(ImageFilter.MedianFilter(3))
    lo, hi = 26, 66
    alpha = strongest.point(
        lambda v: 0 if v <= lo else 255 if v >= hi else int((v - lo) * 255 / (hi - lo))
    )
    alpha = alpha.filter(ImageFilter.GaussianBlur(0.6))

    w, h = im.size
    raw = alpha.tobytes()
    found = blobs(raw, w, h)
    if found:
        largest = max(b[0] for b in found)
        keep = bytearray(w * h)
        for area, minx, miny, maxx, maxy in found:
            cw = maxx - minx + 1
            ch = maxy - miny + 1
            thin_shadow = cw / max(ch, 1) >= 8 and area < 0.15 * largest
            speck = area < 0.003 * largest
            if thin_shadow or speck:
                continue
            for yy in range(miny, maxy + 1):
                base = yy * w
                for xx in range(minx, maxx + 1):
                    if raw[base + xx] > 24:
                        keep[base + xx] = 1
        cleaned = bytearray(w * h)
        for i in range(w * h):
            if keep[i]:
                cleaned[i] = raw[i]
        alpha = Image.frombytes("L", (w, h), bytes(cleaned))

    out = im.convert("RGBA")
    out.putalpha(alpha)
    bbox = alpha.point(lambda v: 255 if v > 24 else 0).getbbox()
    if bbox:
        pad = 2
        bbox = (max(0, bbox[0] - pad), max(0, bbox[1] - pad),
                min(w, bbox[2] + pad), min(h, bbox[3] + pad))
        out = out.crop(bbox)
    return out


def main():
    tsv = sys.argv[1] if len(sys.argv) > 1 else "products.tsv"
    os.makedirs(OUT_DIR, exist_ok=True)
    os.makedirs(CACHE, exist_ok=True)

    rows = []
    with open(tsv, encoding="utf-8-sig") as fh:
        for line in fh:
            line = line.rstrip("\r\n")
            if not line.strip():
                continue
            pid, url = line.split("\t")[:2]
            rows.append((int(pid), url.strip()))

    def fetch(item):
        pid, url = item
        path = os.path.join(CACHE, f"{pid}.jpg")
        if not os.path.exists(path) or os.path.getsize(path) == 0:
            request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(request, timeout=30) as response, open(path, "wb") as fh:
                fh.write(response.read())
        return pid, path

    with ThreadPoolExecutor(max_workers=12) as pool:
        cached = list(pool.map(fetch, rows))

    kept = []
    for pid, path in cached:
        if pid in EXCLUDED:
            continue
        cut(Image.open(path)).save(os.path.join(OUT_DIR, f"{pid}.png"))
        kept.append(pid)

    with open(MANIFEST, "w", encoding="utf-8") as fh:
        json.dump(sorted(kept), fh)
        fh.write("\n")
    print(f"overlays={len(kept)} excluded={len(EXCLUDED)}")


if __name__ == "__main__":
    main()
