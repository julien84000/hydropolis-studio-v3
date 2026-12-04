#!/usr/bin/env python3
"""Extract height supplements from the matching tariff page of each Vismara model.
Usage: pdftotext -layout tariff.pdf tariff.txt && python scripts/import-vismara-2027-dimensions.py tariff.txt
Manual decisions below cover documented base bands, shared pages and discrepancies.
"""
import json
import re
import sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
src=json.loads((root/'public/vismara_tariff_2027.json').read_text())
pages=Path(sys.argv[1]).read_text().split('\f')
assert len(pages)>=344
walls='KP XP DP LP SP FP RV CP MP GP ZP'.split()
seriesf='HL HLF HN HNF H2'.split()
frame='PKT PKF PKB PKS'.split()
symmetric='KB LB MB D4 C4 LT LTX SH ST'.split()
band_re=re.compile(r'hauteur\s+(inférieure|supérieure)\b(.*)',re.I)
max_re=re.compile(r'max\.?\s*cm\.?\s*(\d+(?:,\d+)?)',re.I)
lower_re=re.compile(r'inférieure\s+à\s+cm\s+(\d+(?:,\d+)?)',re.I)
mm=lambda txt:round(float(txt.replace(',','.'))*10)
models={}
for item in src['pages']:
    code=item['model']; tariff=pages[item['pdfPage']-1]; tech=pages[item['modelPage']-1]
    result={'pdfPage':item['pdfPage'],'modelPage':item['modelPage']}
    models[code]=result
    if re.search(r'\bréversible\b',tech,re.I) and code not in ('ZD','B4','BN'):
        result['side']='reversible'
    elif code in symmetric:
        result['side']='symmetric'
    if code in walls:
        result.update(base=[1000,1700],width=[600,1000])
        continue
    if code in frame:
        result.update(base=[1700,2100],defaultHeight=2000)
    elif code in seriesf:
        result.update(base=[1700,2100],defaultHeight=2000,above=[{'max':3000,'pct':20,'confirm':'fHinge','pdfPage':90}])
        continue
    elif code=='HV':
        result.update(base=[1400,1600],defaultHeight=1500)
        continue
    else:
        heights={mm(h) for h in re.findall(r'(?<![A-Za-z])h\.\s*(\d{3}(?:,\d+)?)\b',tech)}
        overrides={'FB':1500,'SI':1505,'SV':1500,'NP':1505}
        if code in overrides: heights={overrides[code]}
        if len(heights)!=1: raise ValueError(f'No clear standard height for {code}: {heights}')
        h=heights.pop()
        result.update(base=[h,h],defaultHeight=h)
    if re.search(r'pas de hauteurs spéciales|hauteur spéciale\s+non faisable',tariff,re.I):
        result['fixedOnly']=True
        continue
    if code=='SV':
        result['disputed']=[1500,1505]
        result.pop('defaultHeight',None)
    above=[]
    for line in tariff.splitlines():
        # Vera: some wrapped cells put the maximum before the corresponding label.
        m=band_re.search(line)
        if not m: continue
        if code=='SI' and '(seulement SI)' not in line: continue
        if code=='FB' and '(seulement SI)' in line: continue
        sense,tail=m.groups()
        amount=re.search(r'\+\s*(\d+)\s*%',tail)
        if not amount and 'aucun supplément' not in tail.lower():continue
        pct=int(amount[1]) if amount else 0
        if sense.lower()=='inférieure':
            limit=lower_re.search(tail)
            if limit and code not in [*frame,'SV'] and mm(limit[1])!=result['base'][0]:
                raise ValueError(f'Conflicting tariff height: {code} {limit[1]}')
            result['below']=pct
            continue
        limit=max_re.search(tail)
        if code=='S2' and pct==30 and not limit:
            above.append({'max':2300,'pct':30,'widthMax':990})
            continue
        if not limit: raise ValueError(f'No upper tariff bound for {code}: {line}')
        band={'max':mm(limit[1]),'pct':pct}
        door=re.search(r'porte maxi\s*(\d+(?:,\d+)?)\s*cm',tail,re.I)
        width=re.search(r'maxi\s+[A-Z0-9/]+\s+(\d+)',tail)
        if door:band['doorMax']=mm(door[1])
        if width:band['widthMax']=mm(width[1])
        if re.search(r'plus haut sur demande',tail,re.I):result['aboveOnRequest']=True
        above.append(band)
    if above:
        result['above']=[v for _,v in sorted({v['max']:v for v in above}.items())]
    if code=='SV' and 'below' not in result:raise ValueError('Missing SV height data')
assert len(models)==len(src['pages'])
out='/* Height pricing from the Vismaravetro 2027 French tariff, rev. 1.1. Generated. */\n'
out+='window.HydroVismaraDimensions='+json.dumps(models,ensure_ascii=False,separators=(',',':'))+';\n'
(root/'public/vismara-2027-dimensions.js').write_text(out)
print(len(models),'models; height supplements documented for',sum('below'in m or 'above'in m for m in models.values()))
