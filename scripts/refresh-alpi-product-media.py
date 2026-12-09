#!/usr/bin/env python3
"""Build a static Alpi media index from captured public collection cards and media records.

Usage: refresh-alpi-product-media.py PAGES [MEDIA_JSON_PAGES]
PAGES contains index.html (FR products) and <collection-slug>.html for each linked collection.
Never infer order references, prices, or compatibility from an image filename.
"""
import json
import re
import sys
from collections import defaultdict
from pathlib import Path
from urllib.parse import unquote, urlparse
from lxml import html

root = Path(__file__).resolve().parents[1]
public = root / 'public'
source = 'https://alpirubinetterie.com/fr/produits/'
media_source = 'https://alpirubinetterie.com/wp-json/wp/v2/media'
pages = Path(sys.argv[1])
norm = lambda value: re.sub(r'[^A-Z0-9]', '', str(value or '').upper())
rows = json.loads((public / 'alpi_catalog_2025.json').read_text())
refs = {norm(r['reference']): r for r in rows}
bases = defaultdict(list)
for row in rows:
    bases[norm(row['base'])].append(row)

known_codes = refs.keys() | bases.keys()
metal = r'(?:PGS|POR|POI|POS|PRS|CR|NK|BI|NE|BR)'
def additional_targets(code, pic, slug):
    # The manufacturer writes a variable metal slot as an ellipsis. Keep
    # the fixed material code, and never match a different diameter/model.
    if slug == 'fred':
        template = re.match(r'^([A-Z]+[0-9]+)…(BI|NE|MBO|MNO)_F(?:-\d+)?-\d+x\d+\.', filename(pic), re.I)
        if template:
            prefix, material = (part.upper() for part in template.groups())
            return {base_of(row) for row in rows if row['collection']=='FRED'
                    and re.fullmatch(prefix + metal + material, norm(row['reference']))}
    # The published code writes the length before the finish, unlike
    # the tariff. Other finishes are only indicative; preserve the length.
    arm = re.fullmatch(r'(FDB001)(150|250)CR', norm(code))
    if arm and slug == 'fred':
        return {base_of(row) for row in rows if row['collection']=='FRED'
                and re.fullmatch(arm[1] + metal + arm[2], norm(row['reference']))}
    # These explicitly coded Le Grand accessory finishes appear in the
    # tariff as individual rows rather than grouped colour variants.
    accessory = re.fullmatch(r'(LG(?:010|020|030|045|050|060|071|080))CR', norm(code))
    if accessory and slug == 'accessoires-le-grand':
        return {base_of(row) for row in rows if row['collection']=='LEGRAND'
                and re.fullmatch(accessory[1] + r'(?:OI|OR|OS)', norm(row['reference']))}
    return set()

def asset(url):
    u = urlparse(url or '')
    return u.scheme == 'https' and u.hostname == 'alpirubinetterie.com' and u.path.startswith('/wp-content/uploads/') and re.search(r'\.(jpg|jpeg|png|webp)$', u.path, re.I)

def filename(url):
    return unquote(urlparse(url).path.rsplit('/', 1)[-1])

def filecode(value):
    name = re.sub(r'\.(jpg|jpeg|png|webp)$', '', value, flags=re.I)
    name = re.sub(r'-(?:\d{2,4}x\d{2,4}|scaled)$', '', name, flags=re.I)
    mark = re.search(r'[-_](F|FOTO|D|SU-FONDO|LOW)(?:-\d+)?$', name, flags=re.I)
    return norm(name[:mark.start()] if mark else name), 'drawing' if mark and mark[1].upper() == 'D' else 'photo'

def same_asset(url):
    path = urlparse(url).path.lower()
    return re.sub(r'-(\d{2,4}x\d{2,4}|scaled)(?=\.[^.]+$)', '', path)

def base_of(row):
    # Keep physical handle variants distinct in the data, even when UI groups them together.
    return norm(row['base'])

exact_options = defaultdict(dict)
preview_options = defaultdict(dict)
listing = html.parse(str(pages / 'index.html'))
collections = {
    li.get('data-gamma'): li.xpath('string(./a[.//div[@data-bg]]/@href)')
    for li in listing.xpath('//li[@data-gamma]')
}
collections = {k:v for k,v in collections.items() if v.startswith('https://alpirubinetterie.com/fr/collezioni/')}
missing = [slug for slug in collections if not (pages / (slug + '.html')).exists()]
if missing:
    raise SystemExit('Missing official collection pages: ' + ', '.join(missing))

def candidate(bucket, key, image, url, reference, kind, score, **extra):
    item = {'image': image, 'source': url, 'reference': reference, 'kind': kind, **extra}
    canonical = same_asset(image)
    old = bucket[key].get(canonical)
    if old is None or score > old[0]:
        bucket[key][canonical] = score, item

cards = set()
for slug, page_url in [('index', source), *sorted(collections.items())]:
    d = listing if slug == 'index' else html.parse(str(pages / (slug + '.html')))
    for card in d.xpath("//li[@data-id and contains(concat(' ',normalize-space(@class),' '),' product-item ')]"):
        code = (card.get('data-code') or card.xpath("string(.//span[contains(@class,'grid-item__codice')])")).strip()
        pic = card.xpath('string(./a/div[@data-bg]/@data-bg)')
        if not code or not asset(pic):
            continue
        cards.add((card.get('data-id'), norm(code), same_asset(pic)))
        key, kind = filecode(filename(pic))
        row = refs.get(norm(code))
        if row and kind == 'photo':
            # HTML names the exact SKU. If the file identifies a different known SKU,
            # it is a model illustration at most, not an exact published finish.
            own = key in {norm(row['reference']), base_of(row)}
            foreign = key in known_codes and not own
            if not foreign:
                candidate(exact_options, row['reference'], pic, page_url, code, kind, 2 if own else 1, finish=row['finishCode'] or '')
        # A manufacturer file named after another physical base (e.g. LO41L163D)
        # is useful to browse that model, but cannot certify its precise SKU/finish.
        matched = refs.get(key)
        model = base_of(matched) if matched else key
        targets = {model} if model in bases else set()
        if row:
            targets.add(base_of(row))
        aliases = additional_targets(code, pic, slug)
        for target in targets | aliases:
            matching_rows = bases[target]
            owners = {r['collection'] for r in matching_rows}
            if len(owners) != 1 or (row and base_of(row) != target and row['collection'] not in owners):
                continue
            if target != model and model in bases and target not in aliases:
                continue
            if kind == 'drawing' and key not in {target, norm(code)}:
                continue
            candidate(preview_options, target, pic, page_url, code, kind, 5 if kind == 'photo' else 1)

if len(sys.argv) > 2:
    for path in sorted(Path(sys.argv[2]).glob('*.json')):
        data = json.loads(path.read_text())
        if not isinstance(data, list):
            raise ValueError(f'Invalid media page: {path.name}')
        for record in data:
            pic = record.get('source_url')
            if not asset(pic):
                continue
            name = filename(pic)
            code, kind = filecode(name)
            title, _ = filecode(record.get('title', {}).get('rendered', ''))
            if not code or code != title or kind != 'photo':
                continue
            row = refs.get(code)
            if row:
                candidate(exact_options, row['reference'], pic, media_source, row['reference'], kind, 1, finish=row['finishCode'] or '')
            elif code in bases and len({r['collection'] for r in bases[code]}) == 1 and re.search(r'[-_]F(?:-\d+)?(?:-scaled)?\.', name, re.I):
                candidate(preview_options, code, pic, media_source, code, kind, 3)

def unambiguous(opts):
    result = {}
    for key, candidates in opts.items():
        best = max(item[0] for item in candidates.values())
        options = [item for score, item in candidates.values() if score == best]
        if len(options) == 1:
            result[key] = options[0]
    return result

result = {'source': source, 'exact': unambiguous(exact_options), 'models': unambiguous(preview_options)}
(public / 'alpi-product-media.json').write_text(json.dumps(result, ensure_ascii=False, sort_keys=True, indent=2) + '\n')
print(f'{len(collections)} collection pages, {len(cards)} unique official cards, {len(result["exact"])} SKU associations, {len(result["models"])} model previews')
