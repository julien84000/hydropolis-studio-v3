(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;if(root)root.HydroFlorim=api;})(typeof window==='object'?window:null,function(){
 'use strict';
 const units={sqm:'m²',piece:'pièce',lm:'mètre linéaire',litre:'litre'};
 const n=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function source(v){try{const u=new URL(v);return u.protocol==='https:'&&['www.florim.com','florim-cdn.thron.com'].includes(u.hostname)&&!u.username&&!u.password?u.href:''}catch{return ''}}
 function image(v,width=480){const u=source(v);return u&&u.startsWith('https://florim-cdn.thron.com/')?u.split('?')[0]+'?w='+width+'&format=webp&q=82':''}
 const money=v=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(v);
 const number=v=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:4}).format(v);
 const key=p=>p.manufacturer+'|'+p.reference;
 function quote(p,value,cents){
  const q=Number(value);
  if(!p||!Object.hasOwn(units,p.pricingUnit)||!(q>0&&q<=100000)||!Number.isInteger(cents)||cents<=0||q<(Number(p.florimMin)||0))return null;
  let quantity=q,packs=0;
  if(p.pricingUnit==='piece'&&!Number.isInteger(q))return null;
  if(Math.abs(q*1000-Math.round(q*1000))>1e-6)return null;
  if(p.pricingUnit==='sqm'){
   const step=Number(p.florimPackArea);
   if(!(step>0))return null;
   packs=Math.ceil((q-1e-9)/step);quantity=Math.round(packs*step*10000)/10000;
  }
  return {requested:q,quantity,packs,total:Math.round(cents*quantity+1e-8)/100};
 }
 let dataTask, swatchesTask;
 const swatches=()=>swatchesTask??=fetch("/florim-swatches.json",{cache:"no-cache"}).then(r=>r.ok?r.json():{}).catch(()=>{swatchesTask=null;return {};});
 const data=()=>dataTask??=fetch('/florim-collections.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error();return r.json()}).catch(e=>{dataTask=null;throw e});
 function open(rows,{seed,brand='',getPrices,onAdd}={}){
  const dialog=document.createElement('dialog');dialog.id='florim-configurator';dialog.className='z42-dialog fl-dialog';dialog.setAttribute('aria-label','Configurateur Florim et CEDIT');document.querySelector('#florim-configurator')?.close();
  const byCollection=new Map();for(const p of rows){const k=p.manufacturer+'|'+p.florimCollectionKey;if(!byCollection.has(k))byCollection.set(k,[]);byCollection.get(k).push(p);}
  const st={brand:brand||seed?.manufacturer||'',mode:'effect',effect:'',collection:seed?seed.manufacturer+'|'+seed.florimCollectionKey:'',ref:seed?key(seed):'',filter:'',modelSearch:'',format:'',finish:'',limit:48,amount:'',prices:null,pending:true,meta:null,swatches:{},error:false};
  const get=()=>byCollection.get(st.collection)?.find(p=>key(p)===st.ref);
  const pill=(attr,v,label,active)=>`<button type="button" class="fl-pill" data-${attr}="${esc(v)}" aria-pressed="${active}">${esc(label)}</button>`;
  const input=(k,label,val)=>`<label class="z42-field">${esc(label)}<input type="search" data-fl="${k}" value="${esc(val)}"></label>`;
  const select=(k,label,vals,sel,empty)=>`<label class="z42-field">${esc(label)}<select data-fl="${k}"><option value="">${esc(empty)}</option>${vals.map(i=>`<option value="${esc(i)}"${sel===i?' selected':''}>${esc(i)}</option>`).join('')}</select></label>`;
  const uniq=(a,k)=>[...new Set(a.map(x=>x[k]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr',{numeric:true}));
  function amount(){
   const p=get(),out=dialog.querySelector('.z42-quote'),add=dialog.querySelector('[data-fl-add]');
   if(!p||!out||!add)return;
   const cents=st.prices?.prices?.[key(p)],q=quote(p,st.amount,cents),unit=units[p.pricingUnit];
   let msg=st.pending?'Chargement du tarif…':'Tarif 2027 non activé ou référence non tarifée.';
   if(Number.isInteger(cents)){
    msg=`<span>${money(cents/100)} HT / ${esc(unit)}</span>`;
    if(q)msg+=`<strong>${money(q.total)} HT</strong><small>${q.packs?`${q.packs} ${p.florimPackKind==='box'?'boîte(s)':'unité(s) de conditionnement'} · `:''}${number(q.quantity)} ${esc(unit)} commandé(s)</small>`;
    else msg+=p.pricingUnit==='sqm'&&!p.florimPackArea?'<small>Conditionnement à confirmer avant ajout.</small>':`<small>${p.florimMin?'Commande minimale : '+number(p.florimMin)+' '+esc(unit)+'.':'Saisissez la quantité souhaitée.'}</small>`;
   }
   out.innerHTML=msg;add.disabled=!q;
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
   const filtered=list.filter(p=>(!st.format||p.format===st.format)&&(!st.finish||p.finish===st.finish)&&n([p.variantName,p.reference,p.designation].join(' ')).includes(n(st.modelSearch)));
   const img=(x,w,alt)=>image(x,w)?`<img loading="lazy" decoding="async" src="${esc(image(x,w))}" alt="${esc(alt)}">`:'<span class="z42-no-model">Visuel non vérifié</span>';
   function visual(p,w){
    const sw=st.swatches[p.florimSwatch];
    if(image(p.image,w))return {src:image(p.image,w),label:"Visuel de la référence"};
    if(sw&&/^data:image\/webp;base64,[a-z0-9+/]+={0,2}$/i.test(sw.src))return {src:sw.src,label:sw.kind||"Échantillon du catalogue fabricant",url:source(sw.url),page:Number(sw.page)};
    if(image(p.florimRelatedImage,w))return {src:image(p.florimRelatedImage,w),label:"Même décor · format ou finition non illustrés"};
    return {src:"",label:"Visuel non vérifié"};
   }
   function photo(p,w){const v=visual(p,w);return v.src?`<img loading="lazy" decoding="async" src="${esc(v.src)}" alt="${esc(p.variantName+' · '+v.label)}">`:'<span class="z42-no-model">Visuel non vérifié</span>'}
   const renderModels=()=>`<div class="fl-filters">${input('modelSearch','Décor ou référence',st.modelSearch)}${select('format','Format',uniq(list,'format'),st.format,'Tous les formats')}${select('finish','Finition',uniq(list,'finish'),st.finish,'Toutes les finitions')}</div>
    <div class="z42-model-grid">${filtered.slice(0,st.limit).map(p=>`<button class="z42-model" type="button" data-model="${esc(key(p))}" aria-pressed="${st.ref===key(p)}">${photo(p,360)}<b>${esc(p.variantName)}</b><small>${esc([p.format,p.finish].filter(Boolean).join(' · '))}</small><small>Réf. ${esc(p.reference)}</small>${!p.image&&(p.florimSwatch||p.florimRelatedImage)?`<small class="fl-photo-kind">${esc(visual(p,360).label)}</small>`:""}</button>`).join('')}</div>
    <p>${filtered.length?filtered.length+' références':'Aucune référence tarifaire ne correspond.'}</p>${filtered.length>st.limit?'<button class="btn ghost" type="button" data-fl-more>Afficher plus de modèles</button>':''}`;
   const v=selected?visual(selected,1000):null;
   const detail=selected?`<div class="z42-detail fl-detail"><figure>${photo(selected,1000)}<figcaption>${esc(v.label)}${v.url&&v.page?` · <a href="${esc(v.url+'#page='+v.page)}" target="_blank" rel="noopener noreferrer">voir la page ${v.page} ↗</a>`:''}</figcaption></figure><section>
      <div class="z42-spec"><b>${esc(selected.variantName)}</b><span>Réf. ${esc(selected.reference)} · ${esc(selected.format)} · ${esc(selected.finish)}</span>
      ${selected.florimPackArea?`<span>${number(selected.florimPackArea)} m² / ${selected.florimPackKind==='box'?'boîte':'unité de conditionnement'}${selected.florimPcsPerPack?' · '+number(selected.florimPcsPerPack)+' pièces':''}</span>`:''}
      ${selected.florimPackage?`<span>Emballage fabricant : ${esc(selected.florimPackage)}</span>`:''}
      ${selected.florimCrateCapacity?'<small>Frais de caisse éventuels à confirmer avant commande.</small>':''}</div>
      <label class="z42-field">Quantité demandée (${esc(units[selected.pricingUnit])})<input data-fl="amount" type="number" step="${selected.pricingUnit==='piece'?1:.001}" min="0" value="${esc(st.amount)}"></label>
      <div class="z42-quote" role="status"></div><button class="btn primary" data-fl-add type="button" disabled>Ajouter au devis</button>
      ${source(selected.manufacturerUrl)?`<a href="${esc(source(selected.manufacturerUrl))}" target="_blank" rel="noopener noreferrer">Voir chez le fabricant ↗</a>`:''}
    </section></div>`:'';
   const cards=scoped.filter(x=>n(x.label).includes(n(st.filter))&&(!st.effect||st.mode==='collection'||x.effects.includes(st.effect)));
   const home=`<div class="fl-title"><h3>Explorer les surfaces</h3><p>Choisissez un effet ou retrouvez directement une collection.</p></div>
    <div class="fl-pills" aria-label="Mode de navigation">${pill('mode','effect','Par effet',st.mode==='effect')}${pill('mode','collection','Par collection',st.mode==='collection')}</div>
    <div class="fl-pills" aria-label="Marque">${[['','Tous'],['Florim','Florim'],['CEDIT','CEDIT']].map(([k,t])=>pill('brand',k,t,st.brand===k)).join('')}</div>
    ${st.mode==='effect'?`<div class="fl-pills" aria-label="Effets">${pill('effect','','Tous les effets',!st.effect)}${Object.entries(st.meta?.effects||{}).filter(([k])=>scoped.some(x=>x.effects.includes(k))).map(([k,v])=>pill('effect',k,v,k===st.effect)).join('')}</div>`:''}
    <div class="fl-filters">${input('filter','Rechercher une collection',st.filter)}</div>
    ${!st.meta?`<p>${st.error?'Les collections n’ont pas pu être chargées.':'Chargement des collections…'}</p>`:`<div class="z42-grid">${cards.map(x=>`<button class="z42-cover" type="button" data-collection="${esc(x.key)}">${img(x.image,520,x.label)}<span><b>${esc(x.label)}</b><small>${esc(x.brand)} · ${x.count?x.count+' réf. tarifées':'Catalogue fabricant'}</small></span></button>`).join('')}</div>${cards.length?'':'<p>Aucune collection ne correspond.</p>'}`}`;
   return `<header class="z42-head"><div><p>HYDROPOLIS STUDIO / SURFACES</p><h2>Florim <span>+ CEDIT</span></h2></div><button class="btn ghost" type="button" data-fl-close autofocus>Fermer</button></header><main class="z42-content">${st.collection?coll+detail+collectionDocs+renderModels():home}</main>`;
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
   if(b.hasAttribute('data-fl-more')){st.limit+=48;render();return;}
   if(b.hasAttribute('data-fl-add')){const p=get(),c=st.prices?.prices?.[key(p||{})],q=quote(p,st.amount,c);if(q&&onAdd?.(p,q,c))dialog.close();return;}
   if(b.dataset.collection){Object.assign(st,{collection:b.dataset.collection,ref:'',format:'',finish:'',modelSearch:'',limit:48});render('[data-fl="modelSearch"]',true);return;}
   if(b.dataset.model){st.ref=b.dataset.model;st.amount='';render('[data-fl="amount"]',true);return;}
   for(const k of ['mode','brand','effect'])if(k in b.dataset){st[k]=b.dataset[k];if(k==='brand')st.effect='';render(`[data-${k}][aria-pressed="true"]`);return;}
  });
  dialog.addEventListener('input',e=>{
   const k=e.target.dataset.fl;if(k==='amount'){st.amount=e.target.value;amount();return;}
   if(k==='filter'||k==='modelSearch'){const pos=e.target.selectionStart;st[k]=e.target.value;st.limit=48;render(`[data-fl="${k}"]`);dialog.querySelector(`[data-fl="${k}"]`)?.setSelectionRange(pos,pos);}
  });
  dialog.addEventListener('change',e=>{const k=e.target.dataset.fl;if(k==='format'||k==='finish'){st[k]=e.target.value;st.ref='';st.limit=48;render(`[data-fl="${k}"]`);}});
  dialog.addEventListener('error',e=>{if(e.target instanceof HTMLImageElement){e.target.alt='Visuel indisponible';e.target.removeAttribute('src');}},true);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.appendChild(dialog);render();dialog.showModal();
  swatches().then(m=>{st.swatches=m;if(dialog.open&&st.collection)render();});
  data().then(m=>{st.meta=m;if(dialog.open)render()}).catch(()=>{st.error=true;if(dialog.open)render()});
  Promise.resolve().then(()=>getPrices?.()).then(v=>{st.prices=v}).catch(()=>{}).finally(()=>{st.pending=false;if(dialog.open)amount();});
  return dialog;
 }
 return {open,quote,units,image};
});
