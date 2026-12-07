from pptx import Presentation
import os

BASE = os.path.dirname(os.path.abspath(__file__))
DECK = os.path.join(BASE, 'Eyvora_Updated_Deck.pptx')

prs = Presentation(DECK)
slide = prs.slides[8]


def shape(name):
    for sh in slide.shapes:
        if sh.name == name:
            return sh
    raise KeyError(name)


def set_text(name, text):
    sh = shape(name)
    para = sh.text_frame.paragraphs[0]
    if para.runs:
        para.runs[0].text = text
        for extra in list(para.runs[1:]):
            extra._r.getparent().remove(extra._r)
    else:
        para.text = text
    print(f'{name}: {text}')


# Remove the stray "." left behind by the previous edit.
stray = shape('TextBox 39')
stray._element.getparent().remove(stray._element)
print('removed stray TextBox 39')

# Repair the truncated / missing punctuation.
set_text('TextBox 28', 'Built from the committed order + verified transaction.')
set_text('TextBox 36', 'Status, attempts, timestamp and a short error — no bodies or credentials.')

prs.save(DECK)
print('saved', DECK, os.path.getsize(DECK), 'bytes')

# Verify
check = Presentation(DECK)
s = check.slides[8]
print('slide 9 shapes:', len(s.shapes))
for name in ('TextBox 28', 'TextBox 36', 'TextBox 39'):
    found = [sh for sh in s.shapes if sh.name == name]
    print(name, 'present' if found else 'removed', found[0].text_frame.text if found else '')
