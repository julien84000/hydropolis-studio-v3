#!/usr/bin/env python3
"""Read a saved official Alpi FR catalogue. Never infer a SKU from a collection photo."""
import json,re,sys
from pathlib import Path
from urllib.parse import urlparse,unquote
from lxml import html

root=Path(__file__).resolve().parents[1]
html_file=Path(sys.argv[1])
norm=lambda value:re.sub('[^A-Z0-9]','',str(value or '').upper())
finish={'cromo':'CR','bianco-opaco':'BI','nero-opaco':'NE','nickel-spazzolato':'NK',
        'gun-metal-spazzolato-pvd':'PGS','oro-pvd':'POR','oro-inglese-pvd':'POI','oro-spazzolato-pvd':'POS',
        'perle-pvd':'PRS','bronzo':'BR'}
catalog=json.loads((root/'public/alpi_catalog_2025.json').read_text())
rows={}
for row in catalog:
    rows.setdefault(norm(row['reference']),[]).append(row)
root_page='https://alpirubinetterie.com/fr/produits/'
collections={}; exact={}
def allowed(url):
    u=urlparse(url or '')
    return u.scheme=='https' and u.hostname=='alpirubinetterie.com'
def img_ok(url):
    return allowed(url) and urlparse(url).path.startswith('/wp-content/uploads/')
for li in html.parse(str(html_file)).xpath('//li[@data-gamma]'):
    links=li.xpath('./a[.//div[@data-bg]]')
    if len(links)!=1:continue
    a=links[0]; card=a.xpath('.//div[@data-bg]')[0]
    cover=card.get('data-bg'); source=a.get('href')
    slug=li.get('data-gamma')
    if not img_ok(cover) or not allowed(source): continue
    collections[slug]={'image':cover,'source':source}
    for field,url in card.items():
        attr=field.removeprefix('data-')
        if not field.startswith('data-') or attr not in finish or not img_ok(url):continue
        name=unquote(urlparse(url).path.rsplit('/',1)[-1])
        stem=re.sub(r'\.(?:png|webp|jpe?g)$','',name,flags=re.I)
        stem=re.sub(r'-\d{3,4}x\d{3,4}$','',stem)
        stem=re.sub(r'-su-fondo$','',stem,flags=re.I)
        matches=rows.get(norm(stem),[])
        if len(matches)!=1 or matches[0].get('finishCode')!=finish[attr]:continue
        sku=matches[0]['reference']
        if sku in exact and exact[sku]['image']!=url:raise ValueError(f'Conflicting official photo {sku}')
        exact[sku]={'image':url,'source':source,'filename':name,'finish':finish[attr]}
# Supplement with official media-library records where the complete tariff SKU
# is printed in both filename and title. Generic image or family codes are
# not enough to assign a different finish; multiple alternative URLs are held.
if len(sys.argv)>2:
    candidates={}
    for file in sorted(Path(sys.argv[2]).glob('*.json')):
        for record in json.loads(file.read_text()):
            url=record.get('source_url')
            if not img_ok(url):continue
            name=unquote(urlparse(url).path.rsplit('/',1)[-1])
            stem=re.sub(r'\.(?:png|webp|jpe?g)$','',name,flags=re.I)
            if stem==name:continue
            def true_code(value):
                stripped=re.sub(r'[-_]scaled$','',value,flags=re.I)
                stripped=re.sub(r'[-_](?:F|SU-FONDO|FOTO|LOW)(?:-\d+)?$','',stripped,flags=re.I)
                return norm(stripped)
            code=true_code(stem)
            match=rows.get(code,[])
            if len(match)!=1 or code!=true_code(record.get('title',{}).get('rendered','')):continue
            row=match[0]; sku=row['reference']
            _, unique=candidates.setdefault(sku,(row,{}))
            unique[url]=name
    for sku,(row,unique) in candidates.items():
        if sku in exact or len(unique)!=1:continue
        url,name=next(iter(unique.items()))
        exact[sku]={'image':url,'source':'https://alpirubinetterie.com/wp-json/wp/v2/media',
                    'filename':name,'finish':row['finishCode'] or ''}
dest=root/'public/alpi-gallery-media.json'
dest.write_text(json.dumps({'source':root_page,'collections':collections,'exact':exact},ensure_ascii=False,sort_keys=True,indent=2)+'\n')
print(f'{len(collections)} official collection photos; {len(exact)} SKU filenames with matching finish')
