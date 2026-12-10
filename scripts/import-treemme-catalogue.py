#!/usr/bin/env python3
"""Read the actual price blocks in the manufacturer PDF. Requires PyMuPDF."""
import argparse, collections, re, json, decimal, pathlib
import fitz

PRICE = r'(?:\d{1,3}(?:\.\d{3})*|\d+),\d{2}'
REF = r'(?:R(?:WIT|WDU|ZIT)\s+[A-Z0-9]{4}\s+[A-Z]{2}\s+[A-Z0-9]{2}|IT\s+(?:RT[A-Z]{2}\s+\d{3}\s+[A-Z]{2}(?:\s+\d{2})?|[A-Z0-9]{4}\s+[A-Z]{2}\s+[A-Z0-9]{2}\s+[A-Z0-9]{2}))'
ROW = re.compile(r'(?<!\S)([A-Z]{2})\s*\*?\s+(' + REF + r')\s+(' + PRICE + r')(?!\d)')
FINISH = {
 'CC':'Chromé','NN':'Noir mat','BB':'Blanc mat','NF':'Nickel brossé','NL':'Nickel brillant','HH':'Noir chrome brillant',
 'CZ':'Noir chrome brossé','US':'Bronze brossé','UZ':'Laiton brossé','KK':'Oxydé','DD':'Or','DZ':'Or brossé','SZ':'Or rose brossé',
 'ZZ':'Non applicable'
}
SPECIAL = {'IT RTVT 101 ZZ','IT RTVT 105 ZZ','IT RTVT 309 ZZ'}
def text(s):
    return ' '.join(s.split())
def reference(s):
    return text(s).replace(' ','')
def product_scope(s):
    if s.startswith('Bath Accessories _ '): return s.split(' _ ',1)[1], 'Accessoires de salle de bains'
    if s.startswith('Kitchen - '): return 'Cuisine ' + s.split(' - ',1)[1].replace('Retró','Rétro'), 'Cuisine'
    if 'concealed' in s.lower() or s.startswith('Installation bracket'):
        if 'Watt - ' in s: return 'Watt · W-70s · W-Touch · W-Smart', 'Corps d’encastrement'
        if s.startswith('Installation bracket'): return 'Supports de pose', 'Corps d’encastrement'
        return 'Corps d’encastrement', 'Corps d’encastrement'
    if s.startswith('Retrò - '): return 'Retrò', 'Accessoires de salle de bains'
    if s=='Extension kit': return 'Kits de rallonge', 'Pièces détachées'
    if s=='Cartridges - Valves': return 'Cartouches et têtes', 'Pièces détachées'
    if s=='Service key': return 'Clés de service', 'Pièces détachées'
    return 'Pièces détachées et accessoires', 'Pièces détachées'
def label(lines):
    if len(lines) not in (4,5,8) or not all(re.search(r'[a-zÀ-ÿ]{3}',t) or re.match(r'^\d',t) for t in lines):
        return ''
    if len(lines)==8: return ' '.join(lines[4:6])
    if len(lines)==5 and (lines[4].startswith('UP-') or lines[4].startswith('Unterputz')): return ' '.join(lines[2:4])
    return lines[2] if len(lines)==4 else ''
def french_after(block,blocks):
    x,y,x1,end,_=block[:5]
    lines=[text(t) for t in block[4].splitlines() if text(t)]
    numeric=[i for i,t in enumerate(lines) if re.fullmatch(PRICE,t)]
    if numeric:
        tail=label(lines[numeric[-1]+1:])
        if tail:return tail
    for b in sorted(blocks,key=lambda v:v[1]):
        if abs(b[0]-x)>1.8 or not (end-1 <= b[1] <= end+16): continue
        lines=[text(t) for t in b[4].splitlines() if text(t)]
        if not re.search(PRICE,b[4]):
            found=label(lines)
            if found:return found
    return ''
def extract(path,offset):
    out={}; ambiguous=collections.defaultdict(list); unapplied=[]; stats=collections.Counter()
    for i,pg in enumerate(fitz.open(path)):
        blocks=pg.get_text('blocks')
        heads=[text(b[4]) for b in blocks if 10<=b[1]<=22 and b[3]<48]
        title=max(heads,key=len,default='')
        folios=[int(text(b[4])) for b in blocks if b[1]>=850 and re.fullmatch(r'\d{2,4}',text(b[4]))]
        folio=folios[0] if len(folios)==1 else None
        section,category=product_scope(title)
        for block in blocks:
            b=text(block[4])
            extra_description=''
            # Isolated leading price on the same printed baseline (folio 802).
            if folio==802 and b.startswith('CC IT RTAE 110 CC NN '):
                inline=[u for u in blocks if abs(u[1]-block[1])<1.5 and 110<u[0]-block[0]<135 and text(u[4])=='10,00']
                if len(inline)==1:b=b.replace('CC IT RTAE 110 CC NN ','CC IT RTAE 110 CC 10,00 NN ',1)
            arrow=re.fullmatch(r'↻ ('+PRICE+r')',b)
            if arrow:
                above=[text(u[4]) for u in blocks if 0<=block[1]-u[3]<4 and abs(u[0]-block[0])<15 and re.fullmatch(r'ITRTSP\d{3}ZZ',text(u[4]))]
                if len(above)==1:
                    b='ZZ IT RTSP '+above[0][6:9]+' ZZ '+arrow[1]
                    extra_description='Pièce de rechange'
            matches=list(ROW.finditer(b))
            if not matches:
                if not b.startswith('+') and not (folio==802 and b=='10,00') and re.search(PRICE,b) and not re.search(r'\b(?:art\.|articolo|APPLICABLE|warranty|article)\b',b,re.I):
                    if title and 45<=block[1]<845:unapplied.append((offset+i,folio,b[:160]))
                # Explicit accessory alongside the product on printed page 796.
                if re.fullmatch(r'\+ RWIT 0470 ZZ 10 65,00',b):
                    matches=[next(ROW.finditer('ZZ '+b[2:]))]
                else: continue
            desc=extra_description or french_after(block,blocks)
            for m in matches:
                fin,ref,val=m.groups(); tokens=ref.split(); norm=reference(ref); stats['source_rows']+=1
                ref_fin=tokens[3] if tokens[1].startswith('RT') and tokens[0]=='IT' else tokens[2]
                if fin!=ref_fin and ref not in SPECIAL:
                    ambiguous[norm].append({'pdfPage':offset+i,'folio':folio,'finishPrinted':fin,'finishInReference':ref_fin,'code':ref,'reason':'Finition de ligne différente du code'})
                    continue
                cents=int(decimal.Decimal(val.replace('.','').replace(',','.'))*100)
                public=(cents*105+50)//100
                if cents<=0:continue
                base=(tokens[0]+tokens[1] if not (tokens[0]=='IT' and tokens[1].startswith('RT')) else ''.join(tokens[:3]))
                if norm in out:
                    old=out[norm]
                    if old['tariffCents']!=cents:
                        ambiguous[norm].append({'pdfPage':offset+i,'folio':folio,'reason':'Plusieurs prix imprimés pour la même référence','cents':cents})
                        old['conflict']=True
                    if section not in old['treemmeCollections']: old['treemmeCollections'].append(section)
                    if not old['treemmeLabelExact'] and desc:
                        old['designation']=desc;old['treemmeLabelExact']=True
                    stats['duplicate_rows']+=1
                    continue
                if norm=='RWIT0470ZZ10' and not desc:desc='Corps à encastrer pour colonnettes de baignoire'
                row={'manufacturer':'Treemme','reference':norm,'sourceReference':ref,'base':base,
                     'collection':section,'treemmeCollections':[section],'category':category,
                     'designation':desc or f'{category} · {ref}', 'treemmeLabelExact':bool(desc),
                     'finishCode':fin,'finish':FINISH.get(fin,fin),'currency':'€','vat':'HT',
                     'price':public/100,'totalPrice':public/100,'tariffCents':cents,
                     'source':'Treemme · Liste générale 2024','treemmePdfPage':offset+i,'treemmeFolio':folio}
                if norm=='RWIT0470ZZ10':
                    row.update(collection='Corps d’encastrement',category='Corps d’encastrement',treemmeCollections=[section,'Corps d’encastrement'])
                if folio==796 and base in {'RWIT7284','IT0470'} and desc and 'Colonnette' in desc:
                    row.update(internalReference='RWIT0470ZZ10',internalPrice=68.25)
                out[norm]=row
    selected=[r for r in out.values() if not r.pop('conflict',False)]
    return sorted(selected,key=lambda p:(p['treemmePdfPage'],p['reference'])), dict(ambiguous),unapplied,stats

if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('pdf');a.add_argument('--first-page',type=int,required=True);a.add_argument('--output',required=True);a.add_argument('--audit',required=True);a=a.parse_args()
    rows,issues,unapplied,stats=extract(a.pdf,a.first_page)
    pathlib.Path(a.output).write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':'))+'\n')
    pathlib.Path(a.audit).write_text(json.dumps({'rows':len(rows),'countByCategory':collections.Counter(r['category'] for r in rows),
        'exactDesignations':sum(r['treemmeLabelExact'] for r in rows),'ambiguous':issues,'unapplied':unapplied,'stats':stats},ensure_ascii=False,indent=2)+'\n')
