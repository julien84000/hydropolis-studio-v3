#!/usr/bin/env python3
"""Extract the visible French collection sections from saved official Alpi HTML.
Usage: refresh-alpi-sections.py OFFICIAL_MAIN_PAGE OFFICIAL_COLLECTION_DIRECTORY
No photos or prices inferred from the headings.
"""
import json
import re
import sys
from collections import defaultdict
from pathlib import Path
from lxml import html

root = Path(__file__).resolve().parents[1] / 'public'
source = html.parse(sys.argv[1])
directory = Path(sys.argv[2])
norm = lambda value: re.sub(r'[^A-Z0-9]', '', str(value or '').upper())
rows = json.loads((root / 'alpi_catalog_2025.json').read_text())
ref = {norm(row['reference']): row for row in rows}
base = defaultdict(list)
for row in rows:
    base[norm(row['base'])].append(row)
media = json.loads((root / 'alpi-product-media.json').read_text())
verified_previews = defaultdict(set)
for model, record in media['models'].items():
    verified_previews[norm(record['reference'])].add(model)

collections = {}
for li in source.xpath('//li[@data-gamma]'):
    link = li.xpath('string(./a[.//div[@data-bg]]/@href)')
    slug = li.get('data-gamma')
    if not link.startswith('https://alpirubinetterie.com/fr/collezioni/') or not re.fullmatch(r'[a-z0-9-]+', slug):
        continue
    collections[slug] = link

result = []
for slug, link in collections.items():
    page = html.parse(str(directory / (slug + '.html')))
    sections = []
    for h in page.xpath("//h2[contains(concat(' ',normalize-space(@class),' '),' grid_prodotti__category ')]"):
        grid = h.xpath("following-sibling::*[1][self::ul]")
        if not grid:
            continue
        label = ' '.join(h.text_content().split())
        if not label:
            continue
        cards = []
        for card in grid[0].xpath("./li[contains(concat(' ',normalize-space(@class),' '),' product-item ')]"):
            code = norm(card.xpath("string(.//span[contains(@class,'grid-item__codice')])"))
            if not code:
                continue
            row = ref.get(code)
            # Direct SKU wins. Only use an existing verified model crosswalk
            # otherwise. Never use a similar designation to put a SKU in a family.
            matches = [row] if row else [r for key in sorted(verified_previews[code]) for r in base[key]]
            cards.append((code, matches))
        sections.append((label, cards))
    # Shared accessories/body codes can legitimately appear on several pages.
    # Retain exact links and constrain indirect links to the tariff collections
    # actually corroborated by direct SKU matches on this manufacturer page.
    direct_collections = {ref[code]['collection'] for _, cards in sections for code, _ in cards if code in ref}
    for label, cards in sections:
        references = list(dict.fromkeys(r['reference'] for code, matches in cards for r in matches
                                        if code in ref or r['collection'] in direct_collections))
        result.append((slug, label, link, references, [code for code, _ in cards]))

# Crosswalk of older tariff bases to a façade explicitly named in the Alpi
# fitment PDFs. Require the exact *tariff* base in that façade's photo filename.
# This proves which visible part is pictured, NOT that a tariff kit excludes
# the body. Accordingly these links are advisory, even if the body is priced.
from urllib.parse import unquote, urlparse
tables = json.loads((root / 'alpi_rough_in_sources.json').read_text())['tables']
facades = {part for table in tables for part in table['parts']}
candidates = defaultdict(set)
for slug, link in collections.items():
    page = html.parse(str(directory / (slug + '.html')))
    cards = page.xpath("//li[contains(concat(' ',normalize-space(@class),' '),' product-item ')]")
    declared = {ref[code]['collection'] for card in cards
                if (code := norm(card.xpath("string(.//span[contains(@class,'grid-item__codice')])"))) in ref}
    for card in cards:
        raw = card.xpath("string(.//span[contains(@class,'grid-item__codice')])").strip()
        match = re.fullmatch(r'(.+?)\s+(CR|BI|NE|NK|BR|PGS|POR|POI|POS|PRS)(?:\s+(MTL|MBO|MNO))?', raw)
        if not match or norm(match[1]) not in facades:
            continue
        pic = card.xpath('string(./a/div[@data-bg]/@data-bg)')
        u = urlparse(pic)
        if u.scheme != 'https' or u.hostname != 'alpirubinetterie.com' or not u.path.startswith('/wp-content/uploads/'):
            continue
        stem = re.fullmatch(r'(.+?)_F(?:-\d+)?-\d+x\d+\.(?:jpg|jpeg|png|webp)', unquote(u.path.rsplit('/',1)[-1]), re.I)
        if not stem:
            continue
        model = norm(stem[1])
        if slug == 'portofino' and re.fullmatch(r'PO[A-Z]*[0-9]+[A-Z]*…', stem[1], re.I):
            # Alpi explicitly prints an ellipsis where metal and handle codes
            # vary. Keep that fixed model prefix, not any similar number.
            model_rows = [r for r in rows if r['collection']=='PORTOFINO' and
                          re.fullmatch(model+r'(?:CR|NK|POI|POR|POS)(?:MBO|MNO|MTL)', r['reference'])]
        else:
            model_rows = base[model]
        for row in model_rows:
            if row['collection'] in declared and ('encastr' in row['designation'].lower()
                or (slug=='portofino' and re.search(r'lavabo mural',row['designation'],re.I))):
                candidates[row['reference']].add((norm(match[1]), raw, link, pic))
crosswalk = {}
for sku, options in sorted(candidates.items()):
    identities = {item[0] for item in options}
    if len(identities) == 1:
        part, published, source_url, photo = sorted(options)[0]
        crosswalk[sku] = {'part':part,'published':published,'source':source_url,'photo':photo}
(root / 'alpi-facade-crosswalk.json').write_text(json.dumps(crosswalk, ensure_ascii=False, indent=2) + '\n')
print(f'{len(crosswalk)} tariff references with advisory official façade links')
ordered_sections = []
codes_by_scope = defaultdict(list)
for sku, item in crosswalk.items():
    codes_by_scope[(item['source'], norm(item['published']))].append(sku)
for slug, label, link, references, codes in result:
    references = list(dict.fromkeys(references + [sku for code in codes for sku in codes_by_scope[link,code]]))
    if references:
        ordered_sections.append({'collection':slug,'label':label[0].upper()+label[1:],
           'source':link,'references':references,'publishedCards':len(codes)})
(root / 'alpi-official-sections.json').write_text(json.dumps(ordered_sections, ensure_ascii=False, separators=(',',':')) + '\n')
print(f'{len(collections)} official collection pages, {len(ordered_sections)} sections, {sum(len(s["references"]) for s in ordered_sections)} references across sections')
