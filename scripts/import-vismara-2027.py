#!/usr/bin/env python3
"""Import the January 2027 FR rev 1.1 tariff from pdftotext -layout.
Usage: python3 scripts/import-vismara-2027.py tariff.txt repository_root
Only the text layout of that edition is supported. Preserve the source PDF.
"""
import re, json, sys
from pathlib import Path
from collections import defaultdict, Counter
P=Path(sys.argv[1]).read_text().replace('\u200c','').replace('\u0007','').split('\f')
ranges=[(24,30,'frame'),(36,54,'link'),(60,70,'supersintesi'),(76,84,'flare 2.0'),(92,100,'serie f'),(106,120,'gliss'),(130,142,'sk-in'),(148,168,'linea'),(176,194,'sintesi'),(200,210,'replay'),(216,232,'serie 8000'),(242,242,'smack mk'),(248,260,'smack'),(266,276,'junior'),(282,292,'serie 7200'),(298,312,'solutions pour baignoires')]
idx={}
for line in (P[3]+P[4].split('radiante')[0]).splitlines():
 for m in re.finditer(r'(?<![A-Z0-9])([A-Z][A-Z0-9]{0,3}(?:\s*-\s*[A-Z][A-Z0-9]{0,3})?)\s+(\d{3})/(\d{3})',line):
  code,a,b=m.groups(); a,b=int(a),int(b)
  c=next((c for x,y,c in ranges if x<=a<=y),None)
  if c is None:continue
  for k in re.split(r'\s*-\s*',code):
   idx[k]=(a,b,'serie f.line' if k in ['HLF','HNF'] else c)
for first,last,c in ranges:
 for a in range(first,last+1,2):
  t=P[a+1]; head=[l.strip() for l in t.splitlines() if l.strip()][1]; codes=re.split(r' {3,}',head)[1]
  cs=re.findall(r'^[A-Z][A-Z0-9]{0,3}(?:\s*-\s*[A-Z][A-Z0-9]{0,3})?',codes)[0]
  for k in re.split(r'\s*-\s*',cs):idx[k]=(a,a+1,'serie f.line' if k in ['HLF','HNF'] else c)
for k,a in {'LTX':168,'SD':194,'FB':306,'B4':312}.items():idx[k]=(a,a+1,next(c for x,y,c in ranges if x<=a<=y))
idx['ZD']=(292,293,'serie 7200')

price=re.compile(r'(?<![\d.,-])(?:\d{1,3}(?:[.\u00a0]\d{3})+|\d+),\d{2}(?!\d)')
profileLabel={'09':'Noir mat','14':'Blanc','15':'Blanc mat','21':'Argent brillant','23':'Or brillant','31':'Argent satiné','32':'Bronze satiné','33':'Or satiné','34':'Cuivre satiné','35':'Or mat','38':'Moka','39':'Metal gun','43':'Gun metal brillant','52':'Bronze brossé','53':'Nickel brossé','54':'Cuivre brossé','59':'Gun metal brossé','61':'Acier brossé','73':'Bronze foncé','84':'Cuivre blond','05':'Rouge','06':'Autre finition','07':'Jaune','10':'Pergamon','11':'Gris','12':'Vert','13':'Bleu azur','40':'Finition 40','41':'Finition 41','50':'Finition 50'}
gcodes=['01','03','04','05','06','07','08','10','11','12','14','29','31','34','35','36','37','44','51','53','55']
money=lambda x:float(x.replace('.','').replace('\u00a0','').replace(',','.'))
def parse(n,models):
 lines=P[n-1].splitlines()
 # The soft hyphen/digit in these two Frame tables breaks one price line.
 for i in range(len(lines)-1):
  if re.match(r'^PK[TF] 7$',lines[i]) and re.match(r'^\s+8 \.\.\.',lines[i+1]):
   lead=lines[i]+'8';lines[i]='';lines[i+1]=lead+lines[i+1][len(lead):]

 bymodel=defaultdict(list); sections=[]; missed=[]
 block=[]; gl=False; latest_type=None
 for i,l in enumerate(lines):
  if re.search(r'\bglaces\b',l,re.I) and not re.search(r'traitement|fabrications|sur les|plans|verre|dimensions|disponibles|types|options',l,re.I) and l.strip().lower().startswith('glaces'):
   if block:sections.append((latest_type,block));block=[]
   gl=True
  # A few condensed types have the numeric glass header but not the word "glaces".
  if not gl and len(re.findall(r'(?<!\d)\d{2}(?!\d)',l[52:]))>=3 and re.fullmatch(r'[\d\s+*–-]+',l) and not l.strip().isdigit():
   gl=True
  if gl and re.match(r'^\s*suppl[ée]ments\b',l,re.I):sections.append((latest_type,block));block=[];gl=False
  if gl:block.append((i,l))
  elif re.match(r'^\s*standard\b',l,re.I):latest_type='Standard'
  elif re.match(r'^\s*custom\b',l,re.I):latest_type='Sur mesure'
 if block:sections.append((latest_type,block))
 for typ,ls in sections:
  first=next((k for k,(_,l) in enumerate(ls) if price.search(l)),None)
  if first is None:continue
  # Price values are centered below their heading. Keep separated positional
  # glass headers, including continuations (more than one glass per column).
  gentries=[]; headers=[]; prof_start=None
  for i,l in ls[:first]:
   if re.match(r'^\s*custom\b',l,re.I):typ='Sur mesure'
   if re.match(r'^\s*standard\b',l,re.I):typ='Standard'
   m=re.search(r'profil[ée]s',l,re.I)
   if m:prof_start=m.start()
   x0=54
   groups=[]
   for token in re.finditer(r'\S(?: {0,2}\S)*',l):
    x=token.start()
    value=token.group().strip()
    if x>=x0 and re.fullmatch(r'\d{2}\*?(?:(?:\s*[-–]\s*)\d{2}\*?)*(?:\s*\+\s*(?:TPA|D50))?',value,re.I):
     codes=['04TPA'] if '+ TPA' in value.upper() else ['04D50'] if '+ D50' in value.upper() else re.findall(r'\d{2}',value)
     if all(g in gcodes or g in ['04TPA','04D50'] for g in codes):groups.append((x+1,codes))
   if groups:headers.append(groups)

   for m in re.finditer(r'(?<![\w\d.,-])(\d{2})(\s*\+\s*TPA)?\*?(?![\w\d.,])',l,re.I):
    if m.start()>=x0 and m[1] in gcodes:gentries.append((m.start()+1,'04TPA' if m[2] and m[1]=='04' else m[1],bool(m[2])))
  if prof_start is None or not gentries or not typ:
   missed += [(i,l) for i,l in ls[first:] if price.search(l)];continue
  startx=max(55,prof_start+6)
  # cluster printed price right edges (the value itself can have 3 or 4 digits)
  edges=Counter(m.end() for i,l in ls[first:] for m in price.finditer(l) if m.start()>startx)
  anchors=[]
  for x,count in sorted(edges.items(),key=lambda kv:(-kv[1],kv[0])):
   if not any(abs(x-o)<=3 for o in anchors):anchors.append(x)
  anchors.sort()
  glasses=defaultdict(set)
  # The first full-width header gives one group per right-aligned value.
  # Additional header lines contain only the remaining glass variants.
  primary=next((group for group in headers if len(group)==len(anchors)),None)
  if primary:
   for row in headers:
    for (x,codes) in row:
     nearest=min(range(len(primary)),key=lambda i:abs(primary[i][0]-x))
     if abs(primary[nearest][0]-x)<=12:glasses[anchors[nearest]].update(codes)
  else:
   for row in headers:
    for x,codes in row:
     candidates=sorted((abs(e-14-x),e) for e in anchors)
     if candidates and candidates[0][0]<=9:glasses[candidates[0][1]].update(codes)
  # Conflicting assignments cannot become a quoted price.
  occurrences=Counter(g for ss in glasses.values() for g in ss)
  glasses={x:{g for g in gs if occurrences[g]==1} for x,gs in glasses.items()}
  model=None; ref=''; dims=''; group_refs=[]; sides={}
  for i,l in ls[first:]:
   vals=[m for m in price.finditer(l) if m.start()>startx]
   if not vals:
    if re.match(r'^\s*suppl',l,re.I):break
    continue
   if re.match(r'^\s*(?:Glace|Profilés|Fabrications|\*|Attention|ATTENTION|Hors|Paroi|Colis|Fourni)\b',l):continue
   left=l[:vals[0].start()].rstrip()
   fields=[(m.start(),m.group(0).strip()) for m in re.finditer(r'\S(?: {0,2}\S)*',left)]
   candidates=[(x,t) for x,t in fields if x>=prof_start-9 and re.fullmatch(r'\d{2}(?:(?:\s+|\s*[-–]\s*)\d{2})*(?:\s+tpa)?',t,re.I)]
   if not candidates:
    # Preserve the source cell for manual reading rather than misassigning a profile.
    missed.append((i,l));continue
   px,profile=candidates[0]; prof=re.findall(r'\b\d{2}\b',profile)
   if not all(v in profileLabel for v in prof):missed.append((i,l));continue
   before=[t for x,t in fields if x<px]
   mh=next((m for m in models if re.match(r'^'+re.escape(m)+r'(?:[ -]|\d)',left.strip(),re.I)),None)
   mless=not mh and before and len(models)==1 and bool(re.match(r'^\d{2,4}\s*[÷–-]\s*\d{2,4}',before[0]))
   if mh or mless:
    new=(mh or models[0],before[0],re.sub(r'\s+',' ',' · '.join(before[1:])).strip())
    if mh and group_refs and mh!=group_refs[0][0] and not new[2] and len(models)>1:
     # On shared tables the two model references are printed on successive
     # finish lines but share one dimension block and all its prices.
     group_refs.append((new[0],new[1],group_refs[0][2]))
    else:group_refs=[new]
   if not mh and group_refs:
    side=next((x for x in before if re.match(r'^côté long\b',x,re.I)),None)
    if side:
     for model,ref,dims in group_refs:sides[model,ref]=side
   if not group_refs:
    missed.append((i,l));continue
   for m in vals:
    x=min(anchors,key=lambda o:abs(o-m.end())) if anchors else None
    if not x or abs(x-m.end())>4 or not glasses.get(x):missed.append((i,m.group()));continue
    light=sorted(glasses[x])
    note='TPA inclus sur cette ligne' if re.search(r'\btpa\b',left,re.I) and light==['04'] else ''
    for model,ref,dims in group_refs:
     bymodel[model].append({'type':typ,'range':ref,'dimensions':dims,'profiles':prof,'glasses':light,'price':money(m.group()),'row':i+1,**({'note':note} if note else {})})
  for model, entries in bymodel.items():
   for entry in entries:
    side=sides.get((model,entry['range']))
    if side and side not in entry['dimensions']:entry['dimensions']+=' · '+side
 # These shared blocks list both base references and a single common price grid.
 for primary,alias in [('KC','KG'),('SP','FP'),('GP','ZP')]:
  if primary in models and alias in models and bymodel.get(primary):
   bymodel[alias]=[{**r,'range':re.sub(r'\b'+primary+r'\b',alias,r['range'])} for r in bymodel[primary]]
 return bymodel,missed


TARGET=Path(sys.argv[2])
url='https://www.vismaravetro.it/App_Assets/PDF/listini/2027/VISMARAVETRO_Tarif_2027_FR_rev1.1.pdf'
rows=[]
source={n:parse(n,[k for k,v in idx.items() if v[1]+2==n]) for n in sorted(set(b+2 for a,b,c in idx.values()))}
for k,(a,b,c) in sorted(idx.items(),key=lambda x:(x[1][0],x[0])):
 matrix=source[b+2][0].get(k,[])
 if not matrix and k!='SD':print('MISSING',k)
 tech=P[a+1]; word=' '.join(tech.split()); note=''
 if 'en mesure standard ne peut pas être' in ' '.join(P[b+1].lower().split()):note='En standard, cet élément ne peut pas être combiné aux autres.'
 if k=='SD':note='La grille SD est titrée SD mais imprime les références LTX 90 / LTX 100. Référence et prix de commande à vérifier auprès de Vismaravetro (p. 195).'
 if k=='ZD': note='La grille ZD est p. 293. Le renvoi de l’index p. 287 mène à ZF.'
 rows.append({'collection':c,'model':k,'pdfPage':b+2,'printedPage':b,'modelPage':a+2,'note':note,'noStandardCombination':note.startswith('En standard'),'standardCompanion':'KA' if k=='KF' else 'FA' if k=='FF' else '', 'manual':not matrix, 'matrix':matrix})

typologies={'niche':'Niche','walkin':'Douche ouverte / walk-in','angle':'Angle droit','arrondi':'Quart de rond (symétrique ou asymétrique)','trois':'Trois côtés / en applique','pentagone':'Pentagonale (Trial)','muret':'Petite paroi sur muret / en prolongement de baignoire','baignoire1':'Pare-baignoire 1 côté','baignoire2':'Pare-baignoire 2 côtés','special':'Installation spéciale / sur devis'}
recipes=[]
seen=set()
def recipe(c,t,codes,n):
 k=(c,t,tuple(codes))
 if k in seen:return
 seen.add(k);recipes.append({'id':t+':'+c+':'+ '+'.join(codes),'collection':c,'type':t,'codes':codes,'pdfPage':n,'printedPage':n-2})
for n,c in [(25,'frame'),(37,'link'),(61,'supersintesi'),(77,'flare 2.0'),(91,'serie f'),(107,'gliss'),(131,'sk-in'),(149,'linea'),(175,'sintesi'),(201,'replay'),(217,'serie 8000'),(243,'smack mk'),(249,'smack'),(267,'junior'),(283,'serie 7200')]:
 t=None
 for l in P[n-1].splitlines():
  if re.match(r'^\s*solutions\b',l):break
  j=re.match(r'^\s*(niche|angle|quart de rond|3 côtés|petite paroi)\b(.*)$',l)
  if j:
   t={'niche':'niche','angle':'angle','quart de rond':'arrondi','3 côtés':'trois','petite paroi':'muret'}[j[1]];l=j[2]
  elif not l[:45].strip():continue
  if not t or not re.fullmatch(r'\s*(?:[A-Z][A-Z0-9]{0,3}(?:\+[A-Z][A-Z0-9]{0,3})*\s*)+',l):continue
  for term in l.split():
   codes=term.split('+')
   if not set(codes)<=idx.keys():continue
   rc='serie f.line' if codes[0] in ['HLF','HNF'] else c
   recipe(rc,'pentagone' if term=='TRS' else t,codes,n)
for item in list(recipes):
 if item['collection'] in ('frame','sk-in','smack mk'):
  recipe(item['collection'],'walkin',item['codes'],item['pdfPage'])
for codes in [['VR'],['BN'],['B4'],['SV'],['PV'],['LV'],['FB'],['NP'],['HV']]:recipe('solutions pour baignoires','baignoire1',codes,299)
for codes in [['SV','SI'],['NP','SI']]:recipe('solutions pour baignoires','baignoire2',codes,299)
# The very specific design cases are expressly listed as feasibility/quote only.
recipes.append({'id':'special','collection':'projets sur mesure','type':'special','codes':[],'pdfPage':267,'printedPage':265})
# Official 2027 compatibility and retail amount: supplement, never stand-alone.
radiante={'pdfPage':318,'printedPage':316,'models':['RF','RG','LF','LG','DF','DG','SK','SJ','S2','CF','CG','SF','SG'],'glass':'04','bands':[
 {'ref':'R-78','label':'Standard 78 cm, extensibilité 78 à 80 cm','price':1623}, {'ref':'R-88','label':'Standard 88 cm, extensibilité 88 à 90 cm','price':1683},
 {'ref':'R-78-87','label':'Sur mesure 78 à 87 cm','price':1801}, {'ref':'R-88-98','label':'Sur mesure 88 à 98 cm','price':1866}
]}
old=json.load(open(TARGET/'public/vismara_tariff_2026.json'))
profile={**old['profileLabels'],'43':'Bronze antique brossé','53':'Bronze rosé brossé','59':'Noir brossé','84':'Cuivre bond'}
glass={**old['glassLabels'],'34':'Securplus™ Reeded transparent','37':'Securplus™ Reeded gris','44':'Securplus™ transparent','51':'Securplus™ Metal Net argent','53':'Securplus™ Metal Net bronze','04D50':'Transparent avec décor D50','31':'Riga 1.5 bronze satiné','35':'Riga 1.5 gris satiné','36':'Riga 1.5 extra-clair satiné','55':'Securplus Metal Net noir'}
assert set(t['type'] for t in recipes)==set(typologies)
assert all(set(t['codes'])<=idx.keys() for t in recipes)
assert len(rows)>90 and sum(len(r['matrix']) for r in rows)==7795
d={'source':'Vismaravetro · Tarif indicatif janvier 2027 FR · rév. 1.1','sourceUrl':url,'year':2027,'purchaseDiscount':50,'typologies':typologies,'recipes':recipes,'pages':rows,'glassLabels':glass,'profileLabels':profile,'radiante':radiante}
(TARGET/'public/vismara_tariff_2027.json').write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
print('PRODUCTS',len(rows),'RECIPES',len(recipes),'TYPES',Counter(x['type'] for x in recipes))
print('UNLISTED',set(idx)-{code for r in recipes for code in r['codes']})
for model,code,pr,gl in [('PKT','PKT 78 ... PKT 97','21','44'),('PKF','PKF 88','09','04'),('MK','MK 78','21','04'),('HLF','HLF 550 ... HLF 699','21','04'),('ZD','ZD 79','21','08')]:
 print(model,[(x['price'],x['row'],x['dimensions'],x['glasses']) for p in rows if p['model']==model for x in p['matrix'] if x['range']==code and pr in x['profiles'] and gl in x['glasses']])
