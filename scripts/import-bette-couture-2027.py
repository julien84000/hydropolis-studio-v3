"""Restore TX rows from BETTE - Tarif 012027 PP HT bd.pdf.
Printed pp. 5, 86–87, 254–255; physical pp. 2–3 colour chart.
No inferred special drilling, lead time or exact-finish image.
"""
import base64, gzip, json, pathlib

root = pathlib.Path(__file__).resolve().parents[1] / 'public'
data_dir = root / 'brand-data'
parts = [data_dir / f'bette-config-0{i}.b64' for i in (1, 2, 3)]
config = json.loads(gzip.decompress(base64.b64decode(''.join(p.read_text().strip() for p in parts))))
accessory_path = data_dir / 'bette-compatible-accessories-01.b64'
accessories = json.loads(gzip.decompress(base64.b64decode(accessory_path.read_text())))
key_colours = dict(zip(
    '000 001 002 003 004 006 008 035 040 056 287 307 400 401 402 403 404 410 412 413 415 416 417 418 422 423 424 425 440 441 790'.split(),
    ['Blanc','Pergamon','Manhattan','Bahama beige','Edelweiss','Jasmin','Flanell','Ebony','Curry','Noir','Starwhite','Salvia','Raven','Anthracite','Slate','Smoke','Graphite','Silver','Quartz','Dust','Cashmere','Stone','Hazel','Blue Satin','Beige','Flax','Sand','Greige','Snow','Cream','Midnight']))
# Only Natura is explicitly allowed for freestanding products (chart category 4).
colours = {**key_colours, '038': 'Natura'}
specs = [
    ('bettelux-oval-couture', '11878', 'baths', '3466', [1800,800,450], [2584,2780,2959], 89, 'B804', 10376),
    ('bettelux-oval-couture-vasque', '3379', 'basins', 'A220', [500,500,100], [861,989,1128], 257, 'B805', 5404),
]
nav_path = root / 'bette-official-navigation.js'
nav_text = nav_path.read_text()
prefix, payload = nav_text.split('})(', 1)
nav = json.loads(payload.rstrip().removesuffix(');'))
for gid, mid, kind, article, dims, prices, page, cover, cover_price in specs:
    family = 'BetteLux Oval Couture' + (' Vasque' if kind == 'basins' else '')
    rows = []
    for code, colour in colours.items():
        price = prices[0 if code == '000' else 1 if code in key_colours else 2]
        characteristics = ['TX'] if kind == 'baths' else ['TX', 'HLW1,TX']
        for characteristic in characteristics:
            surfaces = [('', '', 0), ('PLUS', 'BetteGlasur Plus', 175)] if kind == 'baths' else [('', '', 0), ('PW', 'BetteGlasur Plus', 73)]
            if kind == 'baths' and code == '000':
                surfaces.append(('AS', 'Antidérapant Sense', 102))
            for suffix, label, extra in surfaces:
                ref = f'{article}-{code}{characteristic}' + (',' + suffix if suffix else '')
                rows.append(dict(reference=ref, designation=f'{family} {dims[0]} × {dims[1]} mm, {colour}',
                    model=family + (' · 1 trou de robinetterie' if characteristic.startswith('HLW1') else ''),
                    family=family, category='Bain' if kind == 'baths' else 'Lavabo',
                    lengthMm=dims[0], widthMm=dims[1], heightMm=dims[2], color=colour,
                    option=label, price=price+extra, tariffSourceYear=2027, tariffSourcePage=page,
                    tariffEffectiveDate='2027-01-01', requiredAccessoryCategories=['upholstery']))
    config['groups'] = [g for g in config['groups'] if g['id'] != gid]
    config['groups'].append(dict(id=gid, family=family, category="Bain" if kind == "baths" else "Lavabo", manufacturerUrl=nav["models"][mid]["page"], variants=rows))
    covers = []
    for code, name in [('850','Ivory'), ('852','Elephant'), ('853','Carbon')]:
        ref = f'{cover}-{code}'
        covers.append(ref)
        accessories['items'][ref] = dict(reference=ref, label=f'Revêtement tissu capitonné {family} · {name}', price=cover_price, page=page, colorCode=code)
    if kind == 'baths':
        drains = [r for r in accessories['items'] if r.split('-')[0] in ('B642','B643') and r.split('-')[1] in key_colours]
        drains += ['B601-901','B605-901']
    else:
        drains = [r for r in accessories['items'] if r.startswith('B580-') and r.split('-')[1] in set(colours) | {'901'}]
    categories = dict(upholstery=covers, spillover=drains)
    if kind == 'baths': categories['mountsupport'] = ['B57-0400']
    accessories['groups'][gid] = {article: dict(categories=categories, requiredCategories=['upholstery'],
        categoryScopes={k:'tariff-model-table' for k in categories}, dimensionsMm=sorted(dims[:2]), tariffSourcePage=page)}
    nav['models'][mid]['hits'] = [gid]
    nav['models'][mid]['articlesByGroup'] = {gid:[article]}
    nav['typeByGroup'][gid] = kind
config['tariff2027']['verifiedVariants'] = sum(v.get('tariffSourceYear') == 2027 for g in config['groups'] for v in g['variants'])
accessories['coverage']['groups'] = len(accessories['groups'])
accessories['coverage']['items'] = len(accessories['items'])
def encode(value):
    return base64.b64encode(gzip.compress(json.dumps(value,ensure_ascii=False,separators=(',',':')).encode(),mtime=0)).decode()
encoded = encode(config)
size = (len(encoded)+2)//3
for i, p in enumerate(parts): p.write_text(encoded[i*size:(i+1)*size]+'\n')
accessory_path.write_text(encode(accessories)+'\n')
nav_path.write_text(prefix+'})('+json.dumps(nav,ensure_ascii=False,separators=(',',':'))+');\n')
print('Couture variants:', sum(len(g['variants']) for g in config['groups'] if 'couture' in g['id']))
