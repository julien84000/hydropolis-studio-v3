/* Vismaravetro, tariff and installation diagrams, France 2027 rev. 1.1.
   Keep the loader's public API name for the existing catalogue integration. */
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.HydroVismara2026=api;
})(typeof window==='object'?window:null,function(root){
 'use strict';
 let tariffPromise=null;
 const version=root?new URL(root.document.currentScript?.src||root.location.href).search:'';
 const uniq=a=>[...new Set(a)];
 const euros=n=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(n);
 const norm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 const displayNames={'serie f':'Serie F','serie f.line':'Serie F.line','smack mk':'Smack MK','sk-in':'Sk-in','flare 2.0':'Flare 2.0','serie 8000':'Serie 8000','serie 7200':'Serie 7200'};
 const title=x=>displayNames[x]||x.charAt(0).toUpperCase()+x.slice(1);
 const cent=x=>Math.round(x*100);
 const key=x=>JSON.stringify([x.type,x.range,x.dimensions||'']);
 const matches=(p,k,f,g)=>p.matrix.filter(x=>key(x)===k&&x.profiles.includes(f)&&x.glasses.includes(g));
 const priceKey=x=>JSON.stringify([x.price,x.note||'']);
 const totals=parts=>parts.reduce((s,p)=>s+cent(p.price)+cent(p.radiante?.price||0),0)/100;
 const urlFor=(d,p)=>d.sourceUrl+(p?'#page='+p:'');
 const catalogCompatible=(p,recipe)=>p.matrix.filter(x=>!(recipe.codes.length>1&&(p.noStandardCombination||p.standardCompanion&&!recipe.codes.includes(p.standardCompanion))&&x.type==='Standard'));
 function load(){
  if(!tariffPromise)tariffPromise=fetch('/vismara_tariff_2027.json'+version,{credentials:'same-origin'})
   .then(r=>{if(!r.ok)throw Error('Tarif 2027 inaccessible (HTTP '+r.status+')');return r.json()})
   .then(d=>{if(d.year!==2027||!d.pages?.length||!d.recipes?.length)throw Error('Tarif Vismaravetro 2027 incomplet');return d})
   .catch(err=>{tariffPromise=null;throw err});
  return tariffPromise;
 }
 function eligibleRecipes(data,type,col){
  return data.recipes.filter(r=>(!type||r.type===type)&&(!col||r.collection===col));
 }
 function choosePricing(p,range,profile,glass,selected){
  if(!p||!p.matrix.length)return {ok:false,manual:true};
  const rows=matches(p,range,profile,glass);
  const variants=[...new Map(rows.map(row=>[priceKey(row),row])).values()];
  if(variants.length===1)return {ok:true,row:variants[0],price:variants[0].price};
  const chosen=variants.find(row=>priceKey(row)===selected);
  return chosen?{ok:true,row:chosen,price:chosen.price,variants}:{ok:false,variants};
 }
 // Simplified plan views: slate = walls, blue = glass; gaps suggest access.
 const plans={
  niche:['M24 49V13H96V49','M24 49H56 M69 49H96'],
  walkin:['M22 14H100 M22 14V51','M22 50H74'],
  angle:['M27 51V14H94','M94 14V51H74 M61 51H27'],
  arrondi:['M27 51V13H93','M93 13V25Q93 51 59 51H27'],
  trois:['M24 13H96','M24 13V51H49 M65 51H96V13'],
  pentagone:['M25 51V13H96','M96 13V31L73 51H25'],
  muret:['M23 13V51 M23 51H58','M27 46H62'],
  baignoire1:['M20 13H101V52H20Z','M21 43H63','tub'],
  baignoire2:['M20 13H101V52H20Z','M20 14V43H69','tub'],
  special:['M23 50V13H94','M94 13V29L81 42H63V51H25','special']
 };
 function plan(doc,type){
  const [walls,glass,kind]=plans[type]||plans.special;
  const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 120 64');svg.setAttribute('aria-hidden','true');
  function path(d,color,width,dash){
   const el=doc.createElementNS(ns,'path');
   for(const [k,v] of Object.entries({d,fill:'none',stroke:color,'stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round'}))el.setAttribute(k,v);
   if(dash)el.setAttribute('stroke-dasharray',dash);svg.append(el);
  }
  if(kind==='tub')path('M28 34V29Q28 21 38 21H84Q93 21 93 29V38Q93 45 84 45H40Q28 45 28 34','#aab9bf',1.5);
  path(walls,'#445760',kind==='tub'?2.5:5);
  path(glass,'#00738a',3,kind==='special'?'5 4':'');
  return svg;
 }
 function ui(ov,data,source,roomId,save){
  const doc=ov.ownerDocument;
  const make=(tag,label,cls)=>{const a=doc.createElement(tag);if(label!==undefined)a.textContent=label;if(cls)a.className=cls;return a};
  const frame=make('div',undefined,'v1153-modal vismara-modal');
  frame.setAttribute('role','dialog');frame.setAttribute('aria-modal','true');frame.setAttribute('aria-label','Configurateur Vismaravetro 2027');
  const head=make('header'),intro=make('div'),close=make('button','×','icon');
  close.type='button';close.setAttribute('aria-label','Fermer');const opener=doc.activeElement;
  const dismiss=()=>{ov.remove();if(opener?.isConnected)opener.focus()};
  close.onclick=dismiss;
  frame.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismiss()}});
  intro.append(make('div','VISMARAVETRO · TARIF 2027 FR · PRIX HT','eyebrow'),make('h2','Configurer une installation'),make('p','Implantation → collection → assemblage → dimensions et finitions'));
  head.append(intro,close);frame.append(head);ov.append(frame);
  const scroll=make('div',undefined,'vismara-layout');
  const left=make('section'),first=make('div',undefined,'vismara-fields'),partsHost=make('div'),aside=make('aside',undefined,'vismara-aside');
  const layoutStart=make('section',undefined,'vismara-layout-start'), layoutPicker=make('div',undefined,'vismara-plans');
  const step=make('h3','1. Choisir l’implantation'), picked=make('h3','', 'vismara-picked');
  const change=make('button','Modifier l’implantation','btn ghost');change.type='button';
  const compact=make('div',undefined,'vismara-step-summary');compact.hidden=true;compact.append(picked,change);
  const legend=make('p','Vue de dessus indicative : murs en gris, paroi en bleu. Le plan du modèle est disponible à l’étape suivante.','vismara-tip');
  layoutStart.append(step,layoutPicker,legend);
  left.append(layoutStart,compact,first,partsHost);scroll.append(left,aside);frame.append(scroll);
  const note=make('span','','vismara-total');note.setAttribute('aria-live','polite');
  const add=make('button','Ajouter l’installation au projet','btn primary');add.type='button';add.disabled=true;
  const foot=make('footer');foot.append(note,add);frame.append(foot);
  const imgHost=make('div',undefined,'vismara-photo'),preview=make('section'),pdf=make('a','Consulter le tarif officiel Vismaravetro');
  pdf.href=urlFor(data);pdf.target='_blank';pdf.rel='noopener noreferrer';
  aside.append(imgHost,preview,pdf);
  function labelled(label,el,into){
   const wrap=make('label',label);el.setAttribute('aria-label',label);wrap.append(el);into.append(wrap);return wrap;
  }
  function select(label,opts,into){
   const el=make('select');labelled(label,el,into);fill(el,opts);return el;
  }
  function fill(el,opts,keep){
   el.replaceChildren();
   for(const [k,label] of opts){const o=make('option',label);o.value=k;el.append(o);}
   if(keep&&opts.some(x=>x[0]===keep))el.value=keep;
   el.disabled=!opts.length;
  }
  let installation='';
  const collection=select('2. Collection',[],first), assembly=select('3. Assemblage Vismaravetro',[],first);
  const preferred=norm(source?.collection);
  if(preferred&&!data.recipes.some(x=>x.collection===preferred)){
   first.before(make('p','Cette collection n’a pas de grille dans le tarif 2027 fourni. Aucun ancien prix ne sera repris automatiquement.','vismara-alert'));
  }
  let recipe=null,pickers=[];
  const dims=make('input');dims.placeholder='Ex. largeur finie 900 mm × hauteur 1950 mm';dims.maxLength=160;
  const dimsLabel=labelled('Dimensions exactes et sens de pose',dims,first);
  const follow=document.createElement('a');follow.target='_blank';follow.rel='noopener noreferrer';first.append(follow);
  const dimsWarning=make('p','Saisir les mesures finies de chaque élément et vérifier le sens selon le plan du fabricant. Les codes de plage seuls ne sont pas des références de commande complètes.','vismara-tip');
  first.after(dimsWarning);
  const extraBox=make('fieldset');extraBox.append(make('legend','Suppléments confirmés du tarif'));
  const extra=make('input');extra.type='number';extra.min='0';extra.step='0.01';extra.value='0';
  const extraDesc=make('input');extraDesc.placeholder='Motif, référence et page du tarif';
  labelled('Montant HT en €',extra,extraBox);labelled('Motif du supplément',extraDesc,extraBox);
  left.append(extraBox);
  function chooseInstallation(type){
   if(installation!==type){dims.value='';extra.value='0';extraDesc.value='';}
   installation=type;
   layoutStart.hidden=!!type;compact.hidden=!type;first.hidden=!type;
   scroll.classList.toggle('vismara-choosing',!type);
   picked.textContent=type?'Implantation : '+data.typologies[type]:'';
   const ks=uniq(eligibleRecipes(data,type).map(x=>x.collection));
   fill(collection,type?[['','Choisir une collection…'],...ks.map(k=>[k,title(k)+(k===preferred?' · fiche consultée':'')])]:[]);
   collection.onchange();
  }
  for(const [type,label] of Object.entries(data.typologies)){
   const recipes=eligibleRecipes(data,type);
   if(!recipes.length)continue;
   const card=make('button',undefined,'vismara-plan');card.type='button';
   card.dataset.typology=type;
   const n=uniq(recipes.map(r=>r.collection)).length;
   card.append(plan(doc,type),make('strong',label),make('small',type==='special'?'Étude fabricant':n+' collection'+(n>1?'s':'')+' compatible'+(n>1?'s':'')));
   card.onclick=()=>{chooseInstallation(type);collection.focus();scroll.scrollTop=0};
   layoutPicker.append(card);
  }
  change.onclick=()=>{const last=installation;chooseInstallation('');layoutPicker.querySelector('[data-typology="'+last+'"]')?.focus();scroll.scrollTop=0};
  collection.onchange=()=>{
   const rs=installation&&collection.value?eligibleRecipes(data,installation,collection.value):[];
   assembly.parentElement.hidden=!rs.length;
   fill(assembly,rs.length?[['','Choisir l’assemblage…'],...rs.map(x=>[x.id,x.codes.length?x.codes.join(' + '):'Étude technique requise'])]:[]);
   assembly.onchange();
  };
  function component(model,i){
   const f=make('fieldset',undefined,'vismara-component'), p=data.pages.find(p=>p.model===model);
   const name=model+' · élément '+(i+1), allowed=catalogCompatible(p,recipe);
   f.append(make('legend',name));
   const link=make('a','Grille fabricant · p. '+p.printedPage);link.href=urlFor(data,p.pdfPage);link.target='_blank';link.rel='noopener noreferrer';f.append(link);
   if(p.note)f.append(make('p',p.note,'vismara-alert'));
   const fields=make('div',undefined,'vismara-fields');f.append(fields);
   const measured=make('input');measured.placeholder='Largeur × hauteur ; côté si nécessaire';measured.maxLength=160;
   labelled('Cotes de '+name,measured,fields);
   partsHost.append(f);
   if(!allowed.length){
    const checked=make('input');checked.type='checkbox';
    const ref=make('input'),amount=make('input'),finish=make('input');amount.type='number';amount.min='0.01';amount.step='0.01';
    labelled('Référence confirmée par le fabricant',ref,fields);
    labelled('Prix HT confirmé',amount,fields);
    labelled('Profil et verre confirmés',finish,fields);
    labelled('J’ai vérifié ces données auprès de Vismaravetro',checked,f);
    for(const input of [checked,ref,amount,finish,measured])input.oninput=refresh;
    return ()=>checked.checked&&ref.value.trim()&&finish.value.trim()&&measured.value.trim()&&Number(amount.value)>0?
     {model,reference:ref.value.trim(),price:Number(amount.value),finish:finish.value.trim(),dimensions:measured.value.trim(),pdfPage:p.pdfPage,manual:true}:null;
   }
   const page={...p,matrix:allowed};
   const range=select('Dimension et référence de '+name,uniq(allowed.map(key)).map(k=>{
    const [mode,ref,d]=JSON.parse(k);return [k,ref+' · '+mode+(d?' · '+d:'')];
   }),fields);
   const profile=select('Profil de '+name,[],fields), glass=select('Verre de '+name,[],fields);
   const variant=select('Ligne tarifaire de '+name,[],fields);variant.parentElement.hidden=true;
   const ledArea=make('div',undefined,'vismara-radiante');f.append(ledArea);
   let radiante=null,radConfirm=null;
   if(data.radiante.models.includes(model)){
    radiante=select('Option Radiante pour '+name,[['','Sans paroi chauffante'],...data.radiante.bands.map(b=>[b.ref,b.label+' · '+euros(b.price)+' HT'])],ledArea);
    radConfirm=make('input');radConfirm.type='checkbox';
    labelled('Cotes, hauteur et profilé AS20 s’il est requis vérifiés (p. 316–317)',radConfirm,ledArea);
    radConfirm.parentElement.hidden=true;
    radiante.onchange=()=>{radConfirm.checked=false;radConfirm.parentElement.hidden=!radiante.value;refresh()};
    radConfirm.oninput=refresh;
   }
   const detail=make('p','','vismara-tip');f.append(detail);
   function onGlass(){
    const a=choosePricing(page,range.value,profile.value,glass.value,'');
    variant.parentElement.hidden=!a.variants?.length;
    fill(variant,a.variants?.length?[['','Vérifier et choisir la ligne du PDF…'],...a.variants.map(r=>[priceKey(r),'Ligne '+r.row+' · '+euros(r.price)+' HT'+(r.note?' · '+r.note:'')])]:[]);
    if(radiante){
     ledArea.hidden=glass.value!==data.radiante.glass;
     if(ledArea.hidden){radiante.value='';radConfirm.checked=false;radConfirm.parentElement.hidden=true;}
    }
    refresh();
   }
   function onProfile(){
    const allowedGlass=uniq(allowed.filter(r=>key(r)===range.value&&r.profiles.includes(profile.value)).flatMap(r=>r.glasses));
    fill(glass,allowedGlass.map(g=>[g,g+' · '+(data.glassLabels[g]||'Code fabricant')]),glass.value);onGlass();
   }
   function onRange(){
    fill(profile,uniq(allowed.filter(r=>key(r)===range.value).flatMap(r=>r.profiles)).map(k=>[k,k+' · '+(data.profileLabels[k]||'Code fabricant')]),profile.value);
    onProfile();
   }
   range.onchange=onRange;profile.onchange=onProfile;glass.onchange=onGlass;variant.onchange=refresh;measured.oninput=refresh;
   onRange();
   return ()=>{
    const selected=choosePricing(page,range.value,profile.value,glass.value,variant.value);
    const d=measured.value.trim(), r=selected.row;
    detail.textContent=selected.ok?euros(r.price)+' HT · '+(r.note||'Tarif p. '+p.printedPage):
      'Choisir la ligne tarifaire exacte dans le PDF.';
    if(!r||(r.type==='Sur mesure'&&!d&&(recipe.codes.length>1||!dims.value.trim())))return null;
    const band=radiante?.value?data.radiante.bands.find(x=>x.ref===radiante.value):null;
    if(band&&!radConfirm?.checked)return null;
    return {model,reference:r.range,type:r.type,dimensions:d||r.dimensions||'',price:r.price,
     profile:profile.value,glass:glass.value,note:r.note||'',pdfPage:p.pdfPage,manual:!!selected.variants,
     ...(band?{radiante:{reference:'R-'+model,label:band.label,price:band.price}}:{})};
   };
  }
  assembly.onchange=()=>{
   recipe=data.recipes.find(x=>x.id===assembly.value)||null;pickers=[];partsHost.replaceChildren();
   imgHost.replaceChildren();
   dimsLabel.hidden=dimsWarning.hidden=extraBox.hidden=aside.hidden=!recipe?.codes.length;
   foot.hidden=!recipe;
   if(recipe){
    follow.href=urlFor(data,recipe.pdfPage);follow.textContent='Plan d’implantation fabricant · p. '+recipe.printedPage;
    const image=root.HydroVismaraPhotos?.get?.(recipe.collection)||'';
    if(image){
     const img=make('img');img.src=image;img.alt='Visuel de la collection '+title(recipe.collection);img.loading='lazy';
     img.onerror=()=>img.remove();imgHost.append(img,make('small','Photo illustrative de la collection'));
    }
    if(!recipe.codes.length)partsHost.append(make('p','Découpes, sous-pente, installations PMR et autres réalisations spéciales : faisabilité et prix à confirmer auprès du fabricant. Aucun tarif indicatif ne sera ajouté.','vismara-alert'));
    else pickers=recipe.codes.map(component);
   }else follow.removeAttribute('href'),follow.textContent='';
   refresh();
  };
  function refresh(){
   const p=pickers.map(fn=>fn());
   const extras=Number(extra.value), label=extraDesc.value.trim();
   const ready=!!recipe&&p.length===recipe.codes.length&&p.length>0&&p.every(Boolean)&&Number.isFinite(extras)&&extras>=0&&(!extras||!!label);
   add.disabled=!ready;
   add.hidden=!!recipe&&!recipe.codes.length;
   preview.replaceChildren(make('h3','Références et prix HT'));
   for(const a of p.filter(Boolean)){
    preview.append(make('p',a.reference+' · '+euros(a.price)));
    if(a.radiante)preview.append(make('p',a.radiante.reference+' · '+euros(a.radiante.price)));
   }
   if(extras>0&&label)preview.append(make('p',label+' · '+euros(extras)));
   const total=p.every(Boolean)&&p.length?(cent(totals(p))+cent(extras||0))/100:null;
   note.textContent=total===null?'Sélectionner et vérifier les éléments pour chiffrer':euros(total)+' HT · ensemble hors remise';
   return ready?{p,total,extras,label}:null;
  }
  dims.oninput=extra.oninput=extraDesc.oninput=refresh;
  add.onclick=()=>{
   const check=refresh();if(!check)return;
   const {p,total,extras,label}=check;
   const ref=p.map(x=>x.reference).join(' + '),photo=root.HydroVismaraPhotos?.get?.(recipe.collection)||'';
   const finish=p.map(x=>x.finish||x.profile+' / '+x.glass).join(' · ');
   const standardParts=p.map(x=>x.model+(x.dimensions?' ('+x.dimensions+')':'')).join(' + ');
   const first=p[0], radiante=p.filter(x=>x.radiante).map(x=>x.radiante.reference);
   try{
    save({...source,manufacturer:'Vismaravetro',collection:title(recipe.collection),reference:ref,
     designation:title(recipe.collection)+' · '+data.typologies[recipe.type]+' · '+standardParts+(radiante.length?' + Radiante':''),
     finish,vat:'HT',price:total,totalPrice:total,purchaseDiscount:data.purchaseDiscount,
     image:photo,imageSource:photo?'Vismaravetro officiel · visuel de collection illustratif':'',
     pricingStatus:p.some(x=>x.manual)?'vismara-2027-verified-manual':'vismara-2027-matrix',
     pricingSource:data.source+' · '+uniq(p.map(x=>'p. '+(x.pdfPage-2))).join(', '),
     technicalSheetUrl:urlFor(data,first.pdfPage),technicalSheetType:'pdf',technicalSheetLabel:'Tarif Vismaravetro 2027 · '+first.model,
     showerConfiguration:{model:recipe.codes.join('+'),year:2027,installation:recipe.type,collection:recipe.collection,
      sourcePdfPage:first.pdfPage,sourceRecipePage:recipe.pdfPage,basePrice:totals(p),supplements:extras,
      supplementDescription:label,reference:ref,finish,dimensions:dims.value.trim(),components:p,manualPriceReview:p.some(x=>x.manual)}},roomId);
    ov.remove();
   }catch(error){note.textContent=error.message||String(error)}
  };
  chooseInstallation('');
  layoutPicker.querySelector('button')?.focus();
 }
 async function open(source,roomId,save){
  if(!root?.document||typeof save!=='function')throw Error('Configurateur indisponible');
  const data=await load(), doc=root.document;
  doc.getElementById('vismaraTariffModal')?.remove();
  const ov=doc.createElement('div');ov.id='vismaraTariffModal';ov.className='v1153-overlay vismara-2027-overlay';
  const style=doc.createElement('style');style.textContent=`
   .vismara-2027-overlay [hidden]{display:none!important}
   .vismara-2027-overlay .vismara-modal{width:min(96vw,1150px);max-width:1150px;display:grid;grid-template-rows:auto minmax(0,1fr) auto;max-height:92dvh;background:#fff;overflow:hidden}
   .vismara-2027-overlay header h2,.vismara-2027-overlay header p{margin:4px 0}
   .vismara-2027-overlay .vismara-layout{display:grid;grid-template-columns:minmax(0,1fr) 265px;gap:14px;overflow:auto;min-height:0;padding:16px;overscroll-behavior:contain}
   .vismara-2027-overlay .vismara-choosing,.vismara-2027-overlay .vismara-layout:has(aside[hidden]){grid-template-columns:1fr}
   .vismara-2027-overlay .vismara-plans{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));gap:10px}
   .vismara-2027-overlay .vismara-plan{display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;padding:8px;color:#213b44;background:#f8fbfc;border:1px solid #c9d9df;border-radius:8px;cursor:pointer}
   .vismara-2027-overlay .vismara-plan:hover,.vismara-2027-overlay .vismara-plan:focus-visible{background:#e8f4f6;outline:2px solid #00738a;outline-offset:1px}
   .vismara-2027-overlay .vismara-plan svg{width:min(120px,100%);height:auto}
   .vismara-2027-overlay .vismara-plan small{margin-top:auto;color:#435962}
   .vismara-2027-overlay .vismara-step-summary{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
   .vismara-2027-overlay .vismara-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
   .vismara-2027-overlay label{display:grid;gap:3px;margin:6px 0;font-size:12px}
   .vismara-2027-overlay select,.vismara-2027-overlay input:not([type=checkbox]){width:100%;min-width:0;padding:8px;border:1px solid #cdd8dd;background:#fff;color:#1f3038;border-radius:6px;font:inherit}
   .vismara-2027-overlay fieldset,.vismara-2027-overlay aside section{min-width:0;margin:10px 0;padding:12px;border:1px solid #dfe5e7;border-radius:8px;background:#fafcfc}
   .vismara-2027-overlay legend{font-weight:700;color:#254650}
   .vismara-2027-overlay .vismara-photo img{width:100%;max-height:245px;object-fit:contain}
   .vismara-2027-overlay .vismara-aside{font-size:12px}
   .vismara-2027-overlay .vismara-tip,.vismara-2027-overlay .vismara-alert{font-size:12px;line-height:1.45}
   .vismara-2027-overlay .vismara-alert{padding:9px;background:#fff8e7;color:#614819}
   .vismara-2027-overlay footer{background:#fff;justify-content:space-between}
   .vismara-2027-overlay .vismara-total{font-weight:700;color:#254650}
   @media(max-width:720px){.vismara-2027-overlay .vismara-layout{grid-template-columns:1fr}}
   @media(max-width:460px){.vismara-2027-overlay .vismara-fields{grid-template-columns:1fr}}
  `;ov.append(style);doc.body.append(ov);ui(ov,data,source,roomId,save);return ov;
 }
 return {open,load,choosePricing,eligibleRecipes,catalogCompatible,key,totals};
});
