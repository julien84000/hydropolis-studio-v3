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
 let kind='seche-serviettes',energy='',selected=null,size='',power='',finish='',reference='',request=0;
 const reset=()=>{size='';power='';finish='';reference='';};
 const rowCache=new Map();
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
 const pills={};for(const [id,label] of Object.entries(families)){const b=el('button',label);b.type='button';b.onclick=()=>{kind=id;energy='';selected=null;reset();render();};nav.append(b);pills[id]=b;}
 async function render(){
  const mine=++request;main.replaceChildren();status.textContent='';
  for(const [id,p] of Object.entries(pills))p.setAttribute('aria-pressed',String(kind===id));
  if(!selected){
   main.append(options('Mode de chauffage',[['','Choisir…'],...modeOrder.filter(mode=>browseGroups(groups,kind,mode).length).map(mode=>[mode,mode==='ventile'?'Ventilé · gamme dédiée':energies[mode]])],energy,v=>{energy=v;reset();render();}));
   main.append(link(sources[kind],'Voir la gamme officielle'));
   if(!energy){status.textContent='Choisissez d’abord le mode de chauffage.';return;}
   const grid=el('div','','irsap-gallery');
   for(const g of browseGroups(groups,kind,energy)){const b=el('button','','irsap-card');b.type='button';photo(b,g);b.append(el('strong',g.name));b.onclick=()=>{selected=g;reset();render();};grid.append(b);}
   main.append(grid);return;
  }
  const b=el('button','Retour aux collections');b.type='button';b.onclick=()=>{selected=null;reset();render();}; main.append(b,el('h3',selected.name));
  status.textContent='Chargement des références…';
  let rows;try{rows=await readRows(selected);}catch{if(mine===request)status.textContent='Références non disponibles.';return;}
  if(mine!==request||!d.isConnected)return;
  const scoped=variants(rows,kind,selected.name,energy,'');
  if(!scoped.length){status.textContent='Aucune référence pour ce mode de chauffage.';return;}
  const controls=el('div','','irsap-controls');main.append(controls);
  const placeholder=[['','Choisir…']];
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
    add.onclick=async()=>{add.disabled=true;try{if(!await onAdd(r))throw Error('Article non ajouté.');d.close();}
     catch(e){status.textContent=e?.message||'Article non ajouté.';add.disabled=false;}};detail.append(add);
   }
  }else if(r.status)detail.append(el('small','Tarif / disponibilité à confirmer'));
  main.append(detail);

 }
 d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();render();return d;
}
return {open,browseGroups,variants,availableFinishes,documentLinks,official,dimKey,powerKey,powerLabel};
});
