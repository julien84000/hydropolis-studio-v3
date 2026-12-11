"""Generate verified R grades from the official Florim French product tables."""
import argparse, collections, gzip, json, pathlib, re

r_grade = re.compile(r'(?<!\w)R\s?(9|10|11|12|13)\b', re.I)

def collect(node, refs):
    if isinstance(node, dict):
        surface = node.get('superficieScivolosita')
        ref = str(node.get('codice', ''))
        if isinstance(surface, dict) and re.fullmatch(r'\d{6}', ref):
            label = surface.get('nome') or ''
            grades = r_grade.findall(label)
            if len(grades) == 1:
                refs[ref].add('R' + grades[0])
        for child in node.values():
            collect(child, refs)
    elif isinstance(node, list):
        for child in node:
            collect(child, refs)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('official_cache', type=pathlib.Path)
    parser.add_argument('public_folder', type=pathlib.Path)
    args = parser.parse_args()
    refs = collections.defaultdict(set)
    for path in sorted(args.official_cache.glob('*.json')):
        doc = json.loads(path.read_text())
        data = doc.get('props', {}).get('pageProps', doc)
        item = data.get('item') or {}
        if item.get('modelClass') in ('collezione', 'colore'):
            for table in ('coloriTabella', 'decoriTabella', 'pezziSpecialiTabella'):
                collect(item.get(table), refs)
    result = {}
    for brand in ('florim', 'cedit'):
        rows = json.loads(gzip.decompress((args.public_folder / f'catalog_{brand}.json.gz').read_bytes()))
        for row in rows:
            ref = row['reference']
            found = refs.get(ref, ())
            if len(found) == 1:
                result[row['manufacturer'] + '|' + ref] = next(iter(found))
    (args.public_folder / 'florim-slip-grades.json').write_text(json.dumps(result, sort_keys=True, separators=(',', ':')) + '\n')
    print(len(result), dict(sorted(collections.Counter(result.values()).items())))

if __name__ == '__main__':
    main()
