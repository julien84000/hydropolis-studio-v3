(function(root){
  'use strict';
  const cfgCache=new Map();
  const BRAND_META={
    Bette:{chunks:Array.from({length:3},(_,i)=>`/brand-data/bette-config-${String(i+1).padStart(2,'0')}.b64`),title:'Bette',subtitle:'Produit · dimension · couleur · version'},
    Carrodrain:{chunks:['/brand-data/carrodrain-config-01.b64'],title:'Carrodrain',subtitle:'Collection · LOW/PRO · longueur · finition'},
    Hidrobox:{chunks:['/brand-data/hidrobox-config-01.b64'],title:'Hidrobox',subtitle:'Collection · matière · dimensions · finition · couleur'}
  };

  // A collection photo must never silently stand for an exact variant.
  const OFFICIAL_HOSTS={Bette:'my-bette.com',Carrodrain:'carrodrain.com',Hidrobox:'hidrobox.com'};
  const OFFICIAL_HOME={Bette:'https://www.my-bette.com/fr/',Carrodrain:'https://carrodrain.com/en/',Hidrobox:'https://hidrobox.com/fr/'};
  function official(brand,value){
    const str=String(value||'').trim(),m=/^https:\/\/([^/?#:]+)/i.exec(str);
    if(!m)return '';
    const host=m[1].toLowerCase(),allowed=OFFICIAL_HOSTS[brand];
    return host===allowed||host.endsWith('.'+allowed)?str:'';
  }
  function trustedImage(value){
    const url=String(value||'').trim();
    return /^(https:\/\/|\/(?!\/)|images\/)/i.test(url)?url:'';
  }
  function verifiedPublicPrice(brand,variant){
    const amount=Number(variant?.price);
    if(!Number.isFinite(amount)||amount<=0)throw new Error('Prix public HT non vérifié pour cette référence fabricant.');
    if(brand==='Hidrobox'){
      const raw=Number(variant?.rawPrice);
      if(!Number.isFinite(raw)||raw<=0)throw new Error('Tarif source Hidrobox manquant : prix non enregistré.');
      const expected=Math.round(raw*104)/100;
      if(Math.abs(amount-expected)>0.005)throw new Error('Hidrobox : le prix affiché ne correspond pas à +4 % du tarif source.');
    }
    return amount;
  }
  function mediaFor(brand,p,g,v){
    const model=brand==='Carrodrain'?carrodrainVisual(g):null;
    const supplierDocs=model?root.HydroCarrodrainDocuments?.resolve(model.id,v?.version):null;
    const manufacturerUrl=model?.url||official(brand,v?.manufacturerUrl)||official(brand,g?.manufacturerUrl)||official(brand,p?.manufacturerUrl)||OFFICIAL_HOME[brand];
    const technicalSheetUrl=official(brand,v?.technicalSheetUrl)||supplierDocs?.technicalSheetUrl||official(brand,g?.technicalSheetUrl)||official(brand,p?.technicalSheetUrl)||'';
    const installationGuideUrl=supplierDocs?.installationGuideUrl||'';
    const image=trustedImage(v?.image);
    const ownRepresentative=!image?trustedImage(model?.image||g?.image||p?.image):'';
    const categoryRepresentative=brand==='Bette'&&!image&&!ownRepresentative?
      trustedImage(BETTE_MEDIA[betteType(g)]?.image):'';
    const representativeImage=ownRepresentative||categoryRepresentative;
    return {manufacturerUrl,technicalSheetUrl,installationGuideUrl,technicalScope:supplierDocs?.technicalScope||'',installationScope:supplierDocs?.installationScope||'',image,representativeImage,
      representativeScope:categoryRepresentative?'category':ownRepresentative?'collection':''};
  }
  function mediaPreview(brand,p,g,v){
    const m=mediaFor(brand,p,g,v),src=m.image||m.representativeImage;
    const photo=src
      ?'<img src="'+esc(src)+'" alt="Visuel '+esc(g?.family||g?.collection||g?.model||brand)+'" loading="lazy" style="width:108px;height:108px;object-fit:contain;background:#fff;border:1px solid #e2e2e2;border-radius:8px">'
      :'<div style="display:flex;align-items:center;justify-content:center;max-width:130px;min-height:86px;padding:8px;text-align:center;border:1px solid #e2e2e2;border-radius:8px;font-size:12px">Visuel exact à rechercher</div>';
    const note=m.image?'Visuel de la référence sélectionnée':m.representativeScope==='category'?'Illustration Bette de catégorie · non contractuelle':m.representativeImage?'Visuel de collection · finition non garantie':'Visuel fabricant de la référence indisponible';
    const tech=m.technicalSheetUrl?' · <a href="'+esc(m.technicalSheetUrl)+'" target="_blank" rel="noopener noreferrer">'+(m.technicalScope==='exact-version'?'Fiche technique '+esc(v?.version||''):'Fiche technique fabricant · famille')+'</a>':'';
    const install=m.installationGuideUrl?' · <a href="'+esc(m.installationGuideUrl)+'" target="_blank" rel="noopener noreferrer">Notice de pose · famille</a>':'';
    return '<div class="brand-config-media" style="display:flex;flex-direction:column;align-items:center;gap:6px">'+photo+'<small style="font-size:11px;text-align:center">'+esc(note)+'<br><a href="'+esc(m.manufacturerUrl)+'" target="_blank" rel="noopener noreferrer">Voir le produit chez '+esc(brand)+'</a>'+tech+install+'</small></div>';
  }

  // Official Carrodrain storefront model images (collection illustrations).
  // Source: https://carrodrain.com/en/products/<model>, Open Graph image.
  // These are not asserted to be photographs of every chosen colour/size.
  const CARRODRAIN_MODELS=[
    {id:'cayman',name:'Cayman',family:'Essentials',subtitle:'Caniveau linéaire discret',image:'https://carrodrain.com/cdn/shop/files/DouchegootCayman_1200x1200.jpg?v=1717584240',url:'https://carrodrain.com/en/products/cayman'},
    {id:'caymanmono',name:'Cayman Mono',family:'Essentials',subtitle:'Grille MONO en inox massif',image:'https://carrodrain.com/cdn/shop/files/DouchegootCayman-Monowebsite_1200x1200.jpg?v=1714061905',url:'https://carrodrain.com/en/products/cayman-mono'},
    {id:'twiggi',name:'Twiggi',family:'Essentials',subtitle:'Caniveau mural à prolonger',image:'https://carrodrain.com/cdn/shop/files/Douchegoot_Carrodrain_Twiggi_1200x1200.jpg?v=1717585302',url:'https://carrodrain.com/en/products/twiggi'},
    {id:'quattro',name:'Quattro',family:'Essentials',subtitle:'Évacuation carrée',image:'https://carrodrain.com/cdn/shop/files/Carrodrain_Quattro_doucheput_2_1200x1200.jpg?v=1759420000',url:'https://carrodrain.com/en/products/quattro'},
    {id:'disco',name:'Disco',family:'Essentials',subtitle:'Évacuation ronde',image:'https://carrodrain.com/cdn/shop/files/Carrodrain_Disco_Ginger_doucheput_1200x1200.jpg?v=1759412640',url:'https://carrodrain.com/en/products/disco'},
    {id:'invisible',name:'Invisible',family:'Invisibles',subtitle:'Caniveau linéaire à carreler',image:'https://carrodrain.com/cdn/shop/files/Betegelbare_douchegoot_Carrodrain_Invisible_1200x1200.jpg?v=1717585624',url:'https://carrodrain.com/en/products/invisible'},
    {id:'invisiblequattro',name:'Invisible Quattro',family:'Invisibles',subtitle:'Carré à carreler',image:'https://carrodrain.com/cdn/shop/files/CD_Invisible_quattro_3_1200x1200.jpg?v=1759486059',url:'https://carrodrain.com/en/products/invisible-quattro'},
    {id:'invisibledisco',name:'Invisible Disco',family:'Invisibles',subtitle:'Rond à carreler',image:'https://carrodrain.com/cdn/shop/files/Carrodrain_Invisible_Disco_doucheput_1200x1200.jpg?v=1759417235',url:'https://carrodrain.com/en/products/invisible-disco'},
    {id:'liquid',name:'Liquid',family:'Liquids',subtitle:'Linéaire pour sols coulés',image:'https://carrodrain.com/cdn/shop/files/Douchegoot_voor_gietvloer_Liquid_White_bis_1200x1200.jpg?v=1740569015',url:'https://carrodrain.com/en/products/liquid'},
    {id:'liquidmono',name:'Liquid Mono',family:'Liquids',subtitle:'MONO pour sols coulés',image:'https://carrodrain.com/cdn/shop/files/DouchegootLiquid_Mono_Inox_1200x1200.jpg?v=1756030841',url:'https://carrodrain.com/en/products/liquid-mono'},
    {id:'liquidquattro',name:'Liquid Quattro',family:'Liquids',subtitle:'Carré pour sols coulés',image:'https://carrodrain.com/cdn/shop/files/DSC_8070_CMYK_GCR_1200x1200.jpg?v=1758709575',url:'https://carrodrain.com/en/products/liquid-quattro'},
    {id:'liquiddisco',name:'Liquid Disco',family:'Liquids',subtitle:'Rond pour sols coulés',image:'https://carrodrain.com/cdn/shop/files/Carrodrain_Liquid_Disco_doucheput_voor_gietvloer_1200x1200.jpg?v=1759417333',url:'https://carrodrain.com/en/products/liquid-disco'},
    {id:'liquidsnake',name:'Liquid Snake',family:'Liquids',subtitle:'Ligne organique pour sols coulés',image:'https://carrodrain.com/cdn/shop/files/CarrodraindesigndouchegootInox_1200x1200.jpg?v=1748873206',url:'https://carrodrain.com/en/products/liquid-snake'},
    {id:'kerlox',name:'Kerlox',family:'Accessoires',subtitle:'Membrane d’étanchéité',image:'https://carrodrain.com/cdn/shop/products/kerloxsaniperfo_3_1200x1200.jpg?v=1594892994',url:'https://carrodrain.com/en/products/waterproof-membrane-kerlox'}
  ];
  const CARRODRAIN_BY_ID=new Map(CARRODRAIN_MODELS.map(m=>[m.id,m]));
  const caroClean=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
  const CARRODRAIN_ALIASES={
    invisibleline:'invisible',liquidline:'liquid',quattro100:'quattro',disco125:'disco',
    invisiblequattro100:'invisiblequattro',invisibledisco125:'invisibledisco',
    liquidquattro100:'liquidquattro',liquiddisco125:'liquiddisco',
    caymanmono:'caymanmono',liquidsnake:'liquidsnake'
  };
  function carrodrainVisual(group){
    for(const raw of [group?.id,group?.model,group?.collection]){
      const key=caroClean(raw).replace(/(?:low|pro)$/,'');
      if(CARRODRAIN_BY_ID.has(key))return CARRODRAIN_BY_ID.get(key);
      if(CARRODRAIN_BY_ID.has(CARRODRAIN_ALIASES[key]))return CARRODRAIN_BY_ID.get(CARRODRAIN_ALIASES[key]);
    }
    return null;
  }
  function carrodrainGallery(groups,chosenGroup,selectedFamily){
    const cards=CARRODRAIN_MODELS.map(m=>{
      const g=(groups||[]).find(g=>carrodrainVisual(g)?.id===m.id);
      const common='<img src="'+esc(m.image)+'" alt="Carrodrain '+esc(m.name)+'" loading="lazy" decoding="async" onerror="this.style.display=\'none\'"><span class="carrodrain-gallery-caption"><b>'+esc(m.name)+'</b><small>'+esc(m.subtitle)+'</small></span>';
      const active=g&&g.id===chosenGroup?' is-active':'';
      const item=g
        ?'<button type="button" class="carrodrain-gallery-card'+active+'" data-carrodrain-group="'+esc(g.id)+'" aria-label="Configurer '+esc(m.name)+'">'+common+'</button>'
        :'<a class="carrodrain-gallery-card" href="'+esc(m.url)+'" target="_blank" rel="noopener noreferrer" aria-label="Voir '+esc(m.name)+' sur Carrodrain">'+common+'<em>Hors tarif importé · Voir chez Carrodrain</em></a>';
      return {family:m.family,markup:item};
    });
    const families=selectedFamily?[selectedFamily]:['Essentials','Invisibles','Liquids','Accessoires'];
    const priced=CARRODRAIN_MODELS.filter(m=>(groups||[]).some(g=>carrodrainVisual(g)?.id===m.id)).length;
    return '<div class="carrodrain-gallery-intro">'+priced+' collections tarifées sur '+CARRODRAIN_MODELS.length+' présentées. Les collections sans grille ne peuvent pas être ajoutées automatiquement. Visuels officiels de gamme, non contractuels pour la finition choisie.</div>'
      +families.map(f=>'<section class="carrodrain-gallery-section"><h3>'+esc(f)+'</h3><div class="carrodrain-gallery-grid">'+cards.filter(x=>x.family===f).map(x=>x.markup).join('')+'</div></section>').join('');
  }
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
  const money=v=>`${Number(v||0).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})} €`;
  const uniq=a=>[...new Set((a||[]).filter(v=>v!==undefined&&v!==null).map(v=>String(v)))];
  const option=(v,label,selected)=>`<option value="${esc(v)}" ${String(v)===String(selected)?'selected':''}>${esc(label??v)}</option>`;
  function b64Bytes(value){
    const bin=atob(value.replace(/\s+/g,'')),out=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);return out;
  }
  async function loadChunks(chunks){
    const key=(chunks||[]).join('|');if(cfgCache.has(key))return cfgCache.get(key);
    const job=(async()=>{
      if(typeof DecompressionStream!=='function')throw new Error('Ce navigateur ne sait pas décompresser les données configurateur.');
      const parts=await Promise.all((chunks||[]).map(async url=>{const r=await fetch(url,{cache:'no-cache'});if(!r.ok)throw new Error(`HTTP ${r.status} · ${url}`);return r.text()}));
      const bytes=b64Bytes(parts.join(''));
      return JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    })().catch(e=>{cfgCache.delete(key);throw e});cfgCache.set(key,job);return job;
  }
  async function loadJson(meta){
    if(meta?.chunks)return loadChunks(meta.chunks);
    const url=String(meta||'');if(cfgCache.has(url))return cfgCache.get(url);
    const job=(async()=>{const r=await fetch(url,{cache:'no-cache'});if(!r.ok)throw new Error(`HTTP ${r.status}`);return r.json()})().catch(e=>{cfgCache.delete(url);throw e});cfgCache.set(url,job);return job;
  }
  function close(){document.getElementById('brandConfigurator')?.remove();}
  function room(roomId){return typeof normalizedRoomId==='function'?normalizedRoomId(roomId):roomId;}
  function commitConfigured(configured,roomId,configurationKey,configuration){
    const rec=createSelectedProductRecord(configured,room(roomId),'');
    if(!rec)throw new Error('Impossible de préparer la configuration.');
    Object.assign(rec,configured,{[configurationKey]:configuration,catalogPrice:configured.price,catalogTotalPrice:configured.totalPrice});
    const ids=commitSelectedRecords([rec],{showProject:false});
    if(!ids.length)throw new Error('Impossible d’ajouter la configuration au projet.');
    close();showView('project');
  }
  function shell(brand,body,footer=''){
    const meta=BRAND_META[brand];
    return `<div class="recor-configurator" role="dialog" aria-modal="true" aria-labelledby="brandConfigTitle">
      <div class="recor-config-head"><div><div class="eyebrow">${esc(brand)} · configuration guidée</div><h2 id="brandConfigTitle">${esc(meta.title)}</h2><p>${esc(meta.subtitle)}</p></div><button type="button" class="icon brand-config-close" aria-label="Fermer">×</button></div>
      ${body}${footer}<div class="recor-config-error" aria-live="polite"></div>
      <div class="recor-config-actions"><button type="button" class="btn ghost brand-config-cancel">Annuler</button><button type="button" class="btn primary brand-config-confirm">Ajouter la configuration</button></div>
    </div>`;
  }
  function mount(html){
    close();const overlay=document.createElement('div');overlay.id='brandConfigurator';overlay.className='recor-configurator-overlay';overlay.innerHTML=html;document.body.appendChild(overlay);
    overlay.querySelector('.brand-config-close').onclick=close;overlay.querySelector('.brand-config-cancel').onclick=close;overlay.addEventListener('click',e=>{if(e.target===overlay)close()});return overlay;
  }
  function field(id,label,values,current,labeler=v=>v){
    if(!values.length)return '';
    return `<label>${esc(label)}<select id="${id}">${values.map(v=>option(v,labeler(v),current)).join('')}</select></label>`;
  }
  function dimLabel(v){return [v.lengthMm&&`${v.lengthMm} mm`,v.widthMm&&`${v.widthMm} mm`,v.heightMm&&`${v.heightMm} mm`].filter(Boolean).join(' × ')||'Dimension non renseignée';}
  function chosen(select,values){const cur=select;return values.includes(cur)?cur:(values[0]??'');}

  /* Official French manufacturer taxonomy. No filter is claimed as a verified
   * SKU property unless supported by the original supplier tariff fields. */
  const BETTE_TREE=[
   {id:'baths',name:'Baignoires',url:'https://www.my-bette.com/fr/produits/baignoires',sections:[
     {name:'Type',items:[['Baignoires encastrables','baignoires-encastrable'],['Baignoires sous plan','baignoires-sous-plan'],['Baignoires îlot','baignoires-ilot'],['Baignoires avec tablier','baignoires-avec-tablier']]},
     {name:'Forme',items:[['Rectangulaires','baignoires-rectangulaires'],['Ovales','baignoires-ovales'],["D’angle",'baignoires-d-angle']]},
     {name:'Fonction',items:[['Balnéo','baignoires-baln%C3%A9o'],['Compactes','baignoires-compactes'],['Baignoires-douches','baignoire-douche'],['1 personne','baignoires-1-personne'],['2 personnes','baignoires-2-personnes']]}]},
   {id:'showers',name:'Receveurs de douche',url:'https://www.my-bette.com/fr/produits/receveurs-de-douche',sections:[
     {name:'Type',items:[['Extra-plats','receveur-de-douche-extra-plat'],['Surélevés','receveurs-de-douche-sureleves']]},
     {name:'Forme',items:[['Rectangulaires','receveurs-de-douche-rectangulaires'],['Quart de rond','receveurs-de-douche-en-quart-de-rond'],['Pentagonaux','receveurs-de-douche-pentagonaux']]}]},
   {id:'basins',name:'Vasques',url:'https://www.my-bette.com/fr/produits/vasques',sections:[
     {name:'Type',items:[['À encastrer','vasques-a-encastrer'],['Sous plan','vasques-sous-plan'],['Murales','vasques-murales'],['À poser','vasques-a-poser'],['En îlot','vasques-en-ilot']]},
     {name:'Forme',items:[['Rondes','vasques-rondes'],['Rectangulaires ou carrées','vasques-rectangulaires-ou-carrees']]}]},
   {id:'equipment',name:'Équipement et encastrement',url:'https://www.my-bette.com/fr/produits/equipement-encastrement',sections:[]},
   {id:'design',name:'Gammes design',url:'https://www.my-bette.com/fr/produits/gammes-design',sections:[{name:'Gammes officielles',items:[['BetteSuno','bettesuno'],['BetteArt','betteart'],['BetteLux','bettelux'],['BetteLoft','betteloft'],['BetteComodo','bettecomodo'],['BetteOne','betteone']]}]},
   {id:'news',name:'Nouveautés',url:'https://www.my-bette.com/fr/produits/nouveautes',sections:[]}
  ];
  // Photographs from the official French Bette configurator category cards
  // (my-bette.com/fr/service/configurateur), not of a chosen customer SKU.
  const BETTE_3D_URL='https://www.my-bette.com/fr/configurator/products';
  const BETTE_MEDIA=Object.freeze({
    baths:{image:'https://content.my-bette.com/content_pics/Service/Konfigurator/39180/image-thumb__39180__ProductAccessTeaserImage/Bette_Badelemente_Konfigurator_Badewanne_Freisteller.295384f0.webp',alt:'Baignoire Bette · illustration de catégorie'},
    showers:{image:'https://content.my-bette.com/content_pics/Service/Konfigurator/39181/image-thumb__39181__ProductAccessTeaserImage/Bette_Badelemente_Konfigurator_Duschwannen_Freisteller.5f475316.webp',alt:'Receveur Bette · illustration de catégorie'},
    basins:{image:'https://content.my-bette.com/content_pics/Service/Konfigurator/39179/image-thumb__39179__ProductAccessTeaserImage/Bette_Badelemente_Konfigurator_Waschtisch_Freisteller.6d17b737.webp',alt:'Vasque Bette · illustration de catégorie'},
    equipment:{image:'https://content.my-bette.com/content_pics/Produkte/Weitere%20Produktthemen/BetteLevel/Alt/47545/image-thumb__47545__NavigationTeaserImage/Bette_Badelemente_Produkte_BetteLevel_Ausrichten~-~media--cac93fe4--query.43181196.webp',alt:'Équipement technique Bette · illustration de gamme'},
    design:{image:'https://content.my-bette.com/content_pics/Produkte/Designlinien/4_BetteComodo/6762/image-thumb__6762__NavigationTeaserImage/Bette_Badelemente_Designlinien_BetteComodo_Header~-~media--cac93fe4--query.3838fb53.webp',alt:'Design Bette · illustration de gamme'},
    news:{image:'https://content.my-bette.com/content_pics/Produkte/Neuheiten/2021/23517/image-thumb__23517__NavigationTeaserImage/Bette_Badelemente_Neuheiten2021_BetteAir~-~media--cac93fe4--query.3d04000d.webp',alt:'BetteAir · illustration de nouveauté'}
  });
  const betteNavigation=()=>root.HydroBetteOfficialNavigation||{};
  const betteCategoryRecord=id=>betteNavigation().categories?.[id]||null;
  const betteFacetRecord=slug=>betteNavigation().facets?.[slug]||null;
  const bettePhotoHtml=(id,facet)=>{const m=BETTE_MEDIA[id],official=facet||betteCategoryRecord(id);
    const src=trustedImage(official?.image)||m?.image;
    return src?'<img class="bette-category-photo" src="'+esc(src)+'" alt="'+esc(official?.image?official.label||m?.alt:m?.alt)+'" loading="lazy" decoding="async">':'';};
  // Supplier tariff groups rarely include photos; choose official model-level assets
  // from the indexed manufacturer gallery, then a disclosed category illustration.
  const betteFamilyMedia=g=>root.HydroBetteFamilyGallery?.resolve(g?.family||g?.id,betteType(g))||null;
  const betteGroupCard=(g,official)=>{
    const familyPhoto=betteFamilyMedia(g),imported=trustedImage(g?.image),category=betteType(g);
    const fallback=trustedImage(BETTE_MEDIA[category]?.image||BETTE_MEDIA.design.image);
    const src=trustedImage(official?.image)||imported||trustedImage(familyPhoto?.image)||fallback;
    const scope=official?.image?'Photo fabricant · modèle / famille':imported?'Visuel catalogue · finition illustrative':
      familyPhoto?'Photo fabricant · modèle / famille':'Illustration de catégorie · famille non vérifiée';
    return '<button type="button" class="bette-family-card" data-bette-group="'+esc(g.id)+'"'+(official?.id?' data-bette-official-model="'+esc(official.id)+'"':'')+'>'+
      '<img class="bette-group-photo" data-bette-group-image src="'+esc(src)+'" data-bette-fallback="'+esc(fallback)+'"'+
      ' alt="Illustration '+esc(g.family||g.id)+'" loading="lazy" decoding="async">'+
      '<span class="bette-family-card-copy"><b>'+esc(official?.name||g.family||g.id)+'</b>'+
      '<small>'+((g.variants||[]).every(v=>v.tariffStatus==='unconfirmed-2027')?'Tarif 2027 non confirmé':'Configurer le modèle')+'</small>'+
      '<small class="bette-group-scope">'+esc(scope)+'</small></span></button>';
  };
  const wireBetteFamilyImages=container=>{
    container.querySelectorAll('[data-bette-group-image]').forEach(img=>{
      img.onerror=()=>{
        const fallback=img.dataset.betteFallback;
        if(!img.dataset.betteRetried&&fallback&&img.src!==fallback){
          img.dataset.betteRetried='1';img.src=fallback;
          img.alt='Illustration de la catégorie Bette';
          const note=img.closest('.bette-family-card')?.querySelector('.bette-group-scope');
          if(note)note.textContent='Illustration de catégorie · image du modèle indisponible';
        }else{
          img.onerror=null;img.removeAttribute('src');img.style.display='none';
          const note=img.closest('.bette-family-card')?.querySelector('.bette-group-scope');
          if(note)note.textContent='Visuel constructeur momentanément indisponible';
        }
      };
    });
  };
  function betteType(g){
   const official=betteNavigation().typeByGroup?.[g?.id];
   if(official)return official;
   // Only explicit catalogue category labels, never product wording such as
   // « baignoire-douche » or an installation accessory in a description.
   const cls=String(g?.category||g?.variants?.[0]?.category||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
   if(/^receveurs?(?: de douche)?$|^shower trays?$/.test(cls))return 'showers';
   if(/^baignoires?(?: et balneo)?$|^bathtubs?$/.test(cls))return 'baths';
   if(/^vasques?$|^lavabos?$|^washbasins?$/.test(cls))return 'basins';
   if(/^accessoires?$|^equipement(?: et encastrement)?$/.test(cls))return 'equipment';
   return 'unclassified';
  }
  const betteFacetMatches=(g,slug)=>!!betteFacetRecord(slug)?.models?.some(id=>
    betteNavigation().models?.[id]?.hits?.includes(g?.id));
  const betteListedModels=(record,groups)=>{
    const byId=new Map(groups.map(g=>[g.id,g]));
    return (record?.models||[]).map(id=>betteNavigation().models?.[id]).filter(Boolean).map(model=>{
      const list=(model.hits||[]).filter(id=>byId.has(id));
      return {...model,groups:list.map(id=>byId.get(id))};
    });
  };
  const betteUnpricedCard=(model,category)=>{
    const fallback=trustedImage(BETTE_MEDIA[category]?.image);
    const src=trustedImage(model.image)||fallback;
    return '<a class="bette-family-card bette-unpriced-card" data-bette-unpriced href="'+esc(model.page)+'" target="_blank" rel="noopener noreferrer">'+
      (src?'<img class="bette-group-photo" data-bette-group-image src="'+esc(src)+'" data-bette-fallback="'+esc(fallback)+'" alt="" loading="lazy" decoding="async">':'')+
      '<span class="bette-family-card-copy"><b>'+esc(model.name)+'</b><small>Non chiffrable dans Hydropolis</small><small class="bette-group-scope">Fiche officielle Bette ↗</small></span></a>';
  };
  const CARRODRAIN_TREE=[
   {id:'Essentials',name:'Essentials',description:'Caniveaux et siphons essentiels'},
   {id:'Invisibles',name:'Invisibles',description:'Solutions à carreler et invisibles'},
   {id:'Liquids',name:'Liquids',description:'Solutions pour sols coulés'},
   {id:'Accessoires',name:'Accessoires',description:'Étanchéité et accessoires · hors gammes principales'}
  ];
  function choiceTiles(id,values,current,labeler=v=>v){
   if(values.length<2||values.length>18)return '';
   return '<div class="brand-visual-choice" role="group" aria-label="'+esc(id)+'">'+values.map(v=>
    '<button type="button" data-brand-choice="'+esc(id)+'" data-brand-value="'+esc(v)+'" aria-pressed="'+(String(current)===String(v))+'">'+esc(labeler(v))+'</button>').join('')+'</div>';
  }
  function wireChoices(overlay){
   overlay.querySelectorAll('[data-brand-choice]').forEach(b=>b.onclick=()=>{
    const el=overlay.querySelector('#'+b.dataset.brandChoice);
    if(!el)return;el.value=b.dataset.brandValue;el.dispatchEvent(new Event('change',{bubbles:true}));
   });
  }
  function initialExactVariant(groups,product){
    const ref=String(product?.reference||'').trim();
    let group=groups.find(g=>g.id===product?.configGroup);
    // A catalogue card may have been moved to a different group. Prefer the
    // supplier's exact reference over an obsolete, cached group identifier.
    if(ref&&!(group?.variants||[]).some(v=>String(v.reference)===ref)){
      const match=groups.find(g=>(g.variants||[]).some(v=>String(v.reference)===ref));
      if(match)group=match;
    }
    const variant=ref?(group?.variants||[]).find(v=>String(v.reference)===ref)||null:null;
    return {group,variant};
  }
  // Digital swatches published by Bette (French colour guide / BetteAir).
  // The number is the key: name, surface and published RGB are not inferred.
  const BETTE_SWATCHES=Object.freeze({
    "000":["Blanc","brillant","#ffffff"],
    "001":["Pergamon","brillant","#e7dfd5"],
    "002":["Manhattan","brillant","#bbb8b6"],
    "003":["Bahama beige","brillant","#c9b4a3"],
    "004":["Edelweiß","mat","#ffffff"],
    "006":["Jasmin","mat","#ddd2c2"],
    "008":["Flanell","mat","#b5b2b1"],
    "009":["Ägäis","brillant","#d0d9d2"],
    "011":["Calypso","brillant","#639fa0"],
    "013":["Sunset","brillant","#bea19a"],
    "014":["Elfenbein","brillant","#dad0bc"],
    "015":["Capri","brillant","#c0ccd7"],
    "016":["Vert mousse","brillant","#aaa56b"],
    "020":["Soft cream","brillant","#e6d7c5"],
    "021":["Stella","mat","#c9bab4"],
    "023":["Bermuda Blue","brillant","#7794a3"],
    "029":["Chinchilla","mat","#cecccf"],
    "031":["Key West","brillant","#b4bdd3"],
    "035":["Ebony","mat","#414242"],
    "038":["Natura","brillant","#e1d0bb"],
    "040":["Curry","brillant","#d8a563"],
    "043":["Crocus","mat","#bbc9d4"],
    "044":["Reflet Grau","brillant","#c0bebe"],
    "046":["Caramel","brillant","#b69579"],
    "053":["Pearl","brillant","#84888d"],
    "056":["Noir","brillant","#3c3d3d"],
    "057":["Ruby red","brillant","#69464b"],
    "065":["Bali Brown","brillant","#6d625d"],
    "074":["Graphit","mat","#626566"],
    "077":["Magnolia","mat","#ddbdb5"],
    "086":["Anemone 77","mat","#d9bfa4"],
    "090":["Kaschmir","brillant","#9a897a"],
    "096":["Carneol","brillant","#b26f5c"],
    "112":["Kaspischgrün","brillant","#a7b09d"],
    "115":["Evergreen","brillant","#a4b18d"],
    "140":["Montblanc 756","mat","#e0e0de"],
    "287":["Starwhite","brillant","#efedeb"],
    "307":["Salvia","brillant","#9eb1ad"],
    "350":["Noir","brillant",null],
    "351":["Noir","mat",null],
    "400":["Raven","mat","#454647"],
    "401":["Anthracite","mat","#4f4d4d"],
    "402":["Slate","mat","#565656"],
    "403":["Smoke","mat","#595959"],
    "404":["Graphite","mat","#76716b"],
    "410":["Silver","mat","#b6b2af"],
    "412":["Quartz","mat","#969899"],
    "413":["Dust","mat","#aca8a7"],
    "414":["Flint","mat","#b9b5a7"],
    "415":["Cashmere","mat","#a89e94"],
    "416":["Stone","mat","#9b978f"],
    "417":["Hazel","mat","#958677"],
    "418":["Blue Satin","mat","#79889b"],
    "422":["Beige","mat","#d0c1ad"],
    "423":["Flax","mat","#d5ccbe"],
    "424":["Sand","mat","#c2b09b"],
    "425":["Greige","mat","#a89481"],
    "434":["Ebano","mat","#585656"],
    "438":["Taupe","mat","#756c60"],
    "439":["Cacao","mat","#7d7267"],
    "440":["Snow","mat","#ffffff"],
    "441":["Cream","mat","#e7ded1"],
    "646":["Chantoung","mat","#e3d8c9"],
    "788":["Daylight","brillant","#717c80"],
    "790":["Midnight","brillant","#2c2723"],
    "791":["Forest","brillant","#546745"],
    "807":["Blanc","mat","#ffffff"],
    "815":["Noir","mat","#000000"],
    "850":["Ivory","mat","#e2dbd1"],
    "852":["Elephant","mat","#9c99a0"],
    "853":["Carbon","mat","#443e42"],
  });
  function betteReferenceParts(value){
    const text=String(value??'').trim();
    const parts=/^([A-Z0-9]+)-([0-9]{3})([A-Z0-9]+(?:,[A-Z0-9]+)*)?$/i.exec(text);
    return parts?{reference:text,articleReference:parts[1],colorCode:parts[2]}:null;
  }
  function composeBetteOrderReference({articleReference,colorCode,characteristicCode,orderedOptionCodes=[],bespoke}={}){
    // Page 5 of the Bette tariff: characteristics first, then options in
    // manufacturer's priority order. Never derive suffixes from labels.
    const article=String(articleReference??'').trim(),color=String(colorCode??'').trim();
    if(bespoke||!/^(?=[A-Z0-9]{4}$)[A-Z0-9]+$/i.test(article)||!/^\d{3}$/.test(color)||!Array.isArray(orderedOptionCodes))return '';
    const suffixes=characteristicCode?[characteristicCode,...orderedOptionCodes]:orderedOptionCodes;
    if(suffixes.some(code=>typeof code!=='string'||!/^[A-Z0-9]+$/i.test(code))||new Set(suffixes).size!==suffixes.length)return '';
    return article+'-'+color+suffixes.join(',');
  }
  function betteOrderReference(variant){
    // Existing tariff rows are already ordered. Preserve case, suffixes and
    // leading zeroes; validation must never turn a grey variant into white.
    if(variant?.bespoke||variant?.orderParts?.bespoke)return '';
    return betteReferenceParts(variant?.reference)?.reference||
      (variant?.orderParts?composeBetteOrderReference(variant.orderParts):'');
  }
  function betteColorKey(variant){
    const code=betteReferenceParts(betteOrderReference(variant))?.colorCode;
    return code?'code:'+code:'label:'+(variant?.color||'Standard');
  }
  function betteColorChoice(variant){
    const key=betteColorKey(variant),code=key.startsWith('code:')?key.slice(5):'';
    const swatch=Object.hasOwn(BETTE_SWATCHES,code)?BETTE_SWATCHES[code]:null;
    const label=swatch?.[0]||variant?.color||'Standard';
    const surface=swatch?.[1]||'',value=swatch?.[2]||'';
    return {key,code,label,surface,value,title:[label,code,surface].filter(Boolean).join(' · ')};
  }
  function betteColorChoices(choices,current){
    if(!choices.length)return '';
    return '<fieldset class="bette-swatch-panel"><legend>Nuancier Bette · couleurs disponibles</legend>'+
      '<div class="bette-swatches">'+choices.map(c=>
        '<button type="button" class="bette-color-swatch" data-brand-choice="bcColor" data-brand-value="'+esc(c.key)+
        '" aria-pressed="'+(current===c.key)+'" title="'+esc(c.title)+'">'+
        '<span class="bette-swatch-dot'+(c.surface==='brillant'?' is-gloss':'')+(c.value?'':' is-missing')+'" aria-hidden="true"'+
        (c.value?' style="--bette-color:'+esc(c.value)+'"':'')+'></span>'+
        '<span><b>'+esc(c.label)+'</b><small>'+esc([c.code,c.surface,!c.value?'Pas d’aperçu officiel':''].filter(Boolean).join(' · '))+'</small></span></button>').join('')+
      '</div><p>Teintes numériques indicatives. <a href="https://www.my-bette.com/fr/inspiration/couleurs" target="_blank" rel="noopener noreferrer">Nuancier fabricant ↗</a></p></fieldset>';
  }
  function betteTariffStatus(variant){
    const checked=variant?.tariffSourceYear===2027;
    return {
      confirmed:checked,
      pending:variant?.tariffStatus==='unconfirmed-2027',
      leadTime:checked&&variant.stockFrance72h===true?'72 h':'',
      source:checked?'Tarif Bette France HT · 01/01/2027':'Tarif Bette précédent',
      page:checked?Number(variant.tariffSourcePage)||null:null
    };
  }
  const BETTE_ACCESSORY_GROUPS=Object.freeze({
    handles:'Poignées',frame:'Rebords relevés',whirl:'Système balnéo',tubpillow:'Coussins de baignoire',
    upholstery:'Habillage tissu obligatoire',spillover:'Vidage et trop-plein',mountsupport:'Aides à l’installation',sealing:'Étanchéité'
  });
  const BETTE_DRAIN_PHOTOS=new Set('B524 B525 B568 B577 B580 B581 B594 B597 B598 B599 B600 B601 B602 B603 B604 B605 B606 B607 B616 B631 B637 B638 B640 B641 B642 B643'.split(' '));
  const betteDrainPhoto=reference=>{
    const ref=String(reference||'').match(/^(B\d{3})(?:-|$)/i)?.[1]?.toUpperCase();
    if(['B531','B533','B614','B615','B617','B618','B619','B620','B625','B626','B629','B630'].includes(ref))return '/bette-drains/'+ref+'.webp';
    return BETTE_DRAIN_PHOTOS.has(ref)?'/bette-drains/'+ref+'.jpg':'';
  };
  const BETTE_DRAIN_PLANS=new Set('B580 B581 B616 B640 B641 B642 B643'.split(' '));
  const betteDrainPlan=ref=>{const base=String(ref||'').split('-')[0];return base==='B533'?'/bette-drains/B533-plan.webp':BETTE_DRAIN_PLANS.has(base)?'/bette-drains/'+base+'-plan.jpg':'';};
  function betteDrainColor(item){
    return String(item?.colorCode??String(item?.reference||'').match(/^B\d{3}-(\d{3})(?:[A-Z0-9,]*)$/i)?.[1]??'');
  }
  function betteDrainSurface(item){
    return String(item?.surfaceCode??({AX:'AS',AY:'AE'}[String(item?.reference||'').match(/^B\d{3}-\d{3}(AX|AY)$/i)?.[1]?.toUpperCase()]||''));
  }
  const BETTE_CLASSIC_CHROME=new Set(['B531','B600','B601','B602','B603','B604','B605','B606','B607','B619','B620']);
  function betteClassicChrome(item){
    const ref=String(item?.reference||'');
    return betteDrainColor(item)==='901'&&BETTE_CLASSIC_CHROME.has(ref.split('-')[0]);
  }
  function betteDrainFills(item){
    const base=String(item?.reference||'').split('-')[0];
    return ['B531','B533','B604','B605','B606','B607','B615','B616','B618','B620','B626','B641','B643'].includes(base)||
      /remplissage|fontaine/i.test(String(item?.label||''));
  }
  function betteDrainMatches(item,color,surface,surfaceSensitive){
    if(!item||!color||betteDrainColor(item)!==color)return false;
    const required=surfaceSensitive?surface:'';
    return betteDrainSurface(item)===required;
  }
  function betteAccessoryChoices(data,group,variant,requested={}){
    const ref=betteOrderReference(variant),parts=betteReferenceParts(ref);
    const isStarlet=group==='bettestarlet';
    const model=parts&&(data?.groups?.[group]?.[parts.articleReference.toUpperCase()]||(isStarlet&&data?.variants?.[parts.articleReference]));
    if(!model)return null;
    const expected=(model.dimensionsMm||[]).map(Number);
    const supplied=[Number(variant?.lengthMm),Number(variant?.widthMm)].filter(n=>n>0);
    if(expected.length===2&&supplied.length===2&&expected.slice().sort((a,b)=>a-b).join(',')!==supplied.sort((a,b)=>a-b).join(','))return null;
    const available={};
    const selected={};
    const surface=ref.slice(parts.articleReference.length+4);
    const coating=surface.match(/(?:^|,)(AS|AE)(?:,|$)/)?.[1]||'';
    const surfaceSensitive=!!model.surfaceSensitiveDrain||(model.categories.spillover||[]).some(code=>betteDrainSurface(data.items?.[code]));

    const encoded=new Set(surface.toUpperCase().split(',').filter(Boolean));
    const validFactoryOption=item=>isStarlet||model.factoryOptionsVerified||!item?.bathSuffix||encoded.has(String(item.bathSuffix).toUpperCase());
    const valid=(key,code)=>model.categories[key]?.includes(code)&&data.items?.[code]&&validFactoryOption(data.items[code]);
    const whirl=valid('whirl',requested.whirl)?requested.whirl:'';
    for(const key of Object.keys(BETTE_ACCESSORY_GROUPS)){
      const codes=model.categories[key]||[];
      available[key]=codes.filter(code=>data.items?.[code]&&!(whirl&&(key==='spillover'||code==='B23-1500'))&&
        (key!=='spillover'||betteDrainMatches(data.items[code],parts.colorCode,coating,surfaceSensitive)||
          (!surfaceSensitive&&(betteClassicChrome(data.items[code])||
            (model.officialBathDrainId&&betteDrainColor(data.items[code])==='901')))));
      // Factory suffix composition is applied only when its manufacturer order is verified.
      if(!isStarlet&&!model.factoryOptionsVerified)available[key]=available[key].filter(code=>validFactoryOption(data.items[code]));
      if(key==='mountsupport')selected[key]=Array.isArray(requested[key])?
        [...new Set(requested[key])].filter(code=>available[key].includes(code)):[];
      else if(available[key].includes(requested[key]))selected[key]=requested[key];
    }
    const items=Object.values(selected).flat().map(code=>data.items[code]);
    // The verified standard row already contains any priced surface suffix.
    // Manufacturer order: raised edge, surface, handle hole, whirl system.
    if(isStarlet&&surface&&!/^(AS|PLUS|1GR)$/.test(surface))return null;
    if(isStarlet&&surface==='AS'&&parts.colorCode!=='000')return null;
    const suffix=[data.items[selected.frame]?.bathSuffix,surface,
      data.items[selected.handles]?.bathSuffix,data.items[selected.whirl]?.bathSuffix].filter(Boolean);
    const orderReference=(isStarlet||model.factoryOptionsVerified)?composeBetteOrderReference({...parts,orderedOptionCodes:[...new Set(suffix)]}):ref;
    const surcharge=data.items[selected.frame]?.price||0;
    const linked=items.filter(item=>item.reference!==selected.frame);
    return {selected,available,orderReference,surcharge,linked,
      upcharge:items.reduce((sum,item)=>sum+item.price,0),whirl:!!whirl,model,colorCode:parts.colorCode,isStarlet};
  }
  function betteAccessoryHtml(data,plan){
    if(!plan)return '';
    const display=item=>[item.label,item.reference,money(item.price)+' HT'].join(' · ');
    const control=key=>{
      const choices=plan.available[key];
      const label=BETTE_ACCESSORY_GROUPS[key];
      if(!choices.length)return '<p><b>'+esc(label)+'</b> · '+(key==='spillover'?(plan.whirl?'Inclus dans le système balnéo':plan.model.officialBathDrainId?'Aucun vidage séparé assorti ou chromé proposé par Bette pour cette configuration':'Aucun vidage assorti vérifié pour cette configuration'):(key==='handles'&&!plan.isStarlet&&(plan.model.categories.handles||[]).length?'Choisissez d’abord une référence avec perçage pour poignée':'Aucune option vérifiée pour cet article'))+'</p>';
      if(key==='spillover'){
        const current=plan.selected[key]||'';
        const card=code=>{
          const item=data.items[code],photo=betteDrainPhoto(item.reference),drawing=betteDrainPlan(item.reference);
          const shade=betteDrainColor(item)==='901'?'Chromé · 901':('Assorti · '+plan.colorCode);
          return '<label class="bette-drain-card"><input type="radio" name="bette-drain" data-bette-accessory="spillover" value="'+esc(code)+'"'+(current===code?' checked':'')+'>'+
            ((photo||drawing)?'<span class="bette-drain-figures">'+(photo?'<img loading="lazy" src="'+esc(photo)+'" alt="Photo du mécanisme '+esc(item.reference)+'">':'')+(drawing?'<img loading="lazy" src="'+esc(drawing)+'" alt="Schéma coté '+esc(item.reference)+'">':'')+'</span>':'')+
            '<span><b>'+esc(item.label)+'</b><small>'+esc(shade)+'</small><small>'+esc(item.reference)+' · '+esc(money(item.price))+' HT</small></span></label>';
        };
        const drainGroups=[[false,'Évacuation et trop-plein'],[true,'Avec remplissage']].map(([fill,title])=>{
          const refs=choices.filter(code=>betteDrainFills(data.items[code])===fill)
            .sort((a,b)=>Number(betteDrainColor(data.items[a])==='901')-Number(betteDrainColor(data.items[b])==='901'));
          return refs.length?'<h4 class="bette-drain-title">'+esc(title)+'</h4><div class="bette-drain-grid">'+refs.map(card).join('')+'</div>':'';
        }).join('');
        return '<fieldset class="bette-drain-field"><legend>'+esc(label)+' · '+choices.length+' '+(choices.length===1?'option compatible':'options compatibles')+'</legend>'+
         '<label class="bette-drain-none"><input type="radio" name="bette-drain" data-bette-accessory="spillover" value=""'+(!current?' checked':'')+'><span>Sans vidage ajouté</span></label>'+
         drainGroups+'<small>Les photos montrent le mécanisme ; la référence indique la finition commandée.</small>'+
         (plan.model.officialBathDrainId?'<small>Compatibilité vérifiée chez Bette France pour cette dimension.</small>':'')+
         '</fieldset>';
      }
      if(key==='mountsupport')return '<fieldset class="bette-swatch-panel"><legend>'+esc(label)+'</legend>'+
        choices.map(code=>'<label class="brand-accessory-option"><input type="checkbox" data-bette-accessory="'+key+'" value="'+esc(code)+'"'+(plan.selected[key].includes(code)?' checked':'')+'>'+esc(display(data.items[code]))+'</label>').join('')+
        (plan.whirl?'<p>Pieds inclus dans le système balnéo.</p>':'')+'</fieldset>';
      return '<label>'+esc(label)+'<select data-bette-accessory="'+key+'">'+option('',key==='upholstery'?'Choisir le tissu obligatoire':'Aucun',plan.selected[key]||'')+
        choices.map(code=>option(code,display(data.items[code]),plan.selected[key]||'')).join('')+'</select>'+(key==='spillover'?'<small>Vidage non inclus hors système balnéo.</small>':'')+'</label>';
    };
    return [[3,'Équipement',['upholstery','handles','frame','whirl','tubpillow']],[4,'Drainage',['spillover']],[5,'Installation',['mountsupport','sealing']]]
      .filter(([, ,keys])=>keys.some(key=>Object.hasOwn(plan.model.categories,key)))
      .map(([step,label,keys])=>'<section class="recor-config-section"><div class="recor-config-title"><b>'+step+'. '+esc(label)+'</b><span>Tarif Bette France 2027 HT</span></div><div class="v1146-field-grid">'+keys.filter(key=>Object.hasOwn(plan.model.categories,key)).map(control).join('')+'</div></section>').join('');
  }
  async function openBette(p,roomId){
    const [data,accessoryData]=await Promise.all([loadJson(BRAND_META.Bette),loadJson({chunks:['/brand-data/bette-compatible-accessories-01.b64']}).catch(()=>loadJson('/bette-starlet-accessories.json').catch(()=>null))]);const groups=data.groups||[];if(!groups.length)throw new Error('Catalogue Bette vide.');
    const savedBase=p?.betteConfiguration?.baseReference;
    const original=initialExactVariant(groups,savedBase?{...p,reference:savedBase}:p);
    const selected=original.variant;
    const draft={group:original.group?.id||p?.configGroup||'',model:selected?.model||'',dim:selected?dimLabel(selected):'',color:betteColorKey(selected),option:selected?.option||'Standard',reference:selected?.reference||''};
    if(!groups.some(g=>g.id===draft.group))draft.group=groups.find(g=>g.family===p?.collection)?.id||groups[0].id;
    let overlay,step='families',kind='showers',groupSection='all',activeListedModel=null,visibleGroupIds=null,returnFromConfig=null,activeVisualRef='',accessoryDraft={...(p?.betteConfiguration?.accessories||{})},accessoryFamily='';
    const modelPhotos=new Map(),exactImages=new Map();
    const betteModelName=(g,v)=>{
      const byVariant=String(v?.model||'').trim(),byFamily=String(g?.family||'').trim();
      return /^bette/i.test(byVariant)?byVariant:/^bette/i.test(byFamily)?byFamily:'';
    };
    const betteModelCategory=g=>{
      const v=betteType(g);
      return ['baths','showers','basins'].includes(v)?v:
        ['baths','showers','basins'].includes(kind)?kind:'';
    };
    const bettePictureKey=(g,v)=>[betteModelCategory(g),betteModelName(g,v),String(g?.family||'')].join('|');
    const officialBettePreview=(g,v)=>{
      const verified=exactImages.get(String(v?.reference||''));
      if(verified)return '<div class="brand-config-media bette-official-model-media">'+
        '<img src="'+esc(verified.image)+'" alt="Rendu officiel 3D vérifié du produit '+esc(v.reference)+'" loading="lazy">'+
        '<small>Visuel 3D capturé depuis la configuration Bette '+esc(v.reference)+' · '+esc(verified.lengthMm)+' × '+esc(verified.widthMm)+' mm · '+esc(verified.color)+'.</small></div>';
      const picture=modelPhotos.get(bettePictureKey(g,v));
      const familyPicture=betteFamilyMedia(g);
      if(v?.image)return mediaPreview('Bette',p,g,v);
      const src=picture?.image||familyPicture?.image;
      if(!src)return mediaPreview('Bette',p,g,v);
      const modelName=picture?.name||familyPicture.name,modelPage=picture?.page||familyPicture.page;
      return '<div class="brand-config-media bette-official-model-media">'+
        '<img src="'+esc(src)+'" alt="Photographie officielle du modèle '+esc(modelName)+'" loading="lazy">'+
        '<small>Photo du modèle / famille '+esc(modelName)+' · couleur et dimensions de la référence non vérifiées.</small>'+
        '<a href="'+esc(modelPage)+'" target="_blank" rel="noopener noreferrer">Fiche produit Bette vérifiée</a></div>';
    };
    const fetchExactBetteImage=(g,v)=>{
      const helper=root.HydroBetteExactRenders,ref=String(v?.reference||'');
      if(!ref||v?.requiredAccessoryCategories?.includes('upholstery')||!helper?.find||exactImages.has(ref))return;
      exactImages.set(ref,null);
      void helper.find(v).then(result=>{
        if(!result)return;
        exactImages.set(ref,result);
        if(step==='config'&&overlay?.isConnected&&draft.group===g.id&&activeVisualRef===ref)render();
      }).catch(()=>{});
    };
    const fetchBettePicture=(g,v)=>{
      const helper=root.HydroBetteOfficialMedia,category=betteModelCategory(g),name=betteModelName(g,v);
      if(!helper?.lookup||!category||!name)return;
      const key=bettePictureKey(g,v);
      if(modelPhotos.has(key))return;
      modelPhotos.set(key,null);
      void helper.lookup(category,name,g.family,{slug:g.id}).then(result=>{
        if(!result)return;
        modelPhotos.set(key,result);
        if(step==='config'&&overlay?.isConnected&&draft.group===g.id&&draft.model===v.model)render();
      }).catch(()=>{});
    };
    const category=(id)=>BETTE_TREE.find(x=>x.id===id)||BETTE_TREE[0];
    const openFamilies=()=>{
      step='families';
      const content='<div class="brand-path"><b>BETTE · configurateur visuel</b></div>'+
        '<section class="bette-showcase-hero"><div><span class="bette-showcase-label">CONFIGURATEUR BETTE</span>'+
        '<h3>Explorez les collections</h3><p>Choisissez une catégorie illustrée, trouvez le modèle et configurez sa référence tarifaire dans Hydropolis.</p>'+
        '<small>Hydropolis recherche le visuel correspondant au modèle et utilise uniquement les rendus de couleur et dimensions explicitement vérifiés dans le configurateur constructeur. Aucun renvoi vers Bette n’est nécessaire.</small></div>'+
        bettePhotoHtml('baths')+'</section>'+
        '<div class="bette-category-grid">'+BETTE_TREE.map(x=>'<button type="button" class="bette-category-card" data-bette-family="'+esc(x.id)+'">'+
          bettePhotoHtml(x.id)+'<span class="bette-category-copy"><b>'+esc(x.name)+'</b><small>Explorer les modèles</small></span></button>').join('')+'</div>'+
       (selected?'<button type="button" class="brand-restore-sku" data-bette-restore>Reprendre la configuration enregistrée · '+esc(selected.reference)+'</button>':'')+
       '<a class="brand-site-link" href="https://www.my-bette.com/fr/produits/" target="_blank" rel="noopener noreferrer">Catalogue officiel Bette</a>';
      overlay=overlay||mount(shell('Bette',content));overlay.innerHTML=shell('Bette',content);
      overlay.querySelector('.brand-config-close').onclick=close;overlay.querySelector('.brand-config-cancel').onclick=close;overlay.querySelector('.brand-config-confirm').style.display='none';
      overlay.querySelectorAll('[data-bette-family]').forEach(x=>x.onclick=()=>{kind=x.dataset.betteFamily;groupSection='all';openSections()});
      overlay.querySelector('[data-bette-restore]')?.addEventListener('click',()=>{activeListedModel=null;visibleGroupIds=null;returnFromConfig=openFamilies;step='config';render()});
    };
    const displayListed=(rows,cid)=>rows.map(m=>m.groups.length?
      m.groups.map(g=>betteGroupCard(g,m)).join(''):betteUnpricedCard(m,cid)).join('');
    const bindGroups=(ids,back)=>overlay.querySelectorAll('[data-bette-group]').forEach(x=>x.onclick=()=>{
      if(draft.group!==x.dataset.betteGroup){draft.group=x.dataset.betteGroup;draft.model=draft.dim=draft.color=draft.option=draft.reference='';}
      activeListedModel=betteNavigation().models?.[x.dataset.betteOfficialModel]||null;
      visibleGroupIds=activeListedModel?.hits?.filter(id=>ids.includes(id))||ids;
      returnFromConfig=back;step='config';render();
    });
    const showNavigation=(content,back)=>{
      overlay=overlay||mount(shell('Bette',content));overlay.innerHTML=shell('Bette',content);
      overlay.querySelector('.brand-config-close').onclick=close;overlay.querySelector('.brand-config-cancel').onclick=close;
      overlay.querySelector('.brand-config-confirm').style.display='none';
      wireBetteFamilyImages(overlay);
      overlay.querySelector('[data-bette-back]').onclick=back;
    };
    const openFacet=(section,slug,label)=>{
      step='facet';const cat=category(kind),record=betteFacetRecord(slug);
      const listed=betteListedModels(record,groups),ids=listed.flatMap(x=>x.groups.map(g=>g.id));
      const title=record?.label||label;
      const subtitle=record?.listVerified?listed.length+' modèle(s) listé(s) sur la page française Bette.':
        'La liste de modèles de cette sous-catégorie n’a pas pu être confirmée.';
      const content='<div class="brand-path"><button type="button" data-bette-back="sections">'+esc(cat.name)+'</button><span>›</span><b>'+esc(title)+'</b></div>'+
        '<div class="bette-section-heading">'+bettePhotoHtml(cat.id,record)+'<div><h3>'+esc(title)+'</h3><p class="brand-note">'+esc(subtitle)+'</p></div></div>'+
        (listed.length?'<div class="brand-category-grid">'+displayListed(listed,cat.id)+'</div>':
          '<p class="brand-note" role="status">Aucun modèle confirmé pour ce filtre.</p>')+
        '<a class="brand-site-link" href="'+esc(record?.url||cat.url+'/'+slug)+'" target="_blank" rel="noopener noreferrer">Voir cette sous-catégorie sur le site officiel</a>';
      showNavigation(content,openSections);
      bindGroups(ids,()=>openFacet(section,slug,label));
    };
    const openSections=()=>{
      step='sections';const cat=category(kind),official=betteCategoryRecord(kind);
      const idsOfFacets=cat.sections.flatMap(s=>s.items.map(x=>x[1]));
      const curated=kind==='design'?{models:[...new Set(idsOfFacets.flatMap(slug=>betteFacetRecord(slug)?.models||[]))]}:official;
      const listed=betteListedModels(curated,groups),ids=listed.flatMap(x=>x.groups.map(g=>g.id));
      const sections=cat.sections.map(x=>'<section class="brand-official-facets"><h3>'+esc(x.name)+'</h3><div class="brand-official-links">'+x.items.map(([name,slug])=>{
         const record=betteFacetRecord(slug);
         return '<button type="button" data-bette-facet="'+esc(slug)+'" data-bette-facet-group="'+esc(x.name)+'">'+esc(name)+
           (record?.listVerified?'<small>'+record.models.length+'</small>':'')+'</button>';
      }).join('')+'</div></section>').join('');
      const content='<div class="brand-path"><button data-bette-back="families">Produits</button><span>›</span><b>'+esc(cat.name)+'</b></div>'+
        '<div class="bette-section-heading">'+bettePhotoHtml(cat.id)+'<div><h3>'+esc(cat.name)+'</h3>'+
        '<p class="brand-note">Modèles et filtres repris des pages officielles Bette France.</p>'+
        '<small>Les photos de cette page illustrent les gammes. Le visuel d’une finition n’est présenté comme exact qu’après vérification.</small></div></div>'+sections+
        '<div class="brand-official-facets"><h3>Modèles du site Bette France</h3>'+
         (listed.length?'<div class="brand-category-grid">'+displayListed(listed,cat.id)+'</div>':
          '<p class="brand-note">Pas de liste de modèles vérifiée pour cette rubrique.</p>')+
         '<button type="button" class="brand-restore-sku" data-bette-unclassified>Autres références du tarif · hors listes vérifiées</button></div>'+
         '<a class="brand-site-link" href="'+esc(official?.url||cat.url)+'" target="_blank" rel="noopener noreferrer">Voir '+esc(cat.name)+' chez Bette</a>';
      showNavigation(content,openFamilies);
      overlay.querySelectorAll('[data-bette-facet]').forEach(button=>button.onclick=()=>openFacet(button.dataset.betteFacetGroup,button.dataset.betteFacet,
        cat.sections.flatMap(x=>x.items).find(([,slug])=>slug===button.dataset.betteFacet)?.[0]||button.textContent));
      bindGroups(ids,openSections);
      overlay.querySelector('[data-bette-unclassified]').onclick=openUnclassified;
    };
    const openUnclassified=()=>{
      step='unclassified';
      const listed=new Set(Object.values(betteNavigation().models||{}).flatMap(m=>m.hits||[]));
      const unknown=groups.filter(g=>!listed.has(g.id));
      const content='<div class="brand-path"><button data-bette-back="sections">Produits</button><span>›</span><b>Autres références du tarif</b></div>'+
       '<p class="brand-note">Références du tarif qui ne sont pas rattachées à un modèle des listes Bette France, par exemple certaines variantes d’installation.</p>'+
       '<div class="brand-category-grid">'+unknown.map(g=>betteGroupCard(g)).join('')+'</div>';
      overlay=overlay||mount(shell('Bette',content));overlay.innerHTML=shell('Bette',content);
      overlay.querySelector('.brand-config-close').onclick=close;overlay.querySelector('.brand-config-cancel').onclick=close;overlay.querySelector('.brand-config-confirm').style.display='none';
      wireBetteFamilyImages(overlay);
      overlay.querySelector('[data-bette-back]').onclick=openSections;
      bindGroups(unknown.map(g=>g.id),openUnclassified);
    };
    const render=()=>{
      const g=groups.find(x=>x.id===draft.group)||groups[0];
      const verifiedArticles=activeListedModel?.articlesByGroup?.[g.id];
      const all=(g.variants||[]).filter(v=>!verifiedArticles||verifiedArticles.includes(v.reference.slice(0,4)));
      const models=uniq(all.map(v=>v.model));draft.model=chosen(draft.model,models);let rows=all.filter(v=>v.model===draft.model);
      const dims=uniq(rows.map(dimLabel));draft.dim=chosen(draft.dim,dims);rows=rows.filter(v=>dimLabel(v)===draft.dim);
      const byColor=new Map(rows.map(v=>{const c=betteColorChoice(v);return [c.key,c]}));
      const colors=[...byColor.keys()];draft.color=chosen(draft.color,colors);rows=rows.filter(v=>betteColorKey(v)===draft.color);
      const mapped=g.id==='bettestarlet'&&rows.some(v=>betteAccessoryChoices(accessoryData,g.id,v));
      const opts=uniq(rows.filter(v=>!mapped||betteReferenceParts(v.reference)?.reference.endsWith('1GR')!==true).map(v=>v.option||'Standard'));draft.option=chosen(draft.option,opts);rows=rows.filter(v=>(v.option||'Standard')===draft.option);
      const refs=rows.map(v=>v.reference);draft.reference=chosen(draft.reference,refs);const exact=rows.find(v=>v.reference===draft.reference)||rows[0];
      if(accessoryFamily!==g.id){if(accessoryFamily)accessoryDraft={};accessoryFamily=g.id;}
      let accessoryPlan=betteAccessoryChoices(accessoryData,g.id,exact,accessoryDraft);
      if(accessoryPlan)accessoryDraft=accessoryPlan.selected;
      const tariff=betteTariffStatus(exact);
      const finalReference=accessoryPlan?.orderReference||betteOrderReference(exact);
      activeVisualRef=finalReference;
      const visualVariant=exact&&{...exact,reference:finalReference,...(finalReference===exact.reference?{}:{image:'',images:[]})};
      const finalPrice=Number(exact?.price)+(accessoryPlan?.upcharge||0);
      const stock72=tariff.leadTime&&finalReference===exact?.reference;
      const body=`<div class="brand-path"><button class="bette-back-to-families" type="button">← Familles</button><span>›</span><b>${esc(g.family)}</b></div>
      <div class="bette-config-header"><div><strong>${esc(g.family||g.id)}</strong><small>Modèle → dimensions → couleur → options → référence fabricant.</small></div>
      <small>Visuel constructeur importé automatiquement · rendu exact si la configuration est vérifiée</small></div>
      <div class="recor-config-section"><div class="recor-config-title"><b>1. Produit</b><span>Famille Bette</span></div><div class="v1146-field-grid">${field('bcGroup','Produit',(visibleGroupIds?.includes(g.id)?visibleGroupIds:groups.map(x=>x.id)),g.id,id=>groups.find(x=>x.id===id)?.family||id)}${field('bcModel','Version',models,draft.model)}${field('bcDim','Dimensions',dims,draft.dim)}${field('bcColor','Couleur',colors,draft.color,c=>byColor.get(c).title)}${accessoryPlan?.isStarlet?'':(accessoryPlan?'':field('bcOption','Option / équipement',opts,draft.option))+field('bcRef','Référence fabricant',refs,draft.reference)}</div>${betteColorChoices([...byColor.values()],draft.color)}</div>
      ${accessoryPlan?'<section class="recor-config-section"><div class="recor-config-title"><b>2. '+(accessoryPlan.isStarlet?'Surfaces':'Variante du produit')+'</b><span>Codes fabricant</span></div>'+field('bcOption',accessoryPlan.isStarlet?'Option de surface':'Finition de surface ou caractéristiques',opts,draft.option)+(accessoryPlan.isStarlet?'<p>Antidérapant Sense (+102 € HT) : blanc 000 uniquement, incompatible avec Glasur Plus. Glasur Plus : +175 € HT.</p>':'')+'</section>'+betteAccessoryHtml(accessoryData,accessoryPlan):''}
      <div class="recor-config-summary">${officialBettePreview(g,visualVariant)}<div><b>${tariff.pending?'Prix 2027 sur demande':money(finalPrice)+' HT'}</b><span>${esc(exact?.designation||g.family)}</span><small>Réf. ${esc(finalReference||'À confirmer auprès de Bette')} · ${esc(tariff.source)}${tariff.page?' · p. PDF '+tariff.page:''}</small>${stock72?'<small class="bette-stock-badge">Stock France annoncé · délai devis : 72 h</small>':''}${tariff.pending?'<small role="status">Cette variante est absente du tarif 2027 vérifié. Confirmez le prix auprès de Bette avant de la chiffrer.</small>':''}<small>Un rendu 3D est présenté comme exact seulement si sa référence, ses dimensions et sa couleur correspondent au tarif. Sinon, la photo de modèle est identifiée comme illustrative.</small></div></div>`;
      overlay=overlay||mount(shell('Bette',body));if(overlay.innerHTML!==shell('Bette',body))overlay.innerHTML=shell('Bette',body);
      overlay.querySelector('.brand-config-close').onclick=close;overlay.querySelector('.brand-config-cancel').onclick=close;
      overlay.querySelector('.bette-back-to-families').onclick=returnFromConfig||openSections;
      const modelChoices=choiceTiles('bcModel',models,draft.model);
      if(modelChoices)overlay.querySelector('#bcModel')?.closest('label')?.insertAdjacentHTML('afterend',modelChoices);
      const map={bcGroup:'group',bcModel:'model',bcDim:'dim',bcColor:'color',bcOption:'option',bcRef:'reference'};
      Object.entries(map).forEach(([id,key])=>{const el=overlay.querySelector('#'+id);if(el)el.onchange=()=>{draft[key]=el.value;if(key==='group'){draft.model=draft.dim=draft.color=draft.option=draft.reference=''}else if(key==='model'){draft.dim=draft.color=draft.option=draft.reference=''}else if(key==='dim'){draft.color=draft.option=draft.reference=''}else if(key==='color'){draft.option=draft.reference=''}else if(key==='option'){draft.reference=''}render()}});
      wireChoices(overlay);
      // Re-render recalculates both the actual tariff row and the select. Keep
      // keyboard focus on the active swatch rather than returning to the page.
      overlay.querySelectorAll('.bette-color-swatch').forEach(button=>{
        const pick=button.onclick;
        button.onclick=()=>{
          pick();
          overlay.querySelector('.bette-color-swatch[aria-pressed="true"]')?.focus({preventScroll:true});
        };
      });
      overlay.querySelectorAll('[data-bette-accessory]').forEach(el=>el.onchange=()=>{
        const key=el.dataset.betteAccessory;
        accessoryDraft[key]=el.type==='checkbox'?[...overlay.querySelectorAll('[data-bette-accessory="'+key+'"]:checked')].map(x=>x.value):el.value;
        const value=el.value;
        render();
        [...overlay.querySelectorAll('[data-bette-accessory="'+key+'"]')].find(x=>x.tagName==='SELECT'||x.value===value)?.focus({preventScroll:true});
      });
      fetchBettePicture(g,visualVariant);
      fetchExactBetteImage(g,visualVariant);
      const confirm=overlay.querySelector('.brand-config-confirm');
      confirm.disabled=!exact||tariff.pending||!!exact.requiredAccessoryCategories?.some(key=>!accessoryPlan?.selected[key]);
      if(exact?.requiredAccessoryCategories?.some(key=>!accessoryPlan?.selected[key]))overlay.querySelector('.recor-config-error').textContent='Choisissez l’habillage tissu obligatoire avant l’ajout.';
      confirm.onclick=()=>{try{
        const selected=rows.find(v=>v.reference===draft.reference)||exact;if(!selected)throw new Error('Référence Bette introuvable.');
        const selectedTariff=betteTariffStatus(selected);
        if(selectedTariff.pending)throw new Error('Tarif 2027 non confirmé pour cette référence.');
        const plan=betteAccessoryChoices(accessoryData,g.id,selected,accessoryDraft);
        if(selected.requiredAccessoryCategories?.some(key=>!plan?.selected[key]))throw new Error('Choisissez l’habillage tissu obligatoire avant l’ajout.');
        const orderReference=plan?.orderReference||betteOrderReference(selected);
        if(!orderReference)throw new Error('Référence de commande Bette à confirmer. Les références sur mesure ne sont pas composées en EDI.');
        const colorChoice=betteColorChoice(selected);
        const price=verifiedPublicPrice('Bette',selected)+(plan?.surcharge||0);
        const modified=orderReference!==selected.reference;
        // An original catalogue image has not been verified for added options.
        const media=mediaFor('Bette',modified?null:p,g,modified?{...selected,image:'',images:[]}:selected);
        if(modified)media.image='';
        const officialModel=modelPhotos.get(bettePictureKey(g,selected));
        const familyPhoto=betteFamilyMedia(g);
        const exactRender=exactImages.get(orderReference);
        const configured={manufacturer:'Bette',collection:g.family,reference:orderReference,base:orderReference,designation:selected.designation,category:selected.category,finish:[colorChoice.title,selected.option,plan?.selected.frame].filter(Boolean).join(' · '),price,totalPrice:price,currency:'€',vat:'HT',source:selectedTariff.source,sourceYear:selectedTariff.confirmed?2027:2026,tariffSourcePage:selectedTariff.page,stockFrance72h:!modified&&!!selectedTariff.leadTime,leadTime:modified?'':selectedTariff.leadTime,manufacturerUrl:officialModel?.page||familyPhoto?.page||media.manufacturerUrl,image:exactRender?.image||media.image||officialModel?.image||familyPhoto?.image||media.representativeImage,
          imageSource:exactRender?.image?'Capture vérifiée du configurateur 3D Bette · référence et couleur exactes':media.image?'Visuel catalogue de la référence':officialModel?.image?'Photo officielle du modèle Bette · couleur, dimensions et options non vérifiées':familyPhoto?.image?'Vignette officielle de famille Bette · couleur et dimensions non contractuelles':media.representativeScope==='category'?'Illustration de catégorie Bette · non contractuelle':'Visuel de collection · finition illustrative',
          imageFinishMatch:exactRender?.image?'exact-3d':media.image?'exact':officialModel?.image?'model-only':familyPhoto?.image?'family':media.representativeScope==='category'?'category':media.representativeImage?'collection':'missing',
          technicalSheetUrl:media.technicalSheetUrl,purchaseDiscount:50,configuratorType:'bette-configured'};
        const config={group:g.id,family:g.family,model:selected.model,lengthMm:selected.lengthMm,widthMm:selected.widthMm,heightMm:selected.heightMm,color:colorChoice.label,colorCode:colorChoice.code,colorSurface:colorChoice.surface,option:selected.option,reference:orderReference,
          officialModelPage:officialModel?.page||'',officialConfiguratorUrl:officialModel?.configurator||'',officialImageScope:exactRender?.scope||officialModel?.scope||'',exactRenderVerifiedAt:exactRender?.verifiedAt||'',baseReference:selected.reference,accessories:plan?.selected||{}};
        if(!plan?.linked.length){commitConfigured(configured,roomId,'betteConfiguration',config);return;}
        const bath=createSelectedProductRecord(configured,room(roomId),'');
        if(!bath)throw new Error('Impossible de préparer la configuration Bette.');
        Object.assign(bath,configured,{betteConfiguration:config,catalogPrice:price,catalogTotalPrice:price});
        const linked=plan.linked.map(item=>createSelectedProductRecord({
          manufacturer:'Bette',collection:'Accessoires Bette',category:'Accessoires',reference:item.reference,base:item.reference,
          designation:item.label,price:item.price,totalPrice:item.price,catalogPrice:item.price,catalogTotalPrice:item.price,currency:'€',vat:'HT',
          source:item.source||'Tarif Bette France HT · 01/01/2027',sourceYear:2027,tariffSourcePage:item.page,purchaseDiscount:50,betteAccessory:true,
          ...(betteDrainPhoto(item.reference)?{image:betteDrainPhoto(item.reference),imageSource:'Photo officielle du mécanisme · coloris indicatif'}:{})
        },room(roomId),bath.id));
        if(linked.some(x=>!x)||commitSelectedRecords([bath,...linked],{showProject:false}).length!==1+linked.length)throw new Error('Impossible d’ajouter les accessoires Bette.');
        close();showView('project');
      }catch(e){overlay.querySelector('.recor-config-error').textContent=e.message||String(e)}};
    };
    openFamilies();
  }

  const carrodrainLength=v=>({XXS:'XXS · 70–100 cm',XS:'XS · 80–110 cm',XL:'XL · 100–160 cm'}[v]||(/^\d+$/.test(v)?`${Number(v)/10} cm`:v));
  async function openCarrodrain(p,roomId){
    const data=await loadJson(BRAND_META.Carrodrain);const groups=data.groups||[];if(!groups.length)throw new Error('Catalogue Carrodrain vide.');
    const original=initialExactVariant(groups,p),selected=original.variant;
    const draft={group:original.group?.id||p?.configGroup||'',version:selected?.version||'',length:selected?.length||'',finish:selected?.finish||'',reference:selected?.reference||''};
    if(!groups.some(g=>g.id===draft.group))draft.group=groups.find(g=>g.model===p?.collection)?.id||groups[0].id;
    let overlay,mode='families',family='Essentials';
    const familyView=()=>{
      mode='families';const cards=CARRODRAIN_TREE.map(x=>{
        const names=CARRODRAIN_MODELS.filter(m=>m.family===x.id);
        return '<button type="button" class="carrodrain-family-card" data-carrodrain-family="'+esc(x.id)+'">'+
          (names[0]?.image?'<img src="'+esc(names[0].image)+'" alt="" loading="lazy">':'')+
          '<b>'+esc(x.name)+'</b><small>'+esc(x.description)+' · '+names.length+' modèles</small></button>';
      }).join('');
      const body='<div class="brand-path"><strong>Carrodrain</strong><span>›</span><strong>Gammes de produits</strong></div>'+
        '<div class="carrodrain-family-grid">'+cards+'</div>'+
        '<p class="brand-note">Essentials, Invisibles et Liquids sont les trois familles du site Carrodrain. Les accessoires sont regroupés séparément pour faciliter la consultation.</p>'+
        (selected?'<button class="brand-restore-sku" type="button" data-carrodrain-restore>Reprendre la configuration enregistrée · '+esc(selected.reference)+'</button>':'')+
        '<a class="brand-site-link" href="https://carrodrain.com/fr" target="_blank" rel="noopener noreferrer">Site officiel Carrodrain</a>';
      overlay=overlay||mount(shell('Carrodrain',body));overlay.innerHTML=shell('Carrodrain',body);
      overlay.querySelector('.recor-configurator').classList.add('carrodrain-gallery-modal');
      overlay.querySelector('.brand-config-close').onclick=close;overlay.querySelector('.brand-config-cancel').onclick=close;
      overlay.querySelector('.brand-config-confirm').style.display='none';
      overlay.querySelectorAll('[data-carrodrain-family]').forEach(el=>el.onclick=()=>{family=el.dataset.carrodrainFamily;mode='gallery';gallery()});
      overlay.querySelector('[data-carrodrain-restore]')?.addEventListener('click',()=>{family=carrodrainVisual(groups.find(g=>g.id===draft.group))?.family||'Essentials';mode='configure';render()});
    };
    const gallery=()=>{
      const body='<div class="brand-path"><button type="button" data-carrodrain-back="families">Gammes</button><span>›</span><b>'+esc(family)+'</b></div>'+
       carrodrainGallery(groups,draft.group,family);
      overlay=overlay||mount(shell('Carrodrain',body));
      overlay.innerHTML=shell('Carrodrain',body);
      overlay.querySelector('.recor-configurator').classList.add('carrodrain-gallery-modal');
      overlay.querySelector('.brand-config-close').onclick=close;
      overlay.querySelector('.brand-config-cancel').onclick=close;
      overlay.querySelector('.brand-config-confirm').style.display='none';
      overlay.querySelector('[data-carrodrain-back]').onclick=familyView;
      overlay.querySelectorAll('[data-carrodrain-group]').forEach(el=>el.onclick=()=>{
        const changed=draft.group!==el.dataset.carrodrainGroup;
        draft.group=el.dataset.carrodrainGroup;
        if(changed)draft.version=draft.length=draft.finish=draft.reference='';
        mode='configure';render();
      });
    };
    const render=()=>{
      if(mode==='gallery'){gallery();return;}
      const g=groups.find(x=>x.id===draft.group)||groups[0],all=g.variants||[];
      const versions=uniq(all.map(v=>v.version));draft.version=chosen(draft.version,versions);let rows=all.filter(v=>v.version===draft.version);
      const lengths=uniq(rows.map(v=>v.length));draft.length=chosen(draft.length,lengths);rows=rows.filter(v=>v.length===draft.length);
      const finishes=uniq(rows.map(v=>v.finish||'À carreler'));draft.finish=chosen(draft.finish,finishes);rows=rows.filter(v=>(v.finish||'À carreler')===draft.finish);
      const refs=rows.map(v=>v.reference);draft.reference=chosen(draft.reference,refs);const exact=rows.find(v=>v.reference===draft.reference)||rows[0];
      const body=`<div class="brand-path"><button type="button" class="carrodrain-back-to-gallery">← ${esc(family)}</button><span>›</span><b>${esc(g.model||g.id)}</b></div><div class="recor-config-section"><div class="recor-config-title"><b>1. Collection</b><span>Caniveau Carrodrain</span></div><div class="v1146-field-grid">${field('ccGroup','Collection',groups.map(x=>x.id),g.id,id=>groups.find(x=>x.id===id)?.model||id)}${field('ccVersion','Version',versions,draft.version)}${field('ccLength','Longueur / format',lengths,draft.length,carrodrainLength)}${field('ccFinish','Finition',finishes,draft.finish)}${field('ccRef','Référence finale',refs,draft.reference)}</div></div>
      <div class="recor-config-summary">${mediaPreview('Carrodrain',p,g,exact)}<div><b>${money(exact?.price)} HT</b><span>${esc([g.model,draft.version,carrodrainLength(draft.length),draft.finish].filter(Boolean).join(' · '))}</span><small>Réf. ${esc(exact?.reference||'—')} · tarif Carrodrain 2027</small><small>Kit complet : corps d’avaloir et siphon ${esc(draft.version)} inclus. Aucun corps supplémentaire à ajouter.</small></div></div>`;
      overlay=overlay||mount(shell('Carrodrain',body));if(overlay.innerHTML!==shell('Carrodrain',body))overlay.innerHTML=shell('Carrodrain',body);
      overlay.querySelector('.brand-config-close').onclick=close;overlay.querySelector('.brand-config-cancel').onclick=close;
      overlay.querySelector('.recor-configurator').classList.remove('carrodrain-gallery-modal');
      overlay.querySelector('.carrodrain-back-to-gallery').onclick=()=>{mode='gallery';gallery()};
      const map={ccGroup:'group',ccVersion:'version',ccLength:'length',ccFinish:'finish',ccRef:'reference'};
      Object.entries(map).forEach(([id,key])=>{const el=overlay.querySelector('#'+id);if(el)el.onchange=()=>{draft[key]=el.value;if(key==='group'){family=carrodrainVisual(groups.find(g=>g.id===draft.group))?.family||family;draft.version=draft.length=draft.finish=draft.reference=''}else if(key==='version'){draft.length=draft.finish=draft.reference=''}else if(key==='length'){draft.finish=draft.reference=''}else if(key==='finish'){draft.reference=''}render()}});
      const versionTiles=choiceTiles('ccVersion',versions,draft.version);
      const finishTiles=choiceTiles('ccFinish',finishes,draft.finish);
      const fields=overlay.querySelector('.v1146-field-grid');
      if(versionTiles)overlay.querySelector('#ccVersion')?.closest('label')?.insertAdjacentHTML('afterend',versionTiles);
      if(finishTiles)overlay.querySelector('#ccFinish')?.closest('label')?.insertAdjacentHTML('afterend',finishTiles);
      wireChoices(overlay);
      overlay.querySelector('.brand-config-confirm').onclick=()=>{try{
        const selected=rows.find(v=>v.reference===draft.reference)||exact;if(!selected)throw new Error('Référence Carrodrain introuvable.');
        const price=verifiedPublicPrice('Carrodrain',selected);
        const media=mediaFor('Carrodrain',p,g,selected);
        const configured={manufacturer:'Carrodrain',collection:g.model,reference:selected.reference,base:selected.reference,designation:[g.model,selected.version,carrodrainLength(selected.length),selected.finish].filter(Boolean).join(' · '),category:'Caniveau de douche',finish:selected.finish||'',price,totalPrice:price,currency:'€',vat:'HT',source:'CD.L2027.pdf',sourceYear:2027,manufacturerUrl:media.manufacturerUrl,image:media.image||media.representativeImage,imageSource:media.image?'Visuel exact fabricant':'Visuel de collection Carrodrain · finition illustrative',imageFinishMatch:media.image?'exact':'collection',technicalSheetUrl:media.technicalSheetUrl,technicalSheetLabel:media.technicalScope==='exact-version'?'Fiche technique Carrodrain '+selected.version:'Fiche technique Carrodrain · famille',installationGuideUrl:media.installationGuideUrl,installationGuideLabel:'Notice de pose Carrodrain · famille',purchaseDiscount:50,configuratorType:'carrodrain-configured'};
        commitConfigured(configured,roomId,'carrodrainConfiguration',{group:g.id,model:g.model,version:selected.version,length:selected.length,finish:selected.finish,reference:selected.reference});
      }catch(e){overlay.querySelector('.recor-config-error').textContent=e.message||String(e)}};
    };
    familyView();
  }

  function initialHidroboxDraft(groups,product){
    const original=initialExactVariant(groups,product),v=original.variant;
    // An existing Hidrobox product can represent any of the 4,479
    // configured rows. Reopening must not silently reset it to the first
    // material, dimension, finish, colour or price in its family.
    let group=original.group?.id||product?.configGroup||'';
    if(!groups.some(g=>g.id===group))group=groups.find(g=>g.collection===product?.collection)?.id||groups[0]?.id||'';
    return {group,material:v?.material||'',width:v?.width||'',length:v?.length||'',finish:v?.finish||'',colorGroup:v?.colorGroup||'',reference:v?.reference||''};
  }
  async function openHidrobox(p,roomId){
    const data=await loadJson(BRAND_META.Hidrobox);const groups=data.groups||[];if(!groups.length)throw new Error('Catalogue Hidrobox vide.');
    const draft=initialHidroboxDraft(groups,p);
    let overlay;
    const displayBlank=v=>v||'Non précisé dans la matrice';
    const render=()=>{
      const g=groups.find(x=>x.id===draft.group)||groups[0],all=g.variants||[];let rows=all;
      const cascade=(fieldName,draftKey)=>{const vals=uniq(rows.map(v=>v[fieldName]||''));draft[draftKey]=chosen(draft[draftKey],vals);rows=rows.filter(v=>(v[fieldName]||'')===draft[draftKey]);return vals};
      const materials=cascade('material','material'),widths=cascade('width','width'),lengths=cascade('length','length'),finishes=cascade('finish','finish'),colors=cascade('colorGroup','colorGroup');
      const refs=rows.map(v=>v.reference);draft.reference=chosen(draft.reference,refs);const exact=rows.find(v=>v.reference===draft.reference)||rows[0];
      const colorLabel=v=>({'BLA':'Blanc / Scene','BAS':'Kromat · Standard Basics','TRE':'Kromat · Standard Trends','SPE':'Kromat · Specials RAL/NCS','':''}[v]||v);
      const body=`<div class="recor-config-section"><div class="recor-config-title"><b>1. Produit</b><span>Matrice tarifaire Hidrobox 2026</span></div><div class="v1146-field-grid">${field('hcGroup','Collection',groups.map(x=>x.id),g.id,id=>groups.find(x=>x.id===id)?.collection||id)}${materials.some(Boolean)?field('hcMaterial','Matière',materials,draft.material,displayBlank):''}${widths.some(Boolean)?field('hcWidth','Largeur',widths,draft.width,displayBlank):''}${lengths.some(Boolean)?field('hcLength','Longueur',lengths,draft.length,displayBlank):''}${finishes.some(Boolean)?field('hcFinish','Texture / finition',finishes,draft.finish,displayBlank):''}${colors.some(Boolean)?field('hcColor','Groupe couleur',colors,draft.colorGroup,colorLabel):''}${field('hcRef','Référence finale',refs,draft.reference)}</div></div>
      <div class="recor-config-summary">${mediaPreview('Hidrobox',p,g,exact)}<div><b>${money(exact?.price)} HT</b><span>${esc([g.collection,draft.material,draft.width,draft.length,draft.finish,colorLabel(draft.colorGroup)].filter(Boolean).join(' · '))}</span><small>Réf. ${esc(exact?.reference||'—')} · tarif source ${money(exact?.rawPrice)} + 4 %</small></div></div>
      <p class="sbordoni-image-note">Le prix public Hydropolis applique automatiquement +4 % au tarif Hidrobox fourni. La remise d’achat fournisseur reste gérée séparément à 50 %.</p>`;
      overlay=overlay||mount(shell('Hidrobox',body));if(overlay.innerHTML!==shell('Hidrobox',body))overlay.innerHTML=shell('Hidrobox',body);
      overlay.querySelector('.brand-config-close').onclick=close;overlay.querySelector('.brand-config-cancel').onclick=close;
      const map={hcGroup:'group',hcMaterial:'material',hcWidth:'width',hcLength:'length',hcFinish:'finish',hcColor:'colorGroup',hcRef:'reference'};
      Object.entries(map).forEach(([id,key])=>{const el=overlay.querySelector('#'+id);if(el)el.onchange=()=>{draft[key]=el.value;const order=['group','material','width','length','finish','colorGroup','reference'],idx=order.indexOf(key);for(let i=idx+1;i<order.length;i++)draft[order[i]]='';render()}});
      overlay.querySelector('.brand-config-confirm').onclick=()=>{try{
        const selected=rows.find(v=>v.reference===draft.reference)||exact;if(!selected)throw new Error('Référence Hidrobox introuvable.');
        const colorLabel2=({'BLA':'Blanc / Scene','BAS':'Kromat · Standard Basics','TRE':'Kromat · Standard Trends','SPE':'Kromat · Specials RAL/NCS'}[selected.colorGroup]||selected.colorGroup||'');
        const designation=[g.collection,selected.material,selected.width&&`Larg. ${selected.width} cm`,selected.length&&`Long. ${selected.length} cm`,selected.finish,colorLabel2].filter(Boolean).join(' · ');
        const price=verifiedPublicPrice('Hidrobox',selected);
        const media=mediaFor('Hidrobox',p,g,selected);
        const configured={manufacturer:'Hidrobox',collection:g.collection,reference:selected.reference,base:selected.reference,designation,category:g.category,finish:[selected.finish,colorLabel2].filter(Boolean).join(' · '),price,totalPrice:price,currency:'€',vat:'HT',source:'HIDROBOX_TARIF_FR_V0226_19-02-2026.pdf',sourceYear:2026,rawTariffPrice:selected.rawPrice,listPriceUpliftPct:4,manufacturerUrl:media.manufacturerUrl,image:media.image,technicalSheetUrl:media.technicalSheetUrl,purchaseDiscount:50,configuratorType:'hidrobox-configured'};
        commitConfigured(configured,roomId,'hidroboxConfiguration',{group:g.id,collection:g.collection,material:selected.material,width:selected.width,length:selected.length,finish:selected.finish,colorGroup:selected.colorGroup,reference:selected.reference,rawTariffPrice:selected.rawPrice,price:selected.price,upliftPct:4,sourcePage:selected.sourcePage});
      }catch(e){overlay.querySelector('.recor-config-error').textContent=e.message||String(e)}};
    };
    render();
  }

  const CATALOG_SPECS={
    Bette:['/brand-data/bette-catalog-01.b64'],
    Carrodrain:['/brand-data/carrodrain-catalog-01.b64'],
    Hidrobox:['/brand-data/hidrobox-catalog-01.b64']
  };
  async function loadCatalogs(){
    const sets=await Promise.all(Object.entries(CATALOG_SPECS).map(async([brand,chunks])=>{
      const rows=await loadChunks(chunks);return Array.isArray(rows)?rows.map(x=>({...x,purchaseDiscount:50})):[];
    }));
    return sets.flat();
  }
  function eligibleBrand(brand,p){return !!p&&String(p.manufacturer||'').toLowerCase()===brand.toLowerCase()&&String(p.configuratorType||'').toLowerCase()===brand.toLowerCase();}
  root.HydroBrandCatalogs={load:loadCatalogs,verifiedPublicPrice,betteTariffStatus,initialExactVariant,initialHidroboxDraft,betteTree:BETTE_TREE,betteType,betteFacetMatches,betteListedModels,carrodrainTree:CARRODRAIN_TREE};
  root.HydroBetteConfigurator={eligible:p=>eligibleBrand('Bette',p),open:openBette,close,betteColorChoice,betteColorChoices,betteOrderReference,composeBetteOrderReference,betteAccessoryChoices,betteAccessoryHtml,betteDrainMatches,betteDrainPhoto};
  root.HydroCarrodrainConfigurator={eligible:p=>eligibleBrand('Carrodrain',p),open:openCarrodrain,close,models:CARRODRAIN_MODELS};
  root.HydroHidroboxConfigurator={eligible:p=>eligibleBrand('Hidrobox',p),open:openHidrobox,close,groups:async()=>((await loadJson(BRAND_META.Hidrobox)).groups||[])};
})(window);
