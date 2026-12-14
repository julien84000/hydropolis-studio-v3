# Cielo PDF evidence crawler. It reads only model codes from Excel column B; no prices.
# Usage: python cielo_pdf_candidates.py INPUT.pdf INPUT.xlsx > candidates.json
# Unverified candidates; do not activate unreviewed as exact product assets.
import fitz,openpyxl,sys,glob,collections,json,re
f=fitz.open(sys.argv[1] if len(sys.argv)>1 else 'pricelist_25.pdf'); s=openpyxl.load_workbook(sys.argv[2] if len(sys.argv)>2 else glob.glob('*.xlsx')[0],read_only=True).active
codes={str(r[0]).strip() for r in s.iter_rows(min_row=2,min_col=2,max_col=2,values_only=True)}
by=collections.defaultdict(list); hist=collections.Counter()
for n,p in enumerate(f,1):
 if n < 40: continue
 words=p.get_text('words')
 h=next((w for w in words if w[4]=="Product" and 230<w[0]<400 and 75<w[1]<180 and any(v[4]=='code' and abs(v[0]-w[0])<2 and 0<v[1]-w[1]<15 for v in words)),None)
 if not h: continue
 drawings=p.get_drawings()
 ys=sorted({round(d['rect'].y0,1) for d in drawings if d['rect'].width>385 and d['rect'].height<1 and d['rect'].x0<140 and 76<=d['rect'].y0<=790})
 ys=sorted(set([round(h[1]+13,1),*ys,793]))
 unique=[]
 for w in words:
  x0,y0,x1,y1,t,*_=w; code=t.split('(')[0].strip('*•')
  if code not in codes or not h[0]-27< x0 < h[0]+35 or not h[0]-9<(x0+x1)/2<h[0]+48 or y0<h[1]+18: continue
  y=(y0+y1)/2
  interval=next(((a,b) for a,b in zip(ys,ys[1:]) if a<y<b),None)
  if interval: unique.append((code,interval))
 if not unique: continue
 hist['tablePages']+=1
 imgs=[im for im in p.get_image_info(xrefs=True) if im['bbox'][0]<120 and im['bbox'][2]<h[0]-20 and im['bbox'][2]-im['bbox'][0]>=23 and im['bbox'][3]-im['bbox'][1]>=15 and im['width']>=65 and im['height']>=45]
 for code,(a,b) in sorted(set(unique),key=lambda item:(item[1][0],item[0])):
  group=sorted({c for c,(a2,b2) in unique if a==a2 and b==b2})
  hits=[im for im in imgs if (im['bbox'][1]>=a-2 or (a==round(h[1]+13,1) and im['bbox'][1]>=h[1]-3)) and im['bbox'][3]<=b+2]
  photos=[{'xref':im['xref'],'bbox':list(map(lambda x:round(x,2),im['bbox'])),'pixels':[im['width'],im['height']]} for im in hits]
  # Geometry candidates only: numerous paths may be diagrams, icons, or drawings
  # without dimensions. Keep crops conservative and require verification.
  vectors=[d['rect'] for d in drawings if d['rect'].x0>=23 and d['rect'].x1<=min(h[0]-60,205) and d['rect'].y0>=a+2 and d['rect'].y1<=b-2 and 0.4<d['rect'].width<150 and 0.4<d['rect'].height<150 and not any(d['rect'].intersects(fitz.Rect(im['bbox'])) for im in hits)]
  vec=None
  if len(vectors)>=6:
   box=fitz.Rect(vectors[0])
   for v in vectors[1:]: box.include_rect(v)
   if box.width>=18 and box.height>=14: vec=[round(v,2) for v in box]
  by[code].append({'page':n,'printedPage':n-1,'rangeY':[a,b],'rowCodes':group,'photos':photos,'designCandidates':vec})
stats={'tariffModelCount':len(codes),'withTableMatch':len(by),**hist,'withOnePhotoOneCode':sum(any(len(v['photos'])==len(v['rowCodes'])==1 for v in vv) for vv in by.values()),'withDrawingCandidate':sum(any(v['designCandidates'] for v in vv) for vv in by.values()),'withAnyImageCandidate':sum(any(v['photos'] for v in vv) for vv in by.values())}
print(json.dumps({'stats':stats,'byCode':dict(sorted(by.items()))},ensure_ascii=False))
