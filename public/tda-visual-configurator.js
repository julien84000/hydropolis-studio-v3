/* Guided TDA tariff: installation first, exact source rows only. */
((root,create)=>{
 const a=create();
 if(typeof module==='object'&&module.exports)module.exports=a;
 else root.HydroTdaVisual=a;
})(globalThis,()=>{
 'use strict';
 const layouts={
  niche:['En niche','Entre deux murs'],angle:['En angle','Deux côtés ou quart de rond'],trois:['Sur trois côtés','Façade et retours'],
  mural:['Walk-in mural','Fixé d’un côté'],central:['Walk-in central','Paroi centrale'],baignoire:['Sur baignoire','Pare-baignoire']
 };
 const openings={coulissante:'Coulissante',battante:'Battante / pivotante',pliante:'Pliante',fixe:'Fixe / walk-in'};
 const path={
  niche:'M10 15H90M10 15V75M90 15V75',angle:'M10 12H91M10 12V75',trois:'M10 15H91',mural:'M10 12V77',central:'M10 12H91',baignoire:'M8 16H92'
 };
 const screen={niche:'M10 66H90',angle:'M10 66H78V12',trois:'M18 15V67H83V15',mural:'M10 48H71',central:'M24 49H77',baignoire:'M10 45H57'};
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const euro=n=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(n);
 const num=n=>n==null||String(n).trim()===''?null:Number(String(n).trim().replace(',','.'));
 const fmt=n=>n==null?'':n.toLocaleString('fr-FR',{maximumFractionDigits:2});
 const maxAxes=r=>r.axes.reduce((a,b)=>a+b,0);
 const unique=a=>[...new Set(a)];
 // R380 is explicit in the official DN-GI38 technical drawing. No radius is inferred from a model suffix.
 const verifiedRadiusMm=r=>r.g==='Dino'&&r.codes.includes('DN-GI38')?380:null;
 const completeDimensions=(r,d)=>Array.from({length:maxAxes(r)},(_,i)=>Number.isFinite(d[i])&&d[i]>0).every(Boolean);
 const href=s=>{try{const u=new URL(s);return u.protocol==='https:'&&u.hostname==='www.tda.it'&&!u.username&&!u.password?u.href:''}catch{return ''}};
 const image=(s,alt='',fallback='')=>href(s)?`<img src="${esc(href(s))}" alt="${esc(alt)}" loading="lazy" decoding="async" data-fallback="${esc(href(fallback))}">`:'';
 function available(data,recipe,dimensions=[],height=null){
  let start=0;
  return recipe.parts.map((key,i)=>{
   const axes=recipe.axes[i],target=dimensions.slice(start,start+axes);start+=axes;
   return (data.models[key]?.data||[]).filter(r=>r.range.length===axes&&
    (height==null||r.h===height)&&r.range.every(([a,b],j)=>target[j]==null||(target[j]>=a&&target[j]<=b)));
  });
 }
 function find(data,{layout,opening,dimensions=[],height=null,radius=null}={}){
  return data.recipes.filter(r=>(!layout||r.layout===layout)&&(!opening||r.opening===opening)&&
   (radius==null||verifiedRadiusMm(r)===radius)&&dimensions.slice(maxAxes(r)).every(n=>n==null)&&available(data,r,dimensions,height).every(a=>a.length));
 }
 function limits(data,rows){
  const axes=[],heights=[];
  for(const recipe of rows){
   let i=0;
   for(const g of available(data,recipe)){
    if(!g.length)continue;
    g.forEach(r=>{r.range.forEach(([min,max],j)=>{const a=axes[i+j]??(axes[i+j]=[]);a.push(min,max)});if(r.h!=null)heights.push(r.h)});
    i+=g[0].range.length;
   }
  }
  return {axes:axes.map(x=>[Math.min(...x),Math.max(...x)]),heights:unique(heights).sort((a,b)=>a-b)};
 }
 function common(lists,key){
  if(!lists.length)return [];
  return unique(lists[0].map(x=>x[key])).filter(c=>lists.every(a=>a.some(x=>x[key]===c)));
 }
 function chosenRows(lists,refs){
  if(lists.length!==refs.length||!lists.length)return [];
  return lists.map((a,i)=>{const same=a.filter(x=>x.reference===refs[i]);return same.length&&new Set(same.map(x=>x.price)).size===1&&Number.isFinite(same[0].price)&&same[0].price>0?same[0]:null});
 }
 function price(rows){return rows.length&&rows.every(Boolean)?rows.reduce((s,x)=>s+Math.round(x.price*100),0)/100:null;}
 const handLabel={DX:'droite (DX)',SX:'gauche (SX)'};
 const select=(name,label,opts,val='')=>`<label class="tda-field"><span>${esc(label)}</span><select data-select="${esc(name)}">
  <option value="">Choisir…</option>${opts.map(([k,t])=>`<option value="${esc(k)}"${String(val)===String(k)?' selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
 const layoutPicture={niche:'niche',angle:'angle',trois:'trois',mural:'walkin',baignoire:'baignoire1'};
 const openingPicture={coulissante:'slide',battante:'swing',pliante:'fold',fixe:'none'};
 function pictogramKey(layout,opening){
  const group=layoutPicture[layout];
  // Vismara has no matching plan for TDA's freestanding central panel.
  if(!group)return '';
  if(!opening)return 'layout:'+group;
  if(group==='walkin')return opening==='fixe'?'layout:walkin':'';
  return openingPicture[opening]?'opening:'+group+':'+openingPicture[opening]:'';
 }
 function icon(layout,opening){
  const key=pictogramKey(layout,opening);
  const localOpening={
   battante:'M10 66H53M53 66L79 80',coulissante:'M10 66H59M43 69H78',
   pliante:'M10 66H42L58 52L75 66',fixe:screen[layout]
  };
  const geometry=opening&&layout!=='central'&&layout!=='mural'?localOpening[opening]:screen[layout];
  return `<span class="tda-pictogram" aria-hidden="true" data-tda-pictogram="${esc(key)}"><svg viewBox="0 0 100 85"><rect x="10" y="15" width="80" height="51" fill="#efefef"/><path class="tda-wall" d="${path[layout]}"/><path class="tda-glass" d="${geometry}"/>${layout==='baignoire'?'<rect x="10" y="24" width="79" height="48" rx="8" class="tda-tub"/>':''}</svg></span>`;
 }
 function paintPictogram(tile,source){
  const art=source?.wizardPictogram?.(tile.dataset.tdaPictogram);
  if(!art)return false;
  const {url,columns,rows,id}=art;
  tile.style.backgroundImage='url("'+url+'")';
  tile.style.backgroundSize=columns*100+'% '+rows*100+'%';
  tile.style.backgroundPosition=(columns>1?id%columns*100/(columns-1):0)+'% '+(rows>1?Math.floor(id/columns)*100/(rows-1):0)+'%';
  tile.dataset.tdaVisual='vismara';
  return true;
 }
 let indexTask;
 const readJson=async url=>{
  const resp=await fetch(url);const data=await resp.json();if(!resp.ok)throw new Error(data.error||`HTTP ${resp.status}`);return data;
 };
 const getIndex=()=>indexTask??(indexTask=readJson('/tda-configurator-index.json').catch(e=>{indexTask=null;throw e}));
 async function open(seed,roomId,save){
  document.querySelector('#tdaVisualDialog')?.close();
  const dialog=document.createElement('dialog');dialog.id='tdaVisualDialog';dialog.className='tda-dialog';
  dialog.setAttribute('aria-labelledby','tdaConfigTitle');dialog.innerHTML='<header><div><span class="tda-kicker">TDA · TARIF 2026</span><h2 id="tdaConfigTitle">Configurer une paroi TDA</h2></div><button type="button" class="tda-close" aria-label="Fermer">×</button></header><main class="tda-body">Chargement du catalogue…</main>';
  document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.querySelector('.tda-close').onclick=()=>dialog.close();dialog.showModal();
  const main=dialog.querySelector('main');
  let data;
  try{data=await getIndex()}catch(e){if(dialog.open)main.textContent='Catalogue TDA indisponible. '+e.message;return}
  if(!dialog.open)return;
  let step=0,layout='',opening='',coll='',recipe=null,dimensions=[],height=null,radius=null,picks=[],variants=[],profile='',glass='',refs=[],epoch=0,loading=false,error='',confirm=false;
  const cache=new Map();
  function clearVariant(){epoch++;picks=[];variants=[];profile='';glass='';refs=[];error='';loading=false;confirm=false}
  const move=s=>{step=s;render();main.scrollTop=0;main.querySelector('h3')?.focus()};
  const button=(act,key,label,html='',className='')=>`<button type="button" class="${className}" data-action="${act}" data-key="${esc(key)}">${html}<strong>${esc(label)}</strong></button>`;
  const link=(u,t)=>href(u)?`<a href="${esc(href(u))}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`:'';
  function filters(){return {layout,opening,dimensions,height,radius}}
  function visible(){return find(data,filters());}
  function render(){
   const nav=['Installation','Ouverture','Dimensions','Collection','Modèle et tarif'].map((l,i)=>`<button type="button" data-action="back" data-key="${i}" ${i>step?'disabled':''} ${i===step?'aria-current="step"':''}>${i+1}. ${l}</button>`).join('');
   let body='';
   if(step===0){
    body=`<h3 tabindex="-1">Quelle installation ?</h3><div class="tda-cards">${Object.entries(layouts).filter(([k])=>data.recipes.some(x=>x.layout===k)).map(([k,[name,label]])=>button('layout',k,name,icon(k)+`<small>${label}</small>`,'tda-card')).join('')}</div>
    ${seed?.collection?`<p>Vous partez de <b>${esc(seed.collection)}</b>. Le choix final ne présentera que les collections compatibles avec vos mesures.</p>`:''}
    <details><summary>Connaître les limites du tarif</summary><p>Le parcours ne propose que les assemblages publiés par TDA et chiffrables dans le fichier fournisseur. Certaines options, dimensions spéciales et collections (par exemple 12GRADI) nécessitent une consultation fabricant.</p>${link('https://www.tda.it/fr/parois-de-douche/','Voir toutes les collections TDA')}</details>`;
   }else if(step===1){
    const choices=find(data,{layout});body=`<h3 tabindex="-1">Quel type d’ouverture ?</h3><div class="tda-cards">${Object.entries(openings).filter(([k])=>choices.some(x=>x.opening===k)).map(([k,name])=>button('opening',k,name,icon(layout,k),'tda-card')).join('')}</div>`;
   }else if(step===2){
    const availableRecipes=find(data,{layout,opening}),bound=limits(data,availableRecipes);
    const radii=unique(availableRecipes.map(verifiedRadiusMm).filter(Number.isFinite));
    body=`<h3 tabindex="-1">Dimensions de pose, en centimètres</h3><p>Renseignez les cotes finies de chaque élément. Les limites ci-dessous couvrent l’ensemble des modèles et peuvent comporter des écarts. La cote de passage ne se déduit pas de la largeur de pose.</p>
    <form class="tda-dimensions"><div class="tda-fields">${bound.axes.map(([lo,hi],i)=>`<label class="tda-field"><span>${i===0?'Largeur élément 1':`Cote élément / côté ${i+1} (si nécessaire)`}</span><input name="dim-${i}" type="number" step="any" min="${lo}" max="${hi}" inputmode="decimal" ${i===0?'required':''} value="${esc(dimensions[i]??'')}"><small>${fmt(lo)} à ${fmt(hi)} cm</small></label>`).join('')}
    ${bound.heights.length?`<label class="tda-field"><span>Hauteur souhaitée (facultative)</span><select name="height"><option value="">Toutes hauteurs du tarif</option>${bound.heights.map(h=>`<option value="${h}" ${h===height?'selected':''}>${fmt(h)} cm</option>`).join('')}</select><small>${fmt(bound.heights[0])} à ${fmt(bound.heights.at(-1))} cm</small></label>`:''}
    ${radii.length?`<label class="tda-field"><span>Rayon indiqué par TDA (facultatif)</span><select name="radius"><option value="">Tous modèles</option>${radii.map(r=>`<option value="${r}" ${r===radius?'selected':''}>R ${r} mm</option>`).join('')}</select><small>Ce filtre exclut les rayons non confirmés.</small></label>`:''}</div>
    <button class="btn primary" type="submit">Voir les collections compatibles</button></form>
    <p>Pour un passage utile, une hauteur spéciale ou des mesures hors plage, utilisez la fiche de relevé TDA plutôt qu’une estimation.</p>`;
   }else if(step===3){
    const rows=visible(),names=unique(rows.map(x=>x.g));
    if(seed?.collection&&names.includes(seed.collection))names.sort((a,b)=>(b===seed.collection)-(a===seed.collection));
    body=`<h3 tabindex="-1">Collections compatibles</h3><div class="tda-cards">${names.map(name=>button('collection',name,name,image(data.collections[name]?.photo)+`<small>${rows.filter(r=>r.g===name).length} assemblage(s)</small>`,'tda-card')).join('')||'<p>Aucun assemblage tarifé ne correspond exactement aux cotes. Modifiez les mesures ou demandez un chiffrage fabricant.</p>'}</div>`;
   }else{
    const options=visible().filter(x=>x.g===coll);
    body=`<h3 tabindex="-1">${esc(coll)} · assemblages compatibles</h3><div class="tda-cards tda-model-cardlist">${options.map(r=>button('recipe',r.id,r.codes.join(' + '),image(r.image,'',data.models[r.parts[0]]?.photo||data.collections[r.g]?.photo)+`<small>${r.official?'Schéma d’assemblage TDA':'Visuel du modèle · illustratif'}</small>`,`tda-card${recipe?.id===r.id?' chosen':''}`)).join('')}</div>`;
    if(recipe){
     const choices=available(data,recipe,dimensions,height);
     body+=`<div class="tda-detail"><h4>${esc(recipe.codes.join(' + '))}</h4>${link(recipe.site,'Vérifier sur le site TDA')}
     <div class="tda-fields">${choices.map((list,i)=>select('base-'+i,`Élément ${i+1} · ${recipe.codes[i]}`,list.map((r,j)=>[j,`${r.a} cm${r.h?' · H '+fmt(r.h)+' cm':''}${r.hand?' · '+handLabel[r.hand]:''} · ${r.b}`]),picks[i]??'')).join('')}</div>
     <p>Les cotes indiquées sont celles du réglage fabricant. Vérifiez le sens de pose sur le schéma et les jeux de montage avant commande.</p>`;
     if(loading)body+='<p role="status">Recherche du tarif exact…</p>';
     if(variants.length){
      const ps=common(variants,'profileCode');
      const pRows=variants.map(g=>g.filter(x=>x.profileCode===profile));
      const gs=profile?common(pRows,'glassCode'):[];
      const selected=glass?pRows.map(g=>g.filter(x=>x.glassCode===glass)):[];
      body+=`<div class="tda-fields">${select('profile','Finition commune du profil',ps.map(p=>[p,variants[0].find(x=>x.profileCode===p).profile+' ('+p+')']),profile)}
      ${profile?select('glass','Verre compatible',gs.map(g=>[g,pRows[0].find(x=>x.glassCode===g).glass+' ('+g+')']),glass):''}</div>`;
      if(!ps.length||profile&&!gs.length)body+='<p>Aucun profil ou verre de même code sur tous les éléments sélectionnés. Essayez un autre assemblage.</p>';
      if(selected.length){
       body+=`<div class="tda-fields">${selected.map((a,i)=>select('ref-'+i,`Référence tarifée · élément ${i+1}`,[...new Map(a.map(x=>[x.reference,x])).values()].map(x=>[x.reference,`${x.reference} · ${euro(x.price)} HT`]),refs[i])).join('')}</div>`;
       const rows=chosenRows(selected,refs),total=price(rows);
       const docs=recipe.parts.map((p,i)=>data.models[p]?.sheet&&link(data.models[p].sheet,`Fiche TDA · ${recipe.codes[i]}`)).filter(Boolean);
       body+=`<div class="tda-docs">${unique(docs).join('')}</div>`;
       if(total!=null){
        body+=`<div class="tda-quote"><div>${rows.map((r,i)=>`<div><b>${esc(r.reference)}</b> · ${esc(r.designation||recipe.codes[i])} · ${euro(r.price)} HT</div>`).join('')}</div><strong>${euro(total)} HT</strong></div>`;
        if(rows.length>1)body+=`<label class="tda-verify"><input type="checkbox" data-select="confirm" ${confirm?'checked':''}> J’ai vérifié le sens des éléments et le montage sur le schéma TDA.</label>`;
        body+=`<button type="button" class="btn primary tda-add" data-action="save" ${rows.length>1&&!confirm?'disabled':''}>Ajouter ${rows.length>1?'les '+rows.length+' éléments':'au projet'}</button>`;
       }
      }
     }
     body+='</div>';
    }
   }
   main.innerHTML=`<nav class="tda-nav" aria-label="Étapes du configurateur TDA">${nav}</nav><div class="tda-stage">${body}${error?`<p class="tda-error" role="alert">${esc(error)}</p>`:''}</div>`;
   main.querySelectorAll('[data-tda-pictogram]').forEach(tile=>paintPictogram(tile,globalThis.HydroVismara2026));
  }
  function listsForRef(){return variants.map(list=>list.filter(x=>x.profileCode===profile&&x.glassCode===glass))}
  function autoReferences(){refs=listsForRef().map(list=>unique(list.map(x=>x.reference)).length===1?list[0].reference:'')}
  async function loadVariants(){
   const ticket=++epoch;
   variants=[];error='';profile='';glass='';refs=[];confirm=false;
   const opts=available(data,recipe,dimensions,height),batches=opts.map((a,i)=>a[picks[i]]);
   if(!batches.every(Boolean)||picks.length!==opts.length){render();return}
   loading=true;render();
   try{
    const result=await Promise.all(batches.map(async (base,i)=>{
     const m=data.models[recipe.parts[i]],query=new URLSearchParams({guided:'1',gamme:m.g,model:m.m,base:base.b,range:base.a});
     const k=query.toString();
     if(!cache.has(k))cache.set(k,readJson('/api/tda-tariff?'+k).catch(e=>{cache.delete(k);throw e}));
     const x=await cache.get(k);
     return (x.matches||[]).filter(r=>r.base===base.b&&r.range===base.a&&r.model===m.m&&r.gamme===m.g&&r.price>0);
    }));
    if(ticket!==epoch||!dialog.open)return;
    if(result.some(a=>!a.length))throw new Error('Aucun prix fournisseur exact pour un ou plusieurs éléments.');
    variants=result;
    const profiles=common(variants,'profileCode');
    if(profiles.length===1){profile=profiles[0];const gs=common(variants.map(x=>x.filter(r=>r.profileCode===profile)),'glassCode');if(gs.length===1){glass=gs[0];autoReferences()}}
   }catch(e){if(ticket===epoch)error=e.message}
   finally{if(ticket===epoch&&dialog.open){loading=false;render()}}
  }
  main.addEventListener('error',e=>{
   const media=e.target, card=media.closest?.('.tda-card');
   if(!card||media.tagName!=='IMG')return;
   const source=href(media.dataset.fallback);
   if(source&&media.src!==source){
    media.src=source;media.dataset.fallback='';
    const caption=card.querySelector('small');if(caption)caption.textContent='Visuel de référence TDA · indicatif';
   }else{media.remove();const caption=card.querySelector('small');if(caption&&card.dataset.action==='recipe')caption.textContent='Schéma à consulter sur le site TDA';}
  },true);
  main.addEventListener('submit',e=>{
   if(!e.target.matches('.tda-dimensions'))return;e.preventDefault();
   const form=new FormData(e.target);
   dimensions=[...form.entries()].filter(([k])=>k.startsWith('dim-')).map(([,v])=>num(v));
   height=num(form.get('height'));radius=num(form.get('radius'));coll='';recipe=null;clearVariant();move(3);
  });
  main.addEventListener('change',e=>{
   const field=e.target.dataset.select;if(!field)return;
   const v=e.target.value;
   if(field.startsWith('base-')){const i=+field.slice(5);picks[i]=v===''?undefined:+v;void loadVariants()}
   else if(field==='profile'){profile=v;glass='';refs=[];confirm=false;render()}
   else if(field==='glass'){glass=v;confirm=false;autoReferences();render()}
   else if(field.startsWith('ref-')){refs[+field.slice(4)]=v;confirm=false;render()}
   else if(field==='confirm'){confirm=e.target.checked;main.querySelector('.tda-add').disabled=!confirm}
  });
  main.addEventListener('click',e=>{
   const b=e.target.closest('button[data-action]');if(!b)return;
   const {action,key}=b.dataset;
   if(action==='back'){clearVariant();if(+key<4)recipe=null;move(+key)}
   else if(action==='layout'){layout=key;opening='';dimensions=[];height=null;radius=null;clearVariant();move(1)}
   else if(action==='opening'){opening=key;dimensions=[];height=null;radius=null;clearVariant();move(2)}
   else if(action==='collection'){coll=key;recipe=null;clearVariant();move(4)}
   else if(action==='recipe'){
    recipe=visible().find(r=>r.id===key&&r.g===coll);if(!recipe)return;
    clearVariant();if(!completeDimensions(recipe,dimensions)){error='Renseignez chacune des '+maxAxes(recipe)+' cotes de cet assemblage avant de le chiffrer.';recipe=null;render();return;}
    picks=available(data,recipe,dimensions,height).map(a=>a.length===1?0:undefined);void loadVariants();
   }else if(action==='save'){
    const selected=chosenRows(listsForRef(),refs);
    if(price(selected)==null||!recipe||selected.length>1&&!confirm)return;
    try{
     const chosen=selected.map((x,i)=>{
      const m=data.models[recipe.parts[i]],base=available(data,recipe,dimensions,height)[i][picks[i]];
      const pic=href(m.photo)||href(data.collections[recipe.g]?.photo);
      return {
       manufacturer:'TDA',reference:x.reference,baseReference:x.base,collection:recipe.g,category:'Paroi de douche',productType:'Paroi de douche',
       designation:x.designation||`${recipe.g} · ${recipe.codes[i]} · ${x.range} cm`,finish:[x.profile,x.glass].filter(Boolean).join(' · '),
       price:x.price,totalPrice:x.price,purchaseDiscount:50,manufacturerUrl:href(m.site)||href(recipe.site),
       resolvedManufacturerUrl:href(m.site)||href(recipe.site),
       image:pic,imageSource:pic?'TDA · visuel fabricant, finition illustrative':'',imageFinishMatch:pic?'model-only':'',
       technicalSheetUrl:href(m.sheet),technicalSheetLabel:m.sheet?'Fiche technique TDA · '+recipe.codes[i]:'',
       installationGuideUrl:href(m.notice),installationGuideLabel:m.notice?'Notice de montage TDA · '+recipe.codes[i]:'',
       pricingStatus:'verified-tda-2026-xlsx',pricingSource:'TDA France tarif parois 2026 · référence complète '+x.reference,
       configuratorType:'tda-2026-tariff',showerConfiguration:{manufacturer:'TDA',collection:recipe.g,model:x.model,baseReference:x.base,
        profile:x.profile,glass:x.glass,range:x.range,series:x.series,hand:base?.hand||null,height:base?.h??null,
        installation:recipe.layout,opening:recipe.opening,radiusMm:verifiedRadiusMm(recipe),assembly:recipe.codes,component:i+1,measuredDimensions:dimensions,officialAssembly:recipe.site}
      };
     });
     save(chosen,roomId);dialog.close();
    }catch(err){error=err.message;render()}
   }
  });
  render();
 }
 return {available,find,limits,verifiedRadiusMm,completeDimensions,common,chosenRows,price,pictogramKey,paintPictogram,open};
});
