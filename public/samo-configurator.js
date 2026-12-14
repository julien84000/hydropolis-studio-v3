(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.HydroSamo=api})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const layouts={niche:'Entre deux murs',walkin:'Walk-in',bain:'Sur baignoire',angle:'En angle',arrondi:'Quart de rond',peninsula:'Péninsule'};
const supported=['niche','walkin','bain'];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const unique=values=>[...new Set(values)];
function bands(rows){
 return [...new Map(rows.map(x=>[x.lo+':'+x.hi,[x.lo,x.hi]])).values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
}
function compatible(rows,layout,opening,width,height){
 if(!supported.includes(layout)||!opening||!Number.isInteger(width)||width<=0||!Number.isInteger(height)||height<=0)return [];
 return rows.filter(x=>x.role==='product'&&x.layout===layout&&x.opening===opening&&x.active&& x.height===height&&x.lo<=width&&width<=x.hi);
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
function live(date, now=new Date()){
 return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(now)>=date;
}
function record(x,measure,meta){
 const image=x.photos[0]?.url||'', notice=x.notices[0]?.url||'';
 return {manufacturer:'Samo',reference:x.ref,baseReference:x.base,collection:x.collection,category:'Paroi de douche',productType:'Paroi de douche',
  designation:x.label,finish:[x.profile,x.glass].join(' · '),price:x.cents/100,totalPrice:x.cents/100,sourceYear:'2027',pricingStatus:'verified-samo-fabdis',
  pricingSource:meta.source+' · B01_COMMERCE ligne '+x.row,manufacturerUrl:'https://www.samo.it/fr/brand/Samo',
  image,imageSource:image?'Samo · visuel fabricant, finition illustrative':'',imageFinishMatch:image?'model-only':'',
  installationGuideUrl:notice,installationGuideLabel:notice?'Notice fabricant Samo · '+x.ref:'',
  configuratorType:'samo',showerConfiguration:{manufacturer:'Samo',installation:x.layout,opening:x.opening,hand:x.hand,glassMm:x.glassMm,installationRangeMm:[x.lo,x.hi],heightMm:x.height,measuredWidthMm:measure,tariffEffectiveDate:meta.effectiveDate}};
}
let pending;
function get(){return pending||=fetch('/samo-reference-index.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Catalogue Samo introuvable.');return r.json()}).catch(e=>{pending=null;throw e})}
const money=n=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(n/100);
async function open(save,initialCollection=''){
 const d=document.createElement('dialog');d.className='tda-dialog';d.setAttribute('aria-labelledby','samo-title');
 d.innerHTML='<header><div><span class="tda-kicker">SAMO · PAROIS DE DOUCHE</span><h2 id="samo-title">Configurer une paroi Samo</h2></div><button type="button" class="tda-close" aria-label="Fermer">×</button></header><main class="tda-body">Chargement…</main>';
 document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.querySelector('.tda-close').onclick=()=>d.close();d.showModal();
 const host=d.querySelector('main');
 let data;try{data=await get()}catch(e){if(d.open)host.textContent=e.message;return}
 if(!d.open)return;
 let layout='',opening='',width='',widthB='',height='',collection=initialCollection||'',model='',ref='',error='';
 function opts(key,label,values,selected){
  return '<label>'+esc(label)+'<select data-key="'+key+'"><option value="">Choisir…</option>'+values.map(([id,n])=>'<option value="'+esc(id)+'" '+(id===selected?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select></label>';
 }
 function angleView(valid){
  const bandText=bands(hexaSides(data.rows)).map(([a,b])=>a+'–'+b).join(' · ');
  const complete=opening&&width&&widthB&&height;
  const pairs=complete?anglePairs(data.rows,Number(width),Number(widthB),Number(height)):[];
  const selected=pairs.find(x=>x.key===ref);
  return opts('opening','2. Ouverture',[['Coulissante','Coulissante — accès d’angle']],opening)
   +(opening?'<section><h3>3. Dimensions finies</h3>'+opts('height','Hauteur (mm)',[['2000','2 000 mm']],height)
    +'<label>Largeur côté A (mm)<input type="number" step="1" min="670" max="1190" data-key="width" value="'+esc(width)+'"></label>'
    +'<label>Largeur côté B (mm)<input type="number" step="1" min="670" max="1190" data-key="widthB" value="'+esc(widthB)+'"></label>'
    +'<p>Mesurez les deux côtés. Plages possibles pour chaque côté : '+esc(bandText)+' mm. Les écarts ne sont pas couverts.</p></section>':'')
   +(complete?(pairs.length?opts('collection','4. Collection compatible',[['HEXA','HEXA — deux côtés coulissants']],collection):
     '<p>Aucun assemblage d’angle HEXA ne correspond aux deux cotes. Autres séries et compositions à confirmer avec Samo.</p>'):'')
   +(pairs.length&&collection==='HEXA'?opts('ref','5. Profilé et verre des deux côtés',pairs.map(x=>[x.key,x.sides[0].profile+' · '+x.sides[0].glass]),ref):'')
   +(selected&&collection==='HEXA'?'<section><h3>HEXA · deux côtés</h3>'+selected.sides.map((x,i)=>'<p>Côté '+(i===0?'A':'B')+' : '+esc(x.ref)+' · '+money(x.cents)+' HT · '+x.lo+'–'+x.hi+' mm</p>').join('')
     +(selected.sides[0].photos[0]?'<img loading="lazy" style="max-width:250px;max-height:210px;object-fit:contain" src="'+esc(selected.sides[0].photos[0].url)+'" alt="HEXA, angle coulissant"><p>Photo fabricant du modèle, finition illustrative.</p>':'')
     +'<p><a href="'+esc(hexaAngleSheet)+'" target="_blank" rel="noopener noreferrer">Schéma d’implantation et fiche technique ↗</a></p>'
     +'<p><strong>Total '+money(selected.cents)+' HT</strong> '+(!valid?'(tarif futur : ajout au devis indisponible avant le 1er février 2027)':'')+'</p><button class="btn primary" type="button" data-save '+(!valid?'disabled':'')+'>Ajouter les deux côtés au devis</button></section>':'');
 }
 function render(){
  const raw=data.rows.filter(x=>x.role==='product'&&x.active&&x.layout===layout);
  const scope=raw.filter(x=>x.opening===opening);
  const matching=compatible(data.rows,layout,opening,Number(width),Number(height));
  const options=matching.filter(x=>x.collection===collection&&x.kind===model);
  const selected=options.find(x=>x.ref===ref);
  const valid=live(data.effectiveDate);
  const dims=scope.filter(x=>!height||x.height===Number(height));
  const widths=bands(dims).map(([a,b])=>a===b?a:a+'–'+b).join(' · ');
  if(layout==='angle'){
   host.innerHTML='<p>Angle coulissant Samo · assemblage vérifié HEXA</p>'+opts('layout','1. Implantation',Object.entries(layouts),layout)+angleView(valid)+(error?'<p role="alert">'+esc(error)+'</p>':'');
   return;
  }
  host.innerHTML='<p><a href="https://www.samo.it/fr/brand/Samo" target="_blank" rel="noopener noreferrer">Catalogue officiel Samo ↗</a> · Tarif France applicable au 1er février 2027.</p>'
   +opts('layout','1. Implantation',Object.entries(layouts),layout)
   +(!layout?'':!supported.includes(layout)?'<p>La sélection de cet assemblage nécessite une validation fabricant (deux côtés, rayon ou raccords). Aucun ensemble ni prix complet ne sera proposé sans cette vérification.</p>':
     opts('opening','2. Ouverture',unique(raw.map(x=>x.opening)).map(x=>[x,x]),opening))
   +(scope.length&&supported.includes(layout)?'<section><h3>3. Dimensions finies</h3>'+opts('height','Hauteur (mm)',unique(scope.map(x=>x.height)).sort((a,b)=>a-b).map(x=>[String(x),x+' mm']),height)
       +'<label>Largeur (mm)<input type="number" step="1" min="'+Math.min(...dims.map(x=>x.lo))+'" max="'+Math.max(...dims.map(x=>x.hi))+'" data-key="width" value="'+esc(width)+'"></label>'
       +'<p>Largeurs autorisées : '+esc(widths)+' mm. Les écarts entre plages ne sont pas couverts.</p></section>':'')
   +(width&&height&&opening?(matching.length?opts('collection','4. Collection compatible',unique(matching.map(x=>x.collection)).map(x=>[x,x]),collection):'<p>Aucune référence standard ne correspond. Sur-mesure à confirmer avec Samo, sans tarif automatique.</p>'):'')
   +(matching.some(x=>x.collection===collection)?opts('model','5. Variante de modèle',unique(matching.filter(x=>x.collection===collection).map(x=>x.kind)).map(k=>[k,matching.find(x=>x.collection===collection&&x.kind===k).opening]),model):'')
   +(options.length?opts('ref','6. Profilé et verre',options.map(x=>[x.ref,x.profile+' · '+x.glass+' · '+x.ref]),ref):'')
   +(selected?'<section><h3>'+esc(selected.ref)+'</h3><p>'+esc(selected.hand)+' · Verre '+selected.glassMm+' mm</p>'
      +(selected.photos[0]?'<img loading="lazy" style="max-width:250px;max-height:210px;object-fit:contain" src="'+esc(selected.photos[0].url)+'" alt="Visuel du modèle Samo"><p>Photo fabricant du modèle, finition illustrative.</p>':'<p>Visuel non rattaché à cette référence.</p>')
      +(selected.notices[0]?'<a href="'+esc(selected.notices[0].url)+'" target="_blank" rel="noopener noreferrer">Notice de montage ↗</a>':'<p>Notice non rattachée à cette référence.</p>')
      +'<p><strong>'+money(selected.cents)+' HT</strong> '+(!valid?'(tarif futur : ajout au devis indisponible avant le 1er février 2027)':'')+'</p><button class="btn primary" type="button" data-save '+(!valid?'disabled':'')+'>Ajouter au devis</button></section>':'')
   +(error?'<p role="alert">'+esc(error)+'</p>':'');
 }
 host.addEventListener('change',event=>{
  const target=event.target,k=target.dataset.key;if(!k)return;
  const v=target.value;error='';
  if(k==='layout'){layout=v;opening='';width='';widthB='';height='';collection='';model='';ref=''}
  if(k==='opening'){opening=v;width='';widthB='';height='';collection='';model='';ref=''}
  if(k==='height'){height=v;model='';ref=''}
  if(k==='width'){width=v;model='';ref=''}
  if(k==='widthB'){widthB=v;model='';ref=''}
  if(k==='collection'){collection=v;model='';ref=''}
  if(k==='model'){model=v;ref=''}
  if(k==='ref')ref=v;
  render();
  if(k!=='width'&&k!=='widthB')host.querySelector('[data-key="'+k+'"]')?.focus({preventScroll:true});
 });
 host.addEventListener('click',event=>{
  if(!event.target.matches('[data-save]')||!live(data.effectiveDate))return;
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
return {bands,compatible,hexaSides,anglePairs,angleRecords,live,record,open};
});
