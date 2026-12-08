#!/usr/bin/env python3
"""Condense exact, saved Bette France drainage responses (never guess a SKU)."""
import argparse, json, re
from pathlib import Path

p = argparse.ArgumentParser(description=__doc__)
p.add_argument('captures',type=Path,help='Folder of normalized exact /fr/features/{id} captures')
p.add_argument('output',type=Path)
args = p.parse_args()
entries, items = {}, {}
for path in sorted(args.captures.glob('*.json')):
    d = json.loads(path.read_text())
    article = d['article']
    official_id = int(path.stem)
    if official_id != d['id'] or not re.fullmatch(r'[A-Z0-9]{4}',article):
        raise SystemExit(f'Bad source identity: {path}')
    if not re.fullmatch(re.escape(article)+r'-\d{3}[A-Z0-9,]*',d['fullArticle']):
        raise SystemExit(f'Wrong manufacturer response: {path}')
    # An omitted group is not proof of no option. An explicitly disabled
    # drainage group is proof only for the captured exact article.
    if len(d['drains']) != 1:
        continue
    group = d['drains'][0]
    disabled = 'ZUB_ABUEBERLAUF' in group['disabled'] and group['disabled']['ZUB_ABUEBERLAUF'] is True
    if not disabled and group['disabled'] != {'ZUB_ABUEBERLAUF': False}:
        continue
    refs = []
    unsupported = []
    for label, rows in ([] if disabled else group['products']):
        for ref, name, price in rows:
            m = re.fullmatch(r'B\d{3}-(\d{3})',ref)
            if not m or not isinstance(price,(int,float)) or not 0 < price < 10000 or not label:
                unsupported.append(ref)
                continue
            if ref.startswith('B619-'):
                # Product title and body disagree on length: omit dimension.
                label='Vidage et trop-plein Plus 5 · chromé'
            if ref.startswith('B531-'):
                label='Fontaine Ø 52 mm · remplissage par le fond · chromé'
            item = {'reference':ref,'label':label,'price':price,'colorCode':m[1],
                    'source':'Configurateur France Bette · public HT 2027','validFrom':'2027-01-01'}
            prev = items.setdefault(ref,item)
            if prev['price'] != price:
                raise SystemExit(f'Conflicting official prices: {ref}')
            refs.append(ref)
    entries[str(official_id)] = {'article':article,'fullArticle':d['fullArticle'],'dimensions':sorted(map(int,d['dimensions'])),
                                'sourceUrl':f'https://content.my-bette.com/fr/features/{official_id}',
                                'references':list(dict.fromkeys(refs)),**({'unpriced':unsupported} if unsupported else {}),
                                **({'disabled':True} if disabled else {})}
# Many sizes share a part set, but the association is stored for each
# exact feature ID so the UI never falls back to a family-level guess.
ref_sets, by_refs = [], {}
for entry in entries.values():
    refs = tuple(entry.pop('references'))
    if refs not in by_refs:
        by_refs[refs] = len(ref_sets)
        ref_sets.append(list(refs))
    entry['refSet'] = by_refs[refs]
args.output.write_text(json.dumps({'entries':entries,'items':items,'refSets':ref_sets},ensure_ascii=False,separators=(',',':'),sort_keys=True)+'\n')
print(f'{len(entries)} Bette France variant captures, {len(items)} priced references')
