(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.HydroIrsap=api;})(typeof window==='undefined'?null:window,function(){
'use strict';
const families={'radiateurs':'Radiateurs','seche-serviettes':'Sèche-serviettes'};
const sources={
 'radiateurs':'https://www.irsap.com/fr/heat/radiateurs-et-chauffage-design/gamme-produits/radiateurs-de-decoration',
 'seche-serviettes':'https://www.irsap.com/fr/heat/radiateurs-et-chauffage-design/gamme-produits/radiateurs-de-salle-de-bains'
};
const energies={'eau-chaude':'Eau chaude','electrique':'Électrique','mixte':'Mixte','ventile':'Ventilé'};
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
function open({groups,loadRows,swatches={},onAdd}){
 const el=(tag,txt='',cls='')=>{const n=document.createElement(tag);if(txt)n.textContent=txt;if(cls)n.className=cls;return n;};
 const d=el('dialog','','irsap-dialog'),h=el('h2','IRSAP'),close=el('button','Fermer');d.id='irsap-configurator';h.id='irsap-heading';d.setAttribute('aria-labelledby',h.id);
 close.type='button';close.onclick=()=>d.close();
 const nav=el('nav'),status=el('p');status.setAttribute('role','status');const main=el('section');d.append(h,close,nav,status,main);
 let kind='seche-serviettes',energy='',selected=null,finish='',query='',request=0;
 const options=(label,items,chosen,onchange)=>{const s=el('select');s.setAttribute('aria-label',label);
  for(const [id,n] of items){const o=el('option',n);o.value=id;s.append(o);}s.value=chosen;s.onchange=()=>onchange(s.value);return s;};
 const photo=(host,g)=>{const url=official(g.cover?.image,'image');if(!url){host.append(el('span','Visuel fabricant à vérifier'));return;}
  const img=el('img');img.src=url;img.alt=g.name;img.loading='lazy';img.addEventListener('error',()=>img.replaceWith(el('span','Visuel fabricant à vérifier')),{once:true});host.append(img);};
 const link=(url,caption)=>{const l=el('a',caption);l.href=official(url);l.target='_blank';l.rel='noopener';return l;};
 const pills={};for(const [id,label] of Object.entries(families)){const b=el('button',label);b.type='button';b.onclick=()=>{kind=id;energy='';selected=null;finish='';query='';render();};nav.append(b);pills[id]=b;}
 async function render(){
  const mine=++request;main.replaceChildren();status.textContent='';
  for(const [id,p] of Object.entries(pills))p.setAttribute('aria-pressed',String(kind===id));
  if(!selected){
   main.append(options('Mode de chauffage',[['','Tous les modes'],...Object.entries(energies)],energy,v=>{energy=v;render();}));
   main.append(link(sources[kind],'Voir la gamme officielle'));
   const grid=el('div','','irsap-gallery');
   for(const g of browseGroups(groups,kind,energy)){const b=el('button','','irsap-card');b.type='button';photo(b,g);b.append(el('strong',g.name));b.onclick=()=>{selected=g;finish='';render();};grid.append(b);}
   main.append(grid);return;
  }
  const b=el('button','Retour aux collections');b.type='button';b.onclick=()=>{selected=null;finish='';query='';render();}; main.append(b,el('h3',selected.name));
  status.textContent='Chargement des références…';
  let rows;try{rows=await loadRows(selected);}catch{if(mine===request)status.textContent='Références non disponibles.';return;}
  if(mine!==request||!d.isConnected)return;
  const scoped=variants(rows,kind,selected.name,energy,''),tints=el('div','','irsap-finishes');
  for(const sw of availableFinishes(scoped)){
   const a=el('button','','irsap-swatch');a.type='button';a.setAttribute('aria-label',sw.label+' '+sw.code);a.setAttribute('aria-pressed',String(finish===sw.code));
   const sample=swatches[sw.code];
   const u=official(sample?.image,'image');
   if(u){const im=el('img');im.src=u;im.alt='';a.append(im);}
   else if(sample?.scope==='digital-manufacturer-sample'&&official(sample.source)&&/^#[0-9a-f]{6}$/i.test(sample.hex)){
    const chip=el('span','','irsap-color-chip');chip.style.backgroundColor=sample.hex;chip.setAttribute('aria-hidden','true');a.append(chip);
   }
   a.append(el('span',sw.code),el('span',sw.label));a.onclick=()=>{finish=finish===sw.code?'':sw.code;render();};tints.append(a);
  }
  const rated=variants(rows,kind,selected.name,energy,finish),list=el('ul');
  const search=el('input');search.type='search';search.placeholder='Référence, désignation ou puissance';search.setAttribute('aria-label','Rechercher une référence dans la gamme');search.value=query;
  const euro=n=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(n);
  function showRows(){
   const key=norm(query).trim();list.replaceChildren();
   const filtered=rated.filter(r=>!key||norm([r.reference,r.designation,r.powerW||r.power].join(' ')).includes(key));
   for(const r of filtered.slice(0,40)){
    const row=el('li',[r.reference,r.designation,energies[r.energy],r.powerW||r.power?(''+(r.powerW||r.power)+' W'+(r.powerBasis?' · '+r.powerBasis:'')):''].filter(Boolean).join(' · '));
    if(r.photo){const img=el('img');img.className='irsap-result-image';img.src=official(r.photo,'image');img.alt=r.photoMatch==='exact-reference-and-finish'?'Photo de la référence et de la finition':'Photo de modèle, finition illustrative';img.loading='lazy';row.append(img);}
    const documents=documentLinks(r);
    for(const {url,label} of documents){
     const caption=label==='Fiche technique'&&r.technicalSheetScope==='family-orientation'?'Fiche technique de gamme (orientation)':label==='Fiche technique'&&r.technicalSheetScope==='variant-table'?'Fiche technique (tableau des variantes)':label==='Fiche technique'&&r.technicalSheetScope==='family-table'?'Fiche technique de gamme (tableau)':label;
     row.append(link(url,caption));
    }
    if(!documents.some(entry=>entry.label==='Fiche technique'))row.append(el('small','Fiche technique de cette référence à vérifier'));
    if(r.status==='price-verified'&&Number.isFinite(r.saleHT)&&r.saleHT>0){
     row.append(el('strong',euro(r.saleHT)+' HT'+(r.ecoHT>0?' · éco-contribution '+euro(r.ecoHT)+' HT à part':'')));
     if(typeof onAdd==='function'){
      const add=el('button','Ajouter '+r.reference+' au devis');add.type='button';
      add.onclick=async()=>{add.disabled=true;try{if(!await onAdd(r))throw Error('Article non ajouté.');d.close();}
       catch(e){status.textContent=e?.message||'Article non ajouté.';add.disabled=false;}};row.append(add);
     }
    }else if(r.status)row.append(el('small','Tarif / disponibilité à confirmer'));
    list.append(row);
   }
   status.textContent=filtered.length+' références correspondantes'+(filtered.length>40?' · aperçu des 40 premières':'')+(typeof onAdd==='function'?'.':' · devis non activé.');
  }
  search.oninput=()=>{query=search.value;showRows();};
  main.append(el('small','Pastilles numériques du fabricant à titre indicatif.'),tints,search,list);showRows();

 }
 d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();render();return d;
}
return {open,browseGroups,variants,availableFinishes,documentLinks,official};
});
