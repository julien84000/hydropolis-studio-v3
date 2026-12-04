#!/usr/bin/env python3
"""Crop Vismaravetro's supplied 2027 French tariff drawings into a lightweight atlas.
Usage: python scripts/build-vismara-2027-visuals.py VISMARAVETRO_Tarif_2027_FR_rev1.1.pdf
Requires PyMuPDF and Pillow. Matching uses the original orange product code and row.
"""
import json
import re
import sys
from pathlib import Path
import fitz
from PIL import Image, ImageOps

root = Path(__file__).resolve().parents[1]
data = json.loads((root / 'public/vismara_tariff_2027.json').read_text())
pdf = fitz.open(sys.argv[1])
assert len(pdf) == 344, 'Expected 2027 FR rev 1.1 (344 pages)'
dest = root / 'public/vismara-2027-media'
dest.mkdir(exist_ok=True)
types = {'niche':'niche', 'angle':'angle', 'quart de rond':'arrondi', '3 côtés':'trois', 'petite paroi':'muret'}
cells = {}
for n in {r['pdfPage'] for r in data['recipes']}:
    page = pdf[n - 1]
    spans = [s for b in page.get_text('dict')['blocks'] for l in b.get('lines',[]) for s in l['spans']]
    rows = sorted({(s['bbox'][1],types[s['text'].strip()]) for s in spans
                   if s['bbox'][0] < 98 and s['text'].strip() in types})
    for s in spans:
        x,y,*_ = s['bbox']
        code = s['text'].strip()
        if s['color'] != 0xff893e or x < 97 or not re.fullmatch(r'[A-Z][A-Z0-9]{0,3}(?:\+[A-Z][A-Z0-9]{0,3})*',code):
            continue
        if n == 299:
            kind = 'baignoire2' if x > 440 else 'baignoire1'
            rect = fitz.Rect(x-2,y+10,x+96,y+91)
        else:
            kind = next((t for pos,t in reversed(rows) if pos <= y+0.9),None)
            if code == 'TRS': kind = 'pentagone'
            if not kind or y > 571: continue
            rect = fitz.Rect(x-2,y+10,x+63,y+86)
        cells[(n,kind,code)] = rect
def raster(n, rect, dpi):
    pix = pdf[n-1].get_pixmap(dpi=dpi,clip=fitz.Rect(rect),alpha=False)
    return Image.frombytes('RGB',(pix.width,pix.height),pix.samples)

mapping={}
thumbs=[]
for r in data['recipes']:
    n,kind,code = r['pdfPage'],r['type'],'+'.join(r['codes'])
    variant = kind
    if kind == 'walkin':
        variant = next((t for t in ('angle','niche','trois','muret','arrondi') if (n,t,code) in cells),None)
    rect = cells.get((n,variant,code))
    if kind == 'special':
        rect = fitz.Rect(100,717,325,781)
    if not rect:
        raise ValueError(f"No verified diagram for {r['id']} on PDF page {n}")
    img = raster(n,rect,132)
    img = ImageOps.contain(img,(148,135))
    tile = Image.new('RGB',(156,142),'white')
    tile.paste(img,((156-img.width)//2,(142-img.height)//2))
    mapping[r['id']] = [len(thumbs),variant != kind]
    thumbs.append(tile)
cols = 10
rows = (len(thumbs)+cols-1)//cols
atlas = Image.new('RGB',(156*cols,142*rows),'white')
for i,tile in enumerate(thumbs):
    atlas.paste(tile,((i%cols)*156,(i//cols)*142))
atlas.save(dest/'assemblages.webp','WEBP',quality=84,method=6)
out={'columns':cols,'rows':rows,'recipes':mapping}
index={key:data[key] for key in ('year','source','sourceUrl','purchaseDiscount','typologies','recipes')}
(root/'public/vismara-2027-diagrams.js').write_text(
    '/* Generated from the official Vismaravetro 2027 FR rev 1.1 tariff. */\nwindow.HydroVismaraDiagrams='+json.dumps(out,separators=(',',':'),ensure_ascii=False)+';\n'+
    'window.HydroVismaraBrowse='+json.dumps(index,separators=(',',':'),ensure_ascii=False)+';\n',encoding='utf-8')
for name,n,rect in [('serie-f-line',96,[206,82,496,517]),('smack-mk',241,[1,1,558,840])]:
    img = raster(n,rect,110)
    img.thumbnail((500,550))
    img.save(dest/(name+'.webp'),'WEBP',quality=84,method=6)
print(f'{len(thumbs)} diagrams matched; {len(mapping)} assembly visual entries.')
