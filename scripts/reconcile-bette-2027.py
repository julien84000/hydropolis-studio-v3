"""Reconcile the existing Bette import against the January 2027 France HT PDF.
Run only with the supplied revision and a pristine catalogue. Requires PyMuPDF.
The source file itself is not copied into the repository.
"""
import base64
import collections
import gzip
import hashlib
import json
from pathlib import Path
import re
import sys
import fitz

root = Path(__file__).resolve().parents[1]
data_dir = root / 'public' / 'brand-data'
src = Path(sys.argv[1])
if hashlib.sha256(src.read_bytes()).hexdigest() != 'af5013406f44a1b6ba71908e84e3d74ffd6537d1096057c73ed881913872c42b':
    raise SystemExit('Incorrect Bette tariff revision')
pdf = fitz.open(src)
def lines(i, clip=fitz.Rect(26,12,570,816)):
    return pdf[i-1].get_text(sort=True, clip=clip).splitlines()
def euro(text):
    return [int(x.replace('.','')) for x in re.findall(r'([\d.]+)\s*€', text)]
def colour_codes(i):
    return set(re.findall(r'(?<!\d)\d{3}(?!\d)', '\n'.join(lines(i,fitz.Rect(15,100,570,740)))))
key = colour_codes(2) - {'000'}
bespoke = colour_codes(3) - key - {'000','350','351'}
bicolour = {'350','351'}
assert 'BetteBicolore' in '\n'.join(lines(4)) and bicolour <= colour_codes(4)
stock_pages = {
13:{"1210-000":910,"1220-000":910,"1730-000":910,"1380-000":910,"1450-000":955,"1430-000":1012,"1630-000":1060,"B23-1500":82,"B640-000":333,"B641-000":630,"B602-901":170,"B606-901":464},
15:{"3473-000":908,"B23-1500":82,"B640-000":333,"B641-000":630,"B600-901":165},
17:{"2941-000":752,"2942-000":376,"2943-000":752,"2945-000":376,"2947-000":376,"2950-000":786,"B23-1500":82,"B640-000":333,"B641-000":630,"B600-901":165},
19:{"4011-000AS,T1":718,"4026-000AS,T1":822,"4027-000AS,T1":822,"4039-000AS,T1":978,"4040-000AS,T1":978,"4051-000AS,T1":1108,"4052-000AS,T1":1108,"B568-901":100,"B568-000AX":175,"B57-0371":121,"B57-0426":88},
21:{"5930-000AS,T1":718,"1680-000AS,T1":822,"1260-000AS,T1":822,"5804-000AS,T1":978,"5834-000AS,T1":978,"5955-000AS,T1":1108,"5961-000AS,T1":1108,"B568-901":100,"B568-000AX":175,"B57-0371":121,"B57-0426":88}
}
stock = {}
for pg, items in stock_pages.items():
    for ref, price in items.items():
        stock.setdefault(ref,(pg,price))
source = 'Tarif Bette France HT · 01/01/2027'
indexed, direct = collections.defaultdict(list), collections.defaultdict(list)
for pg in range(9,len(pdf)+1):
    for line in lines(pg):
        m=re.match(r'^\s*(ES|CP)\s+(\w{4})(?:\s+([A-Za-z0-9,]+))?\s+(\d{3,4})\s+[×x]\s*(\d{3,4})\b(.*)$',line)
        if m:
            _,ref,qual,w,l,tail=m.groups()
            ps=euro(tail)
            if len(ps) in (3,4):
                indexed[ref].append((pg,qual or '',sorted([int(w),int(l)]),ps))
        for m in re.finditer(r'\b(IN|CP)\s+([A-Z][A-Z0-9]+-[A-Z0-9]+|Z\d{7})\s+(.+?)(?=\b(?:IN|CP)\s+[A-Z][A-Z0-9-]+|$)',line):
            _,ref,tail=m.groups()
            ps=euro(tail)
            if len(ps)==1: direct[ref].append((pg,ps[0]))
supplements={'AS':102,'AE':0,'PLUS':175,'PW':73,'T1':0,'T2':87,'W':240,'1GR':0,'2GR':0,'HLW1':0,'HLW2':0}
def proof(v):
    ref=v['reference']
    if ref in stock:
        return stock[ref]
    m=re.fullmatch(r'([A-Z0-9]{4})-(\d{3})(.*)',ref)
    if not m:return None
    base,colour,suffix=m.groups()
    tier = 0 if colour=='000' else 3 if colour in bicolour else 1 if colour in key else 2 if colour in bespoke else None
    if tier is None:return None
    bits=suffix.split(',') if suffix else []
    dims=sorted([int(v.get('lengthMm') or 0),int(v.get('widthMm') or 0)])
    candidates=[]
    for page,char,shape,prices in indexed.get(base,[]):
        qualifiers=char.split(',') if char else []
        if tier>=len(prices) or dims!=shape or bits[:len(qualifiers)]!=qualifiers:continue
        remainder=bits[len(qualifiers):]
        if any(b not in supplements for b in remainder):continue
        candidates.append((len(qualifiers),page,prices[tier]+sum(supplements[b] for b in remainder)))
    if not candidates:return None
    best=max(x[0] for x in candidates)
    matches=[(pg,price) for depth,pg,price in candidates if depth==best]
    return min(matches) if len({pr for _,pr in matches})==1 else None
def unpack(files):
    return json.loads(gzip.decompress(base64.b64decode(''.join(f.read_text().strip() for f in files))))
def pack(data,files):
    raw=json.dumps(data,ensure_ascii=False,separators=(',',':')).encode()
    body=base64.b64encode(gzip.compress(raw,compresslevel=9,mtime=0)).decode()
    share=((len(body)+len(files)-1)//len(files)+3)//4*4
    for i,f in enumerate(files):f.write_text(body[i*share:(i+1)*share])
cfg_files=sorted(data_dir.glob('bette-config-*.b64'))
catalog_file=data_dir/'bette-catalog-01.b64'
cfg=unpack(cfg_files)
catalog=unpack([catalog_file])
verified=collections.Counter()
pending=collections.Counter()
gaps=[]
def mark(v,pr):
    p,price=pr
    if float(v['price'])!=price:
        gaps.append((v['reference'],v['price'],price,p))
        return False
    v.update(tariffSourceYear=2027,tariffSourcePage=p,tariffEffectiveDate='2027-01-01')
    if v['reference'] in stock:
        v.update(stockFrance72h=True,leadTime='72 h',stockTariffPage=stock[v['reference']][0])
    return True
for g in cfg['groups']:
    for v in g['variants']:
        pr=proof(v)
        if pr and mark(v,pr):verified['variants']+=1
        else:
            v['tariffStatus']='unconfirmed-2027'
            pending[v['reference'].split('-')[0]]+=1
for row in catalog:
    ref=row['reference']
    vals=direct.get(ref,[])
    pr=stock.get(ref) or (min(vals) if len({v for _,v in vals})==1 else None)
    if ref=='Q050-807FH814':
        assert re.search(r'Q050\s+FH814.*1\.426\s*€','\n'.join(lines(348)))
        pr=(348,1426)
    if pr and mark(row,pr):
        verified['catalog']+=1
        row.update(source=source,sourceYear=2027)
additions = {
 'B350-035':(126,10376,'Système balnéo BetteAirjet Plus, Ebony 035'),
 'B350-440':(126,10376,'Système balnéo BetteAirjet Plus, Snow 440'),
 'B380-035':(127,5139,'Système balnéo BetteJet, Ebony 035'),
 'B380-440':(127,5139,'Système balnéo BetteJet, Snow 440'),
 'B370-035':(128,4574,'Système balnéo BetteSpa, Ebony 035'),
 'B370-440':(128,4574,'Système balnéo BetteSpa, Snow 440'),
 'B480-035':(129,3186,'Système de désinfection automatique pour balnéo, Ebony 035'),
 'B480-440':(129,3186,'Système de désinfection automatique pour balnéo, Snow 440'),
 'Z0020435':(297,15,'Couvercle de bonde BetteCompact+, chromé'),
 'Z0020430':(297,9,'Filtre à cheveux pour BetteCompact+'),
 'Z0017593':(299,9,'Filtre à cheveux pour BetteSolid et BetteAir'),
 'Z0020167':(300,13,'Filtre à cheveux pour BetteDown et BetteAir Down'),
 'Z0013794':(342,34,'Couvercle de bonde, chromé 901'),
 'Z0019886':(342,26,'Rosace de trop-plein, blanc laqué'),
 'B465-035':(346,1486,'Projecteur subaquatique à LEDs de couleur, set de deux, Ebony 035'),
 'B465-440':(346,1486,'Projecteur subaquatique à LEDs de couleur, set de deux, Snow 440'),
 'Q050-807FH814':(348,1426,'BetteLux Shape miroir 600 × 244 × 1900 mm, cadre blanc mat 807, face arrière chêne naturel 814')
}
known={r['reference'] for r in catalog}
for ref,(pg,price,name) in additions.items():
    if ref in known:continue
    body='\n'.join(lines(pg))
    if ref.startswith('Q050'):
        assert re.search(r'Q050\s+FH814.*1\.426\s*€',body)
    else:
        assert any(p==pg and amount==price for p,amount in direct[ref]),(ref, pg)
    row=dict(manufacturer='Bette',collection='BetteLux Shape' if ref.startswith('Q050') else 'Équipement Bette',reference=ref,base=ref,designation=name,finish='',category='Accessoire',price=price,totalPrice=price,currency='€',vat='HT',source=source,sourceYear=2027,manufacturerUrl='https://www.my-bette.com/fr/produits',image='',imageSource='Site officiel Bette',purchaseDiscount=50)
    assert mark(row,(pg,price))
    catalog.append(row)
    verified['new catalog']+=1
variant_stock={v['reference'] for g in cfg['groups'] for v in g['variants'] if v.get('stockFrance72h')}
accessory_stock={r['reference'] for r in catalog if r.get('stockFrance72h')}
assert variant_stock|accessory_stock==set(stock), stock.keys()-variant_stock-accessory_stock
print(dict(verified),'pending',sum(pending.values()),pending,'stock',len(variant_stock),len(accessory_stock),'unconfirmed comparisons',len(gaps),gaps[:24])
if '--write' in sys.argv:
    cfg['tariff2027']={'source':source,'pages':len(pdf),'verifiedVariants':verified['variants'],'pendingVariants':sum(pending.values()),'stockFrance72h':len(stock)}
    pack(cfg,cfg_files)
    pack(catalog,[catalog_file])
