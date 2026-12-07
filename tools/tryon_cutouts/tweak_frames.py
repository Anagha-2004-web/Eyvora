"""Targeted clean-up for cutouts whose source photo has baked-in props.

pid 57 is a matte-black frame photographed over a light wooden surface:
a few tan reflection patches survive the flood fill inside and below the
left lens. The frame itself is black, so any bright tan pixel is safe to
make transparent.
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
FRAMES = HERE.parents[1] / "frontend" / "public" / "frames"
PREVIEW = HERE / "_preview"


def clean_tan(path: Path) -> int:
    im = Image.open(path).convert("RGBA")
    arr = np.asarray(im).astype(np.int16)
    r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    # Warm, mid-bright pixels: wood/reflection. The frame is near-black.
    tan = (r > 110) & (g > 85) & ((r - b) > 22) & (a > 0)
    removed = int(tan.sum())
    arr[:, :, 3] = np.where(tan, 0, a)
    out = Image.fromarray(arr.clip(0, 255).astype(np.uint8), "RGBA")
    out.save(path, optimize=True)
    print(f"{path.name}: removed {removed} tan px -> {out.size}")
    return removed


def white_preview(path: Path, dest: Path) -> None:
    im = Image.open(path).convert("RGBA")
    bg = Image.new("RGBA", im.size, (255, 255, 255, 255))
    bg.alpha_composite(im)
    bg.convert("RGB").resize((im.width * 2, im.height * 2), Image.LANCZOS).save(dest)
    print(f"preview: {dest}")


if __name__ == "__main__":
    PREVIEW.mkdir(parents=True, exist_ok=True)
    target = FRAMES / "57.png"
    clean_tan(target)
    white_preview(target, PREVIEW / "pid57_clean.png")
