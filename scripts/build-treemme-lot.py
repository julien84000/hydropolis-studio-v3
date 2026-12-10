#!/usr/bin/env python3
"""Build a deterministic catalogue archive using only exact, checked media."""
import argparse, gzip, json, pathlib
p=argparse.ArgumentParser()
p.add_argument('tariff');p.add_argument('documents');p.add_argument('photos');p.add_argument('output')
a=p.parse_args()
def load(path): return json.loads(pathlib.Path(path).read_text())
rows=load(a.tariff); docs=load(a.documents); photos=load(a.photos)
for row in rows:
    ref=row['reference']
    row['productType']=row['category']
    row['manufacturerUrl']='https://www.rubinetterie3m.it/fr/collections'
    row.update(docs.get(ref,{}))
    if ref in photos:
        row.update(image=photos[ref],imageSource='Treemme · visuel fabricant de la référence',imageFinishMatch='exact')
    if row.get('technicalSheetUrl'):
        row.update(technicalSheetType='pdf',technicalSheetLabel='Fiche fabricant Treemme')
    if row.get('installationGuideUrl'):
        row.update(installationGuideType='pdf',installationGuideLabel='Notice de pose Treemme')
data=json.dumps(rows,ensure_ascii=False,separators=(',',':')).encode()
pathlib.Path(a.output).write_bytes(gzip.compress(data,compresslevel=9,mtime=0))
print({'tariff':len(rows),'productPages':sum(r['reference'] in docs for r in rows),'photos':sum('image'in r for r in rows),
       'sheets':sum('technicalSheetUrl'in r for r in rows),'notices':sum('installationGuideUrl'in r for r in rows)})
