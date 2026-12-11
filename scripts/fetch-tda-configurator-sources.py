#!/usr/bin/env python3
"""Refresh the pages used to verify TDA model media and assembly definitions."""
import concurrent.futures as cf, subprocess as sp, json, pathlib, re, sys, os
if len(sys.argv)!=2: raise SystemExit('Usage: python3 scripts/fetch-tda-configurator-sources.py <output-dir>')
R=pathlib.Path('public/catalog_tda_web.json').resolve()
target=pathlib.Path(sys.argv[1]).resolve();target.mkdir(parents=True,exist_ok=True);os.chdir(target)
catalog=json.loads(R.read_text())
catalog.append({"collection":"Sopravasca","manufacturerUrl":"https://www.tda.it/en/shower-enclosures/sopravasca/"})
def fetch(url,file):
 f=pathlib.Path(file)
 if not f.exists(): sp.run(['curl','-LfSs','--max-time','25','--proto','=https',url,'-o',file],check=False)
 return f.read_text(errors='replace') if f.exists() else ''
with cf.ThreadPoolExecutor(12) as ex:
 collections=list(ex.map(lambda p:(p['collection'],p['manufacturerUrl'],fetch(p['manufacturerUrl'],'series-'+p['collection'].lower().replace(' ','-')+'.html')),catalog))
 lines=[]
 for c,u,h in collections:
  for m in re.finditer(r'<a\s+href="([^"]+)">\s*<img[^>]+src="([^"]+)',h):
   p,im=m.groups()
   if p.startswith(u) and p!=u and '/images/famiglie/' in im:
    id=im.split('/')[-1].split('.')[0].upper()
    lines.append([c,id,p,im])
 def parse(l):
  c,id,p,im=l
  h=fetch(p,'model-'+c.lower().replace(' ','-')+'-'+id.lower()+'.html')
  desc=re.search(r'<h2[^>]*>\s*'+re.escape(id)+r'\s*</h2>\s*<p[^>]*>(.*?)</p>',h,re.I|re.S)
  if not desc: desc=re.search(r'<h2 class="text-dark pt-0 [^"]*">[^<]+</h2>\s*<p[^>]*>(.*?)</p>',h,re.I|re.S)
  txt=re.sub('<[^>]+>',' ',desc[1]).strip() if desc else ''
  sheet=re.search(r'href="([^"]+_SCHD_EN\.pdf)"',h,re.I)
  return [c,id,p,im,txt,sheet[1] if sheet else '']
 out=list(ex.map(parse,lines))
 pathlib.Path('official.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
 for c,id,p,im,txt,doc in out: print(c,id,txt,sep='|')
