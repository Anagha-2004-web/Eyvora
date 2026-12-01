# Virtual Try-On overlays

## The problem

Product photos are studio shots on a coloured background (white, grey, light
blue, teal). Drawing one straight onto the camera feed paints a coloured
rectangle over the face — the "blue box on my face" bug.

Some photos also have a soft shadow under the frame. Cutting only by colour
leaves that shadow floating below the nose as a thin white line.

## The fix

Frame images are cut **once, offline**, into real transparent PNGs:

- `frontend/public/frames/<pid>.png` — RGBA, cropped to the frame
- `frontend/src/data/tryonFrames.json` — the list of frames that cut cleanly

The try-on page loads `/frames/<pid>.png` directly, so no pixel work happens in
the browser and no background can appear. Frames that cannot be cut cleanly
(lifestyle shots, baked-in marketing text, patterned backgrounds) are left out of
the picker and show a short notice instead of a rectangle.

## Regenerating

```bash
# export pid + image url for every product
mysql -u root -p eyvora -e "SELECT pid, image_url FROM products" > products.tsv
python scripts/generate_tryon_overlays.py products.tsv
```

The script:

1. estimates the background colour from the image border,
2. fades every pixel close to it to transparent (soft edge),
3. drops detached thin blobs — the shadow line — while keeping lenses, arms and
   nose pads,
4. crops to the frame so it scales correctly against the face.

`EXCLUDED` in the script lists the products whose photo cannot be cut; add a pid
there if a new product photo has a busy background.

## Catalog images

All 100 products have a photo. ImageKit holds more files than were originally
assigned, so the missing `image_url` values were filled with unused photos from
the same category instead of duplicates.
