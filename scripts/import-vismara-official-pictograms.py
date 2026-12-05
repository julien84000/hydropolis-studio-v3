#!/usr/bin/env python3
"""Build a local atlas from the VISMARAVETRO quote wizard and exact model selectors.
The priced 2027 tariff still controls which combinations can be selected.
"""
from concurrent.futures import ThreadPoolExecutor
from html import unescape
from io import BytesIO
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from urllib.request import urlopen
import json
import re
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public'
ORIGIN = 'https://www.vismaravetro.it'
CSS = ORIGIN + '/App_Styles/sass/sprite.min.css'
QUOTE = ORIGIN + '/fr/devis-cabine-de-douche/'
LINK = ORIGIN + '/it/collezione/box-doccia-anta-battente-link'
SERIE = ORIGIN + '/it/collezione/box-doccia-scorrevole-serie-8000'
MODELS = [
    ('link', 'angle', 'ANGOLO', LINK + '/box-doccia-angolo'),
    ('link', 'niche', 'NICCHIA', LINK + '/box-doccia-nicchia'),
    ('link', 'trois', 'PARETE', LINK + '/box-doccia-parete'),
    ('serie 8000', 'niche', 'NICCHIA', SERIE + '/box-doccia-nicchia'),
    ('serie 8000', 'angle', 'ANGOLO', SERIE + '/box-doccia-angolo'),
]
INSTALL = dict(niche='nicchia', angle='angolo', arrondi='angolo-tonda',
               trois='parete', muret='sopramuro', baignoire1='sopravasca')
OPEN_TYPES = {'1088':'niche', '1089':'angle', '1090':'arrondi', '1091':'trois',
              '1092':'muret', '1093':'baignoire1'}
OPEN_KINDS = {'207':'swing', '208':'none', '102':'fold', '100':'slide'}
DATA = json.loads((OUT/'vismara_tariff_2027.json').read_text())
IDS = {r['id'] for r in DATA['recipes']}

def get(url):
    assert urlsplit(url).hostname == 'www.vismaravetro.it', url
    with urlopen(url, timeout=18) as r:
        return r.read()

rules = dict(re.findall(r'([^{}]+)\{([^{}]+)\}', get(CSS).decode().lstrip('\ufeff')))
entries = {}
def asset(key, selector, frames, ref, frame=None):
    url = re.search(r'url\(([^)]+)\)', rules[selector]).group(1).strip('"\'')
    entries[key] = (urljoin(CSS, url), frames, frame, ref)

for key, slug in INSTALL.items():
    asset('layout:'+key, '.sprite.installazione-'+slug, 2, QUOTE, 0)
for selector in rules:
    m = re.fullmatch(r'\.sprite\.apertura-(\d+)-(\d*)', selector)
    if not m or m[1] not in OPEN_TYPES: continue
    if not m[2] and m[1]=='1090':
        asset('opening:pentagone:swing', selector, 10, QUOTE, 0)
    elif m[2] in OPEN_KINDS:
        asset('opening:'+OPEN_TYPES[m[1]]+':'+OPEN_KINDS[m[2]], selector, 10, QUOTE, 0)

pattern = re.compile(r'"@type"\s*:\s*"ProductModel"\s*,\s*"image"\s*:\s*"([^"]+)"\s*,\s*"name"\s*:\s*"([^"]+)"\s*,\s*"category"\s*:\s*"([^"]+)"')
with ThreadPoolExecutor(max_workers=8) as pool:
    pages = list(pool.map(lambda p: get(p[3]).decode(), MODELS))
for (collection, shape, category, url), html in zip(MODELS,pages):
    for image, name, actual_category in pattern.findall(html):
        key = shape+':'+collection+':'+unescape(name).replace(' ','').upper()
        if actual_category.strip()!=category or key not in IDS: continue
        entries['model:'+key] = (unescape(image), 1, 0, url)

for key in ('model:angle:link:KA+KA','model:angle:link:K2+KG','model:niche:serie 8000:C3'):
    assert key in entries, key

def picture(item):
    key, (url, frames, frame, _) = item
    im = Image.open(BytesIO(get(url))).convert('RGBA')
    if frames>1:
        assert im.width % frames == 0, (key, im.size, frames)
        w=im.width//frames
        i=frames-1 if frame is None else frame
        im=im.crop((i*w,0,(i+1)*w,im.height))
    white=Image.new('RGBA',im.size,'white')
    white.alpha_composite(im)
    im=ImageOps.contain(white.convert('RGB'),(156,142),Image.Resampling.LANCZOS)
    return im

columns=8
rows=(len(entries)+columns-1)//columns
atlas=Image.new('RGB',(columns*156,rows*142),'white')
with ThreadPoolExecutor(max_workers=8) as pool:
    for i,im in enumerate(pool.map(picture,entries.items())):
        x,y=(i%columns)*156,(i//columns)*142
        atlas.paste(im,(x+(156-im.width)//2,y+(142-im.height)//2))
atlas.save(OUT/'vismara-2027-media/official-pictograms.webp','WEBP',quality=90,method=6)
manifest={'columns':columns,'rows':rows,'tiles':{key:i for i,key in enumerate(entries)},
          'sources':{'wizard':QUOTE,'models':{key[6:]:v[3] for key,v in entries.items() if key.startswith('model:')}}}
(OUT/'vismara-2027-pictograms.js').write_text('/* Official Vismaravetro quote wizard and model selector pictograms. */\nwindow.HydroVismaraPictograms='+json.dumps(manifest,separators=(',',':'),ensure_ascii=False)+';\n')
print(f'{len(entries)} official pictograms, {len(manifest["sources"]["models"])} exact models.')
