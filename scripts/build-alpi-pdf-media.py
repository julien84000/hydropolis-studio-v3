#!/usr/bin/env python3
"""Extract embedded ALPI price-list product photos; never crop text/drawings.
Usage: python scripts/build-alpi-pdf-media.py <split-a.pdf> <split-b.pdf> [--preview]
"""
import argparse, collections, hashlib, io, json, re
from pathlib import Path
import fitz
from PIL import Image, ImageChops, ImageDraw

args=argparse.ArgumentParser(description=__doc__)
args.add_argument('pdf',nargs=2,type=Path);args.add_argument('--preview',action='store_true')
args=args.parse_args()
root=Path(__file__).resolve().parents[1]
public=root/'public'
catalog=json.loads((public/'alpi_catalog_2025.json').read_text())
official=json.loads((public/'alpi-product-media.json').read_text())
compact=lambda s:re.sub(r'[^A-Z0-9]','',s.upper())
codes=collections.defaultdict(set)
for row in catalog:
 b=row.get('base','')
 if b and re.search(r'\d',b):codes[compact(b)].add(b)
for key in list(codes):
 if len(codes[key])!=1:del codes[key]
out={}
rows=[]
def box(data):
 return fitz.Rect(data)
def add(doc,page,xref,rect,base,digest,src,printed):
 try:
  origin=doc.extract_image(xref)
  if not origin:return
  color=Image.open(io.BytesIO(origin['image'])).convert('RGBA')
  mask=origin.get('smask')
  if mask and mask!=xref:
   alpha=Image.open(io.BytesIO(doc.extract_image(mask)['image'])).convert('L')
   if alpha.size==color.size:color.putalpha(alpha)
  if color.width<24 or color.height<24:return
  white=Image.new('RGBA',color.size,'white')
  white.alpha_composite(color); photo=white.convert('RGB')
  background=Image.new('RGB',photo.size,'white')
  difference=ImageChops.difference(photo,background).convert('L').point(lambda p:255 if p>30 else 0)
  crop=difference.getbbox()
  if not crop:return
  coverage=difference.histogram()[255]/(photo.width*photo.height)
  if not 0.035<=coverage<=0.98:return
  # The left-hand product-only raster must have meaningful visual complexity.
  if len(photo.quantize(colors=32).getcolors() or [])<7:return
  w,h=photo.size;score=w*h
  # Ignore decorative/ambiguous repeated artwork across different exact models.
  rows.append((digest,base,score,photo,src,printed,page.number+1,[round(v,1) for v in rect],xref))
 except (ValueError,OSError,RuntimeError,KeyError):return

for name in args.pdf:
 doc=fitz.open(name)
 fingerprint=hashlib.sha256(name.read_bytes()).hexdigest()
 for page in doc:
  images=[x for x in page.get_image_info(xrefs=True) if x.get('xref') and box(x['bbox']).x1<=185 and
   box(x['bbox']).y0>=78 and box(x['bbox']).height>=23 and box(x['bbox']).width>=20]
  if not images:continue
  blocks=[x for block in page.get_text('dict',flags=fitz.TEXTFLAGS_TEXT)['blocks'] for x in block.get('lines',[]) if 'spans' in x]
  lines=[(box(x['bbox']),''.join(span['text'] for span in x['spans']).strip()) for x in blocks]
  prices=[r for r,t in lines if 160<=r.x0<=403 and re.match(r'^€\s*[\d.,]+$',t)]
  # Row horizontal rules run from the left image column into the price/spec area.
  dividers=sorted({round(r.y0,1) for d in page.get_drawings() if (r:=d['rect']).height<.6 and r.x0<185 and r.x1>=380 and r.y0>80})
  if not dividers:continue
  number=[t for r,t in lines if r.y0>795 and 240<r.x0<340 and re.fullmatch(r'\d{1,3}',t)]
  printed=int(number[0]) if len(number)==1 else None
  labels=[]
  for r,t in lines:
   if not (160<r.x0<245 and 90<r.y0<790):continue
   text=re.sub(r'\s*[.…]+\s*$','',t)
   if not re.fullmatch(r'[A-Z][A-Z0-9/ .-]{2,25}',text):continue
   key=compact(text)
   if key not in codes:continue
   if not any(r.y0<=p.y0<=r.y0+39 for p in prices):continue
   labels.append((r,next(iter(codes[key]))))
  cuts=[80,*dividers,797]
  for im in images:
   r=box(im['bbox'])
   cy=(r.y0+r.y1)/2
   interval=next(((lo,hi) for lo,hi in zip(cuts,cuts[1:]) if lo<cy<hi),None)
   if not interval:continue
   lo,hi=interval
   if r.y0<lo-2 or r.y1>hi+2:continue
   if sum(box(x['bbox']).intersects(fitz.Rect(0,lo,185,hi)) for x in images)!=1:continue
   matches=[(br,base) for br,base in labels if lo<=br.y0<=hi]
   if len(set(base for _,base in matches))!=1:continue
   br,base=matches[0]
   # Do not reinterpret a catalogue illustration as finish-specific evidence.
   add(doc,page,im['xref'],r,base,im['digest'].hex(),fingerprint,printed)

byDigest=collections.defaultdict(set)
for digest,key,*other in rows:byDigest[digest].add(compact(key))
for row in sorted(rows,key=lambda x:x[2],reverse=True):
 digest,key,_,photo,src,printed,pdfPage,rect,xref=row
 if len(byDigest[digest])!=1 or compact(key) in official['models']:continue
 out.setdefault(compact(key),row)
if args.preview:
 p=Path('/tmp/alpi-pdf-contacts');p.mkdir(exist_ok=True)
 batch=144
 for i in range(0,len(out),batch):
  entries=sorted(out.items())[i:i+batch]
  contact=Image.new('RGB',(960,((len(entries)+11)//12)*78),'white');draw=ImageDraw.Draw(contact)
  for n,(code,r) in enumerate(entries):
   photo=r[3].copy();photo.thumbnail((72,56));x=(n%12)*80;y=(n//12)*78
   contact.paste(photo,(x+(80-photo.width)//2,y))
   draw.text((x+1,y+57),code,fill='black')
  contact.save(p/f'{i//batch+1}.jpg',quality=84)
 print('Candidates',len(out),'before disambiguation',len(rows));raise SystemExit()
manifest={'schema':1,'kind':'model-only','source':'Catalogue tarifaire ALPI France 2024–2025, PDF fourni','models':{}}
directory=public/'alpi-pdf-media';directory.mkdir(exist_ok=True)
for code,row in sorted(out.items()):
 digest,reference,_,photo,src,printed,pdfPage,rect,xref=row
 photo.thumbnail((500,500))
 photo.save(directory/(code.lower()+'.webp'),format='WEBP',method=4,quality=86)
 manifest['models'][code]={'reference':reference,'image':'/alpi-pdf-media/'+code.lower()+'.webp',
   'quality':'model-only','source':'Catalogue ALPI France, photo de l’article · finition illustrative',
   'printedPage':printed,'pdfPage':pdfPage,'pdfSha256':src,'imageRect':rect,'pdfXref':xref}
(public/'alpi-pdf-media.json').write_text(json.dumps(manifest,ensure_ascii=False,separators=(',',':'))+'\n')
print('Models:',len(out))
