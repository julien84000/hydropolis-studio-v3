(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.HydroCieloConfigurator=api;})(typeof window==='undefined'?null:window,function(){
 'use strict';
 const groups=[
  ['Vasques',[[2,'À poser'],[1,'Suspendues'],[4,'Semi-encastrées et sous plan'],[11,'Sur pied'],[15,'Avec meuble ou structure']]],
  ['Meubles',[[20,'Meubles avec vasque']]],
  ['WC et bidets',[[10,'À poser'],[9,'Suspendus'],[12,'WC monobloc'],[6,'Urinoirs suspendus']]],
  ['Baignoires et receveurs',[[17,'Receveurs de douche'],[8,'Baignoires îlot']]],
  ['Miroirs',[[21,'Avec rangement'],[22,'Sans rangement']]],
  ['Accessoires',[[24,'Porte-serviettes et accessoires'],[25,'Sacs'],[16,'Paniers'],[23,'Poufs et rangements']]]
 ];
 const clean=s=>String(s??'').trim();
 const norm=s=>clean(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const official=(s,kind)=>{
  try{
   const u=new URL(s);
   if(u.protocol!=='https:'||u.port||u.username||u.password)return '';
   if(kind==='image')return u.hostname==='img.ceramicacielo.it'&&/^\/prodotti\//.test(u.pathname)&&/\.(?:webp|jpg|jpeg|png)$/i.test(u.pathname)?u.href:'';
   if(kind==='pdf')return u.hostname==='img.ceramicacielo.it'&&/^\/prodotti-pdf\//.test(u.pathname)&&/\.pdf$/i.test(u.pathname)?u.href:'';
   return u.hostname==='www.ceramicacielo.it'?u.href:'';
  }catch{return '';}
 };
 function pid(s){const u=official(s);return u?new URL(u).pathname.match(/\/(\d+)\/?$/)?.[1]||'':'';}

 // Product-page ids are different from configurator ids, verified via the public manufacturer “configure” link.
 const studioPreviewIds=Object.freeze({
  '59':104, // Shui Comfort 60 × 40
  '345':855, // Itaca lavabo rond, variante sortie mur
  '347':1041, // Itaca WC à poser
  '359':888, // Otis lavabo ovale
  '360':889, // Otis lavabo et colonne lisse
  '361':910, // Otis lavabo et colonne double
  '346':1042, // Itaca bidet à poser
  '348':865, // Itaca bidet suspendu
  '349':866, // Itaca WC suspendu
  '362':891, // Otis WC suspendu
  '363':892, // Otis bidet suspendu
  '364':893, // Otis WC à poser
  '365':894 // Otis bidet à poser
 });
 const studioPreviewHome='https://configuratore.ceramicacielo.it/fr/prodotto/configuratore/889';
 function manufacturerPreviewUrl(productUrl){
  const u=official(productUrl);
  const url=u?new URL(u):null;
  if(!url||!/^\/(?:fr\/produits|en\/products|it\/prodotti)\//.test(url.pathname))return '';
  const key=pid(u);
  return Object.hasOwn(studioPreviewIds,key)?'https://configuratore.ceramicacielo.it/fr/prodotto/configuratore/'+studioPreviewIds[key]:'';
 }
 function manufacturerPreview(productUrl='',generic=false,officialConfigId){
  const url=generic?studioPreviewHome:publicProductPreviewUrl(officialConfigId)||manufacturerPreviewUrl(productUrl);
  if(!url)return null;
  const panel=el('details','','cielo-manufacturer-preview');
  const summary=el('summary',generic?'Configurateur officiel Cielo · choisir un modèle':'Prévisualiser ce modèle chez Cielo');
  const note=el('p',generic?'Dans l’aperçu, cliquez sur Produits pour choisir le modèle. Aucun choix n’est transféré au devis Studio.':'Choisissez les finitions dans l’aperçu fabricant. Pour chiffrer et ajouter au projet, sélectionnez ensuite la référence dans Studio.');
  const external=el('a','Ouvrir chez Cielo ↗');external.href=url;external.target='_blank';external.rel='noopener noreferrer';
  const frameHost=el('div','','cielo-manufacturer-frame-host');
  panel.append(summary,note,external,frameHost);
  panel.addEventListener('toggle',()=>{
   // Third-party content only loads after the user opens the preview. No project information is passed.
   if(!panel.open){frameHost.replaceChildren();return;}
   if(frameHost.firstChild)return;
   const iframe=el('iframe');iframe.title='Configurateur officiel Ceramica Cielo';
   iframe.setAttribute('sandbox','allow-scripts allow-same-origin allow-downloads');
   iframe.setAttribute('referrerpolicy','no-referrer');
   iframe.src=url; frameHost.append(iframe);
  });
  return panel;
 }
 function publicProductPreviewUrl(id){return Number.isSafeInteger(id)&&id>0?'https://configuratore.ceramicacielo.it/fr/prodotto/configuratore/'+id:'';}
 function publicCardVisual(file){
  const m=String(file||'').match(/^([\p{L}\d _.-]+)\.(png|jpe?g|webp)$/iu);
  return m?'https://configuratore.ceramicacielo.it/immagini/minimali/'+encodeURIComponent(m[1]+'-500x500.'+m[2]):'';
 }
 // Exact product configurations only; the illustrative preview mapping is not pricing evidence.
 // Itaca: manufacturer model gallery #42, technical product pages 343/345/346/347/348/349.
 // Otis: manufacturer model gallery #41, technical product pages 359/362/363/364/365.
 const studioTariffLinks=Object.freeze({
  104:['59','Shui Comfort',['SHCOLAR60']],
  853:['343','Itaca',['ITLAO']],
  1046:['343','Itaca',['ITLAOTR']],
  855:['345','Itaca',['ITFREEP','ITFREEPN']],
  899:['345','Itaca',['ITFREEC','ITFREECN']],
  865:['348','Itaca',['ITBS']],
  866:['349','Itaca',['ITVSK','ITVSKN']],
  1041:['347','Itaca',['ITVAK','ITVAKN']],
  1042:['346','Itaca',['ITBI']],
  888:['359','Otis',['OTLS']],
  891:['362','Otis',['OTVSK','OTVSKN']],
  892:['363','Otis',['OTBS']],
  893:['364','Otis',['OTVAK','OTVAKN']],
  894:['365','Otis',['OTBI']]
 });
 const unpricedSteelSets=new Set([867,868,995,996,999,1000]);
 function officialTariffCard(model,studioRows){
  const id=model?.id;
  if(!Number.isSafeInteger(id)||!Object.hasOwn(studioTariffLinks,id))return null;
  const [cardId,collection,refs]=studioTariffLinks[id];
  if(norm(model.collection)!==norm(collection))return null;
  const cards=studioRows.filter(p=>p.id===cardId);
  if(cards.length!==1)return null;
  const card=cards[0],tariffs=[];
  for(const reference of refs){
   const exact=t=>t.reference===reference&&norm(t.collection)===norm(collection);
   let rows=(card.tariffs||[]).filter(exact);
   // Exact catalogue workbook row for a model not previously joined to its official product page.
   const tariffOnly=!rows.length&&studioRows.filter(p=>p.id==='tarif-'+reference+'|'+norm(collection));
   if(tariffOnly?.length===1)rows=tariffOnly[0].tariffs.filter(exact);
   const counts=new Map();
   for(const row of rows){const key=clean(row.finishCode);counts.set(key,(counts.get(key)||0)+1);}
   tariffs.push(...rows.filter(row=>row.pricingStatus==='public-source'&&Number.isSafeInteger(row.publicPriceCents)&&row.publicPriceCents>0&&counts.get(clean(row.finishCode))===1));
  }
  if(!tariffs.length)return null;
  const pricedRefs=[...new Set(tariffs.map(t=>t.reference))];
  return {...card,refs:pricedRefs,tariffs,label:model.label||card.label,officialConfigId:id};
 }
 function officialGallery(manifest,studioRows,onStudio){
  const collections=manifest?.collections||[],families=manifest?.types||[];
  if(!collections.length||!families.length)return null;
  const panel=el('details','','cielo-official-gallery');
  const models=collections.flatMap(([collectionId,collection,cover,rows])=>rows.map(([id,label,image])=>({collectionId,collection,id,label,image})));
  const byId=new Map(models.map(row=>[row.id,row]));
  panel.append(el('summary','Tous les modèles du configurateur officiel · '+models.length.toLocaleString('fr-FR')+' modèles'));
  const intro=el('p','Parcourez les collections ou les types de produits. Les tarifs Studio sont accessibles pour les références rapprochées.');
  const controls=el('div','','cielo-modes'),col=el('button','Collections fabricant'),typ=el('button','Types de produits fabricant');
  col.type=typ.type='button';controls.append(col,typ);
  const search=el('input');search.type='search';search.placeholder='Modèle ou collection';search.setAttribute('aria-label','Rechercher un modèle du configurateur officiel');
  const display=el('div');panel.append(intro,controls,display);
  let mode='collection',filter=null,active=null,limit=24;
  const image=(file,label)=>{
    const url=publicCardVisual(file);
    if(!url)return el('span','Visuel indisponible','cielo-no-image');
    const img=el('img');img.src=url;img.alt=label;img.loading='lazy';img.referrerPolicy='no-referrer';
    img.addEventListener('error',()=>img.replaceWith(el('span','Visuel indisponible','cielo-no-image')),{once:true});return img;
  };
  const button=(label,fn)=>{const a=el('button',label);a.type='button';a.onclick=fn;return a;};
  const linkOut=(href,label)=>{const a=el('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;};
  function render(){
    display.replaceChildren();col.setAttribute('aria-pressed',String(mode==='collection'));typ.setAttribute('aria-pressed',String(mode==='type'));
    const query=norm(search.value);
    if(active){
      display.append(button('← Retour aux résultats fabricant',()=>{active=null;render();}),el('h3',active.label),el('p',active.collection),image(active.image,active.label));
      const match=officialTariffCard(active,studioRows);
      if(match){
        display.append(button('Voir les finitions et tarifs Studio',()=>{panel.open=false;onStudio(match);}));
      }else{
        display.append(el('p',unpricedSteelSets.has(active.id)?'Composition avec accessoire en acier : tarif de l’ensemble non rapproché dans Studio. Le prix de la céramique seule ne couvre pas cet ensemble.':'Référence et tarif Studio pas encore rapprochés pour ce modèle.','cielo-finish-note'));
      }
      display.append(linkOut(publicProductPreviewUrl(active.id),'Configurer ce modèle chez Cielo ↗'));
      return;
    }
    const grid=el('div','','cielo-grid');
    if(!query&&!filter){
      const definitions=mode==='collection'?collections.map(([id,label,cover,rows])=>[id,label,cover,rows.length])
       :families.map(([g,id,label,ids])=>[g+':'+id,label,byId.get(ids[0])?.image,ids.length]);
      for(const [id,label,cover,count] of definitions){
        const card=button('',()=>{filter=id;limit=24;render();});card.className='cielo-card';
        card.append(image(cover,''),el('strong',label),el('small',count+' modèles'));grid.append(card);
      }
      display.append(grid);return;
    }
    if(filter)display.append(button('Tous les groupes fabricant',()=>{filter=null;limit=24;render();}));
    const ids=mode==='type'&&filter?new Set(families.find(([g,id])=>g+':'+id===filter)?.[3]||[]):null;
    const rows=models.filter(row=>(!filter||(ids?ids.has(row.id):row.collectionId===filter))
      &&(!query||query.split(/\s+/).every(word=>norm([row.label,row.collection,row.id].join(' ')).includes(word))));
    display.append(el('p',rows.length+' modèles officiels'));
    for(const row of rows.slice(0,limit)){
      const card=button('',()=>{active=row;render();});card.className='cielo-card';
      card.append(image(row.image,''),el('strong',row.label),el('small',row.collection));grid.append(card);
    }
    display.append(grid);
    if(rows.length>limit)display.append(button('Voir plus de modèles',()=>{limit+=24;render();}));
  }
  col.onclick=()=>{mode='collection';filter=active=null;limit=24;search.value='';render();};
  typ.onclick=()=>{mode='type';filter=active=null;limit=24;search.value='';render();};
  search.oninput=()=>{active=null;limit=24;render();};
  panel.addEventListener('toggle',()=>{if(panel.open){panel.insertBefore(search,display);if(!display.childNodes.length)render();}else search.remove();});
  return panel;
 }
 function exactDoc(u,ref){const s=official(u,'pdf');return s&&decodeURIComponent(new URL(s).pathname.split('/').pop()).toUpperCase()===ref.toUpperCase()+'.PDF'?s:'';}
 function visualSeed(data, cardsByType={}, supplemental=[]){
  const types=new Map((data.types||[]).filter(t=>Number.isInteger(t.id)&&official(t.url)).map(t=>[t.id,{...t,image:official(t.image,'image')}]));
  const collections=(data.collections||[]).filter(c=>official(c.url)&&clean(c.label)).map(c=>({...c,image:official(c.image,'image'),id:pid(c.url)}));
  const evidence=new Map([...(data.shuiComfort?.codeEvidence||[]), ...supplemental].filter(e=>pid(e.url)&&Array.isArray(e.refs)).map(e=>[pid(e.url),e]));
  const srcCollection=pid(data.shuiComfort?.source),rows=new Map();
  function add(p,type,collectionId){
   const id=pid(p.url);if(!id)return;
   const e=evidence.get(id), refs=(e?.refs||[]).filter(r=>/^[-A-Z0-9]{2,30}$/.test(r));
   const docs=[...new Set(refs.flatMap(ref=>(e?.docs||[]).map(u=>exactDoc(u,ref)).filter(Boolean)))];
   const existing=rows.get(id);
   if(existing){
    if(type!==null&&!existing.typeIds.includes(type))existing.typeIds.push(type);
    if(collectionId&&!existing.collectionIds.includes(collectionId))existing.collectionIds.push(collectionId);
    return;
   }
   rows.set(id,{id,refs,label:p.label,collectionIds:collectionId?[collectionId]:[],typeIds:type!==null?[type]:[],url:official(e?.fr)||official(p.url),image:official(p.image,'image'),docs,
    gallery:(e?.galleries||[]).filter(x=>official(x.url,'image')).map(x=>({url:official(x.url,'image'),caption:clean(x.caption)}))});
  }
  for(const t of cardsByType.types||[]){
   if(!types.has(t.id))continue;
   for(const p of t.cards||[]){
    const groups=p.listedCollection?collections.filter(x=>norm(x.label)===norm(p.listedCollection)):[];
    add(p,t.id,groups.length===1?groups[0].id:null);
   }
  }
  for(const p of data.shuiComfort?.cards||[]){
   const kind=[...types.values()].find(x=>p.url.startsWith(x.url+'/'));
   add(p,kind?.id??null,srcCollection);
  }
  return {types,collections,rows:[...rows.values()]};
 }
 const el=(tag,label='',cls='')=>{const x=document.createElement(tag);if(label)x.textContent=label;if(cls)x.className=cls;return x;};
 function visual(url,name){const s=official(url,'image')||cataloguePhotoPath(url);if(!s)return el('span','Visuel à vérifier','cielo-no-image');const im=el('img');im.alt=name;im.loading='lazy';im.src=s;im.addEventListener('error',()=>im.replaceWith(el('span','Visuel à vérifier','cielo-no-image')),{once:true});return im;}
 function link(url,label,kind){const u=official(url,kind);if(!u)return null;const a=el('a',label);a.href=u;a.target='_blank';a.rel='noopener noreferrer';return a;}
 // Cielo 33, PDF pages 101, 155, 289–290, 341–342, 559 (file numbering).
 // Only resolve the reviewed Excel rows. A new tariff must be checked afresh.
 const reviewed=new Map([
  [1165,['ELLATSF','','GLOSS WHITE','']],
  [2429,['CALAO55','','GLOSS WHITE','']],[2430,['CALAO55','','GLOSS BLACK','N']],
  [2765,['CASBATCM','','MATT WHITE','']],[2766,['CASBATCM','','BRINA','BR']],[2767,['CASBATCM','','ARENARIA','AN']],
  [7818,['SMVSRKP','','GLOSS WHITE','']],[7819,['SMVSRKP','','GLOSS BLACK','N']],
  [8986,['ITVAK','NI','NINFEA','NI']],[8987,['ITVAK','AM','ANEMONE','AM']],
  [8988,['ITVAK','NI','FUMO','FU']],[8989,['ITVAK','AM','TALPA','TP']]
 ]);
 const paletteCorrections=new Map([
  [8912,['ITVSK','AG','ARENARIA','AGAVE']],[8933,['CPVITTF','AG','ARENARIA','AGAVE']],
  [8953,['ITBS','AG','ARENARIA','AGAVE']],[8973,['ITVAK','AG','ARENARIA','AGAVE']],
  [8993,['ITBI','AG','ARENARIA','AGAVE']],
  [2356,['CALAD','AG','AVENA','AGAVE']],[2381,['CALADSF','AG','AVENA','AGAVE']],
  [2705,['CAPIO','AN','AVENA','ARENARIA']]
 ]);
 function reviewedRows(book){
  if(book.edition!=='2025 / n°33')return book.rows;
  const rows=new Map(book.rows.map(r=>[r.workbookRow,r]));
  const duplicate=rows.get(1190),original=rows.get(1181);
  const samePomice=duplicate?.reference==='ELLATSF'&&original?.reference==='ELLATSF'&&
   original.finishCode==='PM'&&duplicate.finish==='POMICE'&&original.finish===duplicate.finish&&
   duplicate.ean==='8052462088258'&&original.ean===duplicate.ean&&original.publicPriceCents===duplicate.publicPriceCents;
  return book.rows.flatMap(r=>{
   if(samePomice&&r===duplicate)return [];
   // Correct only the rows confirmed by Itaca and I Catini palettes n°33.
   const paletteFix=paletteCorrections.get(r.workbookRow);
   if(paletteFix&&r.reference===paletteFix[0]&&r.finishCode===paletteFix[1]&&r.finish===paletteFix[2])
    return [{...r,finish:paletteFix[3]}];
   const rule=reviewed.get(r.workbookRow);
   if(!rule||r.pricingStatus!=='needs-review'||r.reference!==rule[0]||clean(r.finishCode)!==rule[1]||r.finish!==rule[2])return [r];
   return [{...r,finishCode:rule[3]||null,pricingStatus:'public-source'}];
  });
 }
 function pricingIndex(book){
  if(book?.currency!=='EUR'||!Array.isArray(book.rows))return new Map();
  const out=new Map();
  for(const r of reviewedRows(book)){
   if(!clean(r.reference)||!clean(r.collection)||!Number.isSafeInteger(r.publicPriceCents)||r.publicPriceCents<=0)continue;
   const k=[clean(r.reference),norm(r.collection)].join('|');
   if(!out.has(k))out.set(k,[]);
   out.get(k).push(r);
  }
  return out;
 }
 function cataloguePhotoPath(s){
  const u=clean(s);
  return /^\/cielo-pdf-models\/[a-z0-9-]{2,30}\.webp$/.test(u)?u:'';
 }
 // Cielo n°33: product-card ID -> exact price-list collection and base articles.
 // Manufacturer's separate black SKU is not a second black colour added to the base tariff.
 const wcCards={
  13:['Le Giare','LGVS'],14:['Le Giare','LGVA'],54:['Enjoy','EJVSKR'],
  112:['Smile','SMVASTR'],115:['Smile','SMVAS','SMCM'],116:['Smile','SMVMR','SMCMC'],
  227:['Era','ERVSK'],228:['Era','ERVAK'],260:['I Catini','CAVSK'],
  274:['Mare','MRVAK'],276:['Mare','MRVSK'],347:['Itaca','ITVAK','ITVAKN'],349:['Itaca','ITVSK','ITVSKN'],
  362:['Otis','OTVSK','OTVSKN'],364:['Otis','OTVAK','OTVAKN'],
  384:['Smile Pro','SMVSKP','SMVSKPN'],386:['Smile Pro','SMVAKP','SMVAKPN'],
  391:['Smile Pro','SMVSRKP'],392:['Smile Pro','SMVARKP','SMVARKPN'],
  394:['Enjoy Pro','EJVSKP','EJVSKPN'],396:['Enjoy Pro','EJVAKP','EJVAKPN'],398:['Enjoy Pro','EJVSRKP','EJVSRKPN']
 };
 const wcTechnicalRefs=new Set('LGVS LGVA EJVSKR SMVASTR SMVAS ERVSK ERVAK CAVSK MRVAK MRVSK ITVSK OTVSK OTVAK SMVSKP SMVAKP EJVSRKP EJVAKP'.split(' '));
 const wcNote={
  115:'Monobloc : la cuvette SMVAS et le réservoir SMCM sont tarifés séparément. Le montage monobloc est chiffré uniquement en blanc brillant. Abattant vendu séparément.',
  116:'Monobloc Mini : la cuvette SMVMR et le réservoir SMCMC sont tarifés séparément. Pour les assortir, choisissez la même finition sur les deux composants. Abattant vendu séparément.'
 };
 function matchWcModels(api){
  const legacy=api.rows.find(x=>x.id==='308'&&x.typeIds.includes(9)),catino=api.rows.find(x=>x.id==='260'&&x.typeIds.includes(9));
  if(legacy&&catino){catino.collectionIds=[...new Set([...catino.collectionIds,...legacy.collectionIds])];api.rows=api.rows.filter(x=>x!==legacy);}
  for(const p of api.rows){
   const evidence=p.typeIds.some(x=>x===9||x===10||x===12)&&wcCards[p.id];if(!evidence)continue;
   const [collection,...refs]=evidence;
   p.refs=refs;p.tariffCollection=collection;
   p.docs=[...new Set([...p.docs,...refs.filter(ref=>wcTechnicalRefs.has(ref)).map(ref=>'https://img.ceramicacielo.it/prodotti-pdf/'+ref+'.pdf')])];
   if(wcNote[p.id])p.wcNote=wcNote[p.id];
  }
 }
 // The adjacent seat entries on the same manufacturer tariff pages are
 // compatible and sold separately. No inferred family-wide matches.
 const wcSeats=[
  ['Otis',['OTVSK','OTVAK'],['CPVOTT','CPVOTTF'],[56,58]],
  ['Itaca',['ITVSK','ITVAK'],['CPVITT','CPVITTF'],[98,100]],
  ['I Catini',['CAVSK'],['CPVCAT','CPVCATF'],[282]],
  ['Mare',['MRVSK','MRVAK'],['CPVMRT','CPVMRTF'],[502,504]],
  ['Era',['ERVSK','ERVAK'],['CPVERT','CPVERTF'],[520,522]],
  ['Shui Comfort',['SHCOVSK','SHCOVAKTR'],['CPVSHCOT','CPVSHCOTF'],[538,540]],
  ['Smile Pro',['SMVSKP','SMVAKP','SMVSRKP','SMVARKP'],['CPVEJSMPF'],[554,556,558,560]],
  ['Smile',['SMVSNWK','SMVSNW','SMVASK','SMVAS','SMVASTR','SMVSRK','SMVSR','SMVASR','SMVAPR','SMVMR'],['CPVSM','CPVSMF','CPVSMNEWF'],[562,562,564,564,566,570,570,572,572,575]],
  ['Smile Pro',['EJVSKP','EJVSRKP','EJVAKP'],['CPVEJSMPF'],[588,590,592]],
  ['Enjoy',['EJVSKR','EJVSK','EJVS','EJVA'],['CPVEJT','CPVEJTF','CPVEJNEWF'],[594,596,596,598]],
  ['Le Giare',['LGVS','LGVA'],['CPVLGT','CPVLGTF'],[612,614]]
 ];
 const includedFixing=new Set(['OTVSK','ITVSK','CAVSK','MRVSK','ERVSK','SHCOVSK','SMVSKP','SMVSRKP','SMVSNWK','SMVSNW','SMVSRK','SMVSR','EJVSKP','EJVSRKP','EJVSKR','EJVSK','EJVS','LGVS']);
 const seatByBowl=new Map(wcSeats.flatMap(([collection,bowls,seats,pages])=>bowls.map((bowl,i)=>[bowl,{bowl,collection,seats,pdfPage:pages[i]}])));
 // Exact suffixes listed in the starred palette on the same PDF price page.
 const seatPdfVariants={
  'SHCOVSK|CPVSHCOTF|LN':['LINO',35600],
  'SHCOVAKTR|CPVSHCOTF|LN':['LINO',35600],
  'LGVS|CPVLGTF|AG':['AGAVE',32600],
  'SMVMR|CPVSMF|AG':['AGAVE',32600],
  'SMVMR|CPVSMNEWF|AG':['AGAVE',32600]
 };
 const authorizedWc=new WeakSet();
 function accessoryRule(row){
  const key=clean(row?.reference);
  return seatByBowl.get(key)||(key.endsWith('N')&&row.finish==='GLOSS BLACK'?seatByBowl.get(key.slice(0,-1)):null);
 }
 function wcOptions(product,row,prices){
  if(!product?.typeIds?.some(n=>[9,10,12].includes(n))||!product.tariffs?.includes(row)||row.pricingStatus!=='public-source')return null;
  const rule=accessoryRule(row);if(!rule)return null;
  const seedCode=clean(row.finishCode);
  const black=row.finish==='GLOSS BLACK'&&(seedCode==='N'||row.reference===rule.bowl+'N');
  const suffix=black?'N':seedCode;
  const fixation=includedFixing.has(rule.bowl)?'Fixations incluses. Le kit 508 n’est pas à ajouter au devis.':
   rule.bowl==='ITVAK'?'Coude CSB27 inclus. Fixation périphérique au silicone selon la notice fabricant, sans kit de WC suspendu.':'';
  // Printed page 588 says matt, Excel says gloss for the same Enjoy Pro black SKU.
  const rows=black&&rule.bowl==='EJVSKP'?[]:rule.seats.flatMap(base=>{
   const families=suffix==='N'?[base+'N',base]:[base];
   const exact=families.flatMap(ref=>(prices.get(ref+'|'+norm(rule.collection))||[]).filter(r=>{
    const code=clean(r.finishCode)||(ref===base+'N'?'N':'');
    return code===suffix&&clean(r.finish).toUpperCase()===clean(row.finish).toUpperCase()&&r.pricingStatus==='public-source'&&Number.isSafeInteger(r.publicPriceCents)&&r.publicPriceCents>0;
   }));
   const pdf=seatPdfVariants[rule.bowl+'|'+base+'|'+suffix];
   // A conflicting or ambiguously labelled Excel row must not be bypassed.
   const baseRows=prices.get(base+'|'+norm(rule.collection))||[];
   if(!exact.length&&pdf&&pdf[0]===clean(row.finish).toUpperCase()&&baseRows.some(r=>r.finish==='GLOSS WHITE')&&
     !baseRows.some(r=>clean(r.finishCode)===suffix))
    exact.push({reference:base,finishCode:suffix,finish:pdf[0],collection:rule.collection,publicPriceCents:pdf[1]});
   if(exact.length!==1)return [];
   const r=exact[0],name=base==='CPVEJSMPF'?'ReSeat à fermeture ralentie':base.endsWith('NEWF')?'Slim à fermeture ralentie':base.endsWith('F')?'Fermeture ralentie':'Fermeture standard';
   return [{manufacturer:'Ceramica Cielo',reference:[r.reference,r.finishCode].map(clean).filter(Boolean).join(' '),collection:r.collection,
     category:'Accessoires',productType:'Abattant WC',designation:'Abattant '+name+' · '+r.finish,finish:r.finish,quantity:1,pricingUnit:'piece',
     price:r.publicPriceCents/100,totalPrice:r.publicPriceCents/100,pricingStatus:'verified',configuratorType:'cielo-2025'}];
  });
  return {fixation,seats:rows,pdfPage:rule.pdfPage};
 }
 function withWcSeat(picked,seat){
  const item=Object.freeze({...picked,cieloSeat:Object.freeze({...seat})});authorizedWc.add(item);return item;
 }
 function isVerifiedWcComposition(item){return !!item&&authorizedWc.has(item);}
 function joinPrices(api,book,modelPhotos=[]){
  const photos=new Map(modelPhotos.filter(r=>r.match==='model-only'&&cataloguePhotoPath(r.image)&&Number.isInteger(r.pdfPage)&&r.pdfPage>0)
    .map(r=>[clean(r.reference)+'|'+norm(r.collection),r]));

  matchWcModels(api);
  const roundItaca=api.rows.find(p=>p.id==='345'&&p.refs.includes('ITFREEP')&&p.refs.includes('ITFREEC'));
  if(roundItaca){roundItaca.tariffCollection='Itaca';roundItaca.label='Lavabo rond sur pied Itaca';}
  const known=pricingIndex(book);
  // Pricing PDF n°33, printed p.614: LGVA white, Excel line missing.
  if(book?.edition==='2025 / n°33'&&known.has('LGVS|le giare')&&!known.has('LGVA|le giare'))known.set('LGVA|le giare',[{
   reference:'LGVA',finishCode:null,finish:'GLOSS WHITE',collection:'Le Giare',designation:'WC à poser Le Giare',
   publicPriceCents:50100,pricingStatus:'public-source',sourcePdfPage:614
  }]);
  const remaining=new Map(known);
  for(const p of api.rows){
   p.tariffs=[];
   for(const ref of p.refs){
    for(const c of api.collections.filter(c=>p.collectionIds.includes(c.id))){
     const k=ref+'|'+norm(c.label);
     if(p.tariffCollection)continue;
     const exact=remaining.get(k);
     if(exact){p.tariffs.push(...exact);remaining.delete(k);}
    }
   }
  }
  for(const p of api.rows.filter(p=>p.tariffCollection)){
   for(const ref of p.refs){
    const key=ref+'|'+norm(p.tariffCollection);
    let tariff=known.get(key)||[];
    if(p.id==='115')tariff=tariff.filter(r=>r.finish==='GLOSS WHITE');
    if(tariff.length){p.tariffs.push(...tariff);remaining.delete(key);}
   }
  }
  for(const [k,tariffs] of remaining){
   const rec=tariffs[0];
   let c=api.collections.find(x=>norm(x.label)===norm(rec.collection));
   if(!c){
    c={id:'xls-'+norm(rec.collection),label:rec.collection,tariffOnly:true};
    api.collections.push(c);
   }
   const modelPhoto=photos.get(k);
   // Manufacturer price-list render + exact article printed in the official series sheet.
   // Keep the PDF-backed gallery reachable by type as well as by its exact tariff collection.
   const isVerifiedTray=modelPhoto?.typeId===17&&(
    (norm(rec.collection)==='infinito new'&&/^PD3N\d{4,5}$/.test(rec.reference))||
    (norm(rec.collection)==='sessanta'&&/^PD(?:6\d{4,5}|CI690)$/.test(rec.reference)));
   const expectedTraySheet=norm(rec.collection)==='sessanta'?'https://img.ceramicacielo.it/prodotti-pdf/PD6.pdf':'https://img.ceramicacielo.it/prodotti-pdf/PD3NEW.pdf';
   const traySheet=isVerifiedTray&&official(modelPhoto.technicalSheet,'pdf')===expectedTraySheet?expectedTraySheet:'';
   api.rows.push({id:'tarif-'+k,refs:[rec.reference],label:rec.designation||rec.reference,
    collectionIds:[c.id],typeIds:isVerifiedTray?[17]:[],url:'',image:modelPhoto?.image||'',
    docs:traySheet?[traySheet]:[],tariffs,gallery:[],modelPhoto});
  }
  return api;
 }
 const eur=cents=>Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(cents/100);
 // Ceramic finishes from the manufacturer’s Le Terre (matt), Le Acque
 // (glossy) and Essential Colors palettes. CSS chips are indicative.
 const matteColors={TALCO:'#ebe9e1',POMICE:'#c3bbb0',BRINA:'#a8a6a2',BASALTO:'#5c5b57',LAVAGNA:'#484540',CEMENTO:'#75746a',FANGO:'#675749',CACAO:'#4b3931',ARENARIA:'#aaa094',AVENA:'#a08a70',LINO:'#d4c7b1',AGAVE:'#9a9d82',MUSCHIO:'#6e725e',POLVERE:'#85939a',CIPRIA:'#c7a6a2',CANAPA:'#cfbfa5','MATT WHITE':'#f9f8f2','MATT BLACK':'#292827','BLACK MATT':'#292827','NERO MATT':'#292827'};
 const glossColors={'GLOSS WHITE':'#fff','GLOSSY WHITE':'#fff','GLOSS BLACK':'#211f20','GLOSSY BLACK':'#211f20',FUMO:'#4d4947',TALPA:'#6e6459',OLTREMARE:'#253747',SMERALDO:'#24504a',ALGA:'#48523a',CORALLO:'#7b303a',NINFEA:'#9d615f',ANEMONE:'#b28249'};
 function finishChip(value){
  const n=clean(value).toUpperCase();
  if(Object.hasOwn(matteColors,n))return {group:'Mat',color:matteColors[n]};
  if(Object.hasOwn(glossColors,n))return {group:'Brillant',color:glossColors[n]};
  return {group:n&&n!=='N/A'&&n!=='N/C'?'Autres finitions':'Sans finition précisée',color:''};
 }
 function itacaRoundDrain(row){
  if(norm(row?.collection)!=='itaca')return '';
  return /^ITFREEP(?:N)?$/.test(row.reference)?'mur':/^ITFREEC(?:N)?$/.test(row.reference)?'sol':'';
 }
 function quoteSelection(product,row,{onAdd,priceBasis,verifiedAddRefs=[]}={}){
  if(typeof onAdd!=='function'||priceBasis!=='HT'||!product?.tariffs?.includes(row)||
    row.pricingStatus!=='public-source'||!(verifiedAddRefs===true||verifiedAddRefs.includes(clean(row.reference)+'|'+norm(row.collection)))||!Number.isSafeInteger(row.publicPriceCents)||row.publicPriceCents<=0)return null;
  const code=[row.reference,row.finishCode].map(clean).filter(Boolean).join(' ');
  if(!code||product.tariffs.filter(x=>clean(x.reference)===clean(row.reference)&&clean(x.finishCode)===clean(row.finishCode)).length!==1)return null;
  const img=official(product.image,'image')||cataloguePhotoPath(product.image);
  const pdf=(product.docs||[]).map(u=>exactDoc(u,row.reference)).find(Boolean);
  const typeGroups=groups.filter(g=>g[1].some(([id])=>product.typeIds?.includes(id))).map(g=>g[0]);
  const category=typeGroups.includes('Vasques')?'Lavabo':typeGroups.includes('WC et bidets')?'WC':product.typeIds?.includes(17)?'Receveur de douche':product.typeIds?.includes(8)?'Baignoire':typeGroups[0]||'Article';
  return {manufacturer:'Ceramica Cielo',reference:code,collection:clean(row.collection),category,productType:typeGroups[0]||'Article',designation:[itacaRoundDrain(row)?'Lavabo rond sur pied Itaca, sortie '+itacaRoundDrain(row):clean(row.designation)||product.label,clean(row.finish)].filter(Boolean).join(' · '),
    finish:clean(row.finish),quantity:1,pricingUnit:'piece',price:row.publicPriceCents/100,totalPrice:row.publicPriceCents/100,pricingStatus:'verified',configuratorType:'cielo-2025',
    manufacturerUrl:official(product.url),imageSource:img?'Photo fabricant du modèle · finition illustrative':'',image:img,images:img?[img]:[],imageFinishMatch:img?'model-only':'missing',
    ...(pdf?{technicalSheetUrl:pdf,technicalSheetLabel:'Fiche technique fabricant du modèle'}:{})};
 }
 const itacaPedestalSheet='https://img.ceramicacielo.it/prodotti-pdf/ITLAO-ITCOLC-ITCOLP.pdf';
 const itacaPedestalInstall='https://img.ceramicacielo.it/prodotti-pdf/CC03_istr_Itaca_Lavabo%20e%20colonna.pdf';
 const itacaPedestalCeramic={
  ITLAO:[8290,8315],ITLAOTR:[8316,8341],ITCOLC:[8342,8367],ITCOLP:[8368,8393]
 };
 const itacaPedestalParts={
  ITFI:[8394,'Itaca','Support de fixation vasque-colonne'],
  PROTIB:[6269,'Ricambi e accessori','Rallonge et opercule'],
  SHFRSI:[6279,'Ricambi e accessori','Siphon d’évacuation au sol']
 };
 const authorizedPedestal=new WeakSet();
 function itacaPedestalRows(product,book){
  if(product?.id!=='344'||pid(product.url)!=='344'||book?.edition!=='2025 / n°33'||!Array.isArray(book.rows))return null;
  const valid=r=>r.pricingStatus==='public-source'&&Number.isSafeInteger(r.publicPriceCents)&&r.publicPriceCents>0;
  const ceramics={},parts={};
  for(const [key,[first,last]] of Object.entries(itacaPedestalCeramic)){
   const entries=book.rows.filter(r=>r.workbookRow>=first&&r.workbookRow<=last&&r.collection==='Itaca'&&valid(r)&&
    (r.reference===key||r.reference===key+'N'&&!r.finishCode&&r.finish==='GLOSS BLACK')&&!!r.finish);
   const counts=new Map();
   for(const r of entries){const finish=clean(r.finish);counts.set(finish,(counts.get(finish)||0)+1);}
   ceramics[key]=new Map(entries.filter(r=>counts.get(clean(r.finish))===1).map(r=>[clean(r.finish),r]));
  }
  for(const [key,[index,collection]] of Object.entries(itacaPedestalParts)){
   const entries=book.rows.filter(r=>r.workbookRow===index&&r.collection===collection&&r.reference===key&&valid(r));
   if(entries.length===1)parts[key]=entries[0];
  }
  return {ceramics,parts};
 }
 function itacaPedestalFinishes(product,book,drain,overflow){
  const data=itacaPedestalRows(product,book);
  if(!data||!['mur','sol'].includes(drain)||typeof overflow!=='boolean')return [];
  const bowl=data.ceramics[overflow?'ITLAOTR':'ITLAO'],column=data.ceramics[drain==='mur'?'ITCOLP':'ITCOLC'];
  if(!data.parts.PROTIB||!(drain==='mur'?data.parts.ITFI:data.parts.SHFRSI))return [];
  return [...bowl].filter(([finish,r])=>column.has(finish)&&clean(column.get(finish).finishCode)===clean(r.finishCode)).map(([finish])=>finish);
 }
 function itacaPedestalSelection(product,book,{drain,overflow,finish},{onAdd,priceBasis,verifiedAddRefs=[]}={}){
  if(typeof onAdd!=='function'||priceBasis!=='HT'||!itacaPedestalFinishes(product,book,drain,overflow).includes(finish))return null;
  const {ceramics,parts}=itacaPedestalRows(product,book);
  const accessibility=drain==='mur'?'mur':'sol';
  const lines=[
   [ceramics[overflow?'ITLAOTR':'ITLAO'].get(finish),'Vasque ovale Itaca '+(overflow?'avec':'sans')+' trop-plein','Lavabo'],
   [ceramics[drain==='mur'?'ITCOLP':'ITCOLC'].get(finish),'Colonne Itaca, sortie au '+accessibility,'Colonne'],
   [parts.PROTIB,itacaPedestalParts.PROTIB[2],'Accessoire'],
   [drain==='mur'?parts.ITFI:parts.SHFRSI,itacaPedestalParts[drain==='mur'?'ITFI':'SHFRSI'][2],'Accessoire']
  ];
  if(!lines.every(([r])=>verifiedAddRefs===true||verifiedAddRefs.includes(clean(r.reference)+'|'+norm(r.collection))))return null;
  const img=official(product.image,'image')||cataloguePhotoPath(product.image);
  const records=lines.map(([r,label,category],i)=>Object.freeze({
   manufacturer:'Ceramica Cielo',reference:[r.reference,r.finishCode].map(clean).filter(Boolean).join(' '),
   collection:r.collection,category,productType:i===0?'Vasques':'Composant',
   designation:label+(i<2?' · '+r.finish:''),finish:clean(r.finish),quantity:1,pricingUnit:'piece',
   price:r.publicPriceCents/100,totalPrice:r.publicPriceCents/100,pricingStatus:'verified',configuratorType:'cielo-2025',
   manufacturerUrl:official(product.url),image:i===0?img:'',images:i===0&&img?[img]:[],
   imageSource:i===0&&img?'Visuel du modèle · finition non illustrée':'',imageFinishMatch:i===0&&img?'model-only':'missing',
   ...(i===0?{technicalSheetUrl:itacaPedestalSheet,technicalSheetLabel:'Fiche technique fabricant du modèle'}:{})
  }));
  const item=Object.freeze({...records[0],cieloComponents:Object.freeze(records.slice(1))});
  authorizedPedestal.add(item);
  return item;
 }
 function isVerifiedItacaPedestalComposition(item){return !!item&&authorizedPedestal.has(item);}
 function renderItacaPedestal(body,status,product,book,options,close){
  const block=el('section','','cielo-pedestal');body.append(block);
  block.append(el('h4','Configurer le lavabo sur colonne'));
  const field=(title,choices)=>{
   const label=el('label',title+' '),control=el('select');control.setAttribute('aria-label',title);
   for(const [key,name] of choices)control.add(new Option(name,key));
   label.append(control);block.append(label);return control;
  };
  const drain=field('Sortie d’évacuation',[['','Choisir la sortie'],['mur','Au mur'],['sol','Au sol']]);
  const overflow=field('Trop-plein',[['','Choisir le trop-plein'],['non','Sans trop-plein'],['oui','Avec trop-plein']]);
  const picker=el('div','','cielo-finish-picker'),details=el('div','','cielo-prices');block.append(picker,details);
  const install=link(itacaPedestalInstall,'Notice de montage','pdf');if(install)block.append(install);
  const note=el('p','Visuel du modèle · finition non illustrée. Bonde et autres éléments de pose non compris.','cielo-finish-note');block.append(note);
  let selectionFinish='';
  function render(){
   const finishes=overflow.value?itacaPedestalFinishes(product,book,drain.value,overflow.value==='oui'):[];
   if(!finishes.includes(selectionFinish))selectionFinish='';
   picker.replaceChildren();details.replaceChildren();
   if(!drain.value||!overflow.value){
    details.append(el('p','Choisissez la sortie d’évacuation et le trop-plein.'));return;
   }
   if(!finishes.length){
    details.append(el('p','Tarif fabricant non vérifié pour cette configuration.'));return;
   }
   for(const groupName of ['Mat','Brillant','Autres finitions','Sans finition précisée']){
    const values=finishes.filter(f=>finishChip(f).group===groupName);if(!values.length)continue;
    const group=el('fieldset','','cielo-finish-group'),grid=el('div','','cielo-finish-grid');
    group.append(el('legend',groupName),grid);
    for(const f of values){
     const chip=finishChip(f),btn=el('button','','cielo-finish');btn.type='button';
     btn.setAttribute('aria-pressed',String(f===selectionFinish));
     if(chip.color){const mark=el('span','','cielo-finish-dot');mark.style.setProperty('--swatch',chip.color);mark.setAttribute('aria-hidden','true');btn.append(mark);}
     btn.append(el('span',f));btn.onclick=()=>{selectionFinish=f;render();[...picker.querySelectorAll('button')].find(x=>x.textContent===f)?.focus();};
     grid.append(btn);
    }
    picker.append(group);
   }
   if(!selectionFinish){details.append(el('p','Choisissez une finition.'));return;}
   const item=itacaPedestalSelection(product,book,{drain:drain.value,overflow:overflow.value==='oui',finish:selectionFinish},options);
   if(!item){details.append(el('p','Tarif fabricant non vérifié pour cette configuration.'));return;}
   const rows=[item,...item.cieloComponents],amount=rows.reduce((sum,r)=>sum+Math.round(r.price*100),0);
   const summary=el('p','Total de la configuration : '+eur(amount)+' HT','cielo-selected-price');
   summary.setAttribute('aria-live','polite');details.append(summary);
   const list=el('ul');for(const r of rows)list.append(el('li',r.reference+' · '+r.designation+' · '+eur(Math.round(r.price*100))+' HT'));
   details.append(list);
   const add=el('button','Ajouter la configuration au devis','cielo-add');add.type='button';
   add.onclick=async()=>{
    const controls=[drain,overflow,...picker.querySelectorAll('button'),add];controls.forEach(c=>c.disabled=true);
    try{if(!await options.onAdd(item))throw Error('Configuration non ajoutée.');close();}
    catch(error){status.textContent=error?.message||'Configuration non ajoutée.';controls.forEach(c=>c.disabled=false);}
   };
   details.append(add);
  }
  drain.onchange=overflow.onchange=render;render();
 }
 function open(data,cardsByType,book,supplemental,options={}){

  document.querySelector('#cielo-configurator')?.close();
  const prices=pricingIndex(book);
  const api=joinPrices(visualSeed(data,cardsByType,supplemental),book,options.modelPhotos||[]),d=el('dialog','','cielo-catalogue');d.id='cielo-configurator';d.setAttribute('aria-labelledby','cielo-title');
  const top=el('header','','cielo-header'),title=el('h2','Catalogue Ceramica Cielo'),close=el('button','Fermer');title.id='cielo-title';
  close.type='button';close.onclick=()=>d.close();top.append(title,close);d.append(top);
  const manufacturerDemo=manufacturerPreview('',true);d.append(manufacturerDemo);
  const modes=el('div','','cielo-modes'),byCollection=el('button','Par collection'),byType=el('button','Par type de produit');
  byCollection.type=byType.type='button';modes.append(byCollection,byType);d.append(modes);
  const search=el('input');search.type='search';search.placeholder='Collection, type, modèle ou référence';search.setAttribute('aria-label','Rechercher chez Cielo');
  const status=el('p');status.setAttribute('role','status');
  const body=el('div');d.append(search,status,body);let mode='collections',group=null,product=null;
  const officialModels=officialGallery(options.officialManifest,api.rows,model=>{product=model;group={search:true};refresh();});
  if(officialModels){
   d.insertBefore(officialModels,manufacturerDemo);
   officialModels.addEventListener('toggle',()=>{
    for(const node of [manufacturerDemo,modes,search,status,body])node.hidden=officialModels.open;
    if(officialModels.open)manufacturerDemo.open=false;
   });
  }
  function refresh(){
   body.replaceChildren();const q=norm(search.value);
   byCollection.setAttribute('aria-pressed',String(mode==='collections'));byType.setAttribute('aria-pressed',String(mode==='types'));
   if(q&&!group){
    const hits=api.rows.filter(p=>p.tariffs?.some(row=>
     norm([row.reference,row.finishCode].map(clean).filter(Boolean).join(' '))===q));
    if(hits.length){
     status.textContent='Référence fabricant · choisissez le modèle';
     const grid=el('div','','cielo-grid');body.append(grid);
     for(const hit of hits)grid.append(card(hit,()=>{product=hit;group={search:true};refresh();}));
     return;
    }
   }
   if(group){
    const back=el('button',product?(group.search?'← Retour aux résultats':'← Retour aux modèles'):'← Retour au catalogue','studio-conf-back');back.type='button';back.onclick=()=>{if(group.search)group=product=null;else if(product)product=null;else group=null;refresh();};body.append(back);
    if(product){
     body.append(el('h3',product.label));
     if(product.refs.length)body.append(el('p','Référence fabricant : '+product.refs.join(' · ')));
     const gallery=el('div','','cielo-gallery'),pictures=product.gallery.length?product.gallery:[{url:product.image,caption:''}];
     for(const p of pictures){const fig=el('figure');fig.append(visual(p.url,p.caption||product.label));if(p.caption)fig.append(el('figcaption',p.caption));gallery.append(fig);}
     body.append(gallery);
     if(product.modelPhoto)body.append(el('small','Photo du modèle · tarif fabricant, p. '+product.modelPhoto.printedPage+' · finition illustrative.'));

     const own=link(product.url,'Voir la fiche fabricant');if(own)body.append(own);
     const preview=manufacturerPreview(product.url,false,product.officialConfigId);if(preview)body.append(preview);
     for(const u of product.docs){const doc=link(u,'Fiche technique · '+new URL(u).pathname.split('/').pop().replace(/\.pdf$/i,''),'pdf');if(doc)body.append(doc);}
     if(product.wcNote)body.append(el('p',product.wcNote,'cielo-finish-note'));
     if(itacaPedestalRows(product,book)){
      status.textContent='';renderItacaPedestal(body,status,product,book,options,()=>d.close());
      return;
     }
     if(product.tariffs?.length){
      const label=el('h4','Tarif public Cielo'+(options.priceBasis==='HT'?' HT':'')+' · édition 2025');
      const picker=el('div','','cielo-finish-picker'), selection=el('div','','cielo-prices');
      const summary=el('p',product.tariffs.length>1?'Choisissez une finition pour afficher la référence et le prix.':'','cielo-selected-price');
      summary.setAttribute('aria-live','polite');selection.append(summary);
      const buttons=[];
      function select(row,btn){
       buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
       summary.textContent=[row.reference,row.finishCode,row.finish,
         row.pricingStatus==='needs-review'?'Combinaison à vérifier':eur(row.publicPriceCents)+(options.priceBasis==='HT'?' HT':'')].filter(Boolean).join(' · ');
       selection.replaceChildren(summary);
       const picked=quoteSelection(product,row,options);
       if(picked){
        const accessory=wcOptions(product,row,prices),add=el('button','Ajouter '+picked.reference+' au devis','cielo-add');
        const total=el('p','','cielo-wc-total');
        total.setAttribute('aria-live','polite');add.type='button';
        let seatPicker;
        if(accessory){
         const cell=el('div','','cielo-wc-options');
         if(accessory.fixation)cell.append(el('p',accessory.fixation));
         if(accessory.seats.length){
          const label=el('label','Abattant assorti (vendu séparément)');
          seatPicker=el('select');seatPicker.setAttribute('aria-label','Abattant assorti');
          seatPicker.add(new Option('Sans abattant', ''));
          accessory.seats.forEach((seat,i)=>seatPicker.add(new Option(seat.designation+' · '+seat.reference+' · '+eur(seat.price*100)+' HT',String(i))));
          label.append(seatPicker);cell.append(label,total);
         }else cell.append(el('p','Aucun abattant assorti chiffrable dans cette finition.'));
         selection.append(cell);
        }
        const selectedSeat=()=>seatPicker?.value?accessory.seats[Number(seatPicker.value)]:null;
        if(seatPicker)seatPicker.onchange=()=>{
         const seat=selectedSeat();
         total.textContent=seat?'Total cuvette + abattant : '+eur(Math.round(picked.price*100)+Math.round(seat.price*100))+' HT':'';
         add.textContent=seat?'Ajouter cuvette et abattant au devis':'Ajouter '+picked.reference+' au devis';
        };
        add.onclick=async()=>{const seat=selectedSeat();add.disabled=true;buttons.forEach(b=>b.disabled=true);if(seatPicker)seatPicker.disabled=true;
         try{if(!await options.onAdd(seat?withWcSeat(picked,seat):picked))throw Error('Article non ajouté.');d.close();}
         catch(e){status.textContent=e?.message||'Article non ajouté.';add.disabled=false;buttons.forEach(b=>b.disabled=false);if(seatPicker)seatPicker.disabled=false;}};
        selection.append(add);
       }
      }
      function showFinishes(rows){
      picker.replaceChildren();buttons.length=0;selection.replaceChildren(summary);
      summary.textContent='Choisissez une finition pour afficher la référence et le prix.';
      const bucket=new Map();
      for(const row of rows){const chip=finishChip(row.finish);if(!bucket.has(chip.group))bucket.set(chip.group,[]);bucket.get(chip.group).push({row,chip});}
      for(const groupName of ['Mat','Brillant','Autres finitions','Sans finition précisée']){
       const items=bucket.get(groupName);if(!items)continue;
       const section=el('fieldset','','cielo-finish-group');
       section.append(el('legend',groupName));const choices=el('div','','cielo-finish-grid');
       for(const {row,chip} of items){
        const name=clean(row.finish)||'Standard', sku=[row.reference,row.finishCode].map(clean).filter(Boolean).join(' ');
        const btn=el('button','','cielo-finish');btn.type='button';btn.setAttribute('aria-pressed','false');
        btn.setAttribute('aria-label',name+' · '+sku);
        if(chip.color){const mark=el('span','','cielo-finish-dot');mark.style.setProperty('--swatch',chip.color);mark.setAttribute('aria-hidden','true');btn.append(mark);}
        const component=product.wcNote ? (row.reference.startsWith('SMCM')?'Réservoir':'Cuvette')+' · ' : '';
        btn.append(el('span',component+name));btn.onclick=()=>select(row,btn);
        buttons.push(btn);choices.append(btn);
        if(rows.length===1)select(row,btn);
       }
       section.append(choices);picker.append(section);
      }
      }
      body.append(label);
      if(product.id==='345'&&product.tariffs.some(r=>itacaRoundDrain(r)==='mur')&&product.tariffs.some(r=>itacaRoundDrain(r)==='sol')){
       const outlet=el('select');outlet.setAttribute('aria-label','Sortie d’évacuation');outlet.add(new Option('Choisir la sortie',''));outlet.add(new Option('Au mur','mur'));outlet.add(new Option('Au sol','sol'));
       const field=el('label','Sortie d’évacuation ');field.append(outlet);body.append(field);
       outlet.onchange=()=>{
        if(outlet.value)showFinishes(product.tariffs.filter(r=>itacaRoundDrain(r)===outlet.value));
        else{picker.replaceChildren();selection.replaceChildren(summary);summary.textContent='Choisissez d’abord la sortie d’évacuation.';}
       };
       summary.textContent='Choisissez d’abord la sortie d’évacuation.';
      }else showFinishes(product.tariffs);
      body.append(picker,el('p','Teintes indicatives à l’écran.','cielo-finish-note'));
      body.append(selection);
      status.textContent=options.priceBasis==='HT'&&typeof options.onAdd==='function'?'Seules les références et finitions dont le prix est vérifié sont ajoutables.':'Tarif public importé. La validation du devis reste désactivée.';
     }else status.textContent='Pas de prix rapproché pour ce modèle · consultation uniquement.';
     return;
    }
    const rows=api.rows.filter(p=>mode==='collections'?p.collectionIds.includes(group.id):p.typeIds.includes(group.id)).filter(p=>!q||norm(p.label+' '+p.refs.join(' ')).includes(q));
    body.append(el('h3',group.label));
    const a=link(group.url,'Voir la gamme complète chez Cielo');if(a)body.append(a);
    status.textContent=rows.length?rows.length+' modèles dans cet aperçu.':'Les modèles de cette rubrique restent à importer.';
    const grid=el('div','','cielo-grid');body.append(grid);
    for(const p of rows)grid.append(card(p,()=>{product=p;refresh();}));
    return;
   }
   status.textContent=book?(typeof options.onAdd==='function'?'Galeries fabricant et prix publics HT. Ajout disponible pour les références vérifiées.':'Galeries fabricant et tarif public 2025. Ajout au devis non activé.'):'Galeries fabricant. Les prix et l’ajout au devis ne sont pas activés.';
   const select=c=>{group=c;product=null;search.value='';refresh();};
   if(mode==='collections'){
    const grid=el('div','','cielo-grid');body.append(grid);
    for(const c of api.collections.filter(c=>!q||norm(c.label).includes(q)))grid.append(card(c,()=>select(c)));
   }else for(const [label,items] of groups){
    const visible=items.filter(([id,name])=>api.types.has(id)&&(!q||norm(label+' '+name).includes(q)));
    if(!visible.length)continue;
    body.append(el('h3',label));const grid=el('div','','cielo-grid');body.append(grid);
    for(const [id,name] of visible){const t={...api.types.get(id),label:name};grid.append(card(t,()=>select(t)));}
   }
  }
  function card(item,action){const b=el('button','','cielo-card');b.type='button';b.append(visual(item.image,""),el('strong',item.label));b.onclick=action;return b;}
  function change(m){mode=m;group=product=null;refresh();}
  byCollection.onclick=()=>change('collections');byType.onclick=()=>change('types');search.oninput=()=>{if(group?.search)group=product=null;refresh()};
  d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();refresh();
  return d;
 }
 let studioData;
 function loadStudioData(){
  if(!studioData){
   const read=async(path,gzip=false)=>{
    const res=await fetch(path,{credentials:'same-origin'});
    if(!res.ok)throw Error('Catalogue Cielo temporairement indisponible.');
    if(!gzip)return res.json();
    if(typeof DecompressionStream!=='function'||!res.body)throw Error('Ce navigateur ne peut pas lire le tarif Cielo compressé.');
    return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).json();
   };
   studioData=Promise.all([read('/cielo-evidence-seed.json'),read('/cielo-cards-by-type.json'),read('/cielo-public-prices.json.gz',true),
    read('/cielo-model-codes-extra.json'),read('/cielo-pdf-model-photos.json')]).catch(e=>{studioData=null;throw e;});
  }
  return studioData;
 }
 const browseFields=['collection','category','productType','finish'];
 let browseIndex;
 function searchNorm(value){return norm(value).replace(/[^a-z0-9]+/g,' ').trim();}
 async function browseCatalogue(filters={}){
  if(!browseIndex){
   const [data,cards,book,supplemental,modelPhotos]=await loadStudioData();
   if(!browseIndex){
    const api=joinPrices(visualSeed(data,cards,supplemental),book,modelPhotos),options={priceBasis:'HT',verifiedAddRefs:true,onAdd(){}};
    const seen=new Set();
    browseIndex=api.rows.flatMap(product=>product.tariffs.flatMap(row=>{
     const key=[row.reference,row.finishCode,row.finish,row.collection].join('|');
     if(seen.has(key))return [];
     seen.add(key);
     const quote=quoteSelection(product,row,options);
     const image=official(product.image,'image')||cataloguePhotoPath(product.image);
     const doc=(product.docs||[]).map(u=>exactDoc(u,row.reference)).find(Boolean)||'';
     if(!quote&&row.pricingStatus!=='needs-review')return [];
     const displayed=quote??{reference:[row.reference,row.finishCode].map(clean).filter(Boolean).join(' '),designation:clean(row.designation)||product.label,
      collection:clean(row.collection),finish:clean(row.finish),category:'Article',productType:'Article',
      manufacturerUrl:official(product.url),technicalSheetUrl:doc,image,imageFinishMatch:image?'model-only':'missing',pricingStatus:'consultation-only'};
     const types=product.typeIds.map(id=>groups.flatMap(g=>g[1]).find(([n])=>n===id)?.[1]).filter(Boolean);
     return [{...displayed,productType:types.length===1?types[0]:displayed.productType,search:searchNorm([displayed.reference,displayed.designation,displayed.collection,displayed.finish,displayed.category,...types].join(' '))}];
    })).sort((a,b)=>Number(!!b.image)-Number(!!a.image)||a.collection.localeCompare(b.collection,'fr')||a.reference.localeCompare(b.reference));
   }
  }
  // Same verified rows as the normal brand grid; predicate is local only.
  if(typeof filters.guidedMatch==='function')return {rows:browseIndex.filter(filters.guidedMatch).map(({search,...row})=>row)};
  const terms=searchNorm(filters.q).split(' ').filter(Boolean),facets=Object.fromEntries(browseFields.map(f=>[f,new Set()])),found=[];
  for(const row of browseIndex){
   if(filters.exact==='1' ? row.reference.toUpperCase()!==filters.q.trim().toUpperCase() : !terms.every(q=>row.search.includes(q)))continue;
   const failed=browseFields.filter(f=>filters[f]&&row[f]!==filters[f]);
   if(!failed.length){found.push(row);for(const f of browseFields)if(row[f])facets[f].add(row[f]);}
   else if(failed.length===1&&row[failed[0]])facets[failed[0]].add(row[failed[0]]);
  }
  const limit=32,page=Math.max(0,Math.min(Number(filters.page)||0,Math.ceil(found.length/limit)-1));
  return {page,limit,total:found.length,facets:Object.fromEntries(browseFields.map(f=>[f,[...facets[f]]])),rows:found.slice(page*limit,(page+1)*limit).map(({search,...row})=>row)};
 }
 async function openStudio({onAdd}={}){
  const [data,cards,book,supplemental,modelPhotos]=await loadStudioData();
  // User-confirmed public HT. Reject ambiguous rows and duplicate SKUs in quoteSelection.
  const officialManifest=await fetch('/cielo-official-configurator-catalogue.json',{credentials:'same-origin'}).then(r=>r.ok?r.json():null).catch(()=>null);
  return open(data,cards,book,supplemental,{priceBasis:'HT',verifiedAddRefs:true,modelPhotos,officialManifest,onAdd});
 }
 return {open,openStudio,browseCatalogue,visualSeed,official,pid,exactDoc,groups,pricingIndex,joinPrices,quoteSelection,finishChip,wcOptions,isVerifiedWcComposition,manufacturerPreviewUrl,officialTariffCard,itacaPedestalFinishes,itacaPedestalSelection,isVerifiedItacaPedestalComposition};
});
