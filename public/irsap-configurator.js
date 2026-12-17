(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.HydroIrsap=api;})(typeof window==='undefined'?null:window,function(){
'use strict';
const families={'radiateurs':'Radiateurs','seche-serviettes':'Sèche-serviettes'};
const sources={
 'radiateurs':'https://www.irsap.com/fr/heat/radiateurs-et-chauffage-design/gamme-produits/radiateurs-de-decoration',
 'seche-serviettes':'https://www.irsap.com/fr/heat/radiateurs-et-chauffage-design/gamme-produits/radiateurs-de-salle-de-bains'
};
const energies={'eau-chaude':'Hydraulique','electrique':'Électrique','mixte':'Mixte','ventile':'Ventilé'};
function official(value,kind){
 try{const u=new URL(value);if(u.origin!=='https://www.irsap.com'||u.username||u.password)return '';
  if(kind==='image'&&!/^\/(?:cache\/images|resources\/)\/?.+\.(?:png|webp|jpe?g)$/i.test(u.pathname))return '';
  return u.href;
 }catch{return '';}
}
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function browseGroups(groups,kind,energy=''){return groups.filter(g=>g.kind===kind&&(!energy||g.supportedEnergy.includes(energy)));}
function variants(rows,kind,range,energy,finish){
 return rows.filter(r=>r.kind===kind&&r.range===range&&(!energy||r.energy===energy)&&(!finish||r.finish?.code===finish));
}
// Sommaires IRSAP fournis par Julien : salle de bains hydraulique p. 174–274 ; électrique p. 310–311.
const labels={collection:'La collection',asym:'Asymétrique',sym:'Symétrique',mobile:'Amovible',horizontal:'Horizontal',classic:'Classique',central:'E-Central',now:'Connecté NOW',other:'Autres gammes'};
const profiles={
 'eau-chaude':[
  ['collection',['itis','dedalo','quadraqua','sequenze','step']],
  ['asym',['blues','kalimba','jazzs','souls','funkys']],
  ['sym',['page','net','ellipsis30','ellipsis','xilo','arpa12','kart']],
  ['mobile',['getup']],['horizontal',['step','rigo']],['classic',['novo','quadre','ares','venus']]
 ],
 electrique:[
  ['collection',['dedalo','sequenze','quadraqua','step']],
  ['asym',['jazzs','souls','funkys','kalimba']],['mobile',['getup']],
  ['sym',['page','net','ellipsis30','ellipsis','arpa12','kart','xilo','quadre','fleche','arche']],
  ['central',['souls','ellipsis30','xilo','quadre','fleche']],['now',['jazzs','souls','kalimba','getup','arpa12']]
 ]
};
function catalogKey(name){
 const n=norm(name).replace(/[^a-z0-9]/g,'');
 return {arpa12b:'arpa12',stepe:'step',stephorizontal:'step',stepvertical:'step'}[n]||n;
}
function isHorizontalStep(row){
 const d=norm(row.designation);
 if(/\bvertical\w*\b/.test(d))return false;
 return /\bhorizontal\w*\b/.test(d)||catalogKey(row.range)==='step'&&row.widthMm>0&&row.heightMm>0&&row.widthMm>row.heightMm;
}
// IRSAP brochure NOW: neutral code specifies Connecté for the listed
// Jazz_S, Soul_S, Kalimba and Get Up sizes. Arpa 12 Wi-Fi additionally requires
// the exact type V code and “connecté” designation in the current pricing XLS.
const nowCodes={
 jazzs:/^Z[RL](?:S050|M050|L060|G060)V[A-Z0-9]{2}A4[A-Z0-9]{2}NNN$/,
 souls:/^U[RL][PSME]055V[A-Z0-9]{2}A4[A-Z0-9]{2}NNN$/,
 kalimba:/^C[BH](?:[ML]050|E060)V[A-Z0-9]{2}A4[A-Z0-9]{2}NNN$/,
 getup:/^GU[ML]055V[A-Z0-9]{2}A4[A-Z0-9]{2}NNN$/,
 arpa12:/^AB[ESML]050V[A-Z0-9]{2}A4[A-Z0-9]{2}NNN$/
};
function nowVerified(row){
 return row.energy==='electrique'&&!!nowCodes[catalogKey(row.range)]?.test(row.reference)&&/\bconnecte\b/.test(norm(row.designation));
}
function configurationOption(row,section){
 const key=catalogKey(row.range),code=String(row.reference||'');
 if(key==='ares'&&row.energy==='eau-chaude'&&/^EI[A-Z]\d{3}B(?:01|50)IR[A-Z0-9]{2}NNN$/.test(code)){
  return {label:'Raccordement',value:code.slice(7,9)==='50'?'Raccordement central 50 mm':'Raccordement standard'};
 }
 if(section==='now'&&nowVerified(row)){
  const side={ZR:'droite',ZL:'gauche',UR:'droite',UL:'gauche',CB:'droite',CH:'gauche'}[code.slice(0,2)];
  if(side)return {label:'Collecteur',value:side==='droite'?'Collecteur à droite':'Collecteur à gauche'};
 }
 return null;
}
function sectionMatches(row,section){
 if(!section)return true;
 const key=catalogKey(row.range),d=norm(row.designation);
 if(section==='horizontal')return key==='rigo'||key==='step'&&isHorizontalStep(row);
 if(section==='collection'&&row.energy==='eau-chaude'&&key==='step')return !isHorizontalStep(row);
 if(section==='central')return /\be[\s_-]+central\b/.test(d);
 if(section==='now')return nowVerified(row);
 return true;
}
function sectionEvidence(rows){
 const out={};
 for(const r of rows){
  if(r.kind!=='seche-serviettes'||!profiles[r.energy])continue;
  const key=catalogKey(r.range);
  for(const [section,allowed] of profiles[r.energy])if(allowed.includes(key)&&sectionMatches(r,section)){
   if(!out[r.energy])out[r.energy]=[];
   if(!out[r.energy].includes(section))out[r.energy].push(section);
  }
 }
 return out;
}
function browseSections(groups,kind,energy){
 const candidates=browseGroups(groups,kind,energy), profile=profiles[energy];
 if(kind!=='seche-serviettes'||!profile)return [{key:'',label:'',groups:candidates}];
 const seen=new Set(),sections=profile.map(([key,ranges])=>{
  const gs=ranges.flatMap(range=>candidates.filter(g=>{
   if(catalogKey(g.name)!==range)return false;
   if(['central','now'].includes(key)||key==='horizontal'&&range==='step'||key==='collection'&&range==='step'&&energy==='eau-chaude')
    return !!g.sections?.[energy]?.includes(key);
   return true;
  }));
  gs.forEach(g=>seen.add(g.name));
  return {key,label:labels[key],groups:gs};
 }).filter(x=>x.groups.length);
 const remaining=candidates.filter(g=>!seen.has(g.name));
 if(remaining.length)sections.push({key:'other',label:labels.other,groups:remaining});
 return sections;
}
function availableFinishes(rows){
 const m=new Map();for(const r of rows)if(r.finish?.code&&r.finish?.label)m.set(r.finish.code,r.finish);
 return [...m.values()].sort((a,b)=>a.label.localeCompare(b.label,'fr'));
}
function documentLinks(row){
 const links=[];
 for(const [key,label] of [['technicalSheet','Fiche technique'],['installation','Notice de pose']]){
  const url=official(row?.[key]);
  const u=url&&new URL(url);
  const direct=u&&/^\/(?:resources\/|cache\/images\/).+\.pdf$/i.test(u.pathname);
  const officialDownload=key==='installation'&&u&&/^\/fr\/assistance\/documento\/48\/[1-9]\d{0,7}\/download$/.test(u.pathname);
  if(u&&!u.search&&!u.hash&&(direct||officialDownload)&&!links.some(entry=>entry.url===url))links.push({url,label});
 }
 return links;
}
const modeOrder=['electrique','eau-chaude','mixte','ventile'];
const dimKey=r=>r.heightMm&&r.widthMm?r.heightMm+'x'+r.widthMm:'non-documentee';
const mm=new Intl.NumberFormat('fr-FR',{useGrouping:false,maximumFractionDigits:20});
const dimensionLabel=r=>dimKey(r)==='non-documentee'?'Dimensions non documentées':mm.format(r.heightMm)+' × '+mm.format(r.widthMm)+' mm (H × l)';
const powerKey=r=>r.powerW?r.powerW+'|'+(r.powerBasis||''):'non-documentee';
const powerLabel=r=>r.powerW?r.powerW+' W'+(r.powerBasis&&r.powerBasis!=='W'?' · '+r.powerBasis.replace(/^DT/,'ΔT ')+' °C':''):'Puissance non documentée';
function choices(rows,key,label,sort){
 const map=new Map();for(const r of rows)map.set(key(r),r);
 return [...map.values()].sort(sort).map(r=>[key(r),label(r)]);
}
function open({groups,loadRows,swatches={},onAdd}){
 const el=(tag,txt='',cls='')=>{const n=document.createElement(tag);if(txt)n.textContent=txt;if(cls)n.className=cls;return n;};
 const d=el('dialog','','irsap-dialog'),h=el('h2','IRSAP'),close=el('button','Fermer');d.id='irsap-configurator';h.id='irsap-heading';d.setAttribute('aria-labelledby',h.id);
 close.type='button';close.onclick=()=>d.close();
 const nav=el('nav'),status=el('p');status.setAttribute('role','status');const main=el('section');d.append(h,close,nav,status,main);
 let kind='seche-serviettes',energy='',section='',selected=null,size='',power='',finish='',reference='',configuration='',request=0;
 const reset=()=>{size='';power='';finish='';reference='';configuration='';};
 const rowCache=new Map(), selections=new Map(), savedOptions=new Map();
 const groupKey=()=>JSON.stringify([kind,energy,section,selected?.name]);
 function readRows(group){
  const key=group.kind+'|'+group.name;
  if(!rowCache.has(key))rowCache.set(key,Promise.resolve().then(()=>loadRows(group)).catch(e=>{rowCache.delete(key);throw e;}));
  return rowCache.get(key);
 }
 const options=(label,items,chosen,onchange)=>{const s=el('select');s.setAttribute('aria-label',label);
  for(const [id,n] of items){const o=el('option',n);o.value=id;s.append(o);}s.value=chosen;s.onchange=()=>onchange(s.value);const field=el('label','','irsap-field');field.append(el('span',label),s);return field;};
 const photo=(host,g)=>{const url=official(g.cover?.byEnergy?.[energy]?.image||g.cover?.image,'image');if(!url){host.append(el('span','Visuel fabricant à vérifier'));return;}
  const img=el('img');img.src=url;img.alt='';img.title='Photo fabricant de la gamme · finition illustrative';img.loading='lazy';img.addEventListener('error',()=>img.replaceWith(el('span','Visuel fabricant à vérifier')),{once:true});host.append(img);};
 const link=(url,caption)=>{const l=el('a',caption);l.href=official(url);l.target='_blank';l.rel='noopener';return l;};
 const pills={};for(const [id,label] of Object.entries(families)){const b=el('button',label);b.type='button';b.onclick=()=>{kind=id;energy='';section='';selected=null;reset();render();};nav.append(b);pills[id]=b;}
 async function render(){
  const mine=++request;main.replaceChildren();status.textContent='';
  for(const [id,p] of Object.entries(pills))p.setAttribute('aria-pressed',String(kind===id));
  if(!selected){
   const modes=el('div','','irsap-mode-grid');modes.setAttribute('role','group');modes.setAttribute('aria-label','Mode de chauffage');
   const iconPaths={
    'eau-chaude':'M12 2.5C9.4 6.1 5 10 5 14a7 7 0 0 0 14 0c0-4-4.4-7.9-7-11.5Z',
    electrique:'M13.5 2 5 13h6l-.5 9L19 10h-6l.5-8Z',
    mixte:'M8 3C6 6 3.5 9 3.5 12a4.5 4.5 0 0 0 9 0C12.5 9 10 6 8 3ZM18 4l-3.5 8H19l-2 8 5-10h-4l1-6',
    ventile:'M12 12a1.2 1.2 0 1 0 0 .1M12 9c-5-7 6-7 3 0l-2 2m2 2c8-1 3 8-2 4l-1-3m-2 0c-3 7-9-1-3-3l3 1'
   };
   for(const mode of modeOrder.filter(m=>browseGroups(groups,kind,m).length)){
    const btn=el('button','','irsap-mode-card');btn.type='button';btn.dataset.mode=mode;btn.setAttribute('aria-pressed',String(energy===mode));
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    const stroke=document.createElementNS('http://www.w3.org/2000/svg','path');stroke.setAttribute('d',iconPaths[mode]);svg.append(stroke);
    btn.append(svg,el('span',mode==='ventile'?'Ventilé · gamme dédiée':energies[mode]));
    btn.onclick=()=>{energy=mode;section='';reset();render();main.querySelector('.irsap-mode-card[aria-pressed=true]')?.focus();};modes.append(btn);
   }
   main.append(modes);
   main.append(link(sources[kind],'Voir la gamme officielle'));
   if(!energy){status.textContent='Choisissez d’abord le mode de chauffage.';return;}
   const back=el('button','← Retour aux modes de chauffage','studio-conf-back');back.type='button';back.onclick=()=>{energy='';section='';reset();render();main.querySelector('.irsap-mode-card')?.focus();};main.prepend(back);
   for(const lane of browseSections(groups,kind,energy)){
    const row=el('section','','irsap-range-section');
    if(lane.label)row.append(el('h3',lane.label));
    const grid=el('div','','irsap-gallery');grid.dataset.lane=lane.key;
    for(const g of lane.groups){
     const b=el('button','','irsap-card');b.type='button';
     if(lane.key==='horizontal'&&catalogKey(g.name)==='step')b.append(el('span','Photo horizontale à vérifier'));
     else photo(b,g);
     b.append(el('strong',g.name));
     b.onclick=()=>{
      section=lane.key;selected=g;reset();
      const last=selections.get(groupKey());
      if(last)({size,power,finish,reference,configuration}=last);
      render();
     };grid.append(b);
    }
    row.append(grid);main.append(row);
   }
   return;
  }
  const b=el('button','← Retour aux collections','studio-conf-back');b.type='button';b.onclick=()=>{const title=selected.name;selections.set(groupKey(),{size,power,finish,reference,configuration});selected=null;reset();render();[...main.querySelectorAll('.irsap-card')].find(card=>card.parentElement?.dataset.lane===section&&card.querySelector('strong')?.textContent===title)?.focus();}; main.append(b,el('h3',selected.name));
  status.textContent='Chargement des références…';
  let rows;try{rows=await readRows(selected);}catch{if(mine===request)status.textContent='Références non disponibles.';return;}
  if(mine!==request||!d.isConnected)return;
  let scoped=variants(rows,kind,selected.name,energy,'').filter(r=>sectionMatches(r,section));
  if(!scoped.length){status.textContent='Aucune référence pour ce mode de chauffage.';return;}
  const controls=el('div','','irsap-controls');main.append(controls);
  const placeholder=[['','Choisir…']];
  const tracked=scoped.map(r=>configurationOption(r,section));
  const named=tracked.filter(Boolean),variations=[...new Set(named.map(x=>x.value))];
  const separate= named.length===tracked.length&&variations.length>1&&named.every(x=>x.label===named[0].label);
  if(!size||!power){
   const models=new Map();
   for(const r of scoped){
    const option=separate?configurationOption(r,section):null;
    if(configuration&&option?.value!==configuration)continue;
    const key=JSON.stringify([option?.value||'',dimKey(r),powerKey(r)]);
    const old=models.get(key);
    if(!old||(!official(old.r.photo,'image')&&official(r.photo,'image')))models.set(key,{r,option});
   }
   const gallery=el('section','','irsap-format-gallery');
   gallery.setAttribute('aria-label','Formats et puissances disponibles');
   gallery.append(el('h4','Formats et puissances disponibles'));
   const grid=el('div','','irsap-format-grid');
   const sorted=[...models.values()].sort((a,b)=>(a.r.heightMm||Infinity)-(b.r.heightMm||Infinity)||(a.r.widthMm||Infinity)-(b.r.widthMm||Infinity)||(a.r.powerW||Infinity)-(b.r.powerW||Infinity));
   for(const {r,option} of sorted){
    const card=el('button','','irsap-format-card');card.type='button';
    const u=official(r.photo,'image');
    const empty=()=>el('span','Photo indisponible','irsap-format-no-photo');
    if(u){
     const im=el('img');im.src=u;im.alt='';im.loading='lazy';
     im.addEventListener('error',()=>im.replaceWith(empty()),{once:true});card.append(im);
    }else if(section!=='horizontal'&&official(selected.cover?.byEnergy?.[energy]?.image||selected.cover?.image,'image'))photo(card,selected);
    else card.append(empty());
    card.append(el('strong',selected.name),el('span',r.designation),el('span',dimensionLabel(r)),el('strong',powerLabel(r)));
    if(option)card.append(el('span',option.label+' : '+option.value));
    if(u||card.querySelector('img'))card.append(el('small','Photo de gamme ou de finition indicative'));
    card.onclick=async()=>{if(option)configuration=option.value;size=dimKey(r);power=powerKey(r);finish='';reference='';await render();main.querySelector('select[aria-label="Finition"]')?.focus();};
    grid.append(card);
   }
   gallery.append(grid);main.append(gallery);
  }
  if(separate){
   controls.append(options(named[0].label,placeholder.concat(variations.map(x=>[x,x])),configuration,v=>{configuration=v;size='';power='';finish='';reference='';render();}));
   if(!configuration){status.textContent='Choisissez '+(named[0].label==='Collecteur'?'le côté du collecteur.':'le raccordement.');return;}
   scoped=scoped.filter(r=>configurationOption(r,section)?.value===configuration);
  }
  controls.append(options('Dimensions',placeholder.concat(choices(scoped,dimKey,dimensionLabel,(a,b)=>(a.heightMm||Infinity)-(b.heightMm||Infinity)||(a.widthMm||Infinity)-(b.widthMm||Infinity))),size,v=>{size=v;power='';finish='';reference='';render();}));
  if(!size){status.textContent='Choisissez les dimensions.';return;}
  const sized=scoped.filter(r=>dimKey(r)===size);
  if(size==='non-documentee')main.append(el('p','Les cotes de ces références ne figurent pas dans le fichier fabricant. Vérifiez le plan avant de commander.'));
  controls.append(options('Puissance',placeholder.concat(choices(sized,powerKey,powerLabel,(a,b)=>(a.powerW||Infinity)-(b.powerW||Infinity)||String(a.powerBasis).localeCompare(String(b.powerBasis)))),power,v=>{power=v;finish='';reference='';render();}));
  if(!power){status.textContent='Choisissez la puissance pour afficher les finitions disponibles.';return;}
  const rated=sized.filter(r=>powerKey(r)===power),tints=el('div','','irsap-finishes');
  controls.append(options('Finition',placeholder.concat(availableFinishes(rated).map(sw=>[sw.code,sw.label+' · '+sw.code])),finish,v=>{finish=v;reference='';render();}));
  for(const sw of availableFinishes(rated)){
   const a=el('button','','irsap-swatch');a.type='button';a.setAttribute('aria-label',sw.label+' '+sw.code);a.setAttribute('aria-pressed',String(finish===sw.code));
   const sample=swatches[sw.code],u=official(sample?.image,'image');
   if(u){const im=el('img');im.src=u;im.alt='';a.append(im);}
   else if(sample?.scope==='digital-manufacturer-sample'&&official(sample.source)&&/^#[0-9a-f]{6}$/i.test(sample.hex)){
    const chip=el('span','','irsap-color-chip');chip.style.backgroundColor=sample.hex;chip.setAttribute('aria-hidden','true');a.append(chip);
   }
   a.append(el('span',sw.label));a.onclick=()=>{finish=sw.code;reference='';render();};tints.append(a);
  }
  main.append(tints);
  if(!finish){status.textContent='Choisissez une finition.';return;}
  const exact=rated.filter(r=>r.finish?.code===finish).sort((a,b)=>a.reference.localeCompare(b.reference));
  if(exact.length>1)controls.append(options('Référence fabricant',placeholder.concat(exact.map(r=>[r.reference,r.reference+' · '+r.designation])),reference,v=>{reference=v;render();}));
  const r=exact.length===1?exact[0]:exact.find(r=>r.reference===reference);
  if(!r){status.textContent='Plusieurs références ont les mêmes caractéristiques. Choisissez le code fabricant exact.';return;}
  status.textContent='Référence sélectionnée : '+r.reference;
  const detail=el('section','','irsap-details');detail.append(el('h3',r.designation),el('p',[r.reference,dimensionLabel(r),powerLabel(r)].join(' · ')));
  const url=official(r.photo,'image');
  if(url){const img=el('img');img.className='irsap-result-image';img.src=url;img.alt=r.photoMatch==='exact-reference-and-finish'?'Photo de la référence et de la finition':'Photo de modèle, finition illustrative';img.loading='lazy';detail.append(img);}
  const documents=documentLinks(r);
  for(const {url,label} of documents){
   const caption=label==='Fiche technique'&&r.technicalSheetScope==='family-orientation'?'Fiche technique de gamme (orientation)':label==='Fiche technique'&&r.technicalSheetScope==='variant-table'?'Fiche technique (tableau des variantes)':label==='Fiche technique'&&r.technicalSheetScope==='family-table'?'Fiche technique de gamme (tableau)':label;
   detail.append(link(url,caption));
  }
  if(!documents.some(entry=>entry.label==='Fiche technique'))detail.append(el('small','Fiche technique de cette référence à vérifier'));
  if(r.status==='price-verified'&&Number.isFinite(r.saleHT)&&r.saleHT>0){
   const euro=n=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(n);
   detail.append(el('strong',euro(r.saleHT)+' HT'+(r.ecoHT>0?' · éco-contribution '+euro(r.ecoHT)+' HT à part':'')));
   if(typeof onAdd==='function'){
    const add=el('button','Ajouter '+r.reference+' au devis');add.type='button';
    const picked=new Map(),ecoLabel=el('p');
    const optionKey=JSON.stringify([groupKey(),r.reference]),saved=savedOptions.get(optionKey)||[];
    let bundleParts=[];
    const totalCents=(parts,key)=>parts.reduce((sum,v)=>sum+Math.round((v[key]||0)*100),0);
    function updateTotal(){
     const chosen=[...picked.values(),...bundleParts],all=[r,...chosen],eco=totalCents(all,'ecoHT');
     savedOptions.set(optionKey,chosen.map(v=>v.reference));
     ecoLabel.textContent=chosen.length?'Total configuration : '+euro(totalCents(all,'saleHT')/100)+' HT'+(eco?' · éco-contribution '+euro(eco/100)+' HT à part':''):'';
     add.textContent=bundleParts.length?'Ajouter le sèche-serviettes et le kit mixte au devis':picked.size?'Ajouter le sèche-serviettes et les accessoires au devis':'Ajouter '+r.reference+' au devis';
    }ecoLabel.setAttribute('aria-live','polite');
    const choicesByFamily=new Map();
    for(const o of (r.availableAccessories||[]))if(o.status==='price-verified'&&o.saleHT>0){
     if(!choicesByFamily.has(o.optionType))choicesByFamily.set(o.optionType,[]);
     choicesByFamily.get(o.optionType).push(o);
    }
    const accessoryNames={'robinetterie':'Robinet et coude équerre','cache-tubes':'Cache-tubes','telecommande-ir':'Télécommande IR'};
    for(const [key,vals] of choicesByFamily){
     const last=vals.find(v=>saved.includes(v.reference));
     if(last)picked.set(key,last);
     detail.append(options(accessoryNames[key]||'Accessoire',[['','Sans accessoire'],...vals.map(v=>[v.reference,(v.finish||v.designation)+' · '+euro(v.saleHT)+' HT'+(v.ecoHT?' + '+euro(v.ecoHT)+' éco':'')])],last?.reference||'',selectedRef=>{
      if(selectedRef)picked.set(key,vals.find(v=>v.reference===selectedRef));else picked.delete(key);
      updateTotal();
     }));
    }
    const bundleChoices=(r.availableAccessoryBundles||[]).filter(b=>b.parts?.length===2&&b.parts.every(part=>part.status==='price-verified'&&part.saleHT>0));
    if(bundleChoices.length){
     const last=bundleChoices.find(b=>b.parts.every(part=>saved.includes(part.reference)));
     if(last)bundleParts=last.parts;
     detail.append(options('Passer en mixte',[['','Non, rester en hydraulique'],...bundleChoices.map(b=>[b.id,b.finish+' · '+b.watts+' W · kit + résistance '+euro(totalCents(b.parts,'saleHT')/100)+' HT'])],last?.id||'',id=>{
      bundleParts=bundleChoices.find(b=>b.id===id)?.parts||[];
      updateTotal();
     }));
    }
    if(choicesByFamily.size||bundleChoices.length)detail.append(ecoLabel);
    updateTotal();
    add.onclick=async()=>{add.disabled=true;try{if(!await onAdd({...r,accessoryRefs:[...picked.values(),...bundleParts].map(v=>v.reference)}))throw Error('Article non ajouté.');d.close();}
     catch(e){status.textContent=e?.message||'Article non ajouté.';add.disabled=false;}};detail.append(add);
   }
  }else if(r.status)detail.append(el('small','Tarif / disponibilité à confirmer'));
  main.append(detail);

 }
 d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();render();return d;
}
return {open,browseGroups,browseSections,sectionEvidence,sectionMatches,nowVerified,configurationOption,variants,availableFinishes,documentLinks,official,dimKey,powerKey,powerLabel};
});
