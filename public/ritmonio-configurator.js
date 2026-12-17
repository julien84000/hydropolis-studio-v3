(function(root){
 const money=n=>Number(n).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const valid=p=>p?.manufacturer==='Ritmonio'&&Number.isFinite(p.price)&&p.price>0&&p.reference;
 const uploads='https://www.ritmonio.it/wp-content/uploads/';
 const mediaURL=(path,prefix='')=>typeof path==='string'&&/^[a-z0-9_/.+%-]+\.(?:jpg|jpeg|png|webp)$/i.test(path)&&!path.includes('..')?uploads+prefix+path:'';
 const attachment=path=>mediaURL(path,'products/attachments/');
 const loadJSON=url=>fetch(url).then(r=>{if(!r.ok)throw Error('Visuels Ritmonio indisponibles');return r.json();});
 let mediaRequest;
 function loadMedia(){
  if(!mediaRequest)mediaRequest=Promise.allSettled([loadJSON('/ritmonio-official-media.json'),loadJSON('/ritmonio-product-visuals.json')])
   .then(([collections,products])=>{if(collections.status!=='fulfilled'||products.status!=='fulfilled')mediaRequest=null;return [collections.value||{},products.value||{}];});
  return mediaRequest;
 }
 // Only reproduce the exact model/assembly code established by the manufacturer.
 // If no matching render loads, never substitute another model or call a drawing a photo.
 function modelRender(base,drawing,documented){
  if(documented?.render)return attachment(documented.render);
  const m=String(drawing||'').match(/^imagesiso\/ISO_([A-Z0-9+_.-]+)\.(?:png|jpg|webp)$/i);
  if(!m||!m[1].startsWith(base)||!/^[A-Z0-9]{4,24}$/.test(base))return '';
  return attachment('images/'+m[1]+'.jpg');
 }
 function swatchURL(row,documented){
  const code=String(row?.finishCode||'').trim();
  if(!/^[A-Z0-9]{2,12}$/.test(code)||documented?.swatches&&!documented.swatches.includes(code))return '';
  return attachment('features/'+code+(documented?.handleSwatches?.includes(code)?'_handle.jpg':'_body.jpg'));
 }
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
   const k=[p.collection,p.category||'Autres',p.base].join('|');
   if(!models.has(k))models.set(k,[]);models.get(k).push(p);
   if(!families.has(p.collection))families.set(p.collection,new Set());families.get(p.collection).add(p.category||'Autres');
   refs.set(p.reference,p);
  }
  const dialog=document.createElement('dialog');dialog.className='ritmonio-dialog';
  if(!document.getElementById('ritmonio-style')){
   const style=document.createElement('style');style.id='ritmonio-style';style.textContent=`
   .ritmonio-dialog{box-sizing:border-box;width:min(1180px,96vw);max-height:92dvh;border:0;border-radius:20px;padding:20px;color:#221f1c;background:#faf8f4;overflow:auto}
   .ritmonio-dialog::backdrop{background:#19171599}
   .ritmonio-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:16px}
   .ritmonio-head h2,.ritmonio-content h3{margin:0}
   .ritmonio-layout{display:grid;grid-template-columns:210px minmax(0,1fr);gap:20px;align-items:start}
   .ritmonio-rail{min-width:0;border-right:1px solid #ded7ca;padding-right:12px}
   .ritmonio-rail h3{margin:0 0 8px;font-size:1rem}
   .ritmonio-collections{display:grid;gap:8px;max-height:72dvh;overflow:auto;overscroll-behavior:contain;padding:2px 6px 6px 2px}
   .ritmonio-dialog button{background:#fff;color:#25211b;border:1px solid #dad5cb;border-radius:10px;padding:9px;min-height:36px;font:inherit;cursor:pointer}
   .ritmonio-dialog button[aria-pressed=true]{border-color:#61492c;box-shadow:inset 0 0 0 1px #61492c;background:#faf2e4}
   .ritmonio-dialog button:focus-visible{outline:2px solid #674821;outline-offset:2px}
   .ritmonio-collections button{text-align:left;padding:6px;display:grid;grid-template-columns:58px minmax(0,1fr);gap:8px;align-items:center;font-size:.81rem;overflow-wrap:anywhere}
   .ritmonio-media{background:#eee9e0;display:grid;grid-template-rows:minmax(0,1fr);place-items:center;min-width:0;height:112px;border-radius:7px;overflow:hidden;color:#514b43;font-size:.72rem;text-align:center;margin-bottom:6px}
   .ritmonio-media img{width:100%;height:100%;min-height:0;object-fit:contain;display:block;background:white}
   .ritmonio-collections .ritmonio-media{height:48px;margin:0}
   .ritmonio-collections img{object-fit:cover}
   .ritmonio-controls{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0}
   .ritmonio-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin:10px 0}
   .ritmonio-grid button{text-align:left;overflow-wrap:anywhere}
   .ritmonio-model-hero .ritmonio-media{height:clamp(150px,28vh,285px);max-width:440px}
   .ritmonio-drawing{margin:8px 0;font-size:.81rem}
   .ritmonio-drawing .ritmonio-media{max-width:180px}
   .ritmonio-swatch{display:flex;align-items:center;gap:8px;min-height:36px}
   .ritmonio-swatch img{width:32px;height:32px;border-radius:50%;border:1px solid #d5cdbf;object-fit:cover;flex:none}
   .ritmonio-grid small,.ritmonio-dialog label{display:block;margin-top:5px}
   .ritmonio-dialog input{box-sizing:border-box;display:block;width:100%;padding:8px;margin:4px 0 0}
   .ritmonio-dialog .ritmonio-add{background:#282521;color:white;padding:11px 15px}
   .ritmonio-dialog .ritmonio-add:disabled{opacity:.55;cursor:not-allowed}
   @media(max-width:680px){.ritmonio-dialog{padding:12px}.ritmonio-layout{grid-template-columns:minmax(0,1fr);gap:12px}.ritmonio-rail{border:0;padding:0}.ritmonio-collections{display:flex;overflow-x:auto;max-height:none}.ritmonio-collections button{display:block;flex:0 0 105px}.ritmonio-collections .ritmonio-media{height:54px;margin-bottom:4px}.ritmonio-grid{grid-template-columns:repeat(auto-fill,minmax(133px,1fr));}.ritmonio-media{height:90px}}
   `;document.head.append(style);
  }
  let c=coll.has(seed?.collection)?seed.collection:[...coll.keys()][0]||'',f=seed?.category||'',m=seed?.base||'',mCategory=f||'Autres',ref=seed?.reference||'',body='',search='',limit=48,media={},productMedia={};
  if(!models.has([c,mCategory,m].join('|'))){m='';ref='';}
  const categories=()=>[...(families.get(c)||[])];
  const cards=(list,key,selected,markup)=>list.map(item=>'<button type="button" data-'+key+'="'+esc(item)+'" aria-pressed="'+(item===selected)+'">'+markup(item)+'</button>').join('');
  const picture=(src,compact=false)=>'<span class="ritmonio-media">'+(src?'<img src="'+esc(src)+'" alt="" loading="lazy" decoding="async">':'<span>'+(compact?'—':'Photo non disponible')+'</span>')+'</span>';
  function render(){
   const prev=dialog.querySelector('.ritmonio-collections');
   const scroll=prev?[prev.scrollLeft,prev.scrollTop]:[0,0];
   const productRows=coll.get(c)||[], modelRows=models.get([c,mCategory,m].join('|'))||[];
   const selectedModels=new Map();
   for(const p of productRows){if((!f||(p.category||'Autres')===f)&&!selectedModels.has(p.base))selectedModels.set(p.base,p);}
   const shown=[...selectedModels].filter(([base,p])=>norm([base,p.designation,p.category].join(' ')).includes(norm(search)));
   const finishes=[...new Set(modelRows.map(p=>p.reference))];
   const selection=ref?configuration(rows,ref,body):null;
   const source=media[c]||{}, visuals=productMedia[c]||{};
   const collectionCards=cards([...coll.keys()],'collection',c,x=>picture(mediaURL(media[x]?.cover),true)+'<span>'+esc(x)+'</span>');
   const familyCards=cards(['',...categories()],'family',f,x=>esc(x||'Tous les articles'));
   const pictureFor=base=>picture(modelRender(base,source.models?.[base],visuals[base]));
   const drawingURL=attachment(source.models?.[m]);
   const modelCards=cards(shown.slice(0,limit).map(([base])=>base),'model',m,x=>pictureFor(x)+'<b>'+esc(x)+'</b><small>'+esc(selectedModels.get(x)?.designation)+'</small>');
   const finishCards=cards(finishes,'finish',ref,x=>{
    const p=refs.get(x),img=swatchURL(p,visuals[m]);
    const swatchLabel=visuals[m]?.handleSwatches?.includes(p?.finishCode)?'Poignée · '+p.finishCode:'';
    return '<span class="ritmonio-swatch">'+(img?'<img data-swatch src="'+esc(img)+'" alt="" loading="lazy" decoding="async">':'')+'<b>'+esc(p.finish||'Finition non renseignée')+'</b></span>'+(swatchLabel?'<small>'+esc(swatchLabel)+'</small>':'')+'<small>'+esc(x)+' · '+(valid(p)?money(p.price)+' HT':'Tarif à confirmer')+'</small>';
   });
   dialog.innerHTML='<header class="ritmonio-head"><h2>Configurer Ritmonio</h2><button type="button" data-close>Fermer</button></header>'+
   '<div class="ritmonio-layout"><aside class="ritmonio-rail" aria-label="Collections Ritmonio"><h3>Collections</h3><div class="ritmonio-collections">'+collectionCards+'</div></aside>'+
   '<div class="ritmonio-content"><h3>'+esc(c||'Aucune collection disponible')+'</h3>'+
   (m?'<div class="ritmonio-controls"><button type="button" data-back>← Retour aux articles</button></div><b>'+esc(m)+'</b><p>'+esc(modelRows[0]?.designation)+'</p>'+'<div class="ritmonio-model-hero">'+pictureFor(m)+'</div><small>Visuel fabricant du modèle · finition illustrée indicative</small>'+(drawingURL?'<details class="ritmonio-drawing"'+(dialog.querySelector('.ritmonio-drawing')?.open?' open':'')+'><summary>Voir le dessin fabricant</summary>'+picture(drawingURL)+'</details>':'')+'<h4>Finitions disponibles au tarif</h4><div class="ritmonio-grid">'+finishCards+'</div>':
   '<div class="ritmonio-controls" aria-label="Familles de produits">'+familyCards+'</div><label>Rechercher un article <input type="search" data-search value="'+esc(search)+'"></label><div class="ritmonio-grid">'+modelCards+'</div>'+
   (shown.length>limit?'<button type="button" data-more>Afficher plus</button>':'')+(!shown.length?'<p>Aucun article correspondant.</p>':''))+
   (selection?'<section><h3>'+esc(ref)+'</h3>'+((selection.bodies||[]).length>1?'<label>Corps obligatoire <select data-body><option value="">Choisir</option>'+selection.bodies.map(p=>'<option '+(p.reference===body?'selected':'')+'>'+esc(p.reference)+'</option>').join('')+'</select></label>':'')+(selection.error?'<p>'+esc(selection.error)+'</p>':(selection.body?'<p>Corps obligatoire : '+esc(selection.body.reference)+' · '+money(selection.body.price)+' HT</p>':'')+'<p>Total : '+money(selection.total)+' HT</p>')+'<button type="button" class="ritmonio-add" data-add '+(selection.error?'disabled':'')+'>Ajouter au projet</button></section>':'')+'</div></div>';
   const rail=dialog.querySelector('.ritmonio-collections');[rail.scrollLeft,rail.scrollTop]=scroll;
  }
  dialog.addEventListener('error',e=>{if(e.target.tagName==='IMG'){if(e.target.hasAttribute('data-swatch')){e.target.remove();return;}const parent=e.target.parentNode;parent.textContent=parent.closest('aside')?'—':'Photo non disponible';}},true);
  dialog.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b)return;
   const k=b.dataset;
   if('close'in k)return dialog.close();
   if('add'in k){const x=configuration(rows,ref,body);if(!x.error&&onAdd?.(x)!==false)dialog.close();return;}
   if('more'in k){limit+=48;render();return;}
   if('back'in k){m=ref=body='';}
   if('collection'in k){if(c!==k.collection){c=k.collection;f=m=ref=body=search='';limit=48;}}
   if('family'in k){f=k.family;m=ref=body=search='';limit=48;}
   if(k.model){m=k.model;mCategory=coll.get(c).find(p=>p.base===m&&(!f||(p.category||'Autres')===f))?.category||'Autres';ref=body='';}
   if(k.finish){ref=k.finish;body='';}
   render();
   const key=Object.keys(k)[0];
   if(['collection','family','finish'].includes(key))[...dialog.querySelectorAll('button[data-'+key+']')].find(x=>x.dataset[key]===k[key])?.focus({preventScroll:true});
  });
  dialog.addEventListener('change',e=>{if(e.target.hasAttribute('data-body')){body=e.target.value;render();}});
  dialog.addEventListener('input',e=>{if(e.target.hasAttribute('data-search')){search=e.target.value;limit=48;render();const i=dialog.querySelector('[data-search]');i.focus();i.setSelectionRange(search.length,search.length);}});
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);render();dialog.showModal();loadMedia().then(([collections,products])=>{if(!dialog.open)return;media=collections;productMedia=products;if(!dialog.contains(document.activeElement)||document.activeElement?.hasAttribute('data-close'))render();else {const focus=document.activeElement, key=Object.keys(focus.dataset)[0], value=key&&focus.dataset[key];render();if(key)[...dialog.querySelectorAll('[data-'+key+']')].find(x=>x.dataset[key]===value)?.focus({preventScroll:true});}});return dialog;
 }
 const api={open,configuration};
 if(typeof module==='object')module.exports=api;if(root)root.HydroRitmonioConfigurator=api;
})(typeof window==='object'?window:null);
