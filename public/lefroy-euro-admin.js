/* Administrative workflow for uncompressed Lefroy Europe dossiers. */
(function(root){
'use strict';
const BASE='/api/lefroy-specs',MAXPDF=10*1024*1024,MAXJSON=1024*1024,SHA=/^[a-f0-9]{64}$/,REF=/^[A-Z0-9]{3,48}$/,ORDER=/^[A-Z0-9][A-Z0-9 ._-]{1,63}$/;
const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
const pathOk=x=>typeof x==='string'&&x.length<=360&&!/[\\\\\x00-\x1f]/.test(x)&&x.split('/').every(s=>s&&s!=='.'&&s!=='..');
const digest=async(u,subtle)=>[...new Uint8Array(await subtle.digest('SHA-256',u))].map(x=>x.toString(16).padStart(2,'0')).join('');
function manifest(input){
 const source=input?.references,order=input?.orderReferences??{},files=input?.files;
 if(![source,order,files].every(object))throw Error('Inventaire illisible.');
 const refs=Object.create(null),orders=Object.create(null),paths=new Map(), hashes=new Set();
 const keys=Object.keys(source).sort();
 if(!keys.length||keys.length>6000)throw Error('Nombre de références invalide.');
 for(const ref of keys){
  const hs=source[ref];
  if(!REF.test(ref)||!Array.isArray(hs)||!hs.length||hs.length>4||new Set(hs).size!==hs.length||!hs.every(h=>typeof h==='string'&&SHA.test(h)))throw Error('Référence ou empreinte invalide.');
  refs[ref]=hs;hs.forEach(h=>hashes.add(h));
 }
 if(hashes.size>500||Object.keys(files).length!==hashes.size)throw Error('Inventaire et liste des PDF incohérents.');
 for(const h of hashes){const p=Object.hasOwn(files,h)?files[h]:null;if(!pathOk(p)||!p.toLowerCase().endsWith('.pdf')||[...paths.values()].includes(p))throw Error('Chemin de PDF non valide ou en double.');paths.set(h,p);}
 for(const k of Object.keys(order).sort()){const v=order[k];if(!Object.hasOwn(refs,k)||typeof v!=='string'||v.trim()!==v||!ORDER.test(v)||!REF.test(v.replace(/[ ._-]/g,'')))throw Error('Référence de commande invalide.');orders[k]=v;}
 return {references:refs,orderReferences:orders,paths};
}
async function verify(list,subtle){
 const files=new Map();
 if(!subtle)throw Error('La validation requiert cet accès sécurisé HTTPS.');
 if(!list.length||list.length>501)throw Error('Sélectionnez le dossier préparé : un inventaire et ses PDF.');
 for(const f of list){
  const raw=f.webkitRelativePath||f.name;
  const p=f.webkitRelativePath?raw.split('/').slice(1).join('/'):raw;
  if(!pathOk(p)||files.has(p))throw Error('Nom de fichier non valide ou en double.');
  files.set(p,f);
 }
 const mf=[...files].filter(([p])=>!p.includes('/')&&p.toLowerCase().endsWith('.json'));
 if(mf.length!==1||mf[0][1].size>MAXJSON)throw Error('Il faut exactement un inventaire JSON à la racine du dossier.');
 const m=manifest(JSON.parse(await mf[0][1].text()));
 if(files.size!==m.paths.size+1)throw Error('Fichiers en trop ou manquants dans le dossier sélectionné.');
 const pdfs=new Map();
 for(const [hash,p] of m.paths){
  const f=files.get(p);
  if(!f||f.size<13||f.size>MAXPDF)throw Error('PDF absent ou taille invalide : '+p);
  const b=new Uint8Array(await f.arrayBuffer());
  if(String.fromCharCode(...b.subarray(0,5))!=='%PDF-'||!new TextDecoder().decode(b.subarray(-8192)).includes('%%EOF')||await digest(b,subtle)!==hash)throw Error('PDF altéré ou empreinte différente : '+p);
  pdfs.set(hash,f);
 }
 return {...m,pdfs};
}
function compare(before,after){
 const old=before.references||{},neo=after.references||{},oldOrder=before.orderReferences||{},newOrder=after.orderReferences||{};
 const added=[],removed=[],changed=[];
 for(const ref of Object.keys(neo)){if(!Object.hasOwn(old,ref))added.push(ref);else if(JSON.stringify(old[ref])!==JSON.stringify(neo[ref])||(oldOrder[ref]||'')!==(newOrder[ref]||''))changed.push(ref);}
 for(const ref of Object.keys(old))if(!Object.hasOwn(neo,ref))removed.push(ref);
 return {added,removed,changed};
}
function open(request,validSession){
 if(!validSession()||root.document.getElementById('lefroyEuroAdmin'))return;
 const d=root.document.createElement('dialog');d.className='irsap-dialog';d.id='lefroyEuroAdmin';d.setAttribute('aria-label','Importer les fiches Europe Lefroy Brooks');
 const el=(tag,t='')=>{const e=root.document.createElement(tag);e.textContent=t;return e;};
 const title=el('h2','Fiches Europe Lefroy Brooks'),hint=el('p','Sélectionnez le dossier préparé, non compressé. Vérifier ne transmet aucun PDF. Seule l’activation rend les fiches disponibles.');
 const input=el('input');input.type='file';input.setAttribute('webkitdirectory','');input.setAttribute('directory','');input.multiple=true;input.setAttribute('aria-label','Dossier Lefroy Brooks à importer');
 const flat=el('input');flat.type='file';flat.multiple=true;flat.accept='.pdf,.json';flat.setAttribute('aria-label','Inventaire et PDF Lefroy Brooks à importer');
 const check=el('button','Vérifier le dossier'),stage=el('button','Transférer sans activer'),activate=el('button','Activer les fiches'),restore=el('button','Rétablir l’inventaire précédent'),close=el('button','Fermer');
 for(const b of [check,stage,activate,restore,close]){b.type='button';b.className=b===activate?'btn primary':'btn ghost';}
 const info=el('div');info.setAttribute('aria-label','Aperçu de l’inventaire');const status=el('p');status.setAttribute('role','status');
 let state=null,selection=null,staged=false,busy=false;
 const alive=()=>d.isConnected&&validSession();
 function update(){input.disabled=flat.disabled=close.disabled=busy;check.disabled=busy||!(input.files.length||flat.files.length);stage.disabled=busy||!selection||staged;activate.disabled=busy||!selection||!staged;restore.disabled=busy||!state?.canRestore;}
 function list(label,items){const out=el('details');out.append(el('summary',label));const ul=el('ul');for(const str of items)ul.append(el('li',str));out.append(ul);return out;}
 async function task(fn){if(busy||!alive())return;busy=true;update();try{await fn();}catch(e){if(alive())status.textContent=e.message||'Action non confirmée.';}finally{busy=false;if(alive())update();}}
 const get=()=>request(BASE+'/admin');
 const same=async()=>{const active=await get();if(!alive())throw Error('Session expirée.');if(active.revision!==state.revision){selection=null;staged=false;state=active;info.replaceChildren();throw Error('L’inventaire actif a changé. Vérifiez de nouveau le dossier.');}};
 const selected=()=>{selection=null;staged=false;info.replaceChildren();status.textContent='';update();};
 input.onchange=()=>{flat.value='';selected();};flat.onchange=()=>{input.value='';selected();};
 check.onclick=()=>task(async()=>{
  selection=null;staged=false;info.replaceChildren();
  status.textContent='Vérification locale des PDF et références…';
  const possible=await verify([...(flat.files.length?flat.files:input.files)],root.crypto?.subtle);
  if(!alive())return;const active=await get();if(!alive())return;
  selection=possible;state=active;
  const c=compare(active,possible),nr=Object.keys(possible.references).length,os=new Set(Object.values(possible.orderReferences)).size;
  info.append(el('p',possible.pdfs.size+' PDF vérifiés · '+nr+' références · '+os+' références de commande Europe distinctes.'),
    list('Chemins des PDF vérifiés',[...possible.paths.values()]),
    list('Références contrôlées',Object.entries(possible.references).map(([r,hs])=>r+(possible.orderReferences[r]?' → '+possible.orderReferences[r]:'')+' : '+hs.map(h=>possible.paths.get(h)).join(' ; '))),
    list('Écarts avec l’actif : '+c.added.length+' ajouts, '+c.changed.length+' remplacements, '+c.removed.length+' retraits',
         [...c.added.map(k=>'+ '+k),...c.changed.map(k=>'Remplacé : '+k),...c.removed.map(k=>'Retiré : '+k)]));
  status.textContent='Vérifié. Les fichiers n’ont pas été transmis.';
 });
 stage.onclick=()=>task(async()=>{
  if(!selection||staged)return;await same();
  let i=0;for(const [hash,file] of selection.pdfs){
   if(!alive())return;
   status.textContent='Transfert privé : '+i+' / '+selection.pdfs.size+' PDF.';
   const response=await request(BASE+'/staging/'+hash,{method:'PUT',headers:{'Content-Type':'application/pdf'},body:file});
   if(response.sha!==hash)throw Error('Transfert non confirmé. Aucun PDF n’est activé.');
   i++;
  }
  if(!alive())return;await same();staged=true;status.textContent='Transfert vérifié. Aucun changement actif avant le clic « Activer les fiches ».';
 });
 activate.onclick=()=>task(async()=>{
  if(!selection||!staged)return;await same();
  const r=await request(BASE+'/manifest',{method:'PUT',body:JSON.stringify({expectedRevision:state.revision,references:selection.references,orderReferences:selection.orderReferences})});
  if(!alive())return;
  if(!SHA.test(r.revision||'')||r.pdfs!==selection.pdfs.size||r.references!==Object.keys(selection.references).length)throw Error('Activation non confirmée. Vérifiez l’inventaire actif avant toute autre action.');
  selection=null;staged=false;state=await get();if(!alive())return;void root.HydroLefroyEuroSpecs?.load({fresh:true});info.replaceChildren();input.value=flat.value='';status.textContent=r.pdfs+' fiches actives · '+r.references+' références. Rouvrez le configurateur Lefroy Brooks pour les afficher.';
 });
 restore.onclick=()=>task(async()=>{
  if(!state?.canRestore||!root.confirm('Rétablir l’inventaire précédent ? Les références du dernier import ne seront plus actives.'))return;
  const expect=state.revision;
  await request(BASE+'/restore',{method:'PUT',body:JSON.stringify({expectedRevision:expect})});
  if(!alive())return;
  state=await get();if(!alive())return;void root.HydroLefroyEuroSpecs?.load({fresh:true});selection=null;staged=false;info.replaceChildren();input.value=flat.value='';status.textContent=Object.keys(state.references||{}).length?'Inventaire précédent rétabli.':'État initial rétabli : aucune fiche Europe active.';
 });
 close.onclick=()=>d.close();d.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 d.addEventListener('close',()=>d.remove(),{once:true});
 d.append(title,hint,input,el('p','Ou sélectionner l’inventaire et ses PDF préparés en une seule fois.'),flat,check,info,stage,activate,restore,close,status);root.document.body.append(d);update();d.showModal();
 task(async()=>{state=await get();});
}
const api={manifest,verify,compare,open};
if(typeof module!=='undefined')module.exports=api;
if(root)root.HydroLefroyEuroAdmin=api;
})(typeof window==='undefined'?null:window);
