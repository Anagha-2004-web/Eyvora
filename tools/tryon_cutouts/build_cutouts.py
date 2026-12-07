"""Turn studio product photos into transparent, trimmed try-on overlays.

The 3D try-on draws the frame texture on a flat plane that follows the
face, so an overlay must be:

  * a straight-on front view (no 3/4 angle, hands, props or text),
  * transparent outside the frame (no white box across the face),
  * trimmed so the frame fills the overlay box.

This script removes the studio background with a border-connected flood
fill, feathers the cut edge, trims the transparent margin and writes
frontend/public/frames/<pid>.png.

It also writes a checkerboard contact sheet plus a metrics report so bad
cutouts can be spotted before they are used.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
SRC_DIR = HERE / "_src"
OUT_DIR = REPO / "frontend" / "public" / "frames"
PREVIEW_DIR = HERE / "_preview"
CAT = json.loads((HERE / "_catalogue.json").read_text(encoding="utf-8"))


def _dominant_border_colors(rgb: np.ndarray, max_colors: int = 4) -> list[np.ndarray]:
    """Return the main colours seen on the image border."""
    h, w, _ = rgb.shape
    band = max(1, min(h, w) // 120)
    border = np.concatenate(
        [
            rgb[:band, :, :].reshape(-1, 3),
            rgb[-band:, :, :].reshape(-1, 3),
            rgb[:, :band, :].reshape(-1, 3),
            rgb[:, -band:, :].reshape(-1, 3),
        ]
    )
    # Quantise to 16 levels per channel and count.
    q = (border // 16).astype(np.int32)
    keys = q[:, 0] * 256 + q[:, 1] * 16 + q[:, 2]
    uniq, counts = np.unique(keys, return_counts=True)
    order = np.argsort(counts)[::-1]
    colors: list[np.ndarray] = []
    total = len(border)
    for idx in order[: max_colors * 3]:
        key = uniq[idx]
        share = counts[idx] / total
        if share < 0.02:
            break
        mask = keys == key
        colors.append(border[mask].mean(axis=0))
        if len(colors) >= max_colors:
            break
    if not colors:
        colors = [border.mean(axis=0)]
    return colors


def _background_candidate(
    rgb: np.ndarray, colors: list[np.ndarray], tol: float
) -> tuple[Image.Image, np.ndarray]:
    """Pixels within `tol` of any dominant border colour, plus their distance."""
    best = np.full(rgb.shape[:2], 1e9, dtype=np.float32)
    for c in colors:
        d = np.sqrt(((rgb.astype(np.float32) - c) ** 2).sum(axis=2))
        np.minimum(best, d, out=best)
    mask = Image.fromarray(np.where(best <= tol, 255, 0).astype(np.uint8), "L")
    return mask, best


def _clear_enclosed_background(
    candidate: Image.Image, connected: Image.Image, dist: np.ndarray, tol: float
) -> Image.Image:
    """Remove studio background seen *through* clear lenses.

    Border flood fill cannot reach these regions because the frame rim
    surrounds them. Any enclosed patch that is very close to the border
    colour and not part of the frame is treated as background.
    """
    cand = np.asarray(candidate) > 128
    bg = np.asarray(connected) > 128
    h, w = bg.shape
    interior = cand & ~bg
    visited = np.zeros_like(interior)
    min_area = max(20, int(0.0008 * w * h))
    removed = 0
    ys, xs = np.nonzero(interior)
    stack: list[tuple[int, int]] = []
    for y0, x0 in zip(ys.tolist(), xs.tolist()):
        if visited[y0, x0]:
            continue
        stack.append((y0, x0))
        visited[y0, x0] = True
        comp: list[tuple[int, int]] = []
        while stack:
            y, x = stack.pop()
            comp.append((y, x))
            for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= ny < h and 0 <= nx < w and interior[ny, nx] and not visited[ny, nx]:
                    visited[ny, nx] = True
                    stack.append((ny, nx))
        if len(comp) < min_area:
            continue
        cy = [p[0] for p in comp]
        cx = [p[1] for p in comp]
        mean_dist = float(dist[cy, cx].mean())
        if mean_dist > tol * 0.5:
            continue
        for y, x in comp:
            bg[y, x] = True
            removed += 1
    if removed:
        print(f"    lens cleanup: removed {removed} enclosed background px")
    return Image.fromarray(np.where(bg, 255, 0).astype(np.uint8), "L")


def _border_connected(candidate: Image.Image, seed_points: list[tuple[int, int]]) -> Image.Image:
    """Flood fill the candidate mask starting from the border, 1px per pass."""
    w, h = candidate.size
    seed = Image.new("L", (w, h), 0)
    px = seed.load()
    for x in range(w):
        px[x, 0] = 255
        px[x, h - 1] = 255
    for y in range(h):
        px[0, y] = 255
        px[w - 1, y] = 255
    seed = ImageChops.multiply(seed, candidate)

    prev = None
    passes = 0
    while seed != prev:
        prev = seed.copy()
        grown = seed.filter(ImageFilter.MaxFilter(3))
        seed = ImageChops.multiply(grown, candidate)
        passes += 1
        if passes > max(w, h) + 4:
            break
    return seed


def cutout(
    image: Image.Image,
    tol: float = 40.0,
    max_side: int = 1200,
    pad_ratio: float = 0.015,
    feather: float = 0.7,
    lens_clean: bool = True,
) -> tuple[Image.Image, dict]:
    im = image.convert("RGB")
    orig_size = im.size
    # Mask work at a manageable size; alpha applied at full resolution.
    mask_scale = min(1.0, 420 / max(im.size))
    small = im.resize(
        (max(1, round(im.width * mask_scale)), max(1, round(im.height * mask_scale))),
        Image.LANCZOS,
    )
    rgb = np.asarray(small)
    colors = _dominant_border_colors(rgb)

    best_result = None
    for attempt_tol in (tol, tol * 0.7, tol * 1.35):
        cand, dist = _background_candidate(rgb, colors, attempt_tol)
        connected = _border_connected(cand, [])
        bg_small = connected
        if lens_clean:
            bg_small = _clear_enclosed_background(cand, connected, dist, attempt_tol)
        fg_ratio = 1.0 - (np.asarray(bg_small) > 128).mean()
        result = (bg_small, attempt_tol, fg_ratio)
        if 0.015 <= fg_ratio <= 0.85:
            best_result = result
            break
        if best_result is None:
            best_result = result
        elif fg_ratio > 0.9 and best_result[2] > 0.9:
            best_result = result

    bg_small, used_tol, _ = best_result
    bg_full = bg_small.resize(im.size, Image.BILINEAR).point(lambda v: 255 if v > 110 else 0)
    alpha = ImageChops.invert(bg_full)
    if feather > 0:
        alpha = alpha.filter(ImageFilter.GaussianBlur(feather))

    rgba = im.convert("RGBA")
    rgba.putalpha(alpha)

    bbox = alpha.point(lambda v: 255 if v > 10 else 0).getbbox()
    if not bbox:
        raise ValueError("background removal left an empty image")
    pad = round(max(bbox[2] - bbox[0], bbox[3] - bbox[1]) * pad_ratio)
    box = (
        max(0, bbox[0] - pad),
        max(0, bbox[1] - pad),
        min(rgba.width, bbox[2] + pad),
        min(rgba.height, bbox[3] + pad),
    )
    out = rgba.crop(box)
    if max(out.size) > max_side:
        ratio = max_side / max(out.size)
        out = out.resize((round(out.width * ratio), round(out.height * ratio)), Image.LANCZOS)

    arr = np.asarray(out)
    a = arr[:, :, 3]
    metrics = {
        "source": list(orig_size),
        "output": list(out.size),
        "tolerance": round(used_tol, 1),
        "border_colors": [[int(v) for v in c] for c in colors],
        "alpha_mean": round(float(a.mean()), 1),
        "alpha_gt0_ratio": round(float((a > 8).mean()), 3),
        "aspect": round(out.width / max(out.height, 1), 3),
    }
    return out, metrics


def checker_preview(images: list[tuple[int, Image.Image]], out: Path, cell: int = 300) -> None:
    cols = 4
    rows = (len(images) + cols - 1) // cols
    label_h = 30
    sheet = Image.new("RGB", (cols * cell, rows * (cell + label_h)), (243, 241, 236))
    draw = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 15)
    except OSError:
        font = ImageFont.load_default()
    for i, (pid, im) in enumerate(images):
        tile = Image.new("RGB", (cell, cell), (255, 255, 255))
        # checkerboard
        sq = 12
        for y in range(0, cell, sq):
            for x in range(0, cell, sq):
                if (x // sq + y // sq) % 2:
                    ImageDraw.Draw(tile).rectangle([x, y, x + sq - 1, y + sq - 1], fill=(226, 226, 226))
        thumb = im.copy()
        thumb.thumbnail((cell - 16, cell - 16))
        tile.paste(thumb, ((cell - thumb.width) // 2, (cell - thumb.height) // 2), thumb)
        x = (i % cols) * cell
        y = (i // cols) * (cell + label_h)
        sheet.paste(tile, (x, y))
        text = f"pid {pid} - {im.width}x{im.height}"
        draw.text((x + 8, y + cell + 6), text, fill=(24, 38, 34), font=font)
    out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out)


def process(pids: list[int], tol: float, force: bool) -> int:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    done: list[tuple[int, Image.Image]] = []
    report: dict[str, dict] = {}
    failures: list[int] = []
    for pid in pids:
        src = SRC_DIR / f"pid{pid}_src.png"
        if not src.exists():
            print(f"pid {pid}: no source, skipping")
            failures.append(pid)
            continue
        dest = OUT_DIR / f"{pid}.png"
        if dest.exists() and not force:
            print(f"pid {pid}: exists, skipping (use --force)")
            continue
        try:
            im, metrics = cutout(Image.open(src), tol=tol)
            im.save(dest, optimize=True)
            report[str(pid)] = metrics
            done.append((pid, im))
            print(
                f"pid {pid}: {metrics['source']} -> {metrics['output']} "
                f"fg={metrics['alpha_gt0_ratio']} aspect={metrics['aspect']} "
                f"tol={metrics['tolerance']} {dest.stat().st_size // 1024} KB"
            )
        except Exception as exc:  # noqa: BLE001
            print(f"pid {pid}: FAILED {exc}")
            failures.append(pid)

    if done:
        checker_preview(done, PREVIEW_DIR / "cutouts_checker.png")
        print(f"preview: {PREVIEW_DIR / 'cutouts_checker.png'}")
    if report:
        report_path = PREVIEW_DIR / "cutout_report.json"
        report_path.parent.mkdir(parents=True, exist_ok=True)
        existing = {}
        if report_path.exists():
            existing = json.loads(report_path.read_text(encoding="utf-8"))
        existing.update(report)
        report_path.write_text(json.dumps(existing, indent=1), encoding="utf-8")
        print(f"report: {report_path}")
    if failures:
        print(f"failures: {failures}")
        return 1
    return 0


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("pids", nargs="*", type=int)
    ap.add_argument("--missing", action="store_true", help="process every active pid without a cutout")
    ap.add_argument("--tol", type=float, default=40.0)
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()

    pids = args.pids
    if args.missing or not pids:
        pids = CAT["missing"]
    return process(pids, args.tol, args.force)


if __name__ == "__main__":
    sys.exit(main())
