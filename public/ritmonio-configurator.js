(function(root){
 const money=n=>Number(n).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const valid=p=>p?.manufacturer==='Ritmonio'&&Number.isFinite(p.price)&&p.price>0&&p.reference;
 const photo=p=>/^(?:PR)[A-Z0-9]{5,14}$/.test(p?.base||'')?'https://www.ritmonio.it/wp-content/uploads/products/attachments/images/'+p.base+'.jpg':'';
 function configuration(rows,reference,bodyRef){
  const variants=rows.filter(p=>valid(p)&&p.reference===reference);
  const p=variants[0];
  if(!p||variants.some(x=>x.price!==p.price||x.designation!==p.designation))return {error:'Référence ou tarif à vérifier.'};
  const text=norm(p.designation);
  if(!/vendu\w* separement|a commander separement/.test(text)||!/(parties internes|corps encastre|encastrement)/.test(text))return {p,bodies:[],body:null,total:p.price};
  const codes=[...new Set([...String(p.designation).matchAll(/\[([A-Z0-9]{5,18})\]/g)].map(x=>x[1]))];
  const bodies=codes.map(ref=>{const matches=rows.filter(x=>valid(x)&&x.reference===ref);return matches.length&&matches.every(x=>x.price===matches[0].price)?matches[0]:null;}).filter(Boolean);
  const body=bodies.find(x=>x.reference===bodyRef)||(codes.length===1?bodies[0]:null);
  if(!body)return {p,bodies,error:bodies.length?'Choisissez le corps d’encastrement obligatoire.':'Corps d’encastrement obligatoire : référence ou tarif à confirmer.'};
  return {p,bodies,body,total:p.price+body.price};
 }
 function open(rows,{seed,onAdd}={}){
  rows=rows.filter(p=>p?.manufacturer==='Ritmonio');
  const coll=new Map(), models=new Map(), families=new Map(), refs=new Map();
  for(const p of rows){
   if(!p.collection||!p.base||!p.reference)continue;
   if(!coll.has(p.collection))coll.set(p.collection,[]);
   coll.get(p.collection).push(p);
   const k=[p.collection,p.category,p.base].join('|');
   if(!models.has(k))models.set(k,[]);models.get(k).push(p);
   if(!families.has(p.collection))families.set(p.collection,new Set());families.get(p.collection).add(p.category||'Autres');
   refs.set(p.reference,p);
  }
  const dialog=document.createElement('dialog');dialog.className='ritmonio-dialog';
  if(!document.getElementById('ritmonio-style')){
  const style=document.createElement('style');style.id='ritmonio-style';style.textContent='.ritmonio-dialog{width:min(980px,95vw);max-height:92vh;border:0;border-radius:16px;padding:24px;color:#221f1c;background:#faf8f4}.ritmonio-dialog::backdrop{background:#19171599}.ritmonio-head,.ritmonio-actions{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.ritmonio-head button:last-child{margin-left:auto}.ritmonio-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:12px;margin-top:12px}.ritmonio-grid button{background:white;color:#221f1c;border:1px solid #dad5cb;border-radius:12px;text-align:left;padding:12px;overflow-wrap:anywhere}.ritmonio-grid button[aria-pressed=true]{border:2px solid #221f1c}.ritmonio-grid img:not([hidden]){display:block;object-fit:contain;width:100%;height:90px;margin-bottom:6px}.ritmonio-dialog small{display:block;margin-top:6px}.ritmonio-dialog .ritmonio-add{background:#282521;color:white;border:0;border-radius:8px;padding:12px}.ritmonio-dialog .ritmonio-add:disabled{opacity:.6}';document.head.append(style);}
  let c=seed?.collection||'',f=seed?.category||'',m=seed?.base||'',ref=seed?.reference||'',body='',search='',limit=48;
  const opts=(items,which,label,cover)=>items.slice(0,limit).map(item=>{const p=cover?.(item);const img=photo(p);return '<button type="button" data-' + which+'="'+esc(item)+'">'+(img?'<img src="'+esc(img)+'" alt="" hidden loading="lazy">':'')+esc(label?.(item)||item)+'</button>';}).join('');
  function render(){
   let items,which,label,cover;
   const current=models.get([c,f,m].join('|'))||[];
   if(!c){items=[...coll.keys()];which='collection';cover=x=>coll.get(x).find(photo);}
   else if(!f){items=[...(families.get(c)||[])];which='family';cover=x=>coll.get(c).find(p=>p.category===x&&photo(p));}
   else if(!m){items=[...new Set(coll.get(c).filter(p=>p.category===f).map(p=>p.base))];which='model';cover=x=>models.get([c,f,x].join('|'))?.[0];label=x=>x+' · '+(cover(x)?.designation||'');}
   else {items=current.map(p=>p.reference);which='finish';label=x=>{const p=refs.get(x);return (p.finish||'Finition non renseignée')+' · '+x+' · '+(valid(p)?money(p.price)+' HT':'Tarif à confirmer');};}
   const selection=ref?configuration(rows,ref,body):null;
   const filtered=items.filter(x=>norm(label?.(x)||x).includes(norm(search)));
   dialog.innerHTML='<header class="ritmonio-head">'+(c?'<button type="button" data-back>← Retour</button>':'')+'<h2>Configurer Ritmonio</h2><button type="button" data-close>Fermer</button></header><p>'+esc([c,f,m].filter(Boolean).join(' / ')||'Collections')+'</p><label>Rechercher <input type="search" data-search value="'+esc(search)+'"></label><div class="ritmonio-grid">'+opts(filtered,which,label,cover)+'</div>'+(filtered.length>limit?'<button type="button" data-more>Afficher plus</button>':'')+(selection?'<section><h3>'+esc(ref)+'</h3>'+((selection.bodies||[]).length>1?'<label>Corps obligatoire <select data-body><option value="">Choisir</option>'+selection.bodies.map(p=>'<option '+(p.reference===body?'selected':'')+'>'+esc(p.reference)+'</option>').join('')+'</select></label>':'')+(selection.error?'<p>'+esc(selection.error)+'</p>':(selection.body?'<p>Corps obligatoire : '+esc(selection.body.reference)+' · '+money(selection.body.price)+' HT</p>':'')+'<p>Total : '+money(selection.total)+' HT</p>')+'<button type="button" class="ritmonio-add" data-add '+(selection.error?'disabled':'')+'>Ajouter au projet</button></section>':'');
  }
  dialog.addEventListener('load',e=>{if(e.target.tagName==='IMG')e.target.hidden=false;},true);
  dialog.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b)return;
   const k=b.dataset;
   if('close'in k)return dialog.close();
   if('add'in k){const x=configuration(rows,ref,body);if(!x.error&&onAdd?.(x)!==false)dialog.close();return;}
   if('more'in k){limit+=48;render();return;}
   if('back'in k){if(ref)ref='';else if(m)m='';else if(f)f='';else c='';body='';}
   if(k.collection)c=k.collection;if(k.family)f=k.family;if(k.model)m=k.model;if(k.finish){ref=k.finish;body='';}
   search='';limit=48;render();
  });
  dialog.addEventListener('change',e=>{if(e.target.hasAttribute('data-body')){body=e.target.value;render();}});
  dialog.addEventListener('input',e=>{if(e.target.hasAttribute('data-search')){search=e.target.value;limit=48;render();const i=dialog.querySelector('[data-search]');i.focus();i.setSelectionRange(search.length,search.length);}});
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);render();dialog.showModal();return dialog;
 }
 const api={open,configuration};
 if(typeof module==='object')module.exports=api;if(root)root.HydroRitmonioConfigurator=api;
})(typeof window==='object'?window:null);
