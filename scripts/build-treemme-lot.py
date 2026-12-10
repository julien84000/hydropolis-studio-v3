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
    row.setdefault('productType',row['category'])
    row.setdefault('manufacturerUrl','https://www.rubinetterie3m.it/fr/collections')
    row.update(docs.get(ref,{}))
    if ref in photos:
        row.update(image=photos[ref],imageSource='Treemme · visuel fabricant de la référence',imageFinishMatch='exact')
    if row.get('technicalSheetUrl'):
        row.update(technicalSheetType='pdf',technicalSheetLabel='Fiche fabricant Treemme')
    if row.get('installationGuideUrl'):
        row.update(installationGuideType='pdf',installationGuideLabel='Notice de pose Treemme')
def technical_model(row):
    # Preserve the outlet, handle and all other reference segments; only the
    # surface finish changes. An illustration is not an exact finish photo.
    t=row['sourceReference'].split()
    if len(t)<4:return None
    pos=3 if t[0]=='IT' and t[1].startswith('RT') else 2
    return tuple(x for i,x in enumerate(t) if i!=pos)
models={}
for row in rows:
    if row.get('imageFinishMatch')=='exact' and row.get('image') and technical_model(row):
        models.setdefault(technical_model(row),[]).append(row)
for row in rows:
    if row.get('image'):continue
    roots=models.get(technical_model(row),[])
    if not roots:continue
    src=min(roots,key=lambda x:(x.get('finishCode')!='CC',x['reference']))
    row.update(image=src['image'],imageSource='Treemme · même modèle, finition illustrative',
               imageFinishMatch='model-only',treemmeImageReference=src['reference'])
data=json.dumps(rows,ensure_ascii=False,separators=(',',':')).encode()
pathlib.Path(a.output).write_bytes(gzip.compress(data,compresslevel=9,mtime=0))
print({'tariff':len(rows),'productPages':sum(r['reference'] in docs for r in rows),'photosExact':sum(r.get('imageFinishMatch')=='exact' for r in rows),'illustrations':sum(r.get('imageFinishMatch')=='model-only' for r in rows),
       'sheets':sum('technicalSheetUrl'in r for r in rows),'notices':sum('installationGuideUrl'in r for r in rows)})
