#!/usr/bin/env python3
"""Merge tariff slices without repricing previous rows and check exact bodies against the main list."""
import argparse, collections, gzip, json, pathlib
p=argparse.ArgumentParser()
p.add_argument('--output',required=True);p.add_argument('--audit',required=True);p.add_argument('inputs',nargs='+')
a=p.parse_args()
data=collections.defaultdict(list)
for filename in a.inputs:
    b=pathlib.Path(filename).read_bytes()
    if filename.endswith('.gz'): b=gzip.decompress(b)
    for row in json.loads(b):data[row['reference']].append(row)
out={}
unpriced={}
for code,group in data.items():
    inox=[r for r in group if r.get('treemmeTariff')=='inox-2026']
    tariff=inox or group
    exact={r['tariffCents'] for r in tariff}
    if len(exact)!=1:
        unpriced[code]=[{'page':r['treemmePdfPage'],'tariffCents':r['tariffCents']} for r in tariff]
        continue
    # Prefer the dedicated bodies/accessories table for the designation, while
    # retaining collection appearances and all original document fields.
    best=max(tariff,key=lambda r:(r.get('treemmeLabelExact',False), r['category']=='Corps d’encastrement',
                                  r['collection']!='Pièces détachées et accessoires'))
    row={**best}
    row.setdefault('treemmeTariff','general-2024')
    row['treemmeTariffVersions']=sorted({r.get('treemmeTariff','general-2024') for r in group})
    row['treemmeSourcePrices']=sorted({(r.get('treemmeTariff','general-2024'),r['tariffCents']) for r in group})
    fields=('image','imageSource','imageFinishMatch','technicalSheetUrl','technicalSheetType','technicalSheetLabel',
            'installationGuideUrl','installationGuideType','installationGuideLabel','manufacturerUrl','treemmeConfiguratorUrl')
    for item in group:
        for f in fields:
            if not row.get(f) and item.get(f):row[f]=item[f]
    row['treemmeCollections']=list(dict.fromkeys([row['collection']]+[c for r in group for c in r.get('treemmeCollections',[]) if c]))
    row['treemmeTariffPages']=sorted({r['treemmePdfPage'] for r in group} | {i for r in group for i in r.get('treemmeTariffPages',[])})
    row['treemmeBodyCandidates']=sorted({tuple(v) for r in tariff for v in (r.get('treemmeBodyCandidates') or ([r['treemmeBodyCandidate']] if r.get('treemmeBodyCandidate') else []))})
    row['treemmeElectronicChoices']=sorted({tuple(v) for r in tariff for v in r.get('treemmeElectronicChoices',[])})
    row['treemmeBodyConflict']=any(r.get('treemmeBodyConflict') for r in tariff)
    row.pop('treemmeBodyCandidate',None)
    out[code]=row
review={}
for code,row in out.items():
    candidates=row.get('treemmeBodyCandidates',[])
    conflict=row.pop('treemmeBodyConflict',False)
    choices=row.pop('treemmeElectronicChoices',[])
    if choices:
        verified=[]
        for label,ref,cents in choices:
            target=out.get(ref)
            if ref!=code and target and any(cents==v[1] for v in target['treemmeSourcePrices']):
                verified.append({'label':'Standard' if label=='STANDARD' else 'Thermostatique','reference':ref,'price':target['price']})
        if len(verified)==2 and len({c['label'] for c in verified})==2:
            row['treemmeBodyChoices']=verified
            row.pop('treemmeBodyNeedsReview',None);row.pop('roughInRequirement',None)
        else:
            row['treemmeBodyNeedsReview']=True
            row['roughInRequirement']={'reference':' / '.join(ref for _,ref,_ in choices)}
            review[code]=choices
        row.pop('treemmeBodyCandidates',None)
        row.pop('internalReference',None);row.pop('internalPrice',None)
        continue

    if not candidates:
        row.pop('treemmeBodyCandidates',None)
        continue
    if len(candidates)==1 and not conflict:
        ref,cents=candidates[0]; target=out.get(ref)
        if ref!=code and target and any(cents==v[1] for v in target['treemmeSourcePrices']):
            row.update(internalReference=ref,internalPrice=target['price'])
            continue
    row.pop('internalReference',None);row.pop('internalPrice',None)
    row['treemmeBodyNeedsReview']=True
    refs=list(dict.fromkeys(ref for ref,_ in candidates))
    row['roughInRequirement']={'reference':' / '.join(refs)}
    review[code]=candidates
rows=sorted(out.values(),key=lambda x:(x['treemmePdfPage'],x['reference']))
pathlib.Path(a.output).write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':'))+'\n')
pathlib.Path(a.audit).write_text(json.dumps({'count':len(rows),'inox':sum(r['treemmeTariff']=='inox-2026' for r in rows),'overlap':sum(len(r['treemmeTariffVersions'])>1 for r in rows),'groups':collections.Counter(r['category'] for r in rows),
    'linked':sum('internalReference'in r for r in rows),'choiceRows':sum('treemmeBodyChoices'in r for r in rows),'reviewAll':sum(bool(r.get('treemmeBodyNeedsReview')) for r in rows),'ambiguousPrices':unpriced,'bodiesToReview':review},ensure_ascii=False,indent=2)+'\n')
