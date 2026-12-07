"""Download the primary image for the pids that lack a try-on cutout."""
from __future__ import annotations

import io
import json
import sys
import time
import urllib.request
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
SRC = HERE / "_src"
CAT = json.loads((HERE / "_catalogue.json").read_text(encoding="utf-8"))
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}


def download(pid: int, url: str) -> Image.Image:
    dest = SRC / f"pid{pid}_src.png"
    if dest.exists():
        return Image.open(dest).convert("RGB")
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=90) as resp:
        data = resp.read()
    im = Image.open(io.BytesIO(data)).convert("RGB")
    im.save(dest)
    print(f"pid {pid}: {im.size} {len(data)} bytes")
    return im


def contact_sheet(pids: list[int], products: dict, out: Path, cell: int = 300) -> None:
    cols = 4
    rows = (len(pids) + cols - 1) // cols
    label_h = 26
    sheet = Image.new("RGB", (cols * cell, rows * (cell + label_h)), (245, 243, 238))
    draw = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 16)
    except OSError:
        font = ImageFont.load_default()
    for i, pid in enumerate(pids):
        im = download(pid, products[str(pid)]["image_url"])
        thumb = im.copy()
        thumb.thumbnail((cell - 12, cell - 12))
        x = (i % cols) * cell
        y = (i // cols) * (cell + label_h)
        sheet.paste(thumb, (x + (cell - thumb.width) // 2, y + (cell - thumb.height) // 2))
        draw.text((x + 8, y + cell + 3), f"pid {pid}", fill=(25, 40, 36), font=font)
    out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out)
    print(f"sheet: {out} {sheet.size}")


if __name__ == "__main__":
    SRC.mkdir(parents=True, exist_ok=True)
    pids = CAT["missing"]
    if len(sys.argv) > 1:
        pids = [int(x) for x in sys.argv[1:]]
    contact_sheet(pids, CAT["products"], HERE / "_src" / "missing_sources.png")
