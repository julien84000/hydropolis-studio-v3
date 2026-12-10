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
    picture:rows.find(p=>p.imageFinishMatch==='exact'&&p.image)||rows.find(p=>p.image)||rows.find(p=>p.drawingUrl)||null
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
 const mediaHosts=new Set(['cdn.rubinetterie3m.it','www.rubinetterie3m.it','configuratore.rubinetterie3m.it']);
 const safeImage=u=>{try{
  if(/^\/treemme\/media\/[a-zA-Z0-9._/-]+\.(?:webp|png|jpg)$/.test(u)&&!u.includes('..'))return u;
  const p=new URL(u);return p.protocol==='https:'&&mediaHosts.has(p.hostname)&&!p.username&&!p.password?p.href:'';
 }catch{return '';}};
 let coverIndex={}, coverLoad=null;
 function loadCovers(){
  if(!coverLoad)coverLoad=fetch('/treemme-collection-media.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).then(m=>{
   coverIndex=m?.collections||{};return coverIndex;
  }).catch(()=>{coverLoad=null;return coverIndex;});
  return coverLoad;
 }
 function collectionCards(rows,index={}){
  const cards=new Map();
  for(const p of rows){
   for(const c of collections(p)){
    if(!c)continue;
    const card=cards.get(c)||{name:c,count:0,image:'',kind:'',rank:0};
    card.count++;
    const cover=Object.hasOwn(index,c)?index[c]:null;
    const image=safeImage(cover?.image);
    if(image&&card.rank<3){
     card.image=image;card.kind=['collection','catalogue'].includes(cover.kind)?cover.kind:'representative';card.rank=3;
    }else if(card.rank<2&&p.collection===c){
     const fallback=safeImage(p.image);
     if(fallback){card.image=fallback;card.kind='representative';card.rank=p.imageFinishMatch==='exact'?2:1;}
    }
    cards.set(c,card);
   }
  }
  return [...cards.values()].sort((a,b)=>sort(a.name,b.name));
 }

 const safeLink=u=>{if(typeof u==='string'&&/^\/treemme\/drawings\/[a-f0-9]{16}\.webp$/.test(u))return u;try{const p=new URL(u);return p.protocol==='https:'&&['www.rubinetterie3m.it','configuratore.rubinetterie3m.it'].includes(p.hostname)?p.href:'';}catch{return '';}};
 function open(source,{seed=null,onAdd}={}){
  const rows=source.filter(p=>p?.manufacturer==='Treemme');
  if(!rows.length||typeof document==='undefined')return null;
  document.getElementById('treemme-configurateur')?.close();
  const el=document.createElement('dialog');el.id='treemme-configurateur';el.className='tm-dialog';el.setAttribute('aria-label','Configurateur Treemme');
  const st={range:seed?.treemmeTariff||'',collection:seed?.collection||'',category:seed?.category||'',model:seed?modelKey(seed):'',
    finish:seed?.finishCode||'',handle:seed?.treemmeHandleCode||'',body:'',search:'',page:0};
  const simulation=(window.HydroTreemmeMedia||{}), previews=new Map();
  let activePreview='', requestedPreview='';
  const get=(k,v)=>el.querySelector(`[data-tm="${k}"]`)?.value??v;
  const picture=(p,showLabel=true,exactOnly=false)=>{
   if(exactOnly&&p?.imageFinishMatch!=='exact')return '<div class="tm-empty">Visuel de la finition non disponible</div>';
   const u=safeImage(p?.image);
   if(!u&&/^\/treemme\/drawings\/[a-f0-9]{16}\.webp$/.test(p?.drawingUrl||''))
    return `<img src="${esc(p.drawingUrl)}" loading="lazy" decoding="async" alt="Plan coté"> <small>Plan coté fabricant · pas de photo vérifiée</small>`;
   return u?`<img src="${esc(u)}" ${!exactOnly&&safeImage(p.treemmeImageFallback)?`data-fallback="${esc(safeImage(p.treemmeImageFallback))}"`:""} loading="lazy" decoding="async" alt="">${(showLabel||p.treemmeImageKind==='pictogram')?`<small>${p.imageFinishMatch==='exact'?(p.treemmeImageKind==='render'?'Rendu officiel de la finition':p.treemmeImageKind==='model-render'?'Rendu 3D d’après le modèle et la finition Treemme':'Photo fabricant de la référence'):p.treemmeImageKind==='pictogram'?'Pictogramme fabricant · pas de photo':p.treemmeImageKind==='handle-illustration'?'Même modèle · manette et finition illustratives':'Même modèle · finition illustrative'}</small>`:''}`:'<div class="tm-empty">Visuel non disponible</div>';
  };
  const select=(key,label,list,current,empty)=>{
   return `<label class="tm-field"><span>${label}</span><select data-tm="${key}"><option value="">${empty}</option>${list.map(([v,t])=>`<option value="${esc(v)}" ${v===current?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
  };
  const finishPicker=(list,model,current)=>{
   const buttons=list.map(([code,label])=>{
    const row=model.rows.find(p=>p.finishCode===code);
    const img=safeImage(row?.treemmeOfficialSwatch);
    return `<button type="button" class="tm-finish-button" data-finish-code="${esc(code)}" aria-label="${esc(label)}" aria-pressed="${code===current}" title="${esc(label)}">${img?`<span class="tm-finish-dot"><img src="${esc(img)}" alt=""></span>`:''}<span>${esc(label.replace(/ \(.*\)$/,''))}</span></button>`;
   }).join('');
   return `<fieldset class="tm-finishes"><legend>Finition</legend><div class="tm-finish-list">${buttons}</div></fieldset>`;
  };
  const pairs=a=>a.map(v=>[v,v]);
  const clear=(...keys)=>keys.forEach(k=>st[k]='');
  function render({keepScroll=false}={}){
   const lastScroll=keepScroll?el.scrollTop:0;
   const base=rows.filter(p=>!st.range||p.treemmeTariff===st.range);
   const scoped=base.filter(p=>!st.collection||collections(p).includes(st.collection));
   const subset=scoped.filter(p=>!st.category||p.category===st.category);
   const needle=n(st.search).replace(/\s/g,'');
   const isCover=!st.collection&&!st.model&&!needle;
   const models=isCover?[]:modelGroups(subset);
   const covers=isCover?collectionCards(subset,coverIndex):[];
   const collectionCaption=st.collection?esc(st.collection):'Collections Treemme';
   const shown=needle?models.filter(m=>n(m.label+m.key+m.code).replace(/\s/g,'').includes(needle)||m.rows.some(p=>n(p.reference).includes(needle))):models;
   const visible=shown.slice(st.page*24,(st.page+1)*24);
   const m=shown.find(p=>p.key===st.model);
   const byFinish=m?.rows.filter(p=>p.finishCode===st.finish)||[];
   const handles=names(byFinish,p=>p.treemmeHandleCode||'');
   const chosen=byFinish.find(p=>handles.length?p.treemmeHandleCode===st.handle:!p.treemmeHandleCode);
   const calc=priceFor(chosen,st.body);
   const previewUrl=simulation.simulationUrl?.(chosen)||'';
   const simulated=!!previewUrl&&activePreview===chosen.reference;
   const previewStatus=chosen?previews.get(chosen.reference):'';
   const preview=simulated?`<img src="${esc(previewUrl)}" alt="${esc(chosen.designation)}"><small>${esc(simulation.simulationNote)}</small>`:
    picture(chosen||m?.picture,true,!!st.finish&&!chosen);
   const selectedRef=chosen?.reference||'';
   if(requestedPreview&&requestedPreview!==selectedRef)requestedPreview='';
   if(activePreview&&activePreview!==selectedRef)activePreview='';
   const finishOptions=m?names(m.rows,p=>p.finishCode).map(code=>{
    const p=m.rows.find(p=>p.finishCode===code);
    return [code,p.finish.split(' · manette')[0]+' ('+code+')'];
   }):[];
   const links=chosen?[['Plan coté',chosen.drawingUrl],['Fiche technique',chosen.technicalSheetUrl],['Notice de pose',chosen.installationGuideUrl],['Voir sur le site Treemme',chosen.manufacturerUrl],['Ouvrir le modèle 3D Treemme',chosen.treemmeOfficialViewerUrl||chosen.treemmeConfiguratorUrl]].filter(x=>safeLink(x[1])):[];
   el.innerHTML=`<header class="tm-top"><div><small>HYDROPOLIS STUDIO</small><h2>Configurer Treemme</h2></div><button type="button" class="btn ghost" data-action="close" aria-label="Fermer">×</button></header>
   <div class="tm-filters">
    ${select('range','Tarif',[['general-2024','Catalogue général'],['inox-2026','Sélection inox 2026']],st.range,'Tous les tarifs')}
    ${select('collection','Collection',pairs(names(base,collections)),st.collection,'Toutes les collections')}
    ${select('category','Type de produit',pairs(names(scoped,p=>p.category)),st.category,'Tous les types')}
   </div>
   <label class="tm-field tm-search"><span>Rechercher un modèle</span><input data-tm="search" value="${esc(st.search)}" placeholder="Nom, type ou référence"></label>
   ${isCover?`<section class="tm-collections" aria-label="Collections Treemme"><div class="tm-stage-title"><h3>Choisir une collection</h3><span>${covers.length} collections et familles</span></div><div class="tm-collection-grid">${covers.map(c=>`<button type="button" class="tm-collection-card" data-collection="${esc(c.name)}" aria-label="Collection ${esc(c.name)}"><div class="tm-cover">${c.image?`<img src="${esc(c.image)}" alt="" loading="lazy" decoding="async">`:'<div class="tm-empty">Visuel non disponible</div>'}</div><div><strong>${esc(c.name)}</strong><small>${c.count.toLocaleString('fr-FR')} références${c.kind==='representative'?' · article de la gamme':c.kind==='catalogue'?' · extrait catalogue':''}</small></div></button>`).join('')}</div></section>`:`
   <div class="tm-main">
   <div><div class="tm-stage-title"><h3>${collectionCaption}</h3>${st.collection?`<button type="button" class="btn ghost" data-action="collections">Toutes les collections</button>`:''}</div>${select('model','Modèle',shown.map(x=>[x.key,x.label+' · '+x.key]),st.model,'Choisir un modèle')}
    ${!m?`<p class="tm-muted">${shown.length} modèle${shown.length===1?'':'s'}</p><div class="tm-grid">${visible.map((x,i)=>`<button type="button" class="tm-card" data-model="${i}">${picture(x.picture,false)}<span>${esc(x.label)}</span><small>${esc(x.code)}</small></button>`).join('')||'<p>Aucun modèle pour ces filtres.</p>'}</div>${shown.length>24?`<div class="tm-pagination"><button type="button" data-page="-1" ${st.page===0?'disabled':''}>Précédent</button><span>${st.page+1} / ${Math.ceil(shown.length/24)}</span><button type="button" data-page="1" ${(st.page+1)*24>=shown.length?'disabled':''}>Suivant</button></div>`:''}`:''}</div>
   <div class="tm-detail">${m?`<h3>${esc(m.label)}</h3>
    <div class="tm-picture">${preview}</div>
    ${previewUrl?`<div class="tm-simulation-actions"><button type="button" class="btn ghost" data-action="simulate" ${previewStatus==='loading'?'disabled':''}>${simulated?'Voir le visuel d’origine':previewStatus==='loading'?'Simulation en cours…':'Simuler la finition'}</button>${previewStatus==='error'?'<small role="status">Simulation indisponible sur ce visuel. La photo d’origine est conservée.</small>':''}</div>`:''}
    ${chosen?.treemmeOfficialViewerUrl&&chosen.imageFinishMatch!=='exact'?`<p class="tm-muted">Dans la vue 3D Treemme, choisis la finition ${esc(chosen.treemmeViewerFinish)}.</p>`:''}
    ${finishPicker(finishOptions,m,st.finish)}
    ${handles.length?select('handle','Manette',handles.map(h=>[h,byFinish.find(p=>p.treemmeHandleCode===h).treemmeHandle+' ('+h+')']),st.handle,'Choisir la manette'):''}
    ${chosen?.treemmeBodyChoices?.length?select('body','Corps obligatoire',chosen.treemmeBodyChoices.map(b=>[b.reference,b.label+' · '+b.reference+' · '+eu(b.price)+' HT']),st.body,'Choisir le corps'):''}
    ${chosen?`<p><b>${esc(chosen.sourceReference)}</b><br><small>${chosen.treemmeTariff==='inox-2026'?'Tarif inox 2026':'Catalogue général'} · ${eu(chosen.price)} HT${calc?.body?' hors corps':''}</small></p>`:''}
    ${chosen?.treemmeBodyNeedsReview?'<p role="status">Corps d’encastrement à confirmer : ajout au devis bloqué.</p>':''}
    ${calc?.body?`<p>Corps ${esc(calc.body.reference)} · ${eu(calc.body.price)} HT</p>`:''}
    ${links.length?`<div class="tm-links">${links.map(x=>`<a href="${esc(safeLink(x[1]))}" target="_blank" rel="noopener noreferrer">${x[0]} ↗</a>`).join('')}</div>`:''}
    <div class="tm-total"><strong>${calc?eu(calc.total)+' HT':'Choix à compléter'}</strong><button type="button" class="btn primary" data-action="add" ${calc?'':'disabled'}>Ajouter au projet</button></div>`:'<p class="tm-muted">Choisis un modèle pour voir ses finitions, son tarif et les corps compatibles.</p>'}</div>
   </div>`}`;
   el.scrollTop=lastScroll;
   el.querySelector('[data-action="close"]').onclick=()=>el.close();
   el.querySelector('[data-action="collections"]')?.addEventListener('click',()=>{clear('collection','category','model','finish','handle','body','search');st.page=0;render();});
   el.querySelectorAll('[data-collection]').forEach(e=>e.onclick=()=>{
    st.collection=e.dataset.collection;clear('search','model','finish','handle','body');st.page=0;render();
    el.querySelector('[data-tm="model"]')?.focus();
   });
   el.querySelectorAll('[data-page]').forEach(e=>e.onclick=()=>{st.page+=Number(e.dataset.page);render();});
   el.querySelectorAll('img').forEach(img=>img.addEventListener('error',()=>{
    if(img.closest('.tm-finish-dot')){img.parentElement.remove();return;}
    const label=img.nextElementSibling;
    if(img.dataset.fallback){
     const u=img.dataset.fallback;delete img.dataset.fallback;img.src=u;
     if(label?.matches('small'))label.textContent='Même modèle · finition illustrative';
    }else{
     const empty=document.createElement('div');empty.className='tm-empty';empty.textContent='Visuel non disponible';img.replaceWith(empty);
     if(label?.matches('small'))label.remove();
    }
   }));
   el.querySelectorAll('[data-finish-code]').forEach(e=>e.onclick=()=>{
    st.finish=e.dataset.finishCode;clear('handle','body');render({keepScroll:true});
    [...el.querySelectorAll('[data-finish-code]')].find(x=>x.dataset.finishCode===st.finish)?.focus({preventScroll:true});
   });
   el.querySelectorAll('select').forEach(e=>e.onchange=()=>{
    st[e.dataset.tm]=e.value;st.page=0;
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
   search.oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>{st.search=get('search','');st.page=0;clear('model','finish','handle','body');render();const i=el.querySelector('[data-tm="search"]');i?.focus();i?.setSelectionRange(i.value.length,i.value.length);},110);};
   el.querySelectorAll('[data-model]').forEach(e=>e.onclick=()=>{st.model=visible[Number(e.dataset.model)]?.key||'';clear('finish','handle','body');render();el.querySelector('[data-finish-code]')?.focus();});
   const sim=el.querySelector('[data-action="simulate"]');
   if(sim)sim.onclick=()=>{
    if(simulated){activePreview='';render({keepScroll:true});return;}
    const ref=chosen.reference;requestedPreview=ref;
    if(previews.get(ref)==='ready'){activePreview=ref;render({keepScroll:true});return;}
    previews.set(ref,'loading');render({keepScroll:true});
    const img=new Image();
    const done=ok=>{
     clearTimeout(timer);
     if(previews.get(ref)!=='loading')return;
     previews.set(ref,ok?'ready':'error');
     if(el.open&&requestedPreview===ref){if(ok)activePreview=ref;render({keepScroll:true});}
    };
    const timer=setTimeout(()=>done(false),12000);
    img.onload=()=>done(true);img.onerror=()=>done(false);img.src=previewUrl;
   };
   const add=el.querySelector('[data-action="add"]');
   if(add&&calc)add.onclick=async()=>{add.disabled=true;try{if(await onAdd?.(simulated?{...chosen,treemmeVisualMode:'simulation'}:chosen,calc.body))el.close();else add.disabled=false;}catch{add.disabled=false;}};
  }
  document.body.append(el);el.addEventListener('close',()=>el.remove(),{once:true});
  render();el.showModal();
  loadCovers().then(()=>{if(el.open&&!st.collection&&!st.model&&!st.search)render({keepScroll:true});});
  return el;
 }
 return {modelKey,modelGroups,priceFor,collectionCards,safeImage,open};
});
