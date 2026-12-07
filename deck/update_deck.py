from pptx import Presentation
import copy
import os

BASE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(BASE, 'Eyvora_deck_original.pptx')
OUT = os.path.join(BASE, 'Eyvora_Updated_Deck.pptx')
CAP = os.path.join(BASE, 'capture')

prs = Presentation(SRC)


def shape_by_name(slide, name):
    for sh in slide.shapes:
        if sh.name == name:
            return sh
    raise KeyError(f'{name} not found on slide')


def replace_picture(slide, name, image_path):
    old = shape_by_name(slide, name)
    left, top, width, height = old.left, old.top, old.width, old.height
    sp_tree = old._element.getparent()
    index = list(sp_tree).index(old._element)
    old_name = old.name

    sp_tree.remove(old._element)
    new_pic = slide.shapes.add_picture(image_path, left, top, width, height)
    new_pic.name = old_name
    new_pic.crop_left = 0
    new_pic.crop_right = 0
    new_pic.crop_top = 0
    new_pic.crop_bottom = 0

    sp_tree.remove(new_pic._element)
    sp_tree.insert(index, new_pic._element)
    return new_pic


def set_paragraph_text(shape, paragraph_index, text, run_index=None):
    para = shape.text_frame.paragraphs[paragraph_index]
    if run_index is not None:
        para.runs[run_index].text = text
    elif para.runs:
        para.runs[0].text = text
        for extra in list(para.runs[1:]):
            extra._r.getparent().remove(extra._r)
    else:
        para.text = text


# --- Slide 5: live storefront + admin dashboard snapshots -------------------
replace_picture(prs.slides[4], 'Picture 6', os.path.join(CAP, 'deck_products.jpg'))
replace_picture(prs.slides[4], 'Picture 9', os.path.join(CAP, 'deck_admin.jpg'))

# --- Slide 10: fresh virtual try-on snapshot --------------------------------
replace_picture(prs.slides[9], 'Picture 20', os.path.join(CAP, 'deck_tryon.jpg'))

# --- Slide 10 copy: reflect current implementation --------------------------
tryon_bullets = shape_by_name(prs.slides[9], 'TextBox 8')
set_paragraph_text(tryon_bullets, 1, 'Three.js 3D overlay pivots with head pose', run_index=1)
set_paragraph_text(tryon_bullets, 3, 'Face-measured frame-size recommendation', run_index=1)
set_paragraph_text(tryon_bullets, 4, 'Snapshot download for sharing', run_index=1)

# --- Slide 4 copy: frame-size selection + 3D overlay ------------------------
slide4 = prs.slides[3]
set_paragraph_text(
    shape_by_name(slide4, 'TextBox 18'),
    0,
    'Persistent cart, frame-size selection, COD or online payment, address and prescription capture.',
    run_index=0,
)
set_paragraph_text(
    shape_by_name(slide4, 'TextBox 30'),
    0,
    'Webcam/photo face tracking, 3D overlay and snapshot download.',
    run_index=0,
)

# --- Slide 15: current frontend stack --------------------------------------
slide15 = prs.slides[14]
set_paragraph_text(shape_by_name(slide15, 'TextBox 9'), 0, 'React 19  ·  Vite 8', run_index=0)
set_paragraph_text(
    shape_by_name(slide15, 'TextBox 10'),
    0,
    'SPA · Axios · MediaPipe + Three.js try-on',
    run_index=0,
)

prs.save(OUT)
print('saved', OUT, os.path.getsize(OUT), 'bytes')

# --- verify ---------------------------------------------------------------
check = Presentation(OUT)
print('slides:', len(check.slides.__iter__.__self__._sldIdLst))
for i in (5, 10):
    pics = [sh for sh in check.slides[i - 1].shapes if sh.shape_type == 13]
    for p in pics:
        print(f'slide {i}: {p.name} {p.image.size} {p.width}x{p.height}')
print('slide 10 bullets:')
for p in shape_by_name(check.slides[9], 'TextBox 8').text_frame.paragraphs:
    print(' ', p.text)
print('slide 15 frontend:', shape_by_name(check.slides[14], 'TextBox 9').text_frame.text,
      '|', shape_by_name(check.slides[14], 'TextBox 10').text_frame.text)
