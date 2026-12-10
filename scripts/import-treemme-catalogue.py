#!/usr/bin/env python3
"""Read the actual price blocks in the manufacturer PDF. Requires PyMuPDF."""
import argparse, collections, re, json, decimal, pathlib
import fitz

PRICE = r'(?:\d{1,3}(?:\.\d{3})*|\d+),\d{2}'
REF = r'(?:R(?:WIT|WDU|ZIT)\s+[A-Z0-9]{4}\s+[A-Z0-9]{2}\s+[A-Z0-9_]{2}|IT\s+(?:RT[A-Z]{2}\s+\d{3}\s+[A-Z0-9]{2}(?:\s+\d{2})?|[A-Z0-9]{4}\s+[A-Z0-9]{2}\s+[A-Z0-9_]{2}\s+[A-Z0-9]{2}))'
ROW = re.compile(r'(?<!\S)([A-Z0-9]{2})\s*\*?\s+(' + REF + r')\s+(' + PRICE + r')(?!\d)')
FINISH = {
 'CC':'Chromé','NN':'Noir mat','BB':'Blanc mat','NF':'Nickel brossé','NL':'Nickel brillant','HH':'Noir chrome brillant',
 'CZ':'Noir chrome brossé','US':'Bronze brossé','UZ':'Laiton brossé','KK':'Oxydé','DD':'Or','DZ':'Or brossé','SZ':'Or rose brossé',
 'ZZ':'Non applicable','IS':'Inox brossé','01':'Gunmetal PVD','03':'Bronze PVD','04':'Or jaune PVD','06':'Bronze doux PVD','08':'Chocolat PVD','09':'Champagne PVD'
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
COLLECTIONS={'W-70s','W-Touch','Watt','W-Smart','Q30','T30','Appia','Aurelia','Kea','Ios','Albatros','Ran','Hask','Pa36','Up+','X-Change_mono','X-Change','Showers & Thermostatics','Cleaning - Flushing','Piccadilly','Old Italy','Romantica','Nanotech','Hedó','Arché','Bamboo','Electronic washbasin tap','Line','5mm','3.6 & 3.6+','Bliss','Fly','Flou','Thermostatics'}
KEA={'KO':'Laiton','K1':'Marbre ivoire Segesta','K2':'Marbre Portoro','K3':'Marbre Jasper Rouge','K6':'Marbre Vert Ming','RO':'Cristal transparent','R2':'Cristal noir'}
KEA_FAMILIES={'K_':['K1','K2','K3','K6'],'R_':['RO','R2']}
def assortment(title,desc,section,default):
    if title not in COLLECTIONS:return section,default
    d=desc.lower()
    if 'corps à encastrer' in d:cat='Corps d’encastrement'
    elif any(w in d for w in ('cartouche','rechange','remplacement','rosace pour','plaque pour','levier pour','manette pour','aérateur','mousseur')):cat='Pièces détachées'
    elif any(w in d for w in ('baignoire','bain','vasque de bain')):cat='Bain'
    elif any(w in d for w in ('douche','thermostatique','soffione','sorties','barre coulissante','douchette')):cat='Douche'
    elif 'bidet' in d:cat='Bidet'
    elif any(w in d for w in ('lavabo','vasque')):cat='Lavabo'
    else:cat='Robinetterie'
    return title,cat
def body_candidate(block,blocks):
    x,y,*_=block
    right=[b for b in blocks if 115<b[0]-x<205 and abs(y-b[1])<2.8]
    d=[b for b in blocks if 115<b[0]-x<210 and 0<=b[1]-y<=125 and 'CORPS À ENCASTRER' in text(b[4]).upper()]
    if not d:return {}, False
    options={}
    pat=re.compile(r'(' + r'R(?:WIT|WDU|ZIT)\s+[A-Z0-9]{4}\s+([A-Z0-9]{2})\s+[A-Z0-9]{2}' + r')\s+(' + PRICE + r')')
    for b in right:
        st=text(b[4])
        plus=st.startswith('+')
        ms=list(pat.finditer(st))
        # One separate boxed body, or an explicit adjacent colour-by-colour table.
        if not ((plus or (b[0]-x>135 and text(b[4]).startswith('RWIT'))) and len(ms)==1 or len(ms)>=2): continue
        for m in ms:
            ref,fin,val=m.groups();cents=int(decimal.Decimal(val.replace('.','').replace(',','.'))*100)
            options.setdefault(fin,set()).add((reference(ref),cents))
    return {f:next(iter(v)) for f,v in options.items() if len(v)==1}, True
def electronic_choices(block,blocks):
    x,y,*_=block
    pat=re.compile(r'('+REF+r')\s+('+PRICE+r')\s+-\s+(STANDARD|THERMOSTATIC)\b')
    options={}
    for b in blocks:
        if not (120<b[0]-x<235 and -1<=b[1]-y<=30):continue
        for match in pat.finditer(text(b[4])):
            ref,val,label=match.groups()
            cents=int(decimal.Decimal(val.replace('.','').replace(',','.'))*100)
            options.setdefault(label,set()).add((reference(ref),cents))
    return [(label,*next(iter(v))) for label,v in sorted(options.items()) if len(v)==1] if options else []
def extract(path,offset,inox=False):
    out={}; ambiguous=collections.defaultdict(list); unapplied=[]; stats=collections.Counter()
    doc=fitz.open(path)
    kea_rules=any(all(code in pg.get_text() for code in ('K1','K2','K3','K6','R2','Marble handle','Crystal handle')) for pg in doc)
    for i,pg in enumerate(doc):
        blocks=pg.get_text('blocks')
        heads=[text(b[4]) for b in blocks if 10<=b[1]<=22 and b[3]<48]
        title=max(heads,key=len,default='')
        if title=='Up+ Up+':title='Up+'
        if title.startswith('Electronic washbasin tap - '):title='Electronic washbasin tap'
        if inox and not (title in COLLECTIONS or title.startswith('Bath Accessories _ ') or 'concealed' in title.lower() or title in {'Installation bracket for plasterboard wall','Extension kit','Spare parts - Accessories','Cartridges - Valves','Aerator','Service key'}):continue
        folios=[int(text(b[4])) for b in blocks if b[1]>=850 and re.fullmatch(r'\d{2,4}',text(b[4]))]
        folio=folios[0] if len(folios)==1 else None
        default_section,default_category=product_scope(title)
        for block in blocks:
            b=text(block[4])
            if not inox and offset+i==106 and re.fullmatch(r'282,00 375,00 375,00 367,00 435,00 435,00 435,00 435,00 587,00 587,00 587,00',b):
                fits=[t for t in blocks if abs(t[1]-block[1])<1.6 and t[0]<block[0] and 'IT 5B18' in t[4]]
                if len(fits)==1:
                    ids=re.findall(r'([A-Z]{2})\s+(IT\s+5B18\s+[A-Z0-9]{2}\s+ZT\s+ZZ)',text(fits[0][4]))
                    if len(ids)==11:
                        b=' '.join(f'{f} {r} {v}' for (f,r),v in zip(ids,b.split()))
                        block=(*fits[0][:4],b,*block[5:])

            extra_description=''
            # These blocks split the prices from the SKUs in the text layer.
            # Price/row alignment was verified visually against the source folios.
            recoveries={
                615:[('RTBR 394', [309,409,409,401,474,474,474,474,474,474,640,640,640],'Douche Ø305'),
                     ('RTBR 291', [499,663,663,648,768,768,768,768,768,768,1036,1036,1036],'Douche Ø400')],
                657:[('58D4',[275,391,391,385,473,473,473,608,608],'Mitigeur à encastrer')]
            }
            for token,expected,description in (recoveries.get(offset+i,[]) if not inox else []):
                if token not in b:continue
                ids=re.findall(r'([A-Z]{2})\s+('+REF+r')',b)
                if len(ids)==len(expected) and all(token in id[1] for id in ids):
                    b=' '.join(f'{f} {r} '+format(v,',').replace(',','.')+',00' for (f,r),v in zip(ids,expected))
                    extra_description=french_after(block,blocks) or description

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
            section,category=assortment(title,desc,default_section,default_category)
            options,needs_review=body_candidate(block,blocks) if title in COLLECTIONS else ({},False)
            choose=electronic_choices(block,blocks) if title=='Electronic washbasin tap' else []
            lines=[]
            for m in matches:
                fin,ref,val=m.groups()
                for part in ref.split():
                    if '_' not in part:continue
                    if title=='Kea' and kea_rules and part in KEA_FAMILIES:
                        lines.extend((fin,ref.replace(part,c,1),val,c) for c in KEA_FAMILIES[part])
                    else:
                        ambiguous[reference(ref)].append({'pdfPage':offset+i,'folio':folio,'reason':'Code à compléter sans règle vérifiée'})
                    break
                else:
                    handle=next((x for x in ref.split()[3:] if x in KEA),'') if title=='Kea' else ''
                    lines.append((fin,ref,val,handle))
            for fin,ref,val,handle in lines:
                tokens=ref.split(); norm=reference(ref); stats['source_rows']+=1
                ref_fin=tokens[3] if tokens[1].startswith('RT') and tokens[0]=='IT' else tokens[2]
                if fin!=ref_fin and ref not in SPECIAL:
                    ambiguous[norm].append({'pdfPage':offset+i,'folio':folio,'finishPrinted':fin,'finishInReference':ref_fin,'code':ref,'reason':'Finition de ligne différente du code'})
                    continue
                cents=int(decimal.Decimal(val.replace('.','').replace(',','.'))*100)
                public=cents if inox else (cents*105+50)//100
                if cents<=0:continue
                base=(tokens[0]+tokens[1] if not (tokens[0]=='IT' and tokens[1].startswith('RT')) else ''.join(tokens[:3]))
                pair=options.get(fin) or options.get('ZZ')
                if norm in out:
                    old=out[norm]
                    if old['tariffCents']!=cents:
                        ambiguous[norm].append({'pdfPage':offset+i,'folio':folio,'reason':'Plusieurs prix imprimés pour la même référence','cents':cents})
                        old['conflict']=True
                    if pair:
                        oldpair=old.get('treemmeBodyCandidate')
                        if oldpair and oldpair!=pair:
                            old['treemmeBodyConflict']=True
                            old['treemmeBodyCandidates']=sorted({tuple(v) for v in old.get('treemmeBodyCandidates',[oldpair])}|{pair})
                        else:old['treemmeBodyCandidate']=pair
                    if choose:old['treemmeElectronicChoices']=choose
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
                     'source':('Treemme · Inox 2026, 1er septembre' if inox else 'Treemme · Liste générale 2024'),'treemmePdfPage':offset+i,'treemmeFolio':folio,'treemmeTariff':('inox-2026' if inox else 'general-2024')}
                if choose:row['treemmeElectronicChoices']=choose
                if handle:
                    row.update(treemmeHandleCode=handle,treemmeHandle=KEA[handle])
                    row['finish']+=' · manette '+KEA[handle].lower()
                if pair:row['treemmeBodyCandidate']=pair
                elif needs_review:row['treemmeBodyNeedsReview']=True
                if norm=='RWIT0470ZZ10':
                    row.update(collection='Corps d’encastrement',category='Corps d’encastrement',treemmeCollections=[section,'Corps d’encastrement'])
                if not inox and folio==796 and base in {'RWIT7284','IT0470'} and desc and 'Colonnette' in desc:
                    row.update(internalReference='RWIT0470ZZ10',internalPrice=68.25)
                out[norm]=row
    selected=[r for r in out.values() if not r.pop('conflict',False)]
    return sorted(selected,key=lambda p:(p['treemmePdfPage'],p['reference'])), dict(ambiguous),unapplied,stats

if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('pdf');a.add_argument('--first-page',type=int,required=True);a.add_argument('--output',required=True);a.add_argument('--audit',required=True);a.add_argument('--inox',action='store_true');a=a.parse_args()
    rows,issues,unapplied,stats=extract(a.pdf,a.first_page,a.inox)
    pathlib.Path(a.output).write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':'))+'\n')
    pathlib.Path(a.audit).write_text(json.dumps({'rows':len(rows),'countByCategory':collections.Counter(r['category'] for r in rows),
        'exactDesignations':sum(r['treemmeLabelExact'] for r in rows),'ambiguous':issues,'unapplied':unapplied,'stats':stats},ensure_ascii=False,indent=2)+'\n')
