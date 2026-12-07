import sys, os
from pptx import Presentation
from pptx.util import Emu

src = sys.argv[1]
outdir = sys.argv[2] if len(sys.argv) > 2 else "report"
os.makedirs(outdir, exist_ok=True)
imgdir = os.path.join(outdir, "images")
os.makedirs(imgdir, exist_ok=True)
prs = Presentation(src)
lines = []
def w(s=""):
    lines.append(str(s))

w(f"SLIDE_SIZE {prs.slide_width} x {prs.slide_height} EMU -> {Emu(prs.slide_width).inches:.2f} x {Emu(prs.slide_height).inches:.2f} in")
for i, slide in enumerate(prs.slides, 1):
    w(f"\n=== SLIDE {i} layout={slide.slide_layout.name} shapes={len(slide.shapes)} ===")
    for j, sh in enumerate(slide.shapes):
        pos = f"x={Emu(sh.left).inches:.2f} y={Emu(sh.top).inches:.2f} w={Emu(sh.width).inches:.2f} h={Emu(sh.height).inches:.2f}"
        extra = ""
        if sh.has_text_frame:
            txt = " | ".join(p.text for p in sh.text_frame.paragraphs if p.text.strip())
            if txt:
                extra += " TEXT=" + txt.replace("\n", " ")
        if sh.__class__.__name__ == "Picture":
            try:
                img = sh.image
                fn = f"slide{i:02d}_{j:02d}.{img.ext}"
                with open(os.path.join(imgdir, fn), "wb") as f:
                    f.write(img.blob)
                extra += f" IMAGE={fn} orig={img.filename} bytes={len(img.blob)} px={img.size}"
            except Exception as e:
                extra += f" IMAGE_ERR={e}"
        w(f"  [{j}] type={sh.shape_type} name={sh.name!r} {pos}{extra}")
with open(os.path.join(outdir, "report.txt"), "w", encoding="utf-8") as f:
    f.write("\n".join(lines))
print("wrote", os.path.join(outdir, "report.txt"))
