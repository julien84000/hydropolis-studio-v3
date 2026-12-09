#!/usr/bin/env python3
"""Extract affirmative included rough-in claims from the supplied two-volume ALPI tariff."""
import argparse, collections, json, re
from pathlib import Path
import fitz

ap=argparse.ArgumentParser()
ap.add_argument('--volume-1', required=True, type=Path)
ap.add_argument('--volume-2', required=True, type=Path)
ap.add_argument('--output', required=True, type=Path)
a=ap.parse_args()
marker='boîtier d’encastrement fourni'
product=re.compile(r'^([A-Z]{2,6})\s*([A-Z0-9/]{3,})(?:\s*([A-Z]{2,3}))?(?:[\s….]|$)')
out=collections.defaultdict(list)
counts={}
for vol,pdf,offset in ((1,a.volume_1,9),(2,a.volume_2,175)):
    count=0
    with fitz.open(pdf) as doc:
        for pageidx,p in enumerate(doc,1):
            # get_text("dict") includes embedded image bytes unless image preservation is disabled.
            raw=p.get_text('dict',flags=fitz.TEXTFLAGS_DICT & ~fitz.TEXT_PRESERVE_IMAGES)
            lines=[(l['bbox'],''.join(s['text'] for s in l['spans']).strip()) for b in raw['blocks'] for l in b.get('lines',[]) if b['type']==0]
            for box,label in lines:
                if marker not in label.lower():continue
                count+=1
                hits=[]
                for box2,line in lines:
                    dist=box2[1]-box[1]
                    if abs(box2[0]-box[0])>4 or not 1<dist<96:continue
                    m=product.match(line)
                    if m and any(ch.isdigit() for ch in m[2]):
                        hits.append((dist,m[1]+m[2],line))
                assert hits, (vol,pageidx,box)
                hits.sort()
                found=[hits[0]]
                # Adjacent length variants use a single shared label.
                if (vol,pageidx) in {(1,110),(1,122),(1,134)} and len(hits)>1:
                    assert hits[0][1].split('/')[0] == hits[1][1].split('/')[0], (vol,pageidx,hits)
                    found+=hits[1:2]
                for _,model,line in found:
                    out[model].append({'volume':vol,'pdfPage':pageidx,'printedPage':pageidx+offset,'printedReference':line})
    counts[vol]=count
assert counts=={1:87,2:23},counts
a.output.write_text(json.dumps({'source':'ALPI 2024–2025 · Tarif général France fourni par Julien','claim':marker,'includedBodies':dict(sorted(out.items()))},ensure_ascii=False,indent=2)+'\n')
print(f'{sum(counts.values())} markers, {len(out)} model keys')
