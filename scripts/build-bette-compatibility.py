#!/usr/bin/env python3
"""Build a static France 2027 accessory index; never call the manufacturer per app user.

Usage: python scripts/build-bette-compatibility.py "BETTE - Tarif 012027 PP HT bd.pdf"
Optional --official-dir: decoded French category listing files baths.json, showers.json,
basins.json. Listing IDs/dimensions only; dynamic step compatibility is not inferred.
"""
import argparse, base64, collections, gzip, hashlib, json, re, subprocess, unicodedata
from pathlib import Path

cli=argparse.ArgumentParser(description=__doc__)
cli.add_argument('tariff',type=Path)
cli.add_argument('--official-dir',type=Path,help='Optional decoded official product pages and feature responses to refresh the provenance snapshot')
opts=cli.parse_args()
root=Path(__file__).resolve().parents[1]
published=root/'public'
if hashlib.sha256(opts.tariff.read_bytes()).hexdigest()!='af5013406f44a1b6ba71908e84e3d74ffd6537d1096057c73ed881913872c42b':
    raise SystemExit('Incorrect Bette France 2027 tariff revision')
# Each product price/accessory table begins in the right column; the left
# column holds drawings, general remarks, or example configurations.
pdf=subprocess.check_output(['pdftotext','-layout',str(opts.tariff),'-'],stderr=subprocess.DEVNULL).decode().split('\f')
def unpack(files):
    return json.loads(gzip.decompress(base64.b64decode(''.join(f.read_text().strip() for f in files))))
def prices(s):
    return [int(n.replace('.','')) for n in re.findall(r'([\d.]+)\s*€',s)]
def norm(s):
    return re.sub('[^a-z0-9]','',unicodedata.normalize('NFKD',s or '').lower())
catalog=unpack([published/'brand-data/bette-catalog-01.b64'])
cfg=unpack(sorted((published/'brand-data').glob('bette-config-*.b64')))
starlet=json.loads((published/'bette-starlet-accessories.json').read_text())
sourceSnapshot=root/'scripts/data/bette-fr-compatibility-snapshot.json'
official={}
features={}
if opts.official_dir and opts.official_dir.exists():
    for family in ('baths','showers','basins'):
        for p in json.loads((opts.official_dir/(family+'.json')).read_text()):
            for row in p['variants']:
                key=(norm(p['name']),str(row.get('externalKey') or '').split()[0],tuple(sorted(int(row[d] or 0) for d in ('length','width'))))
                official.setdefault(key,set()).add(row['id'])
    # Store only relevant refs and their current French 2027 prices.
    for file in sorted((opts.official_dir/'features').glob('*.json')):
        raw=json.loads(file.read_text())
        categories={}
        for section in ('surface','accessories','drainage','installation'):
            for group in raw.get('steps',{}).get(section,{}).get('categories',[]):
                if not group.get('products') or all(group['disabled'].values()):continue
                pr={}
                for product in group['products']:
                    for v in product.get('variants',[]):
                        p={price['price'] for field in v.get('prices',{}).values() for price in field.get('FR',[])
                            if price['validFrom'].startswith('2027-01-01')}
                        if len(p)==1:pr[v['externalKey']]=list(p)[0]
                if pr:categories[group['key']]=pr
        features[int(file.stem)]={'articleNumber':raw['articleNumber'],'categories':categories}
    sourceSnapshot.parent.mkdir(exist_ok=True)
    sourceSnapshot.write_text(json.dumps({'listings':[
        [family,ref,list(dims),sorted(ids)] for (family,ref,dims),ids in sorted(official.items())],
        'features':features},ensure_ascii=False,separators=(',',':'),sort_keys=True)+'\n')
elif sourceSnapshot.exists():
    snapshot=json.loads(sourceSnapshot.read_text())
    for name,ref,dims,ids in snapshot['listings']:official[name,ref,tuple(dims)]=set(ids)
    features={int(k):v for k,v in snapshot['features'].items()}
catalogByFamily=collections.defaultdict(list)
for row in catalog:
    catalogByFamily[row['reference'].split('-')[0]].append(row)
articleRx=re.compile(r'^(?:ES|CP)\s+([A-Z0-9]{4})(?:\s+([A-Za-z0-9,]+))?\s+(\d{3,4})\s+[×x]\s*(\d{3,4})\b')
accessoryRx=re.compile(r'^(?:IN|CP)\s+([A-Z][A-Z0-9]+-[A-Z0-9-]*|Z\d{7})\s+(.+)$')
explicitSuffixRx=re.compile(r'^(?:EX)\s+(AS|AE|PLUS|PW|T1|T2|W)\s+(.+)')
bodySizes={
    'B57-0420':0,'B57-0423':0,'B57-0421':1,'B57-0424':1,'B57-0422':2,'B57-0425':2,
}
showerDrains={'B568','B598','B597','B594','B577','B637','B638','B525','B524','B599'}
bathColorDrains={'B640','B641','B642','B643'}
bathChromeDrains={'B600','B601','B602','B603','B604','B605','B606','B607'}
basinDrains={'B580','B581','B616'}
def classify(ref,label):
    prefix=ref.split('-')[0]
    txt=norm(label)
    if prefix in showerDrains|bathColorDrains|bathChromeDrains|basinDrains:return 'spillover'
    if 'poignee' in txt:return 'handles'
    if 'etancheite' in txt and 'desolidarisation' not in txt:return 'sealing'
    if ref.startswith(('B23-','B57-','Z0008669')):return 'mountsupport'
    if 'balneo' in txt:return 'whirl'
    if 'coussin' in txt:return 'tubpillow'
    return None

pageParts={}
for page,content in enumerate(pdf,1):
    if not 25<=page<=265:continue
    clipped=[line[220:].strip() for line in content.splitlines()]
    dimensions=[]
    available=[]
    surface={}
    for i,txt in enumerate(clipped):
        m=articleRx.match(txt)
        if m:
            base,char,left,right=m.groups()
            dimensions.append((base,char or '',tuple(sorted((int(left),int(right))))))
        m=explicitSuffixRx.match(txt)
        if m:
            code,tail=m.groups()
            if prices(tail) or 'gratuit' in tail:
                surface[code]=prices(tail)[-1] if prices(tail) else 0
        m=accessoryRx.match(txt)
        if m and prices(txt):
            ref,tail=m.groups()
            label=re.split(r'(?:\s{2,}|\s+p\.\s*\d|\s+\d[.\d]*\s*€)',tail)[0].strip()
            category=classify(ref,label)
            if category:available.append((ref,category,tail,clipped[i+1] if i+1<len(clipped) else '',label))
    if dimensions:
        ptxt=' '.join(clipped)
        # 1GR/2GR evidence must be literal and unambiguous in the accessory footnote.
        codes=set(re.findall(r'avec le complément\s+(1GR|2GR)',ptxt,re.I))
        handleCode=next(iter(codes)) if len(codes)==1 else None
        pageParts[page]=(set(dimensions),available,surface,handleCode)

items={}
groups={}
used=collections.Counter()
def length_constraint(tail,nextLine):
    # Dimension note may wrap under the price table. Do not concatenate an
    # unrelated adjacent IN/CP row; remove the parallel page/price columns.
    clean=re.split(r'\s{2,}p\.\s*\d',tail)[0]
    if not re.match(r'^(?:IN|CP|ES|EX)\s',nextLine):clean+=' '+nextLine
    if '→' not in clean:return None
    return set(tuple(sorted((int(a),int(b)))) for a,b in re.findall(r'(\d{3,4})\s*[×x]\s*(\d{3,4})',clean.split('→',1)[1]))
def expand(page,ref,category,tail,nextLine,label,article,dims,handleCode,longDrain):
    amounts=prices(tail)
    prefix=ref.split('-')[0]
    if ref in bodySizes and sum(d>900 for d in dims)!=bodySizes[ref]:return []
    if ref in ('B603-','B607-'):
        limits=length_constraint(tail,nextLine)
        if limits is not None and dims not in limits:return []
    if ref in ('B602-','B606-') and dims in longDrain:return []
    if category=='handles' and not handleCode:return []
    direct=not ref.endswith('-')
    values=[(ref,label,amounts[-1],None)] if direct and len(amounts)==1 else []
    if not direct:
        for row in catalogByFamily[prefix]:
            sku=row['reference']
            m=re.fullmatch(re.escape(prefix)+r'-(\d{3})(AX|AY)?',sku)
            if not m or row.get('price') not in amounts:continue
            color,detail=m.groups()
            # These columns are explicitly titled Chrome 901 / colour; multiple
            # prices are not allowed to leak to the wrong finish or surface.
            if prefix in bathChromeDrains and (color!='901' or detail):continue
            if prefix in bathColorDrains and (color=='901' or detail):continue
            if prefix in showerDrains:
                if color=='901' and (detail or row['price']!=amounts[0]):continue
                if color!='901' and (len(amounts)<2 or row['price']!=amounts[1]):continue
                if detail and (len(amounts)<3 or row['price']!=amounts[2]):continue
                if detail=='AX' and color!='000':continue
                if detail=='AY' and color=='056':continue
            if prefix not in bathChromeDrains|bathColorDrains|showerDrains:continue
            values.append((sku,row.get('designation') or label,row['price'],detail))
    out=[]
    for sku,title,amount,detail in values:
        out.append(sku)
        item={'reference':sku,'label':title,'price':amount,'page':page}
        if category=='spillover':
            m=re.search(r'-(\d{3})(?:AX|AY)?$',sku)
            if m:item['colorCode']=m[1]
            if detail:item['surfaceCode']='AS' if detail=='AX' else 'AE'
        if category=='handles':item['bathSuffix']=handleCode
        old=items.get(sku)
        if old and (old['price']!=amount or old.get('bathSuffix')!=item.get('bathSuffix')):
            # Some mounts are valid at different prices or handles need a
            # different suffix on different baths. Keep this proof on the
            # article instead of letting one family overwrite another.
            out[-1]=sku+'@'+str(page)
            items[out[-1]]=item
        else:items.setdefault(sku,item)
    return out

for g in cfg['groups']:
    exact={}
    gid=g['id']
    for v in g['variants']:
        m=re.fullmatch(r'([A-Z0-9]{4})-(\d{3})(.*)',v['reference'])
        pg=v.get('tariffSourcePage')
        if not m or pg not in pageParts or v.get('tariffSourceYear')!=2027:continue
        article,color,suffix=m.groups()
        dims=tuple(sorted((int(v.get('lengthMm') or 0),int(v.get('widthMm') or 0))))
        onPage,available,surfaces,handleCode=pageParts[pg]
        chars=[ch for b,ch,sz in onPage if b==article and sz==dims and (not ch or suffix==ch or suffix.startswith(ch+',') or suffix.startswith(ch) and ch.startswith('C'))]
        if not chars:continue
        char=max(chars,key=len)
        # There may be multiple finishes/variants in the same catalogue group.
        # Only accept a single page for an exact manufacturer's base article.
        key=article,pg,dims,char
        exact[key]=(available,surfaces,handleCode)
    articlePages=collections.defaultdict(list)
    for (article,pg,dims,char),parts in exact.items():
        articlePages[article].append((pg,dims,char,parts))
    out={}
    for article,proofs in sorted(articlePages.items()):
        pages={x[0] for x in proofs}; dimensions={x[1] for x in proofs}
        if len(pages)>1 or len(dimensions)>1:
            # Retail group can sometimes re-use an article across sub-editions.
            # Do not silently merge competing PDF compatibility statements.
            continue
        pg,dims=next(iter(pages)),next(iter(dimensions))
        available,surfaces,handleCode=proofs[0][3]
        categories=collections.defaultdict(list)
        longDrain=set()
        for ref,_,tail,nextLine,_ in available:
            if ref in ('B603-','B607-'):longDrain.update(length_constraint(tail,nextLine) or ())
        for ref,category,tail,nextLine,label in available:
            for sku in expand(pg,ref,category,tail,nextLine,label,article,dims,handleCode,longDrain):
                if sku not in categories[category]:categories[category].append(sku)
        ids=official.get((norm(g['family']),article,dims),set())
        out[article]={'tariffSourcePage':pg,'dimensionsMm':list(dims),
            'categories':dict(categories),'categoryScopes':{k:'tariff-model-table' for k in categories},
            'surfaceOptions':surfaces}
        if len(ids)==1:out[article]['officialVariantId']=next(iter(ids))
        used['tariffArticle']+=1
        used['withOptions']+=bool(categories)
        used['officialVariantId']+=len(ids)==1
    if out:groups[gid]=out

# Keep the more detailed and feature-verified Starlet variant evidence. Add the
# French PDF catalogue proof and explicit finish metadata for its drains.
pdfStarlet=groups.get('bettestarlet',{})
groups['bettestarlet']={}
for article,entry in starlet['variants'].items():
    groups['bettestarlet'][article]={**pdfStarlet.get(article,{}),**entry,
        'categoryScopes':{k:'official-configurator' for k in entry['categories']}}
for ref,item in starlet['items'].items():
    item={**item}
    if ref.startswith(('B64','B60')):
        m=re.search(r'-(\d{3})$',ref)
        if m:item['colorCode']=m[1]
    if ref in items and items[ref]['price']!=item['price']:
        raise SystemExit('Conflicting proof for '+ref)
    items[ref]=item
# For products without an exact France 2027 base price, a public exact-variant
# response can establish options; accessory prices must independently agree
# with the official tariff. This does not mark the base price as confirmed.
featureKeys={'handles':'handles','frame':'frame','whirl':'whirl','tubpillow':'tubpillow',
             'spillover':'spillover','sink':'spillover','mountsupport':'mountsupport','sealing':'sealing','noisereduction':'mountsupport'}
for g in cfg['groups']:
    gid=g['id']
    seen=set()
    for v in g['variants']:
        article=v['reference'][:4]
        if article in seen or article in groups.get(gid,{}):continue
        seen.add(article)
        dims=tuple(sorted((int(v.get('lengthMm') or 0),int(v.get('widthMm') or 0))))
        ids=official.get((norm(g['family']),article,dims),set())&features.keys()
        if len(ids)!=1:continue
        officialId=next(iter(ids))
        f=features[officialId]
        if not re.match(re.escape(article)+r'-000',f['articleNumber']):continue
        categories=collections.defaultdict(list)
        scope={}
        for rawCategory,refs in f['categories'].items():
            category=featureKeys.get(rawCategory)
            if not category:continue
            scope[category]='official-configurator'
            for ref,price in refs.items():
                item=items.get(ref)
                if item and item['price']==price and not item.get('bathSuffix') and ref not in categories[category]:
                    categories[category].append(ref)
        # Exact category evidence outlives a missing price. Omit unpriced items,
        # not the product or its confirmation status.
        surf=f['categories'].get('ANTIRUTSCH',{})|f['categories'].get('PLUS',{})
        groups.setdefault(gid,{})[article]={'officialVariantId':officialId,'dimensionsMm':list(dims),
            'categories':dict(categories),'categoryScopes':scope,'surfaceOptions':surf,'tariffStatus':'base-not-confirmed'}
        used['featureOnlyArticle']+=1
# Exact Bette France online drainage; this replaces incomplete printed lists
# only for a verified bath SKU and its dimensions (never for showers/basins).
# The exact configurator distinguishes cable lengths and overflow/ground fills.
extra=root/'scripts/data/bette-fr-extra-drains.json'
supplement=json.loads(extra.read_text()) if extra.exists() else {}
entries=supplement.get('entries',{})
refSets=supplement.get('refSets',[])
def drain_refs(row):
    return refSets[row['refSet']] if 'refSet' in row else row.get('references',[])
byBath=collections.defaultdict(set)
for (_,article,dims),ids in official.items():
    byBath[(article,dims)].update(str(key) for key in ids if str(key) in entries)
bathGroupIds={g['id'] for g in cfg['groups'] if norm(g.get('category')) in ('bain','baignoire','baignoires')}
used['onlineDrainArticles']=0
used['onlineDrainPriceDifferences']=0
onlineConflicts=set()
for group in cfg['groups']:
    gid=group['id']
    for article,model in groups.get(gid,{}).items():
        dims=tuple(sorted(map(int,model['dimensionsMm'])))
        key=str(model.get('officialVariantId'))
        row=entries.get(key)
        if not row and not model.get('officialVariantId') and gid in bathGroupIds:
            candidates=byBath.get((article,dims),set())
            # No substitution between two Bette products sharing a number.
            # When the name mapping is absent, use only a unique exact ID.
            if len(candidates)==1:
                key=next(iter(candidates)); row=entries[key]
        if gid not in bathGroupIds or not row or row.get('article')!=article or tuple(row.get('dimensions',[]))!=dims:continue
        incoming=[]
        for ref in drain_refs(row):
            item=supplement.get('items',{}).get(ref,{})
            if ref!=item.get('reference') or item.get('validFrom')!='2027-01-01':continue
            if ref in items and items[ref]['price']!=item.get('price'):
                onlineConflicts.add(ref)
                # Retain the 2027 print tariff as entered for other applications
                # of the same SKU. The exact online bath choice uses its own key.
                code=ref+'@FR'
                items[code]=item
            else:
                code=ref
                items.setdefault(code,item)
            incoming.append(code)
        if incoming or row.get('disabled'):
            model['categories']['spillover']=incoming
            model['categoryScopes']['spillover']='official-configurator'
            model['officialBathDrainId']=int(key)
            model['officialBathDrainUnpriced']=len(row.get('unpriced',[]))
            used['onlineDrainArticles']+=1
used['onlineDrainPriceDifferences']=len(onlineConflicts)
used['groups']=len(groups)
used['items']=len(items)
print(dict(used))
used['uncoveredArticles']=[
    [g['id'],base] for g in cfg['groups'] for base in sorted({v['reference'][:4] for v in g['variants']})
    if base not in groups.get(g['id'],{})
]
result={'source':'Tarif Bette France HT · 01/01/2027','coverage':dict(used),'groups':groups,'items':items}
encoded=json.dumps(result,ensure_ascii=False,separators=(',',':'),sort_keys=True).encode()
(published/'brand-data'/'bette-compatible-accessories-01.b64').write_bytes(base64.b64encode(gzip.compress(encoded,mtime=0))+b'\n')
