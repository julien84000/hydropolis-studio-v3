#!/usr/bin/env python3
"""Download verified Alpi drawings and generate print-readable, static previews."""
import concurrent.futures, hashlib, io, json, ssl, urllib.parse, urllib.request
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[1]/'public'
f=root/'alpi-technical-documents.json'
data=json.loads(f.read_text())
output=root/'alpi-drawings'
output.mkdir(exist_ok=True)
urls=sorted({d['drawing']['url'] for d in data['references'].values() if d.get('drawing',{}).get('type')=='image'})
def convert(u):
    p=urllib.parse.urlsplit(u)
    if not(p.scheme=='https' and p.hostname=='alpirubinetterie.com' and p.path.startswith('/wp-content/uploads/')):return u,None
    key=hashlib.sha256(u.encode()).hexdigest()[:16]
    target=output/(key+'.webp')
    if target.exists():return u,'/alpi-drawings/'+target.name
    for _ in range(2):
        try:
            req=urllib.request.Request(u,headers={'User-Agent':'HydropolisStudio ALPI documents metadata','Accept':'image/*'})
            with urllib.request.urlopen(req,timeout=10) as r:
                if r.geturl()!=u or r.headers.get_content_type() not in ('image/jpeg','image/png'):return u,None
                b=r.read(8_000_001)
            if len(b)>8_000_000:return u,None
            img=Image.open(io.BytesIO(b))
            if img.width<80 or img.height<80 or img.width*img.height>30_000_000:return u,None
            img.thumbnail((1800,1800))
            img.convert('RGB').save(target,'WEBP',lossless=True,method=4)
            return u,'/alpi-drawings/'+target.name
        except Exception:continue
    return u,None
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as w: previews=dict(w.map(convert,urls))
for entry in data['references'].values():
    d=entry.get('drawing')
    if d and previews.get(d['url']):d['localPreview']=previews[d['url']]
data['coverage']['staticPreviews']=sum(bool(v) for v in previews.values())
f.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
print(data['coverage'])
