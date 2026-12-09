#!/usr/bin/env python3
import argparse,fitz,collections,gzip,json,re,io,hashlib
from PIL import Image,ImageChops,ImageDraw
from pathlib import Path
ap=argparse.ArgumentParser(description='Extract isolated, reference-verified Alpi drawings from the split French catalogue')
ap.add_argument('pdf',nargs=2,type=Path)
ap.add_argument('--review-directory',required=True,type=Path)
args=ap.parse_args()
files=args.pdf
root=Path(__file__).resolve().parents[1]
docs=json.loads((root/'public/alpi-technical-documents.json').read_text())['references']
rows=json.load(gzip.open(root/'public/catalog_alpi_supplier.json.gz'))
comp=lambda s:re.sub('[^A-Z0-9]','',s.upper())
places=collections.defaultdict(dict)
for r in rows:
 s=r.get('alpiTariffSource')
 if isinstance(s,dict) and s.get('volume') and s.get('pdfPage'):
  places[(s['volume'],s['pdfPage'])].setdefault((r['base'],r['collection']),[]).append(r)
results={}
out=args.review_directory;out.mkdir(parents=True,exist_ok=True)
for vol,f in enumerate(files,1):
 d=fitz.open(f)
 for idx,p in enumerate(d,1):
  models=places[(vol,idx)]
  if not models:continue
  # The source record's printed page must match the pagination of the split.
  offset=9 if vol==1 else 175
  if any(r['alpiTariffSource']['printedPage']!=idx+offset for rr in models.values() for r in rr):
   raise ValueError(f'Unexpected pagination for volume {vol}, page {idx}')
  draw=[z['rect'] for z in p.get_drawings()]
  imgs=[fitz.Rect(i['bbox']) for i in p.get_image_info()]
  text=[(fitz.Rect(l['bbox']),''.join(s['text'] for s in l['spans']).strip()) for b in p.get_text('dict',flags=fitz.TEXTFLAGS_TEXT)['blocks'] for l in b.get('lines',[]) if 'spans' in l]
  refs=[]
  for t,s in text:
   s=re.sub(r'[.…]+\s*$', '', s).strip()
   code=comp(s)
   if not (150<=t.x0<264 and 82<t.y0<795 and re.fullmatch(r'[A-Z][A-Z0-9/ .-]{2,28}',s) and not re.search(r'€',s)):continue
   hit=[(base,coll) for base,coll in models if comp(base)==code]
   if len(hit)==1:refs.append((t,hit[0]))
  for t,key in refs:
   base,coll=key
   for x in (398.1,425.3):
    thick=.6
    right=x+135.95
    # Match the adjoining middle and right full-width row rules.
    hrs=sorted({round(q.y0,2) for q in draw if q.height<thick and abs(q.x0-x)<.4 and abs(q.x1-right)<.6 and 80<q.y0<798 and any(z.height<thick and abs(z.y0-q.y0)<.3 and abs(z.x1-x)<.45 and z.x0<180 for z in draw if z.width>200)})
    if not hrs:continue
    ends=[h for h in hrs if h>=t.y1+12]
    if not ends:continue
    hi=ends[0]
    lo=max([h for h in hrs if h<t.y0] or [80])
    # Ref must occur only once in the row and share the row with its tariff.
    other={b for u,b in refs if lo<u.y0<hi}
    if other!={key} or not any(150<q.x0<x-2 and t.y0<q.y0<min(t.y0+45,hi) and re.match(r'^€\s*[\d.,]+$',s) for q,s in text):continue
    vs=[v for v in draw if v.width<thick and v.height>38 and abs(v.x0-x)<.4 and abs(v.y1-hi)<1 and max(80,lo-1)<=v.y0<=hi-38]
    if not vs:continue
    top=min(v.y0 for v in vs)
    rect=fitz.Rect(x+1.5,top+.1,right-.1,hi-1.1)
    if any((im&rect).get_area()>min(rect.get_area()*.19,250) for im in imgs):continue
    ink=[z for z in draw if rect.contains(z) and 0.1<z.get_area()<rect.get_area()*.8]
    dims=[s for q,s in text if (q&rect).get_area()>=q.get_area()*.95 and any(c.isdigit() for c in s)]
    if len(ink)<9 or not dims or any('€' in s or re.search(r'(?:REMISE|FRANCO)',s,re.I) for q,s in text if (q&rect).get_area()>q.get_area()*.75 and q.get_area()>0): continue
    ras=p.get_pixmap(matrix=fitz.Matrix(3,3),clip=rect,annots=False)
    img=Image.frombytes('RGB',(ras.width,ras.height),ras.samples)
    box=ImageChops.difference(img,Image.new('RGB',img.size,'white')).convert('L').point(lambda k:255 if k>30 else 0).getbbox()
    if not box or box[2]-box[0]<65 or box[3]-box[1]<55:continue
    l,u,r,b=box;img=img.crop((max(0,l-7),max(0,u-7),min(img.width,r+7),min(img.height,b+7)))
    token=hashlib.sha256((str(vol)+'|'+str(idx)+'|'+base+'|'+coll).encode()).hexdigest()[:16]
    buf=io.BytesIO();img.quantize(colors=24).convert('RGB').save(buf,'WEBP',lossless=True,method=4); bytes=buf.getvalue()
    if not all(r['reference'] in docs for r in models[key]):
     results.setdefault(key,[]).append((token,vol,idx,[round(z,2) for z in rect],img,bytes,[r['reference'] for r in models[key] if r['reference'] not in docs],models[key][0]['alpiTariffSource']['printedPage']))
    break
good=[];refs=set()
for k,x in sorted(results.items()):
 if len(x)!=1:continue
 t,vol,idx,rect,img,bytes,skus,pp=x[0]
 if refs.intersection(skus):continue
 refs.update(skus);good.append((k,x[0]))
 (out/(t+'.webp')).write_bytes(bytes)
(out/'manifest.json').write_text(json.dumps([{ 'base':k[0],'collection':k[1],'id':t,'volume':v,'pdfPage':i,'rect':r,'references':s,'printedPage':p} for k,(t,v,i,r,_,_,s,p) in good],separators=(',',':')))
print('drawing crops',len(good),'refs',len(refs),'bytes',sum(len(x[5]) for _,x in good),'colls',collections.Counter(k[1] for k,_ in good))
for n in range(0,len(good),80):
 entries=good[n:n+80];sheet=Image.new('RGB',(1080,((len(entries)+9)//10)*111),'white');paint=ImageDraw.Draw(sheet)
 for j,(k,(_,_,_,_,im,_,_,p)) in enumerate(entries):
  im=im.copy();im.thumbnail((104,90));x=(j%10)*108;y=(j//10)*111;sheet.paste(im,(x+(108-im.width)//2,y));paint.text((x+1,y+92),k[0]+' p'+str(p),fill='black')
 sheet.save(out/f'contact-{n//80}.png')
