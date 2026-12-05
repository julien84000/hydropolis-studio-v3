#!/usr/bin/env python3
"""Build the option thumbnails from the supplied Vismaravetro Tarif FR 2027 PDF."""
from pathlib import Path
import sys
import fitz
from PIL import Image, ImageOps

root = Path(__file__).resolve().parents[1] / 'public/vismara-2027-media'
pdf = fitz.open(sys.argv[1])
assert len(pdf) == 344

def build(filename, boxes, ratio=(180, 140)):
    w, h = ratio
    atlas = Image.new('RGB', (4*w, h), 'white')
    for index, (page_num, bounds, contain) in enumerate(boxes):
        page = pdf[page_num - 1]
        rect = fitz.Rect(*[val*(page.rect.width/869 if j%2==0 else page.rect.height/1228) for j,val in enumerate(bounds)])
        pix = page.get_pixmap(matrix=fitz.Matrix(2,2), clip=rect, alpha=False)
        photo = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
        photo = (ImageOps.contain if contain else ImageOps.fit)(photo, ratio)
        atlas.paste(photo,(w*index+(w-photo.width)//2,(h-photo.height)//2))
    atlas.save(root / filename, 'WEBP', quality=88, method=6)

build('handles.webp', [(92,c,i==3) for i,c in enumerate([
    (248,121,426,287),(442,121,620,287),(636,121,815,287),(248,616,426,1048)])])
build('sk-options.webp', [(130,c,False) for c in [
    (248,616,426,794),(442,616,620,794),(442,911,620,1088),(636,911,815,1088)]])
