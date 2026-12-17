(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.HydroZero42=api;
})(typeof window==='object'?window:null,function(){
 'use strict';
 const shades=()=>typeof module==='object'?require('./catalog-guided-tiles.js'):window.HydroCatalogGuidedTiles;
 const tone=p=>shades()?.toneLabel(p)||'';
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const ord=(a,b)=>a.localeCompare(b,'fr',{numeric:true});
 const number=x=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:4}).format(x);
 const euro=x=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(x);
 const photo=s=>/^\/41zero42\/[a-z0-9]+\.webp$/.test(s)?s:'';
 const modelPhoto=v=>/^\/41zero42\/models\/410[0-9]{4}\.webp$/.test(v)?v:'';
 // Finish labels verified in manufacturer tariff 01/2027; rectified alone is not a finish.
 const single={Biscuit:'Mat',Chicco:'Naturel rectifié',Futura:'Naturel',Milano70:'Brillant','Nano Gap':'Mat',One:'Naturel rectifié','Paper41 Lux':'Brillant rectifié','Paper41 Pro':'Mat rectifié','Paper41 Up':'Mat relief rectifié','Pietre41 Chevron':'Naturel rectifié',Pixel41:'Naturel',Rigo:'Naturel',Solo:'Naturel rectifié',Supreme:'Naturel brossé rectifié','Tapí':'Naturel rectifié',Two:'Naturel rectifié',WigWag:'Brillant'};
 function finishOf(p){
  const n=String(p?.variantName||''),c=p?.collection;
  if(single[c])return single[c];
  if(/\bHologram\b/i.test(n))return 'Holographique';
  if(/\b(?:Lux|Glossy|Polished)\b/i.test(n))return 'Brillant / poli';
  if(/\bMatte\b/i.test(n)||c==='Cosmo'&&/Micro Cosmo/i.test(n))return 'Mat';
  if(c==='Dandy')return p.format.startsWith('18,6')?'Naturel':p.format.startsWith('5×25')?'Mat':'';
  if(c==='Peperino'&&/\bRaw\b/i.test(n))return 'Brut';
  if(/^Superclassica/.test(c||'')){
   const a=[['Natural','Naturel'],['Flamed','Flammé'],['Hammered','Bouchardé'],['Crack','Crack'],['Grooved','Rainuré'],['Honed','Adouci']];
   return a.find(([v])=>new RegExp('\\b'+v+'\\b','i').test(n))?.[1]||'';
  }
  return '';
 }
 const matches=(p,format,finish,color)=>(!format||p.format===format)&&(!finish||(finishOf(p)||'Non renseignée')===finish)&&(!color||shades()?.toneMatches(p,color));
 const link=v=>{try{const u=new URL(v);return u.protocol==='https:'&&['www.41zero42.com','cdn.41zero42.com'].includes(u.hostname)&&!u.username&&!u.password?u.href:''}catch{return ''}};
 function quote(p,value,cents){
  const q=Number(value);
  if(!p||!Number.isInteger(cents)||cents<=0||!Number.isFinite(q)||q<=0||q>999)return null;
  let quantity=q, boxes=null, partialPallet=false;
  if(p.pricingUnit==='sqm'){
   if(!Number.isFinite(p.sqmPerBox)||p.sqmPerBox<=0||Math.abs(q-Math.round(q*10000)/10000)>1e-8)return null;
   boxes=Math.ceil((q-1e-9)/p.sqmPerBox);
   quantity=Math.round(boxes*p.sqmPerBox*10000)/10000;
   partialPallet=!!p.crateRule&&(!p.boxesPerPallet||boxes%p.boxesPerPallet!==0);
  }else if(p.pricingUnit!=='piece'||!Number.isInteger(q))return null;
  return {requested:q,quantity,boxes,total:Math.round(cents*quantity+1e-8)/100,partialPallet};
 }
 let coverTask, modelTask;
 const models=()=>modelTask??=(fetch('/41zero42-models.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error();return r.json()}).catch(e=>{modelTask=null;throw e}));
 const covers=()=>coverTask??=(fetch('/41zero42-collections.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error();return r.json()}).catch(e=>{coverTask=null;throw e}));
 function open(articles,{seed=null,getPrices,onAdd}={}){
  if(typeof document==='undefined')return null;
  const rows=articles.filter(x=>x.manufacturer==='41zero42');
  const el=document.createElement('dialog');el.id='zero42-configurator';el.className='z42-dialog';el.setAttribute('aria-label','Configurateur 41zero42');
  document.querySelector('#zero42-configurator')?.close();
  const st={covers:null,models:null,mediaError:false,prices:null,pricePending:true,collection:seed?.collection||'',format:seed?.format||'',finish:'',color:'',ref:seed?.reference||'',filter:'',amount:'',safety:false};
  const getRow=()=>rows.find(r=>r.reference===st.ref&&r.collection===st.collection&&matches(r,st.format,st.finish,st.color));
  const facets=(a,get,cur)=>[...new Set([...a.map(get),cur].filter(Boolean))].sort(ord).map(v=>[v,v]);
  const select=(name,label,vals,current,empty)=>`<label class="z42-field">${label}<select data-z42="${name}"><option value="">${empty}</option>${vals.map(([v,t])=>`<option value="${esc(v)}"${current===v?' selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
  function compute(){const p=getRow();const q=p?.pricingUnit==="sqm"&&st.safety?(window.HydroFlorim?.surfaceTarget(st.amount,true)??NaN):st.amount;return quote(p,q,st.prices?.prices?.[p?.reference]);}
  function amountChanged(){
   const p=getRow(), amount=el.querySelector('[data-z42="amount"]'), answer=el.querySelector('.z42-quote'), add=el.querySelector('[data-add-z42]');
   if(!p||!amount||!answer||!add)return;
   st.amount=amount.value; const a=compute();
   const cents=st.prices?.prices?.[p.reference]; const cta=p.pricingUnit==='sqm'?'Saisissez la surface à couvrir.':'Saisissez un nombre entier de pièces.';
   answer.innerHTML=Number.isInteger(cents)?`<div>Tarif de base : <b>${euro(cents/100)} HT / ${esc(p.unitLabel)}</b></div>`+(a?`<strong>${euro(a.total)} HT</strong><small>${a.boxes?`${a.boxes} boîte(s) · ${number(a.quantity)} m² commandés`:`${a.quantity} pièce(s)`}</small>`+(st.safety&&p.pricingUnit==='sqm'?`<small>Objectif avec marge : ${number(a.requested)} m²</small>`:'')+(a.partialPallet?`<small class="z42-warning">Caisse MP41601 : ${euro(st.prices.crateCents/100)} HT hors total, sans remise ni retour. Quantité de caisses à confirmer sur la commande.</small>`:''):`<small>${cta}</small>`):`<small>${st.pricePending?'Chargement du tarif…':'Tarif non chargé. L’ajout au devis est désactivé.'}</small>`;
   add.disabled=!a;
  }
  function render(){
   const collection=st.covers?.find(c=>c.name===st.collection);
   const scoped=rows.filter(r=>r.collection===st.collection);
   const base=st.collection?scoped:rows;
   const filters=select('format','Format',facets(base,r=>r.format,st.format),st.format,'Tous les formats')+select('finish','Finition',facets(base,r=>finishOf(r)||'Non renseignée',st.finish),st.finish,'Toutes les finitions')+select('color','Couleur',facets(base,tone,st.color),st.color,'Toutes les couleurs');
   const choices=scoped.filter(r=>matches(r,st.format,st.finish,st.color)).sort((a,b)=>ord(a.variantName,b.variantName)||ord(a.format,b.format));
   const cards=(st.covers||[]).filter(c=>norm(c.name).includes(norm(st.filter))&&(!(st.format||st.finish||st.color)||rows.some(r=>r.collection===c.name&&matches(r,st.format,st.finish,st.color)))).map(c=>`<button class="z42-cover${c.wide?' z42-wide':''}" type="button" data-collection="${esc(c.name)}"><img src="${photo(c.image)}" alt="" loading="lazy" decoding="async"><span>${esc(c.name)}</span></button>`).join('');
   const p=getRow();
   const modelImg=r=>modelPhoto(st.models?.[r?.reference]?.image);
   const preview=p&&modelImg(p);
   const previewKind=st.models?.[p?.reference]?.match||'';
   const previewLabel=previewKind.startsWith('schema')?'Schéma fabricant':previewKind.includes('filet')?'Échantillon fabricant (filet non illustré)':previewKind.includes('panache')?'Échantillon fabricant (largeur 30 cm)':previewKind.includes('finition')?'Échantillon fabricant':previewKind.includes('motifs communs')?'Motifs fabricant (mat et brillant)':'Visuel fabricant';
   const modelCards=choices.map(r=>`<button class="z42-model${r.reference===st.ref?' active':''}" type="button" aria-pressed="${r.reference===st.ref}" data-z42-model="${esc(r.reference)}">${modelImg(r)?`<img src="${modelImg(r)}" alt="" loading="lazy" decoding="async" width="220" height="160">`:`<span class="z42-no-model">${st.models?'Visuel fabricant non retrouvé':'Visuel non chargé'}</span>`}<span class="z42-model-name">${esc(r.variantName)}</span><small>${esc(r.format)} · ${esc(r.reference)}</small></button>`).join('');
   const modelGrid=`<section class="z42-models" aria-label="Modèles de la collection"><h4>Modèles <span>${choices.length}</span></h4><div class="z42-model-grid">${modelCards}</div></section>`;
   const status=!st.covers?(st.mediaError?'Les collections n’ont pas pu être chargées.':'Chargement des collections…'):!cards?'Aucune collection ne correspond.':'';
   el.innerHTML=`<header class="z42-head"><div><p>HYDROPOLIS STUDIO / SURFACES</p><h2>41zero42<span>.</span></h2></div><button type="button" class="btn ghost" data-close-z42 autofocus>Fermer</button></header>
   <div class="z42-content">${!st.collection?`<div class="z42-intro"><div><h3>Les collections</h3><p>Choisissez une ambiance pour découvrir ses formats, décors et références.</p></div><label class="z42-field">Rechercher une collection <input data-z42="filter" type="search" value="${esc(st.filter)}" placeholder="Biscuit, Tapí, Peperino…"></label></div><div class="fl-filters">${filters}${st.format||st.finish||st.color?'<button type="button" class="btn ghost" data-clear-z42>Effacer les filtres</button>':''}</div><div class="z42-grid">${cards}</div>${status?`<p role="status">${status}</p>`:''}`:
   `<button class="btn ghost" type="button" data-back-z42>‹ Toutes les collections</button>
   <div class="z42-model-heading"><h3>${esc(st.collection)}</h3>
   ${filters}
   ${select('ref','Décor / référence',choices.map(r=>[r.reference,`${r.variantName}${st.format?'':' · '+r.format} · ${r.reference}`]),st.ref,'Choisir un décor')}</div>
   ${!p?modelGrid:''}
   <div class="z42-detail"><figure>${preview?`<img class="z42-preview" src="${preview}" alt="${esc(p.variantName)} · ${esc(p.format)}"><figcaption>${previewLabel} · ${esc(p.variantName)} · ${esc(p.reference)}</figcaption>`:p?`<p class="z42-no-model">${st.models?'Pas de visuel fabricant vérifié pour cette référence.':'Visuel non chargé.'}</p>`:photo(collection?.image)?`<img loading="lazy" src="${photo(collection.image)}" alt="Ambiance ${esc(st.collection)}"><figcaption>Photo d’ambiance officielle · collection ${esc(st.collection)}</figcaption>`:''}</figure><section>
   ${p?`<div class="z42-spec"><b>${esc(p.variantName)}</b><span>${esc(p.format)} · réf. ${esc(p.reference)}</span>${p.sqmPerBox?`<span>${p.pcsPerBox} carreaux / boîte · ${number(p.sqmPerBox)} m² / boîte</span>`:''}</div>
   <label class="z42-field">${p.pricingUnit==='sqm'?'Surface à couvrir (m²)':'Nombre de pièces'}<input type="number" inputmode="${p.pricingUnit==='sqm'?'decimal':'numeric'}" step="${p.pricingUnit==='sqm'?'0.0001':'1'}" min="${p.pricingUnit==='sqm'?'0.0001':'1'}" max="999" data-z42="amount" value="${esc(st.amount)}"></label>
   ${p.pricingUnit==='sqm'?`<label class="fl-safety"><input type="checkbox" data-z42="safety" ${st.safety?'checked':''}> Prévoir 10 % de marge</label>`: ''}
   <div class="z42-quote" role="status"></div><button class="btn primary" type="button" data-add-z42 disabled>Ajouter au devis</button>`:'<p>Sélectionnez un décor pour afficher le conditionnement et le tarif.</p>'}
   <div class="z42-links">${link(collection?.technicalSheetUrl)?`<a href="${esc(link(collection.technicalSheetUrl))}" target="_blank" rel="noopener noreferrer">Fiche technique de la collection ↗</a>`:''}
   ${link(collection?.url)?`<a href="${esc(link(collection.url))}" target="_blank" rel="noopener noreferrer">Voir chez 41zero42 ↗</a>`:''}</div></section></div>${p?modelGrid:''}`}</div>`;
   amountChanged();
  }
  function rerender(focusSelector){
   const keep=Number(el.querySelector('.z42-content')?.scrollTop)||0;
   render();
   if(!focusSelector?.includes('format')&&!focusSelector?.includes('ref')&&!focusSelector?.includes('filter'))el.querySelector('.z42-content')?.scrollTo(0,0);
   else el.querySelector('.z42-content')?.scrollTo(0,keep);
   el.querySelector(focusSelector)?.focus({preventScroll:true});
  }
  el.addEventListener('click',ev=>{
   const b=ev.target.closest('button');
   if(!b)return;
   if(b.matches('[data-close-z42]'))el.close();
   if(b.matches('[data-clear-z42]')){st.format='';st.finish='';st.color='';st.ref='';st.amount='';rerender('[data-z42="format"]');}
   if(b.matches('[data-back-z42]')){st.collection='';st.ref='';st.amount='';rerender('[data-z42="filter"]');}
   if(b.dataset.collection){st.collection=b.dataset.collection;st.ref='';st.amount='';rerender('[data-z42="format"]');}
   if(b.dataset.z42Model&&rows.some(r=>r.collection===st.collection&&r.reference===b.dataset.z42Model)){st.ref=b.dataset.z42Model;st.amount='';rerender('[data-z42="ref"]');el.querySelector('.z42-content')?.scrollTo(0,0);}
   if(b.matches('[data-add-z42]')){
    const p=getRow(), a=compute();
    if(a&&onAdd?.(p,p.pricingUnit==="sqm"&&st.safety?{...a,safetyRequested:Number(st.amount)}:a,st.prices.prices[p.reference]))el.close();
   }
  });
  el.addEventListener('input',ev=>{
   if(ev.target.dataset.z42==='amount')amountChanged();
   if(ev.target.dataset.z42==='filter'){
    const cursor=ev.target.selectionStart;
    st.filter=ev.target.value;rerender('[data-z42="filter"]');
    if(cursor!=null)el.querySelector('[data-z42="filter"]')?.setSelectionRange(cursor,cursor);
   }
  });
  el.addEventListener('change',ev=>{
   const k=ev.target.dataset.z42;
   if(k==='safety'){st.safety=ev.target.checked;amountChanged();return;}
   if(k==='format'||k==='finish'||k==='color'){st[k]=ev.target.value;st.ref='';st.amount='';rerender('[data-z42="'+k+'"]');}
   if(ev.target.dataset.z42==='ref'){st.ref=ev.target.value;st.amount='';rerender('[data-z42="ref"]');}
  });
  el.addEventListener('close',()=>el.remove(),{once:true});
  render();document.body.appendChild(el);el.showModal();
  covers().then(c=>{st.covers=c;if(el.open)render()}).catch(()=>{st.mediaError=true;if(el.open)render()});
  models().then(data=>{st.models=data;if(el.open&&st.collection){const q=el.querySelector('.z42-content');const top=q?.scrollTop||0;render();el.querySelector('.z42-content')?.scrollTo(0,top)}}).catch(()=>{});
  Promise.resolve().then(()=>getPrices?.()).then(p=>{st.prices=p?.period==='2027-01'?p:null}).catch(()=>{}).finally(()=>{st.pricePending=false;if(el.open)amountChanged()});
  return el;
 }
 return {open,quote,finishOf,matches};
});
