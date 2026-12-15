(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.HydroSamo=api})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const layouts={niche:'Entre deux murs',walkin:'Walk-in',bain:'Sur baignoire',angle:'En angle',arrondi:'Quart de rond',peninsula:'Péninsule'};
const supported=['niche','walkin','bain'];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const unique=values=>[...new Set(values)];
function bands(rows){
 return [...new Map(rows.map(x=>[x.lo+':'+x.hi,[x.lo,x.hi]])).values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
}
const validBand=x=>Number.isInteger(x.lo)&&Number.isInteger(x.hi)&&x.lo>0&&x.hi>=x.lo;
function mergedBands(rows){
 const groups=[];
 for(const [lo,hi] of bands(rows.filter(validBand))){
  const last=groups[groups.length-1];
  if(last&&lo<=last[1])last[1]=Math.max(last[1],hi);
  else groups.push([lo,hi]);
 }
 return groups;
}
function standardScope(rows,layout,opening){
 return rows.filter(x=>x.role==='product'&&x.layout===layout&&x.active&&validBand(x)&&(!opening||x.opening===opening));
}
function compatible(rows,layout,opening,width,height){
 if(!supported.includes(layout)||!opening||!Number.isInteger(width)||width<=0||!Number.isInteger(height)||height<=0)return [];
 return standardScope(rows,layout,opening).filter(x=>x.height===height&&x.lo<=width&&width<=x.hi);
}
// Samo's HEXA 2025 technical fiche identifies these references as individual
// sides: two sides are needed for a square or rectangular corner. Tariff
// amounts come only from the client's French 2027 workbook.
const hexaAngleSheet='https://cdn-it02.markeplay.com/getfile?filename=Datasheet.pdf&id=720dd6a57b5cc347255276c83a8a20b848dcb282';
const hexaBands={B2221:[670,690],B2222:[720,740],B2223:[770,790],B2224:[870,890],B2225:[970,990],B2226:[1170,1190]};
function hexaSides(rows){
 return rows.filter(x=>x.active&&x.role==='product'&&x.layout==='angle'&&x.collection==='HEXA'&&x.kind==='ANGOLO_4A_SCO'&&x.height===2000
  &&hexaBands[x.base]?.[0]===x.lo&&hexaBands[x.base]?.[1]===x.hi&&/^(?:B222[1-6])(?:L96TR|ULUTR|ULUST)$/.test(x.ref));
}
function anglePairs(rows,a,b,h){
 if(![a,b,h].every(Number.isInteger)||h!==2000)return [];
 const sides=hexaSides(rows);
 const first=sides.filter(x=>x.lo<=a&&a<=x.hi),second=sides.filter(x=>x.lo<=b&&b<=x.hi);
 return first.flatMap(x=>second.filter(y=>x.profile===y.profile&&x.glass===y.glass).map(y=>({key:x.ref+'|'+y.ref,sides:[x,y],cents:x.cents+y.cents})));
}
function angleRecords(pair,w1,w2,data){
 return pair.sides.map((x,i)=>{
  const part=record(x,[w1,w2][i],data);
  return {...part,designation:part.designation+' · côté '+(i===0?'A':'B')+' de l’ensemble',technicalSheetUrl:hexaAngleSheet,
   technicalSheetLabel:'Fiche technique Samo Hexa · assemblage et cotes',showerConfiguration:{...part.showerConfiguration,
    measuredDimensionsMm:[w1,w2],components:pair.sides.map(y=>y.ref),component:i+1,sourceAssembly:hexaAngleSheet}};
 });
}
// Dianflex HEXA technical brochure, pp. 16–17: one sliding front plus two
// fixed returns for a three-sided enclosure. Prices and SKU are French 2027.
const hexaPeninsulaSheet='https://www.dianflex.com/attachments/attachment/depliant/depliant%23M%23100-FHPL%231.pdf#page=16';
const hexaFrontBands={B2231:[970,1010],B2232:[1170,1210],B2233:[1370,1410]};
const hexaFixedBands={B2291:[670,690],B2292:[770,790],B2293:[870,890]};
function verifiedHexaPart(rows, ranges, kind, layout){
 return rows.filter(x=>x.active&&x.role==='product'&&x.layout===layout&&x.collection==='HEXA'&&x.kind===kind&&x.height===2000
  &&ranges[x.base]?.[0]===x.lo&&ranges[x.base]?.[1]===x.hi
  &&x.ref.startsWith(x.base)&&['L96TR','ULUTR','ULUST'].includes(x.ref.slice(x.base.length)));
}
function peninsulaAssemblies(rows,front,widthReturn,h){
 if(![front,widthReturn,h].every(Number.isInteger)||h!==2000)return [];
 const fronts=verifiedHexaPart(rows,hexaFrontBands,'NICCHIA_2A_SCO','niche').filter(x=>x.lo<=front&&front<=x.hi);
 const fixed=verifiedHexaPart(rows,hexaFixedBands,'PARETE_FISSA','component').filter(x=>x.lo<=widthReturn&&widthReturn<=x.hi);
 return fronts.flatMap(x=>fixed.filter(y=>x.profile===y.profile&&x.glass===y.glass)
  .map(y=>({key:[x.ref,y.ref,y.ref].join('|'),sides:[x,y,y],cents:x.cents+2*y.cents})));
}
function peninsulaRecords(pair,front,widthReturn,data){
 return pair.sides.map((x,i)=>{
  const part=record(x,i?widthReturn:front,data);
  const position=['porte en façade','retour fixe gauche','retour fixe droit'][i];
  return {...part,designation:part.designation+' · '+position,technicalSheetUrl:hexaPeninsulaSheet,
   technicalSheetLabel:'Fiche technique Samo HEXA · porte coulissante et retours',
   showerConfiguration:{...part.showerConfiguration,installation:'peninsula',opening:'Coulissante avec deux retours fixes',
    measuredDimensionsMm:[front,widthReturn,widthReturn],components:pair.sides.map(y=>y.ref),component:i+1,sourceAssembly:hexaPeninsulaSheet}};
 });
}
// Hydropolis a autorisé l’usage anticipé pour ses devis le 14/12/2026.
const quoteStartDate='2026-12-14';
function live(date, now=new Date()){
 return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(now)>=(date==='2027-02-01'?quoteStartDate:date);
}
function record(x,measure,meta){
 const image=x.photos[0]?.url||'', notice=x.notices[0]?.url||'';
 return {manufacturer:'Samo',reference:x.ref,baseReference:x.base,collection:x.collection,category:'Paroi de douche',productType:'Paroi de douche',
  designation:x.label,finish:[x.profile,x.glass].join(' · '),price:x.cents/100,totalPrice:x.cents/100,sourceYear:'2027',pricingStatus:'verified-samo-fabdis',
  pricingSource:meta.source+' · B01_COMMERCE ligne '+x.row,manufacturerUrl:'https://www.samo.it/fr/brand/Samo',
  image,imageSource:image?'Samo · visuel fabricant, finition illustrative':'',imageFinishMatch:image?'model-only':'',
  installationGuideUrl:notice,installationGuideLabel:notice?'Notice fabricant Samo · '+x.ref:'',
  configuratorType:'samo',showerConfiguration:{manufacturer:'Samo',installation:x.layout,opening:x.opening,hand:x.hand,glassMm:x.glassMm,installationRangeMm:[x.lo,x.hi],heightMm:x.height,measuredWidthMm:measure,tariffEffectiveDate:meta.effectiveDate,tariffQuoteStartDate:meta.effectiveDate==='2027-02-01'?quoteStartDate:meta.effectiveDate}};
}
let pending;
function get(){return pending||=fetch('/samo-reference-index.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Catalogue Samo introuvable.');return r.json()}).catch(e=>{pending=null;throw e})}
const money=n=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(n/100);
async function open(save,initialCollection=''){
 const d=document.createElement('dialog');d.className='tda-dialog samo-dialog';d.setAttribute('aria-labelledby','samo-title');
 d.innerHTML='<header><div><span class="tda-kicker">SAMO · PAROIS DE DOUCHE</span><h2 id="samo-title">Configurer une paroi Samo</h2></div><button type="button" class="tda-close" aria-label="Fermer">×</button></header><main class="tda-body">Chargement…</main>';
 document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.querySelector('.tda-close').onclick=()=>d.close();d.showModal();
 const host=d.querySelector('main');
 let data;try{data=await get()}catch(e){if(d.open)host.textContent=e.message;return}
 if(!d.open)return;
 let layout='',opening='',width='',widthB='',height='',collection=initialCollection||'',model='',ref='',error='';
 function opts(key,label,values,selected){
  return '<label>'+esc(label)+'<select data-key="'+key+'">'+(key==='height'&&values.length===1?'':'<option value="">Choisir…</option>')+values.map(([id,n])=>'<option value="'+esc(id)+'" '+(id===selected?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select></label>';
 }
 function vismaraPictogram(layout,key){
  const atlas=window.HydroVismaraPictograms;
  if(!atlas)return '';
  const shape={niche:'niche',angle:'angle',bain:'baignoire1',arrondi:'arrondi',peninsula:'trois'}[layout];
  // Saloon, pivotant et battant avec fixe ont une cinématique/configuration distincte.
  const motion={Coulissante:'slide',Battante:'swing',Pliante:'fold',Fixe:'none'}[key];
  const id=atlas.tiles[key?(shape&&motion?'opening:'+shape+':'+motion:''):'layout:'+shape];
  if(id==null)return '';
  const x=id%atlas.columns*100/(atlas.columns-1),y=Math.floor(id/atlas.columns)*100/(atlas.rows-1);
  return '<span class="samo-vismara-pictogram" aria-hidden="true" style="background-size:'+atlas.columns*100+'% '+atlas.rows*100+'%;background-position:'+x+'% '+y+'%"></span>';
 }
 function schematic(type,key){
  const vismara=vismaraPictogram(type,key);if(vismara)return vismara;
  const paths={
   niche:'M18 11v56M102 11v56',angle:'M18 67V12h84',walkin:'M18 67V12h84',
   bain:'M19 11v55h82V11M30 50h60v16H30z',arrondi:'M18 67V12h84',
   peninsula:'M17 12h86'
  };
  const walls=paths[type]||paths.niche;
  let glass=({niche:'M19 54h82',angle:'M19 65h82V13',walkin:'M25 54h53',bain:'M24 42h73',arrondi:'M19 65h28q55 0 55-52',peninsula:'M24 14v46h72V14'})[type]||'M19 54h82';
  let motion='';
  if(key==='Coulissante'){glass='M24 55h51m-24 6h45';motion='M42 37h37m-7-6 7 6-7 6';}
  else if(key==='Battante avec fixe'){glass='M19 54h22m4 0 39-31';motion='M84 23q15 10 16 26';}
  else if(key==='Pivotante'){glass='M28 66l65-35';motion='M48 44q-3 15 13 18m10-26q14 1 17 13';}
  else if(key==='Saloon'){glass='M22 54l30-25m46 25L68 29';motion='M53 29q9 8 6 22m8-22q-9 8-6 22';}
  else if(key==='Pliante'){glass='M19 54h18l15-22 8 22 17-22 13 22h12';}
  else if(key==='Fixe'){glass='M22 54h61';}
  return '<svg viewBox="0 0 120 78" aria-hidden="true" focusable="false"><path class="samo-wall" d="'+walls+'"/><path class="samo-glass" d="'+glass+'"/>'+(motion?'<path class="samo-motion" d="'+motion+'"/>':'')+'</svg>';
 }
 function cards(key,title,values,selected){
  if(!values.length)return '';
  return '<fieldset class="samo-choice"><legend>'+esc(title)+'</legend><div class="samo-cards">'+values.map(([id,n])=>{
   const photos=key==='collection'?data.rows.filter(x=>x.collection===id&&x.role==='product'&&x.photos[0]):[];
   const match=photos.find(x=>x.layout===layout&&x.opening===opening);
   const cover=(match||photos[0])?.photos[0]?.url||'';
   const isLayout=key==='layout',extra=isLayout&&id==='arrondi'?'<small>Sur étude</small>':'';
   return '<button type="button" class="samo-card" data-choice="'+key+'" data-value="'+esc(id)+'" aria-pressed="'+(id===selected)+'">'
    +(cover?'<img loading="lazy" src="'+esc(cover)+'" alt="">':schematic(isLayout?id:layout,key==='opening'?id:''))
    +'<strong>'+esc(n)+'</strong>'+(cover&&!match?'<small>Photo de la collection</small>':'')+extra+'</button>';
  }).join('')+'</div></fieldset>';
 }
 function angleView(valid){
  const bandText=bands(hexaSides(data.rows)).map(([a,b])=>a+'–'+b).join(' · ');
  const complete=opening&&width&&widthB&&height;
  const pairs=complete?anglePairs(data.rows,Number(width),Number(widthB),Number(height)):[];
  const selected=pairs.find(x=>x.key===ref);
  return cards('opening','2. Ouverture',[['Coulissante','Coulissante — accès d’angle']],opening)
   +(opening?'<section><h3>3. Dimensions finies</h3>'+opts('height','Hauteur (mm)',[['2000','2 000 mm']],height)
    +'<label>Largeur côté A (mm)<input type="number" step="1" min="670" max="1190" data-key="width" value="'+esc(width)+'"></label>'
    +'<label>Largeur côté B (mm)<input type="number" step="1" min="670" max="1190" data-key="widthB" value="'+esc(widthB)+'"></label>'
    +'<p>Mesurez les deux côtés. Plages possibles pour chaque côté : '+esc(bandText)+' mm. Les écarts ne sont pas couverts.</p></section>':'')
   +(complete?(pairs.length?cards('collection','4. Collection compatible',[['HEXA','HEXA — deux côtés coulissants']],collection):
     '<p>Aucun assemblage d’angle HEXA ne correspond aux deux cotes. Autres séries et compositions à confirmer avec Samo.</p>'):'')
   +(pairs.length&&collection==='HEXA'?opts('ref','5. Profilé et verre des deux côtés',pairs.map(x=>[x.key,x.sides[0].profile+' · '+x.sides[0].glass]),ref):'')
   +(selected&&collection==='HEXA'?'<section><h3>HEXA · deux côtés</h3>'+selected.sides.map((x,i)=>'<p>Côté '+(i===0?'A':'B')+' : '+esc(x.ref)+' · '+money(x.cents)+' HT · '+x.lo+'–'+x.hi+' mm</p>').join('')
     +(selected.sides[0].photos[0]?'<img loading="lazy" style="max-width:250px;max-height:210px;object-fit:contain" src="'+esc(selected.sides[0].photos[0].url)+'" alt="HEXA, angle coulissant"><p>Photo fabricant du modèle, finition illustrative.</p>':'')
     +'<p><a href="'+esc(hexaAngleSheet)+'" target="_blank" rel="noopener noreferrer">Schéma d’implantation et fiche technique ↗</a></p>'
     +'<p><strong>Total '+money(selected.cents)+' HT</strong> '+(!valid?'(tarif non encore utilisable dans Studio)':'')+'</p><button class="btn primary" type="button" data-save '+(!valid?'disabled':'')+'>Ajouter les deux côtés au devis</button></section>':'');
 }
 function peninsulaView(valid){
  const complete=opening&&width&&widthB&&height;
  const sets=complete?peninsulaAssemblies(data.rows,Number(width),Number(widthB),Number(height)):[];
  const selected=sets.find(x=>x.key===ref);
  return cards('opening','2. Ouverture',[['Coulissante','Porte coulissante en façade avec deux retours fixes']],opening)
   +(opening?'<section><h3>3. Dimensions finies</h3>'+opts('height','Hauteur (mm)',[['2000','2 000 mm']],height)
    +'<label>Largeur façade (mm)<input type="number" step="1" min="970" max="1410" data-key="width" value="'+esc(width)+'"></label>'
    +'<label>Profondeur commune aux deux retours (mm)<input type="number" step="1" min="670" max="890" data-key="widthB" value="'+esc(widthB)+'"></label>'
    +'<p>Façade : 970–1010, 1170–1210 ou 1370–1410 mm. Retours : 670–690, 770–790 ou 870–890 mm. Ce parcours couvre deux retours de même profondeur.</p></section>':'')
   +(complete?(sets.length?cards('collection','4. Collection compatible',[['HEXA','HEXA — porte coulissante et deux retours']],collection):
     '<p>Aucun assemblage HEXA ne correspond aux cotes. Autres séries et compositions à confirmer avec Samo.</p>'):'')
   +(sets.length&&collection==='HEXA'?opts('ref','5. Profilé et verre de l’ensemble',sets.map(x=>[x.key,x.sides[0].profile+' · '+x.sides[0].glass]),ref):'')
   +(selected&&collection==='HEXA'?'<section><h3>HEXA · trois éléments</h3>'+selected.sides.map((x,i)=>'<p>'+['Façade','Retour gauche','Retour droit'][i]+' : '+esc(x.ref)+' · '+money(x.cents)+' HT · '+x.lo+'–'+x.hi+' mm</p>').join('')
     +'<p><a href="'+esc(hexaPeninsulaSheet)+'" target="_blank" rel="noopener noreferrer">Schéma d’implantation et fiche technique ↗</a></p>'
     +'<p><strong>Total '+money(selected.cents)+' HT</strong> '+(!valid?'(tarif non encore utilisable dans Studio)':'')+'</p><button class="btn primary" type="button" data-save '+(!valid?'disabled':'')+'>Ajouter l’ensemble au devis</button></section>':'');
 }
 function render(){
  const raw=standardScope(data.rows,layout);
  const scope=opening?standardScope(data.rows,layout,opening):[];
  const valid=live(data.effectiveDate);
  const dims=scope.filter(x=>!height||x.height===Number(height));
  const widths=mergedBands(dims).map(([a,b])=>a===b?a:a+'–'+b).join(' · ');
  if(layout==='peninsula'){
   host.innerHTML='<p>Péninsule à trois côtés Samo · assemblage vérifié HEXA</p>'+cards('layout','1. Implantation',Object.entries(layouts),layout)+peninsulaView(valid)+(error?'<p role="alert">'+esc(error)+'</p>':'');
   return;
  }
  if(layout==='angle'){
   host.innerHTML='<p>Angle coulissant Samo · assemblage vérifié HEXA</p>'+cards('layout','1. Implantation',Object.entries(layouts),layout)+angleView(valid)+(error?'<p role="alert">'+esc(error)+'</p>':'');
   return;
  }
  host.innerHTML='<p><a href="https://www.samo.it/fr/brand/Samo" target="_blank" rel="noopener noreferrer">Catalogue officiel Samo ↗</a> · Tarif France 2027 · prix HT.</p><p class="samo-guide">Choisissez l’implantation et l’ouverture, puis renseignez les cotes finies pour voir les collections compatibles.</p>'
   +cards('layout','1. Implantation',Object.entries(layouts),layout)
   +(!layout?'':!supported.includes(layout)?'<p>La sélection de cet assemblage nécessite une validation fabricant (deux côtés, rayon ou raccords). Aucun ensemble ni prix complet ne sera proposé sans cette vérification.</p>':
     cards('opening','2. Ouverture',unique(raw.map(x=>x.opening)).map(x=>[x,x]),opening))
   +(scope.length&&supported.includes(layout)?'<section><h3>3. Dimensions finies</h3>'+opts('height','Hauteur (mm)',unique(scope.map(x=>x.height)).sort((a,b)=>a-b).map(x=>[String(x),x+' mm']),height)
       +'<label>Largeur (mm)<input type="number" step="1" min="'+Math.min(...dims.map(x=>x.lo))+'" max="'+Math.max(...dims.map(x=>x.hi))+'" data-key="width" value="'+esc(width)+'"></label>'
       +'<p>Largeurs autorisées : '+esc(widths)+' mm. Les écarts entre plages ne sont pas couverts.</p></section>':'')
   +'<div data-samo-results aria-live="polite">'+standardResults(valid)+'</div>'
   +(error?'<p role="alert">'+esc(error)+'</p>':'');
 }
 function standardResults(valid){
   const measured=Number(width), matching=compatible(data.rows,layout,opening,measured,Number(height));
   if(!width||!opening)return '';
   if(!height)return '<p>Choisissez la hauteur souhaitée pour voir les modèles compatibles.</p>';
   if(!matching.length)return '<p>Aucune référence standard à ces cotes. Vérifiez les plages ci-dessus ou demandez un sur-mesure à Samo.</p>';
   const collections=unique(matching.map(x=>x.collection));
   if(!collections.includes(collection))collection=collections.length===1?collections[0]:'';
   const models=unique(matching.filter(x=>x.collection===collection).map(x=>x.kind));
   if(!models.includes(model))model=models.length===1?models[0]:'';
   const options=matching.filter(x=>x.collection===collection&&x.kind===model);
   const selected=options.find(x=>x.ref===ref);
   return cards('collection','4. Collection compatible',collections.map(x=>[x,x]),collection)
   +(models.length?opts('model','5. Variante de modèle',models.map(k=>{
     const x=matching.find(x=>x.collection===collection&&x.kind===k);
     return [k,x.label.split(',')[0].replace(/^.*? - /,'')];
   }),model):'')
   +(options.length?opts('ref','6. Profilé et verre',options.map(x=>[x.ref,x.profile+' · '+x.glass+' · '+x.ref]),ref):'')
   +(selected?'<section><h3>'+esc(selected.ref)+'</h3><p>'+esc(selected.hand)+' · Verre '+selected.glassMm+' mm</p>'
      +(selected.photos[0]?'<img loading="lazy" style="max-width:250px;max-height:210px;object-fit:contain" src="'+esc(selected.photos[0].url)+'" alt="Visuel du modèle Samo"><p>Photo fabricant du modèle, finition illustrative.</p>':'<p>Visuel non rattaché à cette référence.</p>')
      +(selected.notices[0]?'<a href="'+esc(selected.notices[0].url)+'" target="_blank" rel="noopener noreferrer">Notice de montage ↗</a>':'<p>Notice non rattachée à cette référence.</p>')
      +'<p><strong>'+money(selected.cents)+' HT</strong> '+(!valid?'(tarif non encore utilisable dans Studio)':'')+'</p><button class="btn primary" type="button" data-save '+(!valid?'disabled':'')+'>Ajouter au devis</button></section>':'');
 }
 // Keep the dimension controls mounted while typing, so leaving the field
 // does not replace the select the user is about to click.
 host.addEventListener('input',event=>{
  if(event.target.dataset.key!=='width'||!supported.includes(layout))return;
  width=event.target.value;error='';model='';ref='';
  const results=host.querySelector('[data-samo-results]');
  if(results)results.innerHTML=standardResults(live(data.effectiveDate));
 });
 function change(k,v){
  if(!k)return;
  error='';
  if(k==='layout'){layout=v;opening='';width='';widthB='';height='';collection='';model='';ref=''}
  if(k==='opening'){
   opening=v;width='';widthB='';collection='';model='';ref='';
   const hs=unique(standardScope(data.rows,layout,opening).map(x=>x.height));
   height=!v?'':layout==='angle'||layout==='peninsula'?'2000':hs.length===1?String(hs[0]):'';
  }
  if(k==='height'){height=v;model='';ref=''}
  if(k==='width'){if(supported.includes(layout)&&width===v)return;width=v;model='';ref=''}
  if(k==='widthB'){widthB=v;model='';ref=''}
  if(k==='collection'){collection=v;model='';ref=''}
  if(k==='model'){model=v;ref=''}
  if(k==='ref')ref=v;
  render();
  if(k!=='width'&&k!=='widthB'){
   const button=[...host.querySelectorAll('[data-choice="'+k+'"]')].find(x=>x.dataset.value===v);
   (button||host.querySelector('[data-key="'+k+'"]'))?.focus({preventScroll:true});
  }
 }
 host.addEventListener('change',event=>change(event.target.dataset.key,event.target.value));
 host.addEventListener('click',event=>{
  const card=event.target.closest('[data-choice]');
  if(card){change(card.dataset.choice,card.dataset.value);return;}
  if(!event.target.matches('[data-save]')||!live(data.effectiveDate))return;
  if(layout==='peninsula'){
   const a=Number(width),b=Number(widthB),h=Number(height);
   const sets=opening==='Coulissante'&&collection==='HEXA'&&peninsulaAssemblies(data.rows,a,b,h);
   const pair=sets&&sets.find(x=>x.key===ref);
   if(!pair)return;
   try{save(peninsulaRecords(pair,a,b,data));d.close()}catch(e){error=e.message;render()}
   return;
  }
  if(layout==='angle'){
   const pair=opening==='Coulissante'&&collection==='HEXA'&&anglePairs(data.rows,Number(width),Number(widthB),Number(height)).find(x=>x.key===ref);
   if(!pair)return;
   try{save(angleRecords(pair,Number(width),Number(widthB),data));d.close()}catch(e){error=e.message;render()}
   return;
  }
  const x=compatible(data.rows,layout,opening,Number(width),Number(height)).find(row=>row.ref===ref&&row.kind===model&&row.collection===collection);
  if(!x)return;
  try{save(record(x,Number(width),data));d.close()}catch(e){error=e.message;render()}
 });
 render();
}
return {bands,mergedBands,compatible,hexaSides,anglePairs,angleRecords,peninsulaAssemblies,peninsulaRecords,live,record,open};
});
