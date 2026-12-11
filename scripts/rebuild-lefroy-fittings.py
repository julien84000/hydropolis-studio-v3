import urllib.parse as u,re,subprocess,json,lxml.etree as et,lxml.html as lh,concurrent.futures as cf,html
get=lambda x,secs:subprocess.check_output(['curl','-fLsS','--connect-timeout','4','--max-time',str(secs),x],stderr=subprocess.DEVNULL)
s=et.fromstring(get('https://uk.lefroybrooks.com/sitemap.xml',15))
roots='all-shower-components all-shower-kits classic-bath-shower-mixers classic-basin-taps shower-components-hand-shower-parts mackintosh-riser-showers classic-riser-showers mackintosh-bath-shower-mixers la-chapelle-basin-taps classic-bath-fillers xo-all-taps all-basin-components mackintosh-basin-taps all-bath-components classic-kitchen-taps mackintosh-bath-fillers la-chapelle-bath-shower-mixers classic-bidet-taps ten-ten-bath-shower-mixers ten-ten-basin-taps ten-ten-bath-fillers janey-mac-bath-shower-mixers-1 la-chapelle-bath-fillers stopcocks belle-aire-bath-taps ten-ten-riser-showers janey-mac-basin-taps janey-mac-bath-fillers la-chapelle-riser-showers la-chapelle-kitchen-taps belle-aire-bidet-taps belle-aire-basin-taps xo-complete-shower-set all-fifth-bath-taps fifth-basin-taps ten-ten-kitchen-taps ten-ten-bidet-taps la-chapelle-bidet-taps mackintosh-bidet-taps xo-kitchen-taps'.split()
data=[]
for x in s:
 p=u.urlparse(x[0].text).path.strip('/').split('/')
 if len(p)==2 and p[0] in roots:data.append((x[0].text,p[0],p[1],[(a[0].text,a[1].text if len(a)>1 else '') for a in x if a.tag.endswith('}image')]))
def detail(r):
 url,group,slug,imgs=r
 try:
  h=lh.fromstring(get(url,8))
  a=h.xpath('//h1[contains(concat(" ",normalize-space(@class)," ")," product-title ")]')
  if not a:return [url]
  return [url,' '.join(a[0].text_content().split()),[(u.urljoin(url,n.get('href')), ' '.join(n.text_content().split())) for n in h.xpath('//a[contains(@href,".pdf")]')]]
 except:return [url]

from pathlib import Path
import sys
repo=Path(sys.argv[1] if len(sys.argv)>1 else '.')
work=Path(sys.argv[2] if len(sys.argv)>2 else '.lefroy-crawl-cache')
work.mkdir(parents=True,exist_ok=True)
def cached(r):
 url,group,slug,imgs=r
 f=work/(group+'--'+slug+'.json')
 if f.exists():return json.loads(f.read_text())
 x=detail(r)
 if len(x)>1:f.write_text(json.dumps(x,ensure_ascii=True))
 return x
def normalize(s):return re.sub(r'[^A-Z0-9]','',s.upper())
def titlecode(t):
 match=re.match(r'^([A-Z][A-Z0-9]*(?:[\s-]+[A-Z]+)*[\s-]*\d{3,5}[A-Z]{0,2})(?=\s|$)',t)
 return normalize(match[1]) if match else ''
def own(url):
 return u.urlparse(url).hostname=='images.squarespace-cdn.com' and url.startswith('https://images.squarespace-cdn.com/content/v1/')
tariff={}
for row in json.loads((repo/'public/catalog_lefroy_brooks.json').read_text()):tariff.setdefault(normalize(row['base']),row['collection'])
legacy=json.loads((repo/'public/lefroy-catalog-official-images.json').read_text())
families={'classic':'Classic','la-chapelle':'La Chapelle','ten-ten':'Ten Ten','mackintosh':'Mackintosh','janey-mac':'Janey Mac','fifth':'Fifth','belle-aire':'Belle Aire','xo':'XO'}
finishes={'CP':'Chromé','NK':'Nickel argenté','AG':'Or antique','PB':'Laiton poli','BN':'Nickel brossé','BB':'Laiton brossé','SS':'Acier inoxydable','AB':'Bronze antique','MR':'Rouge','MW':'Blanc mat','WH':'Blanc','BC':'Chrome brossé'}
def classify(root,label,code):
 l=label.lower()
 name=next((v for k,v in families.items() if root.startswith(k+'-') or re.search(r'\b'+re.escape(v.lower())+r'\b',l)),tariff.get(code,'Components'))
 if 'connaught' in l:name='Classic'
 if root=='all-fifth-bath-taps':name='Fifth'
 side='au sol' if re.search(r'floor.mount|standpipes|freestanding|floor legs',l) else 'muraux' if re.search(r'wall.mount|concealed|in.wall',l) else 'sur plage' if re.search(r'deck.mount|on.deck',l) else ''
 mount=(' '+side) if side else ''
 if 'bath-shower-mixers' in root:return name,'Douche','Mélangeurs bain-douche'+mount
 if 'riser-showers' in root:return name,'Douche','Colonnes de douche'
 if root in ('all-shower-kits','xo-complete-shower-set'):return name,'Douche',('Colonnes de douche' if root=='xo-complete-shower-set' else 'Kits de douche')
 if 'shower-components' in root:
  sub='Douchettes et supports' if 'hand shower' in l else 'Têtes et bras de douche' if re.search(r'\brose\b|\bshower head\b|projection arm|shower arm',l) else 'Commandes, thermostatiques et inverseurs' if re.search(r'thermostat|diverter|control|valve',l) else 'Flexibles, raccords et composants'
  return name,'Douche',sub
 if 'bath-fillers' in root or root in ('all-fifth-bath-taps','belle-aire-bath-taps'):return name,'Bain','Robinetterie de baignoire'+mount
 if 'basin-taps' in root:return name,'Lavabo','Robinets de lavabo'+mount
 if 'bidet-taps' in root:return name,'Bidet','Robinets de bidet'
 if 'kitchen-taps' in root:return name,'Cuisine','Robinets de cuisine'
 if 'basin-components' in root:return name,'Lavabo','Bondes et composants lavabo'
 if 'bath-components' in root:return name,'Bain','Vidages et composants bain'
 if root=='stopcocks':return name,'Accessoires','Robinets d’arrêt'
 if root=='xo-all-taps':
  return name, 'Douche' if 'shower' in l else 'Bain' if 'bath' in l else 'Lavabo', 'Becs' if 'spout' in l else 'Commandes et inverseurs' if 'control' in l else 'Robinets et remplissages'
 return name,'Accessoires','Autres références fabricant'
# Prioritize Classic and the eight explicit collections, while performing a
# resumable crawl. Set a limit only for a documented interim subset.
data.sort(key=lambda r:(0 if r[1] in ('classic-bath-shower-mixers','classic-riser-showers','all-shower-kits','xo-complete-shower-set') else 1,r[1],r[2]))
bootstrap='--sitemap-only' in sys.argv
with cf.ThreadPoolExecutor(12) as pool:
 reads=dict((a[0],a[1:]) for a in pool.map(cached,data)) if not bootstrap else {}
models={}; skipped=[]
for url,root,slug,imgs in data:
 from_page=reads.get(url,[])
 candidate=html.unescape(imgs[0][1].split(' - ',1)[-1]) if imgs else ''
 title=from_page[0] if from_page else re.split(r'\s+-\s+(?:Lefroy[- ]Brooks[_.-]|[^/]+\.(?:png|jpe?g)$)',candidate,1,flags=re.I)[0].strip()
 k=titlecode(title)
 if not k:
  raw=normalize(slug)
  if re.fullmatch(r'[A-Z]+\d{3,5}[A-Z]{0,2}',raw):k=raw
  else:skipped.append(url);continue
 name,cat,sub=classify(root,title,k)
 photos={}
 candidates=[x[0] for x in imgs]
 if k in legacy.get('models',{}):candidates.extend([legacy['models'][k].get('image',''),*legacy.get('finishes',{}).get(k,{}).values()])
 for f in candidates:
  if not own(f):continue
  filename=u.unquote(u.urlparse(f).path.rsplit('/',1)[1])
  stem=normalize(re.sub(r'^Lefroy[-_ ]Brooks[-_ ]*','',filename,flags=re.I).rsplit('.',1)[0])
  if not stem.startswith(k):continue
  rem=stem[len(k):]
  if not rem:photos.setdefault('',f)
  for variant in finishes:
   if re.fullmatch(variant+r'(?:OPEN|CLOSED|FRONT|DETAIL|[123])?',rem):photos.setdefault(variant,f)
 # Never certify a file whose actual code conflicts with the active model.
 technical=''; notices=[]; related=[]
 if from_page:
  for link,word in from_page[1]:
   if not re.fullmatch(r'https://uk\.lefroybrooks\.com/s/[^?#]+\.pdf',link,re.I):continue
   text=word.lower()
   if re.search(r'technical specification|specification sheet|technical drawing|dimensions',text):
    slugfile=normalize(u.unquote(link.rsplit('/',1)[1]).removesuffix('.pdf'))
    if k in slugfile and not (k=='WTEBL1144' and 'WTEBL1144' not in slugfile):
     if not technical:technical=link
    else:related.append({'url':link,'label':word})
   elif re.search(r'installation|servicing',text):notices.append({'url':link,'label':word})
 placement=[]
 if 'bath-shower-mixers' in root:placement.append({'collection':name,'category':'Bain','subcategory':sub})
 if k=='DP1269' and root=='all-fifth-bath-taps':placement.append({'collection':'Fifth','category':'Douche','subcategory':'Mélangeurs bain-douche muraux'})
 model={'base':k,'title':title or k,'collection':name,'category':cat,'subcategory':sub,'productUrl':url,'sources':[root],
  'image':next((photos[f] for f in ['', 'CP','NK',*photos] if f in photos),''),
  'finishes':{f:v for f,v in photos.items() if f},'documents':{'technical':technical, 'installation':notices[0]['url'] if notices else ''},'notices':notices,'relatedDocuments':related,
  'placements':placement,'variants':[{'reference':k+f,'finishCode':f,'finish':finishes.get(f,'Standard')} for f in photos if f] or [{'reference':k,'finishCode':'','finish':'Standard'}]}
 if k not in models:models[k]=model;continue
 old=models[k]
 old['sources']=sorted(set(old['sources']+[root]))
 old['finishes']={**model['finishes'],**old['finishes']};old['image']=old['image'] or model['image']
 old['variants']=list({n['reference']:n for n in model['variants']+old['variants']}.values())
 if not old['documents']['technical']:old['documents']['technical']=technical
 if not old['notices']:old['notices']=notices;old['documents']['installation']=model['documents']['installation']
 old['placements'].extend(n for n in placement if n not in old['placements'])
from collections import Counter
idx={'source':'https://uk.lefroybrooks.com/sitemap.xml','detailPagesRead':sum(bool(x) for x in reads.values()),'listingPages':dict(Counter(r[1] for r in data)),'unmappedPages':skipped,'models':dict(sorted(models.items()))}
dest=repo/'public/lefroy-tap-official-index.json'
dest.write_text(json.dumps(idx,ensure_ascii=False,separators=(',',':'))+'\n')
print(f'{len(data)} URL · {idx["detailPagesRead"]} fiches produits lues · {len(models)} modèles · {sum(bool(v["image"]) for v in models.values())} visuels · {sum(bool(v["documents"]["technical"]) for v in models.values())} fiches code exact dans URL · {sum(bool(v["notices"]) for v in models.values())} notices')
