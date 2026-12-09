/* Catalano — collection-first visual configurator, analogous to Galassia.
 * Uses imported Catalano PRICE LIST 57, never guesses a price or SKU.
 * WC ancillary items are shown as separate selectable references and the user
 * must validate the final equipment/packaging with the installation notice.
 */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.HydroCatalanoConfigurator=api;})(typeof window==='object'?window:null,function(root){
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const price=v=>Number(v).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const eligible=p=>p?.manufacturer==='Catalano'&&!!p.reference&&Number(p.price)>0;
const galleryApi=root?.HydroCatalanoGallery||(typeof require==='function'?require('./catalano-gallery.js'):null);
const mediaApi=root?.HydroCatalanoProductMedia||(typeof require==='function'?require('./catalano-product-media.js'):null);
const modelKey=p=>String(p.base||p.reference)+'|'+String(p.category||'');
const TONALITA='Tonalità';
const browseKey=(p,collection)=>collection===TONALITA?p.collection+'|'+modelKey(p):modelKey(p);
const tonalRows=(rows,data,color='')=>rows.filter(p=>{
 const id=data?.references?.[p.reference];
 return !!id&&(!color||color===id);
});
const groupCollections=rows=>[...new Set(rows.filter(eligible).map(p=>p.collection))].sort((a,b)=>a.localeCompare(b,'fr',{numeric:true}));
const categories=rows=>[...new Set(rows.map(p=>p.category))].sort((a,b)=>['WC','Lavabo','Douche','Bain','Accessoires'].indexOf(a)-['WC','Lavabo','Douche','Bain','Accessoires'].indexOf(b));
function variantsFor(rows,p){
 return rows.filter(r=>r.collection===p.collection&&modelKey(r)===modelKey(p))
  .sort((a,b)=>String(a.reference).localeCompare(String(b.reference),'fr',{numeric:true}));
}
function modelCards(rows,collection,category,query){
 const q=norm(query).trim(),found=new Map();
 for(const p of rows){
  if((collection!==TONALITA&&p.collection!==collection)||(category&&p.category!==category))continue;
  if(q&&![p.reference,p.base,p.designation,p.originalDescription,p.finish,p.collection,p.category].some(v=>norm(v).includes(q)))continue;
  const id=browseKey(p,collection);
  if(!found.has(id))found.set(id,p);
 }
 return [...found.values()].sort((a,b)=>
  String(a.designation||'').localeCompare(String(b.designation||''),'fr',{numeric:true})||
  String(a.base||'').localeCompare(String(b.base||''),'fr',{numeric:true}));
}
function imageFor(p){
 // Editorial collection photos are only permitted in the left navigation.
 return mediaApi?.get?.(p)||{src:'',scope:'missing'};
}
function open(initial,roomId,rows,onAdd,photoResolver,photoLoader){
 const all=(rows||[]).filter(eligible);
 if(!all.length)return Promise.reject(new Error('Aucune référence Catalano tarifée chargée'));
 if(typeof onAdd!=='function')return Promise.reject(new Error('Action de sauvegarde Catalano indisponible'));
 return new Promise(resolve=>{
  document.querySelector('.catalano-modal')?.remove();
  const overlay=document.createElement('div');
  overlay.className='galassia-modal catalano-modal';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');
  overlay.setAttribute('aria-label','Configurateur Catalano');
  overlay.innerHTML='<div class="galassia-shell catalano-shell"><div class="galassia-top"><div>'+
   '<span class="galassia-eyebrow">CATALANO · CERAMIC DESIGN</span><h2>Configurer Catalano</h2>'+
   '<p>Collection → type de produit → modèle → finition → WC et accessoires compatibles</p></div>'+
   '<button type="button" class="galassia-close" aria-label="Fermer">×</button></div>'+
   '<div class="galassia-body"><aside class="galassia-collections catalano-collections" aria-label="Collections Catalano"></aside>'+
   '<div class="galassia-browser"><div class="galassia-filters"><div class="galassia-path">Collections → familles → références tarifées</div>'+
   '<label>Rechercher dans cette collection<input class="galassia-search" type="search" placeholder="Référence, modèle, dimension…"></label></div>'+
   '<div class="catalano-color-filter" hidden></div><div class="galassia-subfamilies catalano-categories"></div><div class="galassia-models catalano-models"></div></div>'+
   '<section class="galassia-selection catalano-selection" aria-label="Référence Catalano sélectionnée"></section></div></div>';
  document.body.appendChild(overlay);
  const $=s=>overlay.querySelector(s),$$=s=>[...overlay.querySelectorAll(s)];
  const prev=document.activeElement;
  const collections=groupCollections(all);
  let collection=initial?.manufacturer==='Catalano'&&collections.includes(initial.collection)?initial.collection:collections.includes('Zero')?'Zero':collections[0];
  let category=initial?.manufacturer==='Catalano'?initial.category:'';
  let model=initial?.manufacturer==='Catalano'?modelKey(initial):'';
  let reference=initial?.manufacturer==='Catalano'?String(initial.reference):'';
  let query='',color='',extras={},pending=false,closed=false,tonError=false;
  const colors=()=>mediaApi?.tonalita?.()?.colors||[];
  const inTonalita=()=>collection===TONALITA;
  const listedRows=()=>inTonalita()?tonalRows(all,mediaApi?.tonalita?.(),color):all.filter(p=>p.collection===collection);
  const variantsIn=primary=>variantsFor(inTonalita()?listedRows():all,primary);
  const finishLabel=p=>inTonalita()?(colors().find(c=>c.id===mediaApi?.tonalita?.()?.references?.[p.reference])?.label||p.finish):p.finish;
  const mediaLoads=new Set();
  const close=()=>{
   if(closed)return;closed=true;overlay.remove();document.removeEventListener('keydown',escapeClose);
   prev?.focus?.();resolve(true);
  };
  const escapeClose=e=>{if(e.key==='Escape'){e.preventDefault();close()}};
  document.addEventListener('keydown',escapeClose);
  $('.galassia-close').onclick=close;
  overlay.onclick=e=>{if(e.target===overlay)close()};
  const getImage=p=>imageFor(p);
  function ensureMedia(name){
   const media=mediaApi;
   if(!media?.load||mediaLoads.has(name))return;
   mediaLoads.add(name);
   void media.load(name).then(ok=>{
    if(!ok)mediaLoads.delete(name);
    if(!closed&&collection===name){
     if(ok)refresh();
     else if(name===TONALITA){tonError=true;refresh();}
    }
   }).catch(()=>{});
  }
  function resetSelection(){model='';reference='';extras={};}
  function bindPhoto(img,failed){
   if(!img)return;
   img.onerror=()=>{
    if(img.dataset.originalSize!=='1'){
     const full=mediaApi?.fullSize?.(img.src);
     if(full){img.dataset.originalSize='1';img.src=full;return;}
    }
    img.onerror=null;failed();
   };
   if(img.complete&&!img.naturalWidth)img.onerror();
  }
  function selection(){
   const source=listedRows();
   const entries=modelCards(source,collection,category,query);
   if(!entries.some(p=>browseKey(p,collection)===model))model=entries[0]?browseKey(entries[0],collection):'';
   const primary=entries.find(p=>browseKey(p,collection)===model);
   if(!primary){
    $('.catalano-selection').innerHTML='<p class="galassia-empty">Aucune référence dans ce filtre. Essayez une autre collection ou une autre catégorie.</p>';
    return;
   }
   const variants=variantsIn(primary);
   if(!variants.some(v=>v.reference===reference)){reference=variants[0].reference;extras={};}
   const p=variants.find(v=>v.reference===reference)||variants[0];
   const meta=root?.HydroCatalanoAccessories?.compatible?.(p,all)||{kind:'',groups:[],warnings:[],included:[]};
   const image=getImage(p),label=(p.designation||p.originalDescription||p.reference);
   const plan=root?.HydroCatalanoDrawings?.lookup?.(p);
   const sourceImage=image.src?'<img src="'+esc(image.src)+'" alt="Photo produit Catalano '+esc(p.reference)+'" loading="eager" decoding="async">':
    '<span class="catalano-no-product-photo">Visuel produit indisponible</span>';
   const accessoryUI=meta.kind==='wc'?'<div class="galassia-accessories catalano-accessories">'+
    '<h4>WC · abattant et fixation à prévoir</h4>'+
    (meta.included||[]).map(x=>'<p class="catalano-included">'+esc(x)+'</p>').join('')+
    meta.groups.map(group=>{
     const selected=extras[group.id]===undefined?group.suggested:extras[group.id];
     return '<label class="galassia-accessory-row"><span>'+esc(group.title)+'</span>'+
      '<select class="catalano-accessory-select" data-accessory="'+esc(group.id)+'">'+
      '<option value="">Ne pas ajouter / à vérifier</option>'+
      group.options.map(a=>'<option value="'+esc(a.reference)+'"'+(a.reference===selected?' selected':'')+'>'+
       esc(root.HydroCatalanoAccessories.label(a))+' · '+esc(a.reference)+' · '+price(a.price)+' HT'+
       '</option>').join('')+'</select><small>'+esc(group.notice)+'</small></label>';
    }).join('')+
    (meta.warnings||[]).map(x=>'<small role="status" class="catalano-warning">'+esc(x)+'</small>').join('')+
    '<p class="galassia-accessories-help">Accessoires en lignes séparées dans le projet et le devis. Vérifiez le colisage pour éviter toute double facturation.</p></div>':
    meta.kind==='bidet'?'<p class="catalano-warning">Bidet : vérifier la bonde et les fixations compatibles dans la notice fabricant ; aucune pièce non documentée n’est proposée.</p>':'';
   const accessoryRefs=meta.groups.map(g=>(extras[g.id]===undefined?g.suggested:extras[g.id])||'').filter(Boolean);
   const accessories=accessoryRefs.map(ref=>all.find(x=>x.reference===ref)).filter(Boolean);
   const sum=accessories.reduce((n,a)=>n+Number(a.price),Number(p.price));
   $('.catalano-selection').innerHTML='<div class="galassia-photo">'+sourceImage+'</div>'+
    '<div class="galassia-image-note">'+(image.scope==='exact'?
      'Photo fabricant de la référence '+esc(p.reference):
      image.scope==='shared'?'Visuel utilisé par Catalano pour cette finition · photo partagée entre variantes':
      image.scope==='model'?'Photo du même modèle '+esc(p.base)+' · finition indicative':
      'Aucune photo correspondant à ce produit n’est vérifiée')+'</div>'+
    '<span class="galassia-eyebrow">'+esc(p.collection)+' · '+esc(p.category)+'</span>'+
    '<h3>'+esc(label)+'</h3>'+
    '<label class="galassia-variant-label">Référence et finition exactes<select class="catalano-variant">'+
    variants.map(v=>'<option value="'+esc(v.reference)+'"'+(v.reference===reference?' selected':'')+'>'+
      esc(v.reference)+' · '+esc(finishLabel(v)||v.finishCode||'Standard')+' · '+price(v.price)+' HT</option>').join('')+
    '</select></label>'+
    '<div class="galassia-summary">'+
    '<div><span>Référence fournisseur</span><b>'+esc(p.reference)+'</b></div>'+
    '<div><span>Prix public HT de l’article</span><b>'+price(p.price)+'</b></div>'+
    '<div><span>Options retenues · '+accessories.length+'</span><b>'+price(sum-Number(p.price))+'</b></div>'+
    '<div><span>Total public HT sélectionné</span><b>'+price(sum)+'</b></div>'+
    '<div><span>Remise d’achat Catalano</span><b>64 %</b></div>'+
    '<div><span>Coût d’achat théorique HT</span><b>'+price(sum*.36)+'</b></div></div>'+
    '<div class="galassia-docs">'+
    '<span>Catalogue : '+esc(p.source||'Catalano PRICE LIST 57')+'</span>'+
    (plan?'<a href="'+esc(plan.drawingUrl)+'" target="_blank" rel="noopener noreferrer">Plan coté Catalano ↗</a>':'')+
    (/^https:\/\/www\.catalano\.it\/en\//.test(p.manufacturerUrl||'')?
      '<a href="'+esc(p.manufacturerUrl)+'" target="_blank" rel="noopener noreferrer">Voir la collection chez Catalano</a>':'')+
    '</div>'+accessoryUI+
    '<button type="button" class="galassia-add catalano-add">Ajouter cette configuration au projet</button>';
   const detail=$('.catalano-selection');
   const img=detail.querySelector('.galassia-photo img');
   bindPhoto(img,()=>{
    const photo=detail.querySelector('.galassia-photo');
    if(!photo?.contains(img))return;
    photo.innerHTML='<span class="catalano-no-product-photo">Impossible de charger la photo fabricant</span>';
    detail.querySelector('.galassia-image-note').textContent='Le lien photo fabricant est temporairement indisponible.';
   });
   $('.catalano-variant').onchange=e=>{reference=e.target.value;extras={};refresh();detail.scrollTop=0;};
   $$('.catalano-accessory-select').forEach(select=>select.onchange=e=>{
    extras[e.target.dataset.accessory]=e.target.value;selection();
   });
   $('.catalano-add').onclick=async()=>{
    if(pending)return;
    const chosenRefs=meta.groups.map(g=>(extras[g.id]===undefined?g.suggested:extras[g.id])||'').filter(Boolean);
    const linked=[];
    for(const ref of new Set(chosenRefs)){
      const options=meta.groups.flatMap(g=>g.options);
      const found=options.find(a=>a.reference===ref&&all.some(x=>x.reference===ref));
      if(!found){alert('Accessoire non confirmé dans le tarif : '+ref);return;}
      linked.push(found);
    }
    pending=true;const button=$('.catalano-add');button.disabled=true;button.textContent='Ajout…';
    try{await onAdd(p,roomId,linked);close();}
    catch(e){pending=false;button.disabled=false;button.textContent='Ajouter cette configuration au projet';
      alert('Catalano : '+(e?.message||String(e)));}
   };
  }
  function refresh(){
   if(closed)return;
   if(!inTonalita()||!tonError)ensureMedia(collection);
   const tonalHero=root?.HydroCatalanoGallery?.family?.(TONALITA);
   const tonalBtn='<button type="button" class="galassia-family catalano-tonalita'+(inTonalita()?' active':'')+'" data-catalano-tonalita>'+
    (tonalHero?'<img src="'+esc(tonalHero.image)+'" alt="" decoding="async">':'<span class="galassia-no-photo">T</span>')+
    '<span>Tonalità<small>Les 8 finitions satinées</small></span></button>';
   $('.catalano-collections').innerHTML=tonalBtn+collections.map(name=>{
     const hero=root?.HydroCatalanoGallery?.family?.(name),count=all.filter(p=>p.collection===name).length;
     return '<button type="button" class="galassia-family'+(name===collection?' active':'')+'" data-catalano-collection="'+esc(name)+'">'+
      (hero?'<img src="'+esc(hero.image)+'" alt="" loading="lazy" decoding="async">':
       '<span class="galassia-no-photo">C</span>')+
      '<span>'+esc(name)+'<small>'+count+' références au tarif</small></span></button>';
   }).join('');
   function switchView(name){
    collection=name;category='';query='';color='';tonError=false;resetSelection();$('.galassia-search').value='';refresh();
   }
   $('[data-catalano-tonalita]').onclick=()=>switchView(TONALITA);
   $$('[data-catalano-collection]').forEach(button=>button.onclick=()=>switchView(button.dataset.catalanoCollection));
   const strip=$('.catalano-color-filter');
   strip.hidden=!inTonalita();
   if(inTonalita()){
    const data=mediaApi?.tonalita?.();
    strip.innerHTML='<a href="https://www.catalano.it/en/all-collections/tonalita/" target="_blank" rel="noopener noreferrer">Tonalità · couleurs Catalano ↗</a>'+
     (data?'<div class="catalano-color-options">'+[{id:'',name:'Toutes'} ,...colors()].map(c=>
      '<button type="button" class="catalano-color'+(color===c.id?' active':'')+'" aria-pressed="'+(color===c.id)+'" data-catalano-color="'+esc(c.id)+'">'+
      (/^#[0-9a-f]{6}$/i.test(c.swatch||'')?'<i style="background:'+c.swatch+'" aria-hidden="true"></i>':'')+esc(c.name)+'</button>').join('')+'</div>':
      tonError?'<button type="button" data-ton-retry>Réessayer le chargement</button>':'<p role="status">Chargement des finitions Catalano…</p>');
    $$('[data-catalano-color]').forEach(b=>b.onclick=()=>{color=b.dataset.catalanoColor;resetSelection();refresh();});
    if($('[data-ton-retry]'))$('[data-ton-retry]').onclick=()=>{tonError=false;refresh();};
   }else strip.innerHTML='';
   const collRows=listedRows();
   const types=categories(collRows);
   if(category&&!types.includes(category))category='';
   $('.catalano-categories').innerHTML='<button type="button" class="galassia-section'+(!category?' active':'')+'" data-catalano-category=""><strong>Tous</strong><small>'+collRows.length+' réf.</small></button>'+
   types.map(cat=>'<button type="button" class="galassia-section'+(category===cat?' active':'')+'" data-catalano-category="'+esc(cat)+'">'+
     '<strong>'+esc(cat)+'</strong><small>'+collRows.filter(p=>p.category===cat).length+' réf.</small></button>').join('');
   $$('[data-catalano-category]').forEach(button=>button.onclick=()=>{
    category=button.dataset.catalanoCategory;resetSelection();refresh();
   });
   const entries=modelCards(collRows,collection,category,query);
   $('.catalano-models').innerHTML=entries.length?entries.slice(0,220).map(p=>{
    const id=browseKey(p,collection),photo=getImage(p),variants=variantsIn(p),minimum=Math.min(...variants.map(v=>Number(v.price)));
    return '<button type="button" class="galassia-model'+(id===model?' active':'')+'" data-catalano-model="'+esc(id)+'">'+
      '<span class="galassia-model-photo">'+(photo.src?'<img src="'+esc(photo.src)+'" alt="Photo du modèle '+esc(p.base)+'" loading="lazy">':
      '<span class="galassia-no-photo catalano-no-product-photo">Visuel produit indisponible</span>')+'</span>'+
      '<strong>'+esc(p.designation||p.originalDescription||p.base)+'</strong>'+
      '<span>'+esc(p.base||p.reference)+' · '+esc(inTonalita()?p.collection:p.category)+'</span>'+
      '<small>'+price(minimum)+' HT · '+variants.length+' finition(s)</small></button>';
   }).join(''):(query?'<p class="galassia-empty">Aucun modèle ne correspond à votre recherche.</p>':
    '<p class="galassia-empty">Aucune référence tarifée dans cette rubrique.</p>');
   $$('[data-catalano-model]').forEach(button=>{
    const frame=button.querySelector('.galassia-model-photo');
    bindPhoto(frame?.querySelector('img'),()=>{frame.innerHTML='<span class="galassia-no-photo catalano-no-product-photo">Photo fabricant non chargée</span>';});
    button.onclick=()=>{
     model=button.dataset.catalanoModel;reference='';extras={};selection();$('.catalano-selection').scrollTop=0;
     $$('.galassia-model').forEach(el=>el.classList.toggle('active',el.dataset.catalanoModel===model));
    };
   });
   selection();
  }
  $('.galassia-search').oninput=e=>{query=e.target.value;model='';reference='';extras={};refresh();$('.galassia-search').value=query;};
  refresh();$('.galassia-search').focus();
  void root?.HydroCatalanoDrawings?.load?.().then(ok=>{if(ok&&!closed)selection();});
 });
}
return {eligible,groupCollections,categories,modelKey,variantsFor,modelCards,tonalRows,imageFor,open};
});