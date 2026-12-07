# Try-on cutout pipeline

The 3D try-on draws `frontend/public/frames/<pid>.png` on a flat plane that
follows the face. For that to look right, an overlay must be:

- a straight-on **front view** (no 3/4 angle),
- transparent outside the frame (no white box over the face),
- trimmed so the frame fills the overlay box.

This folder contains the tooling that turns the store's own product photos into
those overlays.

## Current coverage

`frontend/src/data/tryonFrames.json` lists **88 of 100** active frames.
Products without a usable cutout are hidden from the try-on picker.

Still unavailable (source photo is angled, has hands, props, flowers, text or a
stock watermark):

```
4, 8, 11, 19, 30, 38, 40, 42, 47, 55, 59, 71
```

Background removal cannot invent a front view. These need a new front-facing
photo; once one is supplied, the commands below add it in under a minute.

## Add or refresh one frame

1. Save a front-facing studio shot as
   `tools/tryon_cutouts/_src/pid<PID>_src.png`.
2. Build the cutout and refresh the allowlist:

```powershell
python tools/tryon_cutouts/build_cutouts.py <PID> --force
python tools/tryon_cutouts/write_manifest.py
```

3. Check `tools/tryon_cutouts/_preview/cutouts_checker.png` on the checkerboard.

## Full rebuild from the seed catalogue

```powershell
python tools/tryon_cutouts/inspect_catalogue.py
python tools/tryon_cutouts/fetch_sources.py
python tools/tryon_cutouts/build_cutouts.py --missing
python tools/tryon_cutouts/write_manifest.py
```

`inspect_catalogue.py` parses `eyvora db.sql` and applies
`db/restore-removed-images.sql`, so keep those files in sync with the live
catalogue.

## Files

| File | Purpose |
| --- | --- |
| `inspect_catalogue.py` | Parse products, compare with existing cutouts, write `_catalogue.json` |
| `fetch_sources.py` | Download primary product images + build a source contact sheet |
| `build_cutouts.py` | Flood-fill background removal, lens cleanup, trim, checkerboard preview |
| `write_manifest.py` | Validate cutouts and rewrite `tryonFrames.json` |
| `tweak_frames.py` | One-off colour cleanup for pid 57's baked-in reflection |
| `mock_api.py` | Read-only API mock for visual checks when MySQL is unavailable |

## Notes

- A cutout is only listed when it has real transparency, is wider than tall
  and is at least 90 x 40 px. pid 55 is explicitly blocked because its source
  carries a Getty Images watermark across the frame.
- Bump the `?v=` query in `TryOn.jsx` after replacing an existing cutout so the
  browser does not reuse the cached texture.
- Cache folders (`_src`, `_preview`, `_library`, `_gen`) are git-ignored.
