(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.HydroTreemmeConfigurator=api;
})(typeof window==='object'?window:null,function(){
 'use strict';
 const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
 const eu=v=>Number(v).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
 const n=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const sort=(a,b)=>a.localeCompare(b,'fr',{numeric:true,sensitivity:'base'});
 const names=(list,fn)=>[...new Set(list.flatMap(p=>fn(p)).filter(Boolean))].sort(sort);
 const validPrice=n=>typeof n==='number'&&Number.isFinite(n)&&n>0;
 const modelKey=p=>{
  const t=String(p.sourceReference||'').trim().split(/\s+/);
  if(t.length<4)return p.reference;
  const f=t[0]==='IT'&&/^RT/.test(t[1])?3:2;
  t[f]='*';
  if(p.treemmeHandleCode){const h=t.indexOf(p.treemmeHandleCode,3);if(h>=0)t[h]='MANETTE';}
  return t.join(' ');
 };
 const collections=p=>p.treemmeCollections?.length?p.treemmeCollections:[p.collection];
 function modelGroups(rows){
  const bucket=new Map();
  for(const p of rows){
   const key=modelKey(p);
   if(!bucket.has(key))bucket.set(key,[]);
   bucket.get(key).push(p);
  }
  return [...bucket.entries()].map(([key,rows])=>({key,rows,label:rows[0].designation,code:rows[0].base||rows[0].reference,
    picture:rows.find(p=>p.imageFinishMatch==='exact'&&p.image)||rows.find(p=>p.image)||null
  })).sort((a,b)=>sort(a.label,b.label)||sort(a.code,b.code)||sort(a.key,b.key));
 }
 function priceFor(row,choice){
  if(!row||!validPrice(row.price)||row.treemmeBodyNeedsReview)return null;
  let body=null;
  if(row.treemmeBodyChoices?.length){
   body=row.treemmeBodyChoices.find(x=>x.reference===choice&&validPrice(x.price));
   if(!body)return null;
  }else if(row.internalReference){
   if(!validPrice(row.internalPrice))return null;
   body={reference:row.internalReference,price:row.internalPrice};
  }
  return {part:row.price,body,total:Math.round((row.price+(body?.price||0))*100)/100};
 }
 const safeImage=u=>{try{const p=new URL(u);return p.protocol==='https:'&&p.hostname==='cdn.rubinetterie3m.it'?p.href:'';}catch{return '';}};
 const safeLink=u=>{try{const p=new URL(u);return p.protocol==='https:'&&['www.rubinetterie3m.it','configuratore.rubinetterie3m.it'].includes(p.hostname)?p.href:'';}catch{return '';}};
 function open(source,{seed=null,onAdd}={}){
  const rows=source.filter(p=>p?.manufacturer==='Treemme');
  if(!rows.length||typeof document==='undefined')return null;
  document.getElementById('treemme-configurateur')?.close();
  const el=document.createElement('dialog');el.id='treemme-configurateur';el.className='tm-dialog';el.setAttribute('aria-label','Configurateur Treemme');
  const st={range:seed?.treemmeTariff||'',collection:seed?.collection||'',category:seed?.category||'',model:seed?modelKey(seed):'',
    finish:seed?.finishCode||'',handle:seed?.treemmeHandleCode||'',body:'',search:''};
  const get=(k,v)=>el.querySelector(`[data-tm="${k}"]`)?.value??v;
  const picture=(p,showLabel=true)=>{
   const u=safeImage(p?.image);
   return u?`<img src="${esc(u)}" loading="lazy" decoding="async" alt="">${showLabel?`<small>${p.imageFinishMatch==='exact'?'Photo fabricant de la référence':'Même modèle · finition illustrative'}</small>`:''}`:'<div class="tm-empty">Visuel non disponible</div>';
  };
  const select=(key,label,list,current,empty)=>{
   return `<label class="tm-field"><span>${label}</span><select data-tm="${key}"><option value="">${empty}</option>${list.map(([v,t])=>`<option value="${esc(v)}" ${v===current?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
  };
  const pairs=a=>a.map(v=>[v,v]);
  const clear=(...keys)=>keys.forEach(k=>st[k]='');
  function render(){
   const base=rows.filter(p=>!st.range||p.treemmeTariff===st.range);
   const scoped=base.filter(p=>!st.collection||collections(p).includes(st.collection));
   const subset=scoped.filter(p=>!st.category||p.category===st.category);
   const models=modelGroups(subset);
   const needle=n(st.search).replace(/\s/g,'');
   const shown=needle?models.filter(m=>n(m.label+m.key+m.code).replace(/\s/g,'').includes(needle)||m.rows.some(p=>n(p.reference).includes(needle))):models;
   const m=shown.find(p=>p.key===st.model);
   const byFinish=m?.rows.filter(p=>p.finishCode===st.finish)||[];
   const handles=names(byFinish,p=>p.treemmeHandleCode||'');
   const chosen=byFinish.find(p=>handles.length?p.treemmeHandleCode===st.handle:!p.treemmeHandleCode);
   const calc=priceFor(chosen,st.body);
   const finishOptions=m?names(m.rows,p=>p.finishCode).map(code=>{
    const p=m.rows.find(p=>p.finishCode===code);
    return [code,p.finish.split(' · manette')[0]+' ('+code+')'];
   }):[];
   const links=chosen?[['Fiche technique',chosen.technicalSheetUrl],['Notice de pose',chosen.installationGuideUrl],['Voir sur le site Treemme',chosen.manufacturerUrl],['Voir en 3D chez Treemme',chosen.treemmeConfiguratorUrl]].filter(x=>safeLink(x[1])):[];
   el.innerHTML=`<header class="tm-top"><div><small>HYDROPOLIS STUDIO</small><h2>Configurer Treemme</h2></div><button type="button" class="btn ghost" data-action="close" aria-label="Fermer">×</button></header>
   <div class="tm-filters">
    ${select('range','Tarif',[['general-2024','Catalogue général'],['inox-2026','Sélection inox 2026']],st.range,'Tous les tarifs')}
    ${select('collection','Collection',pairs(names(base,collections)),st.collection,'Toutes les collections')}
    ${select('category','Type de produit',pairs(names(scoped,p=>p.category)),st.category,'Tous les types')}
   </div>
   <div class="tm-main">
   <div><label class="tm-field"><span>Rechercher un modèle</span><input data-tm="search" value="${esc(st.search)}" placeholder="Nom, type ou référence"></label>
   ${select('model','Modèle',shown.map(x=>[x.key,x.label+' · '+x.key]),st.model,'Choisir un modèle')}
   ${!m?`<p class="tm-muted">${shown.length} modèle${shown.length===1?'':'s'} · premiers résultats ci-dessous</p><div class="tm-grid">${shown.slice(0,20).map((x,i)=>`<button type="button" class="tm-card" data-model="${i}">${picture(x.picture,false)}<span>${esc(x.label)}</span><small>${esc(x.code)}</small></button>`).join('')||'<p>Aucun modèle pour ces filtres.</p>'}</div>`:''}</div>
   <div class="tm-detail">${m?`<h3>${esc(m.label)}</h3>
    <div class="tm-picture">${picture(chosen||m.picture,!!chosen)}</div>
    ${select('finish','Finition',finishOptions,st.finish,'Choisir la finition')}
    ${handles.length?select('handle','Manette',handles.map(h=>[h,byFinish.find(p=>p.treemmeHandleCode===h).treemmeHandle+' ('+h+')']),st.handle,'Choisir la manette'):''}
    ${chosen?.treemmeBodyChoices?.length?select('body','Corps obligatoire',chosen.treemmeBodyChoices.map(b=>[b.reference,b.label+' · '+b.reference+' · '+eu(b.price)+' HT']),st.body,'Choisir le corps'):''}
    ${chosen?`<p><b>${esc(chosen.sourceReference)}</b><br><small>${chosen.treemmeTariff==='inox-2026'?'Tarif inox 2026':'Catalogue général'} · ${eu(chosen.price)} HT${calc?.body?' hors corps':''}</small></p>`:''}
    ${chosen?.treemmeBodyNeedsReview?'<p role="status">Corps d’encastrement à confirmer : ajout au devis bloqué.</p>':''}
    ${calc?.body?`<p>Corps ${esc(calc.body.reference)} · ${eu(calc.body.price)} HT</p>`:''}
    ${links.length?`<div class="tm-links">${links.map(x=>`<a href="${esc(safeLink(x[1]))}" target="_blank" rel="noopener noreferrer">${x[0]} ↗</a>`).join('')}</div>`:''}
    <div class="tm-total"><strong>${calc?eu(calc.total)+' HT':'Choix à compléter'}</strong><button type="button" class="btn primary" data-action="add" ${calc?'':'disabled'}>Ajouter au projet</button></div>`:'<p class="tm-muted">Choisis un modèle pour voir ses finitions, son tarif et les corps compatibles.</p>'}</div>
   </div>`;
   el.querySelector('[data-action="close"]').onclick=()=>el.close();
   el.querySelectorAll('select').forEach(e=>e.onchange=()=>{
    st[e.dataset.tm]=e.value;
    if(e.dataset.tm==='range')clear('collection','category','model','finish','handle','body','search');
    if(e.dataset.tm==='collection')clear('category','model','finish','handle','body','search');
    if(e.dataset.tm==='category')clear('model','finish','handle','body','search');
    if(e.dataset.tm==='model')clear('finish','handle','body');
    if(e.dataset.tm==='finish')clear('handle','body');
    if(e.dataset.tm==='handle')clear('body');
    render();el.querySelector(`[data-tm="${e.dataset.tm}"]`)?.focus();
   });
   const search=el.querySelector('[data-tm="search"]');
   let timer;
   search.oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>{st.search=get('search','');clear('model','finish','handle','body');render();const i=el.querySelector('[data-tm="search"]');i?.focus();i?.setSelectionRange(i.value.length,i.value.length);},110);};
   el.querySelectorAll('[data-model]').forEach(e=>e.onclick=()=>{st.model=shown[Number(e.dataset.model)]?.key||'';clear('finish','handle','body');render();el.querySelector('[data-tm="finish"]')?.focus();});
   const add=el.querySelector('[data-action="add"]');
   if(add&&calc)add.onclick=async()=>{add.disabled=true;try{if(await onAdd?.(chosen,calc.body))el.close();else add.disabled=false;}catch{add.disabled=false;}};
  }
  document.body.append(el);el.addEventListener('close',()=>el.remove(),{once:true});
  render();el.showModal();return el;
 }
 return {modelKey,modelGroups,priceFor,open};
});
