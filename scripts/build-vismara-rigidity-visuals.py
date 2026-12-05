#!/usr/bin/env python3
"""Crop the ten rigidity illustrations from the supplied Vismaravetro 2027 tariff."""
from pathlib import Path
import sys
import fitz
from PIL import Image, ImageOps

root = Path(__file__).resolve().parents[1]
pdf = fitz.open(sys.argv[1])
assert len(pdf) == 344
# Coordinates were checked on the artwork of PDF pages 328–329, normalized here.
boxes = [(328,(259,114,544,268)),(328,(259,294,544,448)),(328,(259,477,544,631)),
         (329,(248,115,525,269)),(329,(537,115,815,269)),(329,(248,294,525,448)),
         (329,(537,294,815,448)),(329,(248,477,525,631)),(329,(537,477,815,631)),
         (329,(248,659,525,813))]
atlas = Image.new("RGB",(4*280,3*160),"white")
for index,(page_no,box) in enumerate(boxes):
    page = pdf[page_no-1]
    clip = fitz.Rect(*[val*(page.rect.width/869 if j%2==0 else page.rect.height/1228) for j,val in enumerate(box)])
    pix = page.get_pixmap(matrix=fitz.Matrix(2,2),clip=clip,alpha=False)
    img = Image.frombytes("RGB",(pix.width,pix.height),pix.samples)
    img = ImageOps.fit(img,(280,160),method=Image.Resampling.LANCZOS)
    atlas.paste(img,((index%4)*280,(index//4)*160))
atlas.save(root/"public/vismara-2027-media/rigidity.webp","WEBP",quality=86,method=6)
