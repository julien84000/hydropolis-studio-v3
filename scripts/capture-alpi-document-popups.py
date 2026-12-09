#!/usr/bin/env python3
"""Snapshot public ALPI product-download popups, via manufacturer's own public product cards."""
import argparse, concurrent.futures, json, re, urllib.parse, urllib.request
from urllib import robotparser
from pathlib import Path
from lxml import html
BASE='https://alpirubinetterie.com'
POPUP=BASE+'/wp-admin/admin-ajax.php'
UA='HydropolisStudio ALPI documents metadata'
n=lambda x:re.sub('[^A-Z0-9]','',x.upper())

ap=argparse.ArgumentParser()
ap.add_argument('official_index',type=Path)
ap.add_argument('out',type=Path)
ap.add_argument('--limit',type=int,default=80)
ap.add_argument('--workers',type=int,default=4)
a=ap.parse_args()
a.out.mkdir(parents=True,exist_ok=True)
robots=a.out/'robots.txt'
if not robots.exists():
    with urllib.request.urlopen(BASE+'/robots.txt',timeout=25) as r: robots.write_bytes(r.read(65536))
rp=robotparser.RobotFileParser();rp.parse(robots.read_text().splitlines())
assert rp.can_fetch(UA, POPUP), 'ALPI robots rules prohibit this resource'
official=json.loads(a.official_index.read_text())['products']
seen=set()
order=[]
for row in sorted(official,key=lambda r:(0 if r['reference'].startswith('INC ') else 1 if r['collection'] in ('Allen','London','Una18','Portofino') else 2)):
    if row['id'] not in seen:
        seen.add(row['id'])
        order.append(row)
def one(row):
    p=a.out/f'alpi-popup-{row["id"]}.html'
    if p.exists() and p.stat().st_size>100:return 'cached'
    post=urllib.parse.urlencode({'action':'webkolm_ajax_product_popup','post_id':row['id']}).encode()
    try:
        req=urllib.request.Request(POPUP,data=post,headers={'User-Agent':UA,'Accept':'text/html','Content-Type':'application/x-www-form-urlencoded'})
        with urllib.request.urlopen(req,timeout=12) as res:
            if res.geturl()!=POPUP:raise ValueError('unexpected redirect')
            body=res.read(750_000)
        d=html.fromstring(body)
        ref=d.xpath('string(.//span[contains(@class,"grid-item__codice")])')
        if not ref or n(ref)!=n(row['reference']):return 'mismatch'
        p.write_bytes(body)
        return 'captured'
    except Exception as e:return type(e).__name__
selected=[r for r in order if not (a.out/f'alpi-popup-{r["id"]}.html').exists()][:a.limit]
with concurrent.futures.ThreadPoolExecutor(max_workers=a.workers) as ex:
    for row,status in zip(selected,ex.map(one,selected)):
        print(row['id'],row['reference'],status,flush=True)
