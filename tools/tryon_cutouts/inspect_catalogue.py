"""Inspect the seed catalogue and existing try-on cutouts.

Parses the products INSERT in `eyvora db.sql`, applies the image URL
restorations, and reports which active products lack a transparent
cutout in frontend/public/frames.
"""
from __future__ import annotations

import json
import os
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
SQL_DUMP = REPO / "eyvora db.sql"
RESTORE_SQL = REPO / "db" / "restore-removed-images.sql"
FRAMES_DIR = REPO / "frontend" / "public" / "frames"


def _split_tuples(body: str) -> list[str]:
    rows: list[str] = []
    depth = 0
    cur = ""
    in_str = False
    i = 0
    while i < len(body):
        c = body[i]
        if in_str:
            cur += c
            if c == "'" and i + 1 < len(body) and body[i + 1] == "'":
                cur += body[i + 1]
                i += 2
                continue
            if c == "'":
                in_str = False
            i += 1
            continue
        if c == "'":
            in_str = True
            cur += c
        elif c == "(":
            depth += 1
            if depth == 1:
                cur = ""
            else:
                cur += c
        elif c == ")":
            depth -= 1
            if depth == 0:
                rows.append(cur)
            else:
                cur += c
        elif depth > 0:
            cur += c
        i += 1
    return rows


def _split_fields(row: str) -> list[str]:
    fields: list[str] = []
    i = 0
    n = len(row)
    while i < n:
        while i < n and row[i] in ", ":
            i += 1
        if i >= n:
            break
        if row[i] == "'":
            i += 1
            buf: list[str] = []
            while i < n:
                if row[i] == "'" and i + 1 < n and row[i + 1] == "'":
                    buf.append("'")
                    i += 2
                elif row[i] == "'":
                    i += 1
                    break
                else:
                    buf.append(row[i])
                    i += 1
            fields.append("".join(buf))
        else:
            j = i
            while j < n and row[j] != ",":
                j += 1
            fields.append(row[i:j].strip())
            i = j
    return fields


def load_catalogue() -> dict[int, dict]:
    sql = SQL_DUMP.read_text(encoding="utf-8", errors="replace")
    start = sql.find("INSERT INTO `products` VALUES")
    if start < 0:
        raise SystemExit("products INSERT not found in seed dump")
    body_start = sql.index("VALUES", start) + len("VALUES")
    body_end = sql.index(";", body_start)
    body = sql[body_start:body_end]

    products: dict[int, dict] = {}
    for row in _split_tuples(body):
        f = _split_fields(row)
        if len(f) < 9:
            continue
        try:
            pid = int(f[0])
        except ValueError:
            continue
        products[pid] = {
            "pid": pid,
            "name": f[1],
            "image_url": f[6] if f[6].upper() != "NULL" else "",
            "active": f[8] == "1",
        }

    if RESTORE_SQL.exists():
        for line in RESTORE_SQL.read_text(encoding="utf-8", errors="replace").splitlines():
            m = re.search(r"image_url = '([^']+)' WHERE pid = (\d+)", line)
            if m and int(m.group(2)) in products:
                products[int(m.group(2))]["image_url"] = m.group(1)
    return products


def existing_frames() -> set[int]:
    if not FRAMES_DIR.exists():
        return set()
    return {int(p.stem) for p in FRAMES_DIR.glob("*.png") if p.stem.isdigit()}


def main() -> int:
    products = load_catalogue()
    active = {pid: p for pid, p in products.items() if p["active"]}
    frames = existing_frames()
    missing = sorted(set(active) - frames)
    stale = sorted(frames - set(active))
    no_url = sorted(pid for pid, p in active.items() if not p["image_url"])

    print(f"seed products : {len(products)}")
    print(f"active        : {len(active)}")
    print(f"local cutouts : {len(frames)}")
    print(f"missing       : {len(missing)} -> {missing}")
    print(f"frames not active: {stale}")
    print(f"active without image url: {no_url}")
    print("--- missing detail ---")
    for pid in missing:
        print(f"{pid:3d} | {active[pid]['name']} | {active[pid]['image_url']}")

    out = REPO / "tools" / "tryon_cutouts" / "_catalogue.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(
        json.dumps(
            {
                "products": products,
                "active": sorted(active),
                "frames": sorted(frames),
                "missing": missing,
            },
            indent=1,
        ),
        encoding="utf-8",
    )
    print(f"wrote {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
