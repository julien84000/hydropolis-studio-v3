(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;if(root)root.HydroFlorim=api;})(typeof window==='object'?window:null,function(){
 'use strict';
 const shades=()=>typeof module==='object'?require('./catalog-guided-tiles.js'):window.HydroCatalogGuidedTiles;
 const tone=p=>shades()?.toneLabel(p)||'';
 const units={sqm:'m²',piece:'pièce',lm:'mètre linéaire',litre:'litre'};
 const n=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function source(v){try{const u=new URL(v);if(u.origin==='https://srv-lamp.marazzigroup.com'&&u.pathname.startsWith('/catalogo/upload/prodotti/documenticollezioni/')&&u.pathname.endsWith('.pdf'))return u.href;return u.protocol==='https:'&&['www.florim.com','florim-cdn.thron.com','www.marazzi.fr','www.marazzi.it','www.fioranese.it','www.wowdesigneu.com'].includes(u.hostname)&&!u.username&&!u.password?u.href:''}catch{return ''}}
 function image(v,width=480){if(v==='/marazzi-covers/blancos.webp'||/^\/fioranese-models\/[a-z0-9-]+\.webp$/.test(v||''))return v;const u=source(v);if(!u)return '';if(u.startsWith('https://florim-cdn.thron.com/'))return u.split('?')[0]+'?w='+width+'&format=webp&q=82';const a=new URL(u);return ((/^www\.marazzi\.(?:fr|it)$/.test(a.hostname)&&a.pathname.startsWith('/app/uploads/'))||(['www.fioranese.it','www.wowdesigneu.com'].includes(a.hostname)&&a.pathname.startsWith('/wp-content/uploads/')))?u:''}
 const money=v=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(v);
 const number=v=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:4}).format(v);
 const key=p=>p.manufacturer+'|'+p.reference;
 const stockPortal='https://www.florim.com/fr/dashboard/disponibilite';
 const orderedArea=(p,q)=>p?.pricingUnit==='sqm'&&q?.quantity>0?number(q.quantity)+' m²':'';
 function preparation(p){
  if(!['Florim','CEDIT'].includes(p?.manufacturer)||p.configuratorType!=='florim-2027'||p.pricingUnit!=='sqm'||Number(String(p.florimThickness??'').replace(',','.'))!==6)return '';
  const m=String(p.format||'').trim().match(/^(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)(?=$|\s)/i);
  if(!m)return '';
  const dims=m.slice(1).map(v=>Number(v.replace(',','.'))).sort((a,b)=>a-b);
  if(dims[0]===60&&dims[1]===120)return '';
  return 'Préparation : 15 jours ouvrés min. après confirmation de commande';
 }
 function surfaceTarget(value,addSafety=false){
  const qty=Number(value),ticks=Math.round(qty*10000);
  if(!Number.isFinite(qty)||qty<=0||Math.abs(qty*10000-ticks)>1e-6)return NaN;
  return (addSafety?Math.ceil(ticks*11/10):ticks)/10000;
 }
 function quote(p,value,cents){
  const q=Number(value);
  if(!p||!Object.hasOwn(units,p.pricingUnit)||!(q>0&&q<=100000)||!Number.isInteger(cents)||cents<=0||q<(Number(p.florimMin)||0))return null;
  let quantity=q,packs=0;
  if((p.configuratorType==='marazzi-2027'&&p.manufacturer==='Marazzi')||(p.configuratorType==='wowdesign-2026'&&p.manufacturer==='WOW Design'&&p.pricingUnit==='sqm')){
   if(p.pricingUnit==='piece'&&!Number.isInteger(q))return null;
   if(Math.abs(q*10000-Math.round(q*10000))>1e-6)return null;
   const step=Number(p.manufacturer==='WOW Design'?p.sqmPerBox:p.marazziPackStep),scaled=Math.round(step*10000);
   if(!Number.isSafeInteger(scaled)||scaled<=0||Math.abs(step*10000-scaled)>1e-6)return null;
   packs=Math.ceil(Math.round(q*10000)/scaled); quantity=packs*scaled/10000;
   return {requested:q,quantity,packs,total:Math.round(cents*quantity+1e-8)/100};
  }
  if(p.pricingUnit==='piece'&&!Number.isInteger(q))return null;
  if(Math.abs(q*10000-Math.round(q*10000))>1e-6)return null;
  if(p.pricingUnit==='sqm'){
   const step=Number(p.florimPackArea||p.sqmPerBox);
   if(!(step>0))return null;
   packs=Math.ceil((q-1e-9)/step);quantity=Math.round(packs*step*10000)/10000;
  }
  return {requested:q,quantity,packs,total:Math.round(cents*quantity+1e-8)/100};
 }
 const facetFormat=p=>{const s=String(p?.format||'').trim();const m=s.match(/^(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)(?=$|\s)/i);return m?m.slice(1).map(x=>x.replace('.',',')).join(' × ')+' cm':s;};
 const facetFinish=p=>p?.manufacturer==='Fioranese'?String(p.finish||'').split(' · ').at(-1):p.finish||'';
 const verifiedGrade=(p,grades)=>{const grade=grades?.[key(p)];return /^R(?:9|10|11|12|13)$/.test(grade||'')?grade:'';};
 const thickness=p=>{const value=Number(String(p.florimThickness??p.thickness??'').replace(/\s*mm$/i,'').replace(',','.'));return Number.isFinite(value)&&value>0?number(value)+' mm':'';};
 function matches(p,filters,grades){
  const {format,finish,thick,slip,modelSearch,color}=filters;
  return (!format||p.format===format||facetFormat(p)===format)&&(!finish||facetFinish(p)===finish)&&(!thick||thickness(p)===thick)&&(!color||shades()?.toneMatches(p,color))
   &&(!slip||(slip==='Non renseignée'?!verifiedGrade(p,grades):verifiedGrade(p,grades)===slip))
   &&n([p.variantName,p.reference,p.designation].join(' ')).includes(n(modelSearch));
 }
 const technical=(p,grades)=>[facetFormat(p),facetFinish(p),thickness(p),verifiedGrade(p,grades)].filter(Boolean);
 let swatchesTask;
 const loads=new Map();
 const manifest=k=>{if(!loads.has(k))loads.set(k,fetch('/'+k+'.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).catch(e=>{loads.delete(k);throw e;}));return loads.get(k);};
 const swatches=()=>swatchesTask??=fetch('/florim-swatches.json',{cache:'no-cache'}).then(r=>r.ok?r.json():{}).catch(()=>{swatchesTask=null;return {};});
 function open(rows,{seed,brand='',getPrices,onAdd}={}){
  const ma=brand==='Marazzi'||seed?.manufacturer==='Marazzi';
  const fio=brand==='Fioranese'||seed?.manufacturer==='Fioranese';
  const wow=brand==='WOW Design'||seed?.manufacturer==='WOW Design';
  const profile=ma?'marazzi':fio?'fioranese':wow?'wowdesign':'florim';
  document.querySelector('#florim-configurator, #marazzi-configurator, #fioranese-configurator, #wowdesign-configurator')?.close();
  const dialog=document.createElement('dialog');dialog.id=profile+'-configurator';dialog.className='z42-dialog fl-dialog';dialog.setAttribute('aria-label',ma?'Configurateur Marazzi':fio?'Configurateur Fioranese':wow?'Configurateur WOW Design':'Configurateur Florim et CEDIT');
  const collKey=p=>p?.florimCollectionKey||p?.collection||'';
  const byCollection=new Map();for(const p of rows){const k=p.manufacturer+'|'+collKey(p);if(!byCollection.has(k))byCollection.set(k,[]);byCollection.get(k).push(p);}
  const st={brand:brand||seed?.manufacturer||'',mode:wow?'collection':'effect',effect:'',collection:seed?seed.manufacturer+'|'+collKey(seed):'',ref:seed?key(seed):'',filter:'',modelSearch:'',format:'',finish:'',color:'',thick:'',slip:'',limit:48,amount:'',safety:false,prices:null,pending:true,meta:null,swatches:{},grades:null,gradesPending:true,error:false};
  const get=()=>byCollection.get(st.collection)?.find(p=>key(p)===st.ref);
  const pill=(attr,v,label,active)=>`<button type="button" class="fl-pill" data-${attr}="${esc(v)}" aria-pressed="${active}">${esc(label)}</button>`;
  const input=(k,label,val)=>`<label class="z42-field">${esc(label)}<input type="search" data-fl="${k}" value="${esc(val)}"></label>`;
  const select=(k,label,vals,sel,empty)=>`<label class="z42-field">${esc(label)}<select aria-label="${esc(label)}" data-fl="${k}"><option value="">${esc(empty)}</option>${[...new Set([...vals,sel].filter(Boolean))].map(i=>`<option value="${esc(i)}"${sel===i?' selected':''}>${esc(i)}</option>`).join('')}</select></label>`;
  const uniq=(a,getValue)=>[...new Set(a.map(getValue).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr',{numeric:true}));
  function amount(){
   const p=get(),out=dialog.querySelector('.z42-quote'),add=dialog.querySelector('[data-fl-add]');
   if(!p||!out||!add)return;
   const cents=st.prices?.prices?.[key(p)],q=quote(p,p?.pricingUnit==='sqm'?surfaceTarget(st.amount,st.safety):st.amount,cents),unit=units[p.pricingUnit];
   let msg=st.pending?'Chargement du tarif…':(fio?'Référence non chiffrée dans le tarif Fioranese 2025.':wow?'Tarif WOW Design 06/2026 non activé ou référence non tarifée.':'Tarif 2027 non activé ou référence non tarifée.');
   if(Number.isInteger(cents)){
    msg=`<span>${money(cents/100)} HT / ${esc(unit)}</span>`;
    if(q)msg+=`<strong>${money(q.total)} HT</strong><small>${q.packs?`${q.packs} ${p.florimPackKind==='box'?'boîte(s)':'unité(s) de conditionnement'} · `:''}${number(q.quantity)} ${esc(unit)} commandé(s)</small>${st.safety&&p.pricingUnit==='sqm'?`<small>Objectif avec marge : ${number(q.requested)} m²</small>`:''}`;
    else msg+=p.pricingUnit==='sqm'&&!(p.florimPackArea||p.sqmPerBox)?'<small>Conditionnement à confirmer avant ajout.</small>':`<small>${p.florimMin?'Commande minimale : '+number(p.florimMin)+' '+esc(unit)+'.':'Saisissez la quantité souhaitée.'}</small>`;
   }
   out.innerHTML=msg;add.disabled=!q;
   const stockArea=dialog.querySelector('[data-fl-stock-area]');
   if(stockArea){const area=orderedArea(p,p.pricingUnit==='sqm'?quote(p,surfaceTarget(st.amount,st.safety),1):null);stockArea.textContent=area?' · '+area+' à rechercher':'';}
  }
  function html(){
   const c=st.meta?.collections.find(x=>x.key===st.collection), list=byCollection.get(st.collection)||[];
   const selected=get();
   const scoped=(st.meta?.collections||[]).filter(x=>!st.brand||x.brand===st.brand);
   const coll=st.collection?`
    <button class="btn ghost" type="button" data-fl-back>‹ Retour aux collections</button>
    <div class="fl-title"><p>${esc(c?.brand||list[0]?.manufacturer||'')}</p><h3>${esc(c?.label||list[0]?.collection||'Collection')}</h3>${source(c?.catalogUrl)?`<a href="${esc(source(c.catalogUrl))}" target="_blank" rel="noopener noreferrer">Catalogue de la collection ↗</a>`:''}</div>`:'';
   const docs=c?.documents?.filter(x=>source(x.url))||[];
   const collectionDocs=docs.length?`<details class="fl-docs"><summary>Documents fabricant de la collection</summary><ul>${docs.map(d=>`<li><a href="${esc(source(d.url))}" target="_blank" rel="noopener noreferrer">${esc(d.label)} ↗</a></li>`).join('')}</ul></details>`:'';
   const filtered=list.filter(p=>matches(p,st,st.grades));
   const slipOptions=uniq(list,p=>verifiedGrade(p,st.grades));
   if(st.grades&&list.some(p=>!verifiedGrade(p,st.grades)))slipOptions.push('Non renseignée');
   const img=(x,w,alt)=>image(x,w)?`<img loading="lazy" decoding="async" src="${esc(image(x,w))}" alt="${esc(alt)}">`:'<span class="z42-no-model">Visuel non vérifié</span>';
   function visual(p,w){
    const sw=st.swatches[p.florimSwatch];
    if(image(p.image,w))return {src:image(p.image,w),label:p.marazziImageKind==='manufacturer-swatch'?'Échantillon fabricant · référence exacte':'Visuel de la référence'};
    if(sw&&/^data:image\/webp;base64,[a-z0-9+/]+={0,2}$/i.test(sw.src))return {src:sw.src,label:sw.kind||"Échantillon du catalogue fabricant",url:source(sw.url),page:Number(sw.page)};
    if(image(p.florimRelatedImage,w))return {src:image(p.florimRelatedImage,w),label:p.manufacturer==='Fioranese'?'Visuel fabricant de la couleur · format et finition indicatifs':'Même décor · format ou finition non illustrés'};
    return {src:"",label:"Visuel non vérifié"};
   }
   function photo(p,w){const v=visual(p,w);return v.src?`<img loading="lazy" decoding="async" src="${esc(v.src)}" alt="${esc(p.variantName+' · '+v.label)}">`:'<span class="z42-no-model">Visuel non vérifié</span>'}
   const renderModels=()=>`<div class="fl-filters">${input('modelSearch','Décor ou référence',st.modelSearch)}${select('format','Format',uniq(list,facetFormat),st.format,'Tous les formats')}${select('thick','Épaisseur',uniq(list,thickness),st.thick,'Toutes les épaisseurs')}${select('finish','Finition',uniq(list,facetFinish),st.finish,'Toutes les finitions')}${select('color','Couleur',uniq(list,tone),st.color,'Toutes les couleurs')}${st.grades?select('slip','Antidérapance',slipOptions,st.slip,'Toutes les classes'):''}</div>
    ${!st.grades?'<p role="status">'+(st.gradesPending?'Chargement des classes d’antidérapance…':'Classes d’antidérapance indisponibles pour le moment.')+'</p>':''}
    <div class="z42-model-grid">${filtered.slice(0,st.limit).map(p=>`<button class="z42-model" type="button" data-model="${esc(key(p))}" aria-pressed="${st.ref===key(p)}">${photo(p,360)}<b>${esc(p.variantName)}</b><small>${esc(technical(p,st.grades).join(' · '))}</small><small>Réf. ${esc(p.reference)}</small>${(p.marazziImageKind==='manufacturer-swatch'||!p.image&&(p.florimSwatch||p.florimRelatedImage))?`<small class="fl-photo-kind">${esc(visual(p,360).label)}</small>`:""}</button>`).join('')}</div>
    <p>${filtered.length?filtered.length+' références':'Aucune référence ne correspond.'}</p>${filtered.length>st.limit?'<button class="btn ghost" type="button" data-fl-more>Afficher plus de modèles</button>':''}`;
   const v=selected?visual(selected,1000):null;
   const detail=selected?`<div class="z42-detail fl-detail"><figure>${photo(selected,1000)}<figcaption>${esc(v.label)}${v.url&&v.page?` · <a href="${esc(v.url+'#page='+v.page)}" target="_blank" rel="noopener noreferrer">voir la page ${v.page} ↗</a>`:''}</figcaption></figure><section>
      <div class="z42-spec"><b>${esc(selected.variantName)}</b><span>Réf. ${esc(selected.reference)} · ${esc(technical(selected,st.grades).join(' · '))}</span>
      ${ma&&selected.marazziPackStep?`<span>${number(selected.marazziPackStep)} ${esc(units[selected.pricingUnit])} / boîte · ${number(selected.florimPcsPerPack)} pièces</span>`:(selected.florimPackArea||selected.sqmPerBox)?`<span>${number(selected.florimPackArea||selected.sqmPerBox)} m² / ${selected.florimPackKind==='box'?'boîte':'unité de conditionnement'}${selected.florimPcsPerPack?' · '+number(selected.florimPcsPerPack)+' pièces':''}</span>`:''}
      ${wow&&selected.pricingUnit==='piece'&&selected.pcsPerBox?`<span>Vendu à la pièce · ${number(selected.pcsPerBox)} pièces par boîte fabricant</span>`:''}
      ${wow?'<small>Port fournisseur en sus, à confirmer.</small>':''}
      ${selected.florimPackage?`<span>Emballage fabricant : ${esc(selected.florimPackage)}</span>`:''}
      ${selected.florimCrateCapacity?'<small>Frais de caisse éventuels à confirmer avant commande.</small>':''}</div>
      ${wow&&selected.pricingStatus==='manufacturer-unpriced'?'<p role="status">Référence fabricant sans tarif vérifié. Non ajoutable au devis.</p>':`<label class="z42-field">Quantité demandée (${esc(units[selected.pricingUnit])})<input data-fl="amount" type="number" step="${selected.pricingUnit==='piece'?1:.0001}" min="0" value="${esc(st.amount)}"></label>
      ${selected.pricingUnit==='sqm'?`<label class="fl-safety"><input type="checkbox" data-fl="safety" ${st.safety?'checked':''}> Prévoir 10 % de marge</label>`: ''}
      ${ma||fio||wow?'':`<div class="fl-stock"><a href="${stockPortal}" target="_blank" rel="noopener noreferrer">Vérifier sur myFlorim ↗</a><small>Réf. ${esc(selected.reference)}<span data-fl-stock-area></span>. Stock à vérifier sur le portail.</small>${preparation(selected)?`<small>${esc(preparation(selected))}. Transport non compris.</small>`: ''}</div>`}
      <div class="z42-quote" role="status"></div><button class="btn primary" data-fl-add type="button" disabled>Ajouter au devis</button>`}
      ${wow&&source(selected.technicalSheetUrl)?`<a href="${esc(source(selected.technicalSheetUrl))}" target="_blank" rel="noopener noreferrer">Fiche technique de la référence ↗</a>`:''}
      ${wow&&source(selected.wowModelSpecUrl)?`<a href="${esc(source(selected.wowModelSpecUrl))}" target="_blank" rel="noopener noreferrer">Données techniques du modèle · catalogue fabricant ↗</a>`:''}
      ${wow&&source(selected.wowOfficialPhotoArchive)?`<a href="${esc(source(selected.wowOfficialPhotoArchive))}" target="_blank" rel="noopener noreferrer">Archive photo fabricant · rechercher la réf. ${esc(selected.reference)} ↗</a>`:''}
      ${wow&&!source(selected.technicalSheetUrl)?'<small>Fiche technique de la référence non vérifiée. Les documents de la collection restent distincts.</small>':''}
      ${source(selected.manufacturerUrl)?`<a href="${esc(source(selected.manufacturerUrl))}" target="_blank" rel="noopener noreferrer">Voir chez le fabricant ↗</a>`:''}
    </section></div>`:'';
   const browse=scoped.filter(x=>!st.effect||st.mode==='collection'||(x.effects||[]).includes(st.effect));
   const hits=p=>matches(p,{format:st.format,finish:st.finish,color:st.color},st.grades);
   const scopedRows=browse.flatMap(c=>byCollection.get(c.key)||[]);
   const homeActive=!!(st.format||st.finish||st.color);
   const counts=new Map(browse.map(c=>[c.key,(byCollection.get(c.key)||[]).filter(hits).length]));
   const cards=browse.filter(c=>n(c.label).includes(n(st.filter))&&(!homeActive||counts.get(c.key)));
   const home=`<div class="fl-title"><h3>${wow?'Explorer les collections WOW Design':'Explorer les surfaces'}</h3><p>${wow?'Choisissez une collection pour voir les décors, formats et finitions.':'Choisissez un effet ou retrouvez directement une collection.'}</p></div>
    ${wow?'':`<div class="fl-pills" aria-label="Mode de navigation">${pill('mode','effect','Par effet',st.mode==='effect')}${pill('mode','collection','Par collection',st.mode==='collection')}</div>`}
    ${ma||fio||wow?'':`<div class="fl-pills" aria-label="Marque">${[['','Tous'],['Florim','Florim'],['CEDIT','CEDIT']].map(([k,t])=>pill('brand',k,t,st.brand===k)).join('')}</div>`}
    ${st.mode==='effect'?`<div class="fl-pills" aria-label="Effets">${pill('effect','','Tous les effets',!st.effect)}${Object.entries(st.meta?.effects||{}).filter(([k])=>scoped.some(x=>x.effects.includes(k))).map(([k,v])=>pill('effect',k,v,k===st.effect)).join('')}</div>`:''}
    <div class="fl-filters">${input('filter','Rechercher une collection',st.filter)}${select('format','Format',uniq(scopedRows,facetFormat),st.format,'Tous les formats')}${select('finish','Finition',uniq(scopedRows,facetFinish),st.finish,'Toutes les finitions')}${select('color','Couleur',uniq(scopedRows,tone),st.color,'Toutes les couleurs')}${homeActive?'<button type="button" class="btn ghost" data-fl-clear>Effacer les filtres</button>':''}</div>
    ${!st.meta?`<p>${st.error?'Les collections n’ont pas pu être chargées.':'Chargement des collections…'}</p>`:`<div class="z42-grid">${cards.map(x=>`<button class="z42-cover" type="button" data-collection="${esc(x.key)}">${img(x.image,520,x.label)}<span><b>${esc(x.label)}</b><small>${esc(x.brand)} · ${homeActive?counts.get(x.key)+' réf. correspondantes':x.count?x.count+' réf. tarifées':'Catalogue fabricant'}</small></span></button>`).join('')}</div>${cards.length?'':'<p>Aucune collection ne correspond.</p>'}`}`;
   return `<header class="z42-head"><div><p>HYDROPOLIS STUDIO / SURFACES</p><h2>${ma?'Marazzi':fio?'Fioranese':wow?'WOW Design':'Florim <span>+ CEDIT</span>'}</h2></div><button class="btn ghost" type="button" data-fl-close autofocus>Fermer</button></header><main class="z42-content">${st.collection?coll+detail+collectionDocs+renderModels():home}</main>`;
  }
  function render(focus='',reset=false){
   const scroll=dialog.querySelector('main')?.scrollTop||0;dialog.innerHTML=html();amount();
   dialog.querySelector('main').scrollTop=reset?0:scroll;
   if(focus)dialog.querySelector(focus)?.focus({preventScroll:true});
  }
  dialog.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.hasAttribute('data-fl-close')){dialog.close();return;}
   if(b.hasAttribute('data-fl-back')){st.collection='';st.ref='';render('[data-fl="filter"]',true);return;}
   if(b.hasAttribute('data-fl-clear')){Object.assign(st,{format:'',finish:'',color:'',ref:'',limit:48});render('[data-fl="format"]');return;}
   if(b.hasAttribute('data-fl-more')){st.limit+=48;render();return;}
   if(b.hasAttribute('data-fl-add')){const p=get(),c=st.prices?.prices?.[key(p||{})],q=quote(p,p?.pricingUnit==='sqm'?surfaceTarget(st.amount,st.safety):st.amount,c);const opts=p?.pricingUnit==='sqm'&&st.safety?{...q,safetyRequested:Number(st.amount)}:q;if(q&&onAdd?.(p,opts,c))dialog.close();return;}
   if(b.dataset.collection){Object.assign(st,{collection:b.dataset.collection,ref:'',thick:'',slip:'',modelSearch:'',limit:48});render('[data-fl="modelSearch"]',true);return;}
   if(b.dataset.model){st.ref=b.dataset.model;st.amount='';render('[data-fl="amount"]',true);return;}
   for(const k of ['mode','brand','effect'])if(k in b.dataset){st[k]=b.dataset[k];if(k==='brand')st.effect='';render(`[data-${k}][aria-pressed="true"]`);return;}
  });
  dialog.addEventListener('input',e=>{
   const k=e.target.dataset.fl;if(k==='amount'){st.amount=e.target.value;amount();return;}
   if(k==='filter'||k==='modelSearch'){const pos=e.target.selectionStart;st[k]=e.target.value;st.limit=48;render(`[data-fl="${k}"]`);dialog.querySelector(`[data-fl="${k}"]`)?.setSelectionRange(pos,pos);}
  });
  dialog.addEventListener('change',e=>{const k=e.target.dataset.fl;if(k==='safety'){st.safety=e.target.checked;amount();return;}if(['format','finish','color','thick','slip'].includes(k)){st[k]=e.target.value;st.ref='';st.limit=48;render(`[data-fl="${k}"]`);}});
  dialog.addEventListener('error',e=>{if(e.target instanceof HTMLImageElement){e.target.alt='Visuel indisponible';e.target.removeAttribute('src');}},true);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.appendChild(dialog);render();dialog.showModal();
  if(!ma&&!fio&&!wow)swatches().then(m=>{st.swatches=m;if(dialog.open&&st.collection)render();});
  manifest(profile+'-slip-grades').catch(()=>null).then(m=>{st.grades=m;st.gradesPending=false;if(dialog.open&&st.collection){const f=document.activeElement?.dataset.fl;const pos=f==='modelSearch'?document.activeElement.selectionStart:null;render(f?`[data-fl="${f}"]`:'');if(pos!=null)dialog.querySelector('[data-fl="modelSearch"]')?.setSelectionRange(pos,pos);}});
  manifest(profile+'-collections').then(m=>{st.meta=m;if(dialog.open)render()}).catch(()=>{st.error=true;if(dialog.open)render()});
  Promise.resolve().then(()=>getPrices?.()).then(v=>{st.prices=v}).catch(()=>{}).finally(()=>{st.pending=false;if(dialog.open)amount();});
  return dialog;
 }
 return {open,quote,units,image,surfaceTarget,matches,facetFormat,facetFinish,verifiedGrade,thickness,preparation,orderedArea};
});
