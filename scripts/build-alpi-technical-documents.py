#!/usr/bin/env python3
"""Build a reference-only ALPI document index from verified public product download panels."""
import argparse, concurrent.futures, json, re, urllib.parse, urllib.request
from urllib import robotparser
from collections import defaultdict
from pathlib import Path
from lxml import html

BASE='alpirubinetterie.com'
UA='HydropolisStudio ALPI documents metadata'
def code(x):
    return re.sub('[^A-Z0-9]','',str(x or '').upper())
def trusted(u):
    p=urllib.parse.urlsplit(u)
    return p.scheme=='https' and p.netloc==BASE and p.path.startswith('/wp-content/uploads/') and not p.query

ap=argparse.ArgumentParser()
ap.add_argument('--catalogue',type=Path,required=True)
ap.add_argument('--official-index',type=Path,required=True)
ap.add_argument('--popups',type=Path,action='append',required=True)
ap.add_argument('--robots',type=Path,required=True)
ap.add_argument('--output',type=Path,required=True)
ap.add_argument('--asset-checks',type=Path,required=True)
ap.add_argument('--workers',type=int,default=5)
a=ap.parse_args()
rp=robotparser.RobotFileParser();rp.parse(a.robots.read_text().splitlines())
official=defaultdict(set)
for x in json.loads(a.official_index.read_text())['products']:
    official[x['id']].add(code(x['reference']))
rows=json.loads(a.catalogue.read_text())
indexed=defaultdict(list)
for row in rows:
    indexed[code(row['reference'])].append(row)
candidate=defaultdict(dict)
wanted=set()
for directory in a.popups:
    for source in sorted(directory.glob('alpi-popup-*.html')):
        pid=source.stem.rsplit('-',1)[-1]
        try:d=html.parse(str(source))
        except (ValueError,TypeError):continue
        source_ref=d.xpath('string(.//span[contains(@class,"grid-item__codice")])').strip()
        n=code(source_ref)
        # Bind official panel to product-card ID and then to EXACT normalized catalogue ref.
        if n not in official[pid] or n not in indexed:continue
        matches=indexed[n]
        if len({(r['collection'],r['base']) for r in matches})>1:continue
        row=matches[0]
        specific=code(row['base'])
        for el in d.xpath('.//ul[contains(@class,"product_download_list")]//a[@href]'):
            label=code(el.text_content())
            u=el.get('href')
            if not trusted(u) or not rp.can_fetch(UA,u):continue
            low=u.lower()
            if re.search(r'(DISEGNO2D|DRAWING2D|DESSIN2D)',label) and re.search(r'\.(jpeg|jpg|png|pdf)$',low): kind='drawing'
            elif re.search(r'(SCHEDATECNICA|FICHETECHNIQUE|TECHNICALSHEET|DATASHEET)',label) and low.endswith('.pdf'): kind='technicalSheet'
            else:continue
            # The official card links the document so exact SKU accepts it. Same physical
            # base variants are safe ONLY for a drawing matching that exact base filename.
            stem=Path(urllib.parse.unquote(urllib.parse.urlsplit(u).path)).stem
            stem=code(re.sub(r'[_-]D$', '',stem,flags=re.I))
            if kind=='drawing' and stem not in {n,specific}:continue
            selection={row['reference']:'exact'}
            if kind=='drawing' and stem==specific:
                for r in rows:
                    if r['base']==row['base'] and r['collection']==row['collection']:
                        selection.setdefault(r['reference'],'same-model')
            record={'url':u,'type':'pdf' if low.endswith('.pdf') else 'image','publishedReference':source_ref,'officialProductId':pid,'source':'ALPI · Téléchargements du produit'}
            for ref,match in selection.items():
                k=(kind,u)
                item=(2 if match=='exact' else 1,{**record,'match':match})
                if k not in candidate[ref] or item[0]>candidate[ref][k][0]:candidate[ref][k]=item
            wanted.add(u)
existing=json.loads(a.asset_checks.read_text()) if a.asset_checks.exists() else {}
def validate(u):
    try:
        req=urllib.request.Request(u,headers={'User-Agent':UA,'Accept':'image/*, application/pdf','Range':'bytes=0-63'})
        with urllib.request.urlopen(req,timeout=12) as res:
            if res.geturl()!=u:return u,None
            mime=res.headers.get_content_type()
            sig=res.read(16)
            good=(sig.startswith(b'%PDF-') and mime=='application/pdf') or (sig.startswith(b'\xff\xd8\xff') and mime=='image/jpeg') or (sig.startswith(b'\x89PNG\r\n\x1a\n') and mime=='image/png')
            return u,{'mime':mime,'status':res.status} if good else None
    except Exception:return u,None
with concurrent.futures.ThreadPoolExecutor(max_workers=a.workers) as executor:
    for u,v in executor.map(validate, sorted(wanted-existing.keys())):
        if v:existing[u]=v
a.asset_checks.write_text(json.dumps(existing,indent=2,sort_keys=True)+'\n')
result={}
for ref,options in sorted(candidate.items()):
    for kind in ('drawing','technicalSheet'):
        available=[(rank,o) for (cat,u),(rank,o) in options.items() if cat==kind and u in existing]
        if not available:continue
        high=max(a for a,_ in available)
        best=[el for r,el in available if r==high]
        if len(best)!=1:continue
        result.setdefault(ref,{})[kind]=best[0]
summary={'references':len(result),'drawings':sum('drawing' in o for o in result.values()),'technicalSheets':sum('technicalSheet' in o for o in result.values()),'verifiedAssets':len({v['url'] for o in result.values() for v in o.values()})}
a.output.write_text(json.dumps({'source':'ALPI Rubinetterie · site officiel','coverage':summary,'references':result},ensure_ascii=False,separators=(',',':'))+'\n')
print(json.dumps(summary))
