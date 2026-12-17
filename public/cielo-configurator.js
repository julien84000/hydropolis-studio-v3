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
 function manufacturerPreviewUrl(productUrl){
  const u=official(productUrl);
  const url=u?new URL(u):null;
  if(!url||!/^\/(?:fr\/produits|en\/products|it\/prodotti)\//.test(url.pathname))return '';
  const key=pid(u);
  return Object.hasOwn(studioPreviewIds,key)?'https://configuratore.ceramicacielo.it/fr/prodotto/configuratore/'+studioPreviewIds[key]:'';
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
  251:["8","Le Giare",["LGLA60"]],
  180:["42","Enjoy",["EJLASIT"]],
  181:["44","Enjoy",["EJLASIQ"]],
  185:["45","Enjoy",["EJLASPT"]],
  186:["46","Enjoy",["EJLASPO"]],
  73:["132","Le Bacinelle",["BAECO","BAECON"]],
  75:["133","Le Bacinelle",["BAERA","BAERAN"]],
  72:["136","Le Bacinelle",["BATA","BATAN"]],
  64:["154","Arcadia",["POSPL"]],
  58:["178","Arcadia",["SPEOML"]],
  56:["180","Arcadia",["SPSB"]],
  317:["181","Arcadia",["SPSTB"]],
  122:["214","Shui",["SHBA40","SHBA40N"],"Le Bacinelle"],
  123:["215","Shui",["SHBA45","SHBA45N"],"Le Bacinelle"],
  121:["216","Shui",["SHBA","SHBAN"],"Le Bacinelle"],
  74:["224","Le Bacinelle",["BAECO58","BAECO58N"]],
  76:["225","Le Bacinelle",["BAERA40","BAERA40N"]],
  77:["236","Le Bacinelle",["HALAT45","HALAT45N"]],
  682:["264","I Catini",["CALAO55"]],
  681:["265","I Catini",["CALAT45","CALAT45N"]],
  683:["266","I Catini",["CALAO65","CALAO65N"]],
  723:["268","Mare",["MRLAT"]],
  722:["269","Mare",["MRLAO"]],
  721:["270","Mare",["MRLAR"]],
  717:["318","Arcadia",["SPALX"]],
  795:["324","Le Bacinelle",["BATO30"]],
  69:['172','Arcadia',['DABAT']],
  70:['174','Arcadia',['FEBAT']],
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
  const [cardId,collection,refs,officialCollection=collection]=studioTariffLinks[id];
  if(norm(model.collection)!==norm(officialCollection))return null;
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
 // The manufacturer's collection/type IDs are a different vocabulary from Studio types.
 const officialTypeMap=Object.freeze({
  '2:1':[15,20],'2:3':[2],'2:6':[11],'2:5':[4],'2:4':[1],'8:12':[21],'8:13':[22],
  '6:11':[8],'10:18':[16,25],'10:25':[23],'10:16':[24],'3:7':[10],'3:8':[9],'3:9':[12],
  '5:10':[17],'7:14':[6]
 });
 const pedestalPage='https://www.ceramicacielo.it/fr/produits/vasques/vasque%2Bcentre%2Bde%2Bpi%C3%A8ce/lavabo%2Bcolonne%2Bitaca/344';
 const pedestalPdf='https://img.ceramicacielo.it/prodotti-pdf/ITLAO-ITCOLC-ITCOLP.pdf';
 function browseModels(api,manifest){
  const tags=new Map(),types=[];
  for(const [category,id,label,ids] of manifest?.types||[]){
   const key=category+':'+id,standard=officialTypeMap[key]||[];
   if(!standard.length)types.push({id:'cielo-type:'+key,label});
   for(const id of ids){
    if(!tags.has(id))tags.set(id,new Set());
    for(const n of standard.length?standard:['cielo-type:'+key])tags.get(id).add(n);
   }
  }
  const collections=api.collections.slice(),byCollection=new Map(collections.map(c=>[norm(c.label),c]));
  const rows=api.rows.map(p=>p.id==='344'?{...p,label:'Lavabo ovale sur colonne Itaca',url:pedestalPage,searchAlias:p.label,
   docs:[...new Set([pedestalPdf,...p.docs])],sizeNote:'66 × 46 × 85 cm · évacuation au mur ou au sol'}:p);
  const variants=[];let mergedNativeCount=0;
  for(const [collectionId,name,cover,models] of manifest?.collections||[]){
   const key=norm(name);
   let collection=byCollection.get(key);
   if(!collection){
    collection={id:'cielo-col:'+collectionId,label:name,officialImage:publicCardVisual(cover)};
    byCollection.set(key,collection);collections.push(collection);
   }
   for(const [id,label,asset] of models){
    const match=officialTariffCard({id,collection:name,label},rows);
    const typeIds=[...(tags.get(id)||[])],collectionIds=[collection.id];
    const spec=noveltyCompositions['official-'+id], single=noveltyStandalone[id], entry=spec||single;
    if(entry){
     const wanted=(spec?spec[2].join(' '):single[1]).split(' ');
     const tariffs=rows.flatMap(p=>p.tariffs).filter(r=>r.sourceEdition===newEdit&&r.collection===entry[0]&&wanted.includes(r.reference));
     if(tariffs.length){
      const newCollection=byCollection.get(norm(entry[0]));
      variants.push({id:'official-'+id,label:spec?spec[1]:label,collectionIds:[...new Set([...collectionIds,newCollection?.id].filter(Boolean))],
       typeIds:[...new Set([...typeIds,...(spec?[15,20]:[single[2]])])],officialImage:id===1188?'':publicCardVisual(asset),officialConfigId:id,
       image:'',url:'',refs:[...new Set(tariffs.map(r=>r.reference))],docs:[],tariffs,gallery:[]});
      continue;
     }
    }
    const assembled=rows.find(p=>p.catinoOfficialId===id&&norm(name)==='i catini');
    if(assembled){
     assembled.officialConfigId=id;
     assembled.officialImage=publicCardVisual(asset);mergedNativeCount++;
     continue;
    }
    const officialImage=publicCardVisual(asset), config=id;
    const ovaleBase=key==='i catini'&&rows.find(p=>p.catinoOvaleReady?.includes(id));
    if(ovaleBase){
     variants.push({...catinoOvaleCard(ovaleBase,id),officialImage,
      collectionIds:[...new Set([...ovaleBase.collectionIds,...collectionIds])],
      typeIds:[...new Set([...typeIds,...ovaleBase.typeIds])],tariffs:[]});
     continue;
    }
    if(match)variants.push({...match,id:'official-'+id,studioProductId:match.id,collectionIds,
     typeIds:[...new Set([...typeIds,...match.typeIds])],officialImage,officialConfigId:config});
    else variants.push({id:'official-'+id,label,collectionIds,typeIds,officialImage,
     officialConfigId:config,image:'',url:'',refs:[],docs:[],tariffs:[],gallery:[],
     priceNote:unpricedSteelSets.has(id)?'Prix de la composition acier à confirmer.':undefined});
   }
  }
  // Suppress a second card only when one exact manufacturer variant covers every tariff row.
  const covered=new Set();
  for(const p of variants){
   if(!p.studioProductId)continue;
   const source=rows.find(r=>r.id===p.studioProductId);
   if(source?.tariffs.length&&source.tariffs.every(r=>p.tariffs.includes(r)))covered.add(source.id);
  }
  const pricedRefs=new Set(variants.flatMap(p=>p.tariffs.map(r=>r.reference+'|'+norm(r.collection))));
  const visible=rows.filter(p=>!covered.has(p.id)&&!(p.id.startsWith('tarif-')&&p.tariffs.length&&
    p.id!=='tarif-TEBAT|teti'&&p.tariffs.every(r=>pricedRefs.has(r.reference+'|'+norm(r.collection)))));
  for(const type of types){
   const model=variants.find(p=>p.typeIds.includes(type.id)&&p.officialImage);
   if(model)type.officialImage=model.officialImage;
  }
  return {collections,types,rows:[...visible,...variants],officialCount:variants.length+mergedNativeCount};
 }
 function modelThumbnail(model,alt=model.label||''){
  if(!model.officialImage)return visual(model.image,alt);
  const img=el('img');img.src=model.officialImage;img.alt=alt;img.loading='lazy';img.referrerPolicy='no-referrer';
  img.addEventListener('error',()=>img.replaceWith(visual(model.image,alt)),{once:true});return img;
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
   // Conflicting paired Talpa/Talco prices in Excel vs printed tariff p. 555.
   if(r.reference==='SMBSP'&&((r.workbookRow===7383&&r.finishCode==='TP')||(r.workbookRow===7384&&r.finishCode==='TL')))
    return [{...r,pricingStatus:'needs-review'}];
   if(r.reference==='KALSTRSF'&&r.workbookRow===9720&&!clean(r.finishCode)&&r.finish==='GLOSS WHITE')return [{...r,pricingStatus:'needs-review'}];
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
 // ISalone 2026 supplement. References are kept separate from the n°33 row indexes.
 const newEdit='ISalone 2026', newTetiUrl='https://www.ceramicacielo.it/en/products/bathtubs%2Band%2Bshower%2Btrays/bath%2Btubs/teti%2Bbathtub%2Bin%2Bsolid%2Bsurface/418';
 const newTetiPhoto='https://img.ceramicacielo.it/prodotti/20260610-9259-teti1.webp';
 const newTetiSheet='https://img.ceramicacielo.it/prodotti-pdf/TEBAT.pdf';
 const noveltyCompositions=Object.freeze({
  'official-1156':['I Catini','Catino Rectangulaire 80 avec tiroir',['CALAR80 CALAR80SF','CASTR80','CACR80L CACR80E']],
  'official-1157':['I Catini','Catino Rectangulaire 80 avec tablette',['CALAR80 CALAR80SF','CASTR80','CAPIR80L CAPIR80E CAPIR80M']],
  'official-1142':['Ares','Meuble vasque Ares',['ASLAI ASLAICOLOR ASLAIN ASLAISF ASLAISFCOLOR ASLAISFN','ASMTL ASMTE']],
  'official-1145':['Ermes','Meuble vasque Ermes',['EMLAI EMLAICOLOR EMLAIN EMLAISF EMLAISFCOLOR EMLAISFN','EMMTL EMMTE']],
  'official-1154':['Enea','Meuble vasque Enea 100',['ENLS100 ENLS100COLOR ENLS100N ENLS100SF ENLS100SFCOLOR ENLS100SFN','ENMS100E ENMS100L']],
  'official-1155':['Enea','Meuble vasque Enea Side 130',['ENLS130 ENLS130COLOR ENLS130N ENLS130SF ENLS130SFCOLOR ENLS130SFN','ENMS130E ENMS130L']],
  'official-1150':['Teseo','Vasque Teseo 75 avec étagère',['TSLS75 TSLS75N TSLS75SF TSLS75SFN','TSM75 TSM75COLOR TSM75N']],
  'official-1151':['Teseo','Vasque Teseo 140 avec étagère',['TSLS140 TSLS140N TSLS140SF TSLS140SFN','TSM140 TSM140COLOR TSM140N']],
  'tarif-TEBAT|teti':['Teti','Baignoire îlot Teti en Solid Surface',['TEBAT','SHCOMEC']]
 });
 // Exact pairings checked against the product names and tariff references, not numeric guesses.
 const noveltyStandalone=Object.freeze({
  1146:['Teseo','TSLS75 TSLS75N TSLS75SF TSLS75SFN',1],
  1147:['Teseo','TSLS140 TSLS140N TSLS140SF TSLS140SFN',1],
  1152:['Enea','ENLS100 ENLS100COLOR ENLS100N ENLS100SF ENLS100SFCOLOR ENLS100SFN',1],
  1153:['Enea','ENLS130 ENLS130COLOR ENLS130N ENLS130SF ENLS130SFCOLOR ENLS130SFN',1],
  1158:['Orfeo','SPORL',22],1159:['Ettore','SPETL SPETLN',22],1160:['Sirio','SPSICL',21],1161:['Orfeo','SPORCL',21],
  1182:['Enea','ENSPC30L',21],1183:['Enea','ENSPC30L2FL',21],1184:['Enea','ENSPC30LDXL',21],1185:['Enea','ENSPC30LSXL',21],
  1186:['Enea','ENSPC50L',21],1187:['Enea','ENSPC50L2FL',21],1188:['Enea','ENSPC50LDXL',21],1189:['Enea','ENSPC50LSXL',21]
 });
 const noveltyAccessory=new Set(['ENPL130','TSPS140','TSPS75']);
 const noveltyDirect=new Set([...Object.values(noveltyStandalone).flatMap(m=>m[1].split(' ')),...noveltyAccessory]);
 const noveltyCatalogueType=r=>r.reference==='TEBAT'?8:noveltyAccessory.has(r.reference)?24:
  Object.values(noveltyStandalone).find(m=>m[0]===r.collection&&m[1].split(' ').includes(r.reference))?.[2]||null;
 function noveltyRows(book){
  const n=book?.novelties;
  if(n?.edition!==newEdit||n.currency!=='EUR'||!Array.isArray(n.rows))return [];
  const existing=new Set((book.rows||[]).map(r=>[r.collection,r.reference,r.finishCode||''].join('|')));
  const keys=new Map();
  for(const a of n.rows){
   if(!Array.isArray(a)||a.length!==10)continue;
   const [collection,reference,finishCode,finish,designation,publicPriceCents,dimensionsCm,netKg,sourceRow,conflictingEan]=a;
   if(!collection||!/^[A-Z0-9._/-]+$/.test(reference)||typeof finishCode!=='string'||!designation||
      !Number.isSafeInteger(publicPriceCents)||publicPriceCents<=0||!Number.isSafeInteger(sourceRow)||sourceRow<2)continue;
   const key=[collection,reference,finishCode].join('|');
   if(existing.has(key))continue; // a supplement never silently overrides the general tariff
   if(!keys.has(key))keys.set(key,[]);
   keys.get(key).push({collection,reference,finishCode:finishCode||null,finish,designation,publicPriceCents,dimensionsCm,netKg,
    sourceEdition:newEdit,sourceRow,pricingStatus:conflictingEan?'needs-review':'public-source'});
  }
  return [...keys.values()].flatMap(list=>list.length===1?list:[]);
 }
 function noveltyParts(product,book){
  const spec=noveltyCompositions[product?.id];if(!spec)return null;
  const [collection,label,codes]=spec;
  const prices=pricingIndex(book);
  return {collection,label,parts:codes.map(c=>c.split(' ').flatMap(ref=>{
   if(ref==='SHCOMEC'){
    const waste=prices.get('SHCOMEC|ricambi e accessori')||[];
    return waste.length===1&&waste[0].publicPriceCents===13500&&waste[0].pricingStatus==='public-source'?waste:[];
   }
   return (prices.get(ref+'|'+norm(collection))||[]).filter(r=>r.sourceEdition===newEdit&&r.pricingStatus==='public-source');
  }))};
 }
 const authorizedNovelty=new WeakSet();
 function noveltySelection(product,book,refs,{onAdd,priceBasis,verifiedAddRefs=[]}={}){
  if(typeof onAdd!=='function'||priceBasis!=='HT'||!Array.isArray(refs))return null;
  const data=noveltyParts(product,book);
  if(!data||refs.length!==data.parts.length)return null;
  const rows=data.parts.map((a,i)=>a.find(r=>plinioRef(r)===refs[i]));
  if(rows.some(r=>!r||!(verifiedAddRefs===true||verifiedAddRefs.includes(r.reference+'|'+norm(r.collection)))))return null;
  // Do not export catalogue thumbnails as the selected finish.
  const items=rows.map((r,i)=>{
   const bath=r.reference==='TEBAT', waste=r.reference==='SHCOMEC';
   const category=i===0?(bath?'Baignoire':'Lavabo'):waste?'Accessoire':r.reference==='CASTR80'?'Piètement':/^CAPIR|^TSM/.test(r.reference)?'Tablette':'Meubles';
   return Object.freeze({manufacturer:'Ceramica Cielo',reference:plinioRef(r),collection:r.collection,category,productType:i===0?(bath?'Baignoires et receveurs':'Vasques'):'Accessoire',
    designation:waste?'Vidage siphonné obligatoire Teti':[r.designation,r.finish].filter(Boolean).join(' · '),finish:waste?'':r.finish,quantity:1,pricingUnit:'piece',price:r.publicPriceCents/100,
    totalPrice:r.publicPriceCents/100,pricingStatus:'verified',configuratorType:'cielo-2025',image:'',images:Object.freeze([]),imageFinishMatch:'missing',
    ...(bath?{technicalSheetUrl:newTetiSheet,technicalSheetLabel:'Fiche technique fabricant du modèle',manufacturerUrl:newTetiUrl}:{})});
  });
  const result=Object.freeze({...items[0],cieloComponents:Object.freeze(items.slice(1))});authorizedNovelty.add(result);return result;
 }
 function renderNoveltyAssembly(body,product,book,options,close){
  const data=noveltyParts(product,book);if(!data)return;
  const block=el('section','','cielo-pedestal cielo-isalone-assembly'), output=el('div','','cielo-prices'), status=el('p','','cielo-detail-status');
  status.setAttribute('role','status');body.append(block);
  block.append(el('h4','Configurer '+data.label),el('p','Tarif public HT · Nouveautés ISalone 2026','cielo-finish-note'));
  const bath=data.collection==='Teti', catino=data.collection==='I Catini';
  const labels=bath?['Finition de la baignoire','Vidage obligatoire']:catino?['Vasque et perçage','Finition de la structure',product.id==='official-1156'?'Finition du tiroir':'Finition de la tablette']:
   ['Vasque et perçage',data.collection==='Teseo'?'Finition de l’étagère':'Finition du meuble'];
  const selects=data.parts.map((rows,i)=>{
   const field=el('label',labels[i]+' '),s=el('select');s.setAttribute('aria-label',labels[i]);s.add(new Option('Choisir…',''));
   for(const r of rows)s.add(new Option([plinioRef(r),r.reference==='SHCOMEC'?'Vidage obligatoire':i===0&&!bath?(/SF(?:COLOR|N)?$/.test(r.reference)?'Sans trou':'Percé')+' · '+r.finish:r.finish,eur(r.publicPriceCents)+' HT'].filter(Boolean).join(' · '),plinioRef(r)));
   if(rows.length===1)s.value=plinioRef(rows[0]);
   field.append(s);block.append(field);return s;
  });
  block.append(el('p',bath?'Baignoire et vidage compris dans le calcul ; accessoires et pose non compris.':
   'Mobilier seul. Robinetterie, bonde, siphon et pose non compris. Le visuel n’est pas repris au devis tant que la finition exacte n’est pas vérifiée.','cielo-finish-note'),output,status);
  function update(){
   output.replaceChildren();status.textContent='';
   const picked=noveltySelection(product,book,selects.map(s=>s.value),options);if(!picked)return;
   const items=[picked,...picked.cieloComponents];
   for(const item of items)output.append(el('p',item.reference+' · '+item.designation+' · '+eur(Math.round(item.price*100))+' HT'));
   output.append(el('p','Total : '+eur(items.reduce((a,x)=>a+Math.round(x.price*100),0))+' HT','cielo-wc-total'));
   const add=el('button','Ajouter les '+items.length+' éléments au devis','cielo-add');add.type='button';
   add.onclick=async()=>{add.disabled=true;selects.forEach(s=>s.disabled=true);
    try{if(!await options.onAdd(picked))throw Error('Éléments non ajoutés.');close();}
    catch(e){status.textContent=e?.message||'Éléments non ajoutés.';add.disabled=false;selects.forEach(s=>s.disabled=false);}
   };output.append(add);
  }
  selects.forEach(s=>s.onchange=update);update();
 }
 function pricingIndex(book){
  if(book?.currency!=='EUR'||!Array.isArray(book.rows))return new Map();
  const out=new Map();
  for(const r of [...reviewedRows(book),...noveltyRows(book)]){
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
 // Exact native page → tariff model, checked against each named manufacturer sheet and n°33.
 const bidetCards={
  229:['Era','ERBI',10,'Bidet à poser Era',false,true],230:['Era','ERBS',9,'Bidet suspendu Era',false,true],
  275:['Mare','MRBI',10,'Bidet à poser Mare'],277:['Mare','MRBS',9,'Bidet suspendu Mare'],
  16:['Le Giare','LGBIREV',10,'Bidet à poser Le Giare Reverse'],18:['Le Giare','LGBSREV',9,'Bidet suspendu Le Giare Reverse'],
  387:['Smile Pro','SMBIP',10,'Bidet à poser Smile Pro',true],393:['Smile Pro','SMBIRP',10,'Bidet à poser Smile Pro Mini',true],
  385:['Smile Pro','SMBSP',9,'Bidet suspendu Smile Pro',true],390:['Smile Pro','SMBSRP',9,'Bidet suspendu Smile Pro Mini',true],
  111:['Smile','SMBID',10,'Bidet à poser Smile'],106:['Smile','SMBSNW',9,'Bidet suspendu Smile New'],
  397:['Enjoy Pro','EJBIP',10,'Bidet à poser Enjoy Pro',true],395:['Enjoy Pro','EJBSP',9,'Bidet suspendu Enjoy Pro',true],
  399:['Enjoy Pro','EJBSRP',9,'Bidet suspendu Enjoy Pro Mini',true],53:['Enjoy','EJBS',9,'Bidet suspendu Enjoy'],
  363:['Otis','OTBS',9,'Bidet suspendu Otis',true],261:['I Catini','CABS',9,'Bidet suspendu Catino'],
  309:['I Catini','CABS',9,'Bidet suspendu Catino']
 };
 const bidetDrainRequired=reference=>/^(?:ERBI|ERBS)(?: |$)/.test(clean(reference).toUpperCase());
 function matchBidetModels(api,edition){
  if(edition!=='2025 / n°33')return;
  for(const p of api.rows){
   const evidence=bidetCards[p.id];if(!evidence||pid(p.url)!==p.id)continue;
   const [collection,reference,type,label,black,requiresDrain]=evidence;
   if(!p.typeIds.includes(type))continue;
   const technicalSheet='https://img.ceramicacielo.it/prodotti-pdf/'+reference+'.pdf';
   p.searchAlias=p.label;p.label=label;p.refs=black?[reference,reference+'N']:[reference];
   p.tariffCollection=collection;p.docs=[...new Set([technicalSheet,...p.docs])];
   p.bidetEvidence={reference,technicalSheet,wallHung:type===9,requiresDrain:!!requiresDrain};
  }
 }
 const authorizedBidetOptions=new WeakMap();
 const bidetDrainTypes=[['PIL01','Chrome'],['PIL01NM','Noir mat'],['PIL01CM','Cemento'],['PIL01BR','Bronze']];
 function bidetOptions(product,row,prices){
  const evidence=product?.bidetEvidence;
  if(!evidence||!product.tariffs.includes(row)||row.pricingStatus!=='public-source')return null;
  const finish=clean(row.finish).toUpperCase(),finishCode=clean(row.finishCode);
  const drains=bidetDrainTypes.flatMap(([kind,label])=>{
   const white=finish==='GLOSS WHITE',black=finish==='GLOSS BLACK';
   const exactReference=white?kind+'B':black?kind+'N':kind;
   const exactFinishCode=white||black?'':finishCode;
   const matches=(prices.get(exactReference+'|ricambi e accessori')||[]).filter(r=>
    clean(r.finish).toUpperCase()===finish&&clean(r.finishCode)===exactFinishCode&&
    r.pricingStatus==='public-source'&&Number.isSafeInteger(r.publicPriceCents)&&r.publicPriceCents>0);
   if(matches.length!==1)return [];
   const r=matches[0];
   return [Object.freeze({manufacturer:'Ceramica Cielo',reference:[r.reference,r.finishCode].map(clean).filter(Boolean).join(' '),
    collection:r.collection,category:'Bonde',productType:'Bonde de bidet',designation:'Bonde clic-clac avec clapet assorti · '+label,
    finish:clean(r.finish),quantity:1,pricingUnit:'piece',price:r.publicPriceCents/100,totalPrice:r.publicPriceCents/100,
    pricingStatus:'verified',configuratorType:'cielo-2025',image:'',images:[],imageSource:'',imageFinishMatch:'missing'})];
  });
  const choice=Object.freeze({requiresDrain:evidence.requiresDrain,drains:Object.freeze(drains)});
  authorizedBidetOptions.set(choice,row);return choice;
 }
 const authorizedBidetCompositions=new WeakSet();
 function withBidetDrain(picked,choice,drain){
  const source=authorizedBidetOptions.get(choice);
  if(!source||!picked||!choice.drains.includes(drain)||picked.category!=='Bidet'||
    picked.reference!==[source.reference,source.finishCode].map(clean).filter(Boolean).join(' ')||
    picked.price!==source.publicPriceCents/100||picked.totalPrice!==picked.price||picked.quantity!==1)return null;
  const p=Object.freeze({...picked,cieloComponents:Object.freeze([drain])});authorizedBidetCompositions.add(p);return p;
 }
 function isVerifiedBidetComposition(p){return !!p&&authorizedBidetCompositions.has(p);}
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
 // Cielo n°33: same manufacturer technical-sheet reference + exact workbook collection.
 // A native model can appear in more than one manufacturer collection. Keep both
 // cards without letting the first visible alias consume the other card's tariff.
 // Separate black codes are included only on cards listing glossy black.
 const reviewedStandaloneCards=[
  [["265","281"],"I Catini","CALAT45","CALAT45N","Vasque ronde à poser Catino 45"],
  [["264","282"],"I Catini","CALAO55","","Vasque ovale à poser Catino 55"],
  [["266","283"],"I Catini","CALAO65","CALAO65N","Vasque ovale à poser Catino 65"],
  [["324"],"Le Bacinelle","BATO30","","Vasque à poser Tino Mini 30"],
  [["82","214"],"Shui","SHBA40","SHBA40N","Vasque à poser Shui Ø40 sans trop-plein",["214"]],
  [["83","215"],"Shui","SHBA45","SHBA45N","Vasque à poser Shui Ø45 sans trop-plein",["215"]],
  [["81","216"],"Shui","SHBA","SHBAN","Vasque à poser Shui avec trop-plein",["216"]],
  [["232","132"],"Le Bacinelle","BAECO","BAECON","Vasque ovale à poser Eco 62"],
  [["233","224"],"Le Bacinelle","BAECO58","BAECO58N","Vasque ovale à poser Eco 58"],
  [["234","133"],"Le Bacinelle","BAERA","BAERAN","Vasque ronde à poser Era Ø45"],
  [["235","225"],"Le Bacinelle","BAERA40","BAERA40N","Vasque ronde à poser Era Ø40"],
  [["236"],"Le Bacinelle","HALAT45","HALAT45N","Vasque à poser Handy 45"],
  [["301"],"Theo","THLAT","THLATN","Vasque ronde à poser Theo"],
  [["321","268"],"Mare","MRLAT","","Vasque ronde à poser Mare 45"],
  [["302"],"Theo","THLAO","THLAON","Vasque ovale à poser Theo"],
  [["322","269"],"Mare","MRLAO","","Vasque ovale à poser Mare 60"],
  [["136"],"Le Bacinelle","BATA","BATAN","Vasque à poser Tina, H. 26 cm"],
  [["270"],"Mare","MRLAR","","Vasque rectangulaire à poser Mare 60"],
  [["8"],"Le Giare","LGLA60","","Vasque à poser Le Giare 60"],
  [["42"],"Enjoy","EJLASIT","","Vasque ronde semi-encastrée Enjoy"],
  [["44"],"Enjoy","EJLASIQ","","Vasque carrée semi-encastrée Enjoy"],
  [["45"],"Enjoy","EJLASPT","","Vasque ronde sous plan Enjoy"],
  [["46"],"Enjoy","EJLASPO","","Vasque ovale sous plan Enjoy"],
  [["318"],"Arcadia","SPALX","","Armoire de toilette avec miroir Alex"],
  [["180"],"Arcadia","SPSB","","Armoire de toilette avec miroir Simple Box"],
  [["181"],"Arcadia","SPSTB","","Armoire de toilette avec miroir Simple Tall Box"],
  [["154"],"Arcadia","POSPL","","Miroir Polifemo avec éclairage LED et interrupteur"],
  [["178"],"Arcadia","SPEOML","","Miroir Eos-C avec éclairage LED"],
  [["311"],"Theo","THSPDX","","Miroir Theo droit",null,[21]],
  [["312"],"Theo","THSPSX","","Miroir Theo gauche",null,[21]],
  [["313"],"Theo","THSPR","","Miroir rectangulaire Theo",null,[21]],
  [["190"],"I Catini","CASPO","","Miroir ovale Catino",null,[22]],
  [["209"],"I Narcisi","NASC","","Sac à linge Narciso en cuir",null,[25]],
  [["339"],"Filo","FISPCGLDXS","","Miroir-armoire Filo LED, côtés miroir, droite",null,[21],"FISPCGLDXS-FISPCGLSXS"],
  [["340"],"Filo","FISPCGLSXS","","Miroir-armoire Filo LED, côtés miroir, gauche",null,[21],"FISPCGLDXS-FISPCGLSXS"],
  [["341"],"Filo","FISPCGLDXL","","Miroir-armoire Filo LED, côtés laqués, droite",null,[21],"FISPCGLDXL-FISPCGLSXL"],
  [["342"],"Filo","FISPCGLSXL","","Miroir-armoire Filo LED, côtés laqués, gauche",null,[21],"FISPCGLDXL-FISPCGLSXL"]
 ];
 function matchReviewedStandaloneCards(api,edition){
  if(edition!=='2025 / n°33')return;
  const byId=new Map(api.rows.map(p=>[p.id,p]));
  for(const [ids,collection,ref,blackRef,label,blackIds,types,technicalName=ref] of reviewedStandaloneCards){
   const doc='https://img.ceramicacielo.it/prodotti-pdf/'+technicalName+'.pdf';
   for(const id of ids){
    const p=byId.get(id);
    if(!p||pid(p.url)!==id||!p.typeIds.some(t=>(types||(collection==='Arcadia'?[21,22]:[2,4])).includes(t)))continue;
    p.refs=[ref,...blackRef&&(!blackIds||blackIds.includes(id))?[blackRef]:[]];
    p.tariffCollection=collection;p.label=label;
    p.docs=[...new Set([...p.docs,doc])];
   }
  }
 }
 const lucMirrorVariants={
  '314':{label:'Miroir Luc carré, 40 × 40 cm',sheet:'SPLUQLDX-SPLUQLSX',refs:{SPLUQLDX:['droite','20230403-6500-luc-quadrato-2.webp'],SPLUQLSX:['gauche','20230403-6501-luc-quadrato.webp']}},
  '315':{label:'Miroir Luc rectangulaire, 40 × 110 cm',sheet:'SPLURLDX_SPLURLSX',refs:{SPLURLDX:['droite','20230403-6505-luc-rettangolare.webp'],SPLURLSX:['gauche','20230403-6506-luc-rettangolare-2.webp']}}
 };
 const lucSheet=rule=>'https://img.ceramicacielo.it/prodotti-pdf/'+rule.sheet+'.pdf';
 function lucSelection(product,row){
  const rule=lucMirrorVariants[product.id],variant=rule?.refs[row.reference];
  if(!variant||pid(product.url)!==product.id||norm(row.collection)!=='arcadia'||row.finishCode)return null;
  return {designation:rule.label+' · éclairage à '+variant[0],side:variant[0],image:'https://img.ceramicacielo.it/prodotti/'+variant[1],sheet:lucSheet(rule)};
 }
 function joinPrices(api,book,modelPhotos=[]){
  const photos=new Map(modelPhotos.filter(r=>r.match==='model-only'&&cataloguePhotoPath(r.image)&&Number.isInteger(r.pdfPage)&&r.pdfPage>0)
    .map(r=>[clean(r.reference)+'|'+norm(r.collection),r]));

  matchWcModels(api);
  matchBidetModels(api,book?.edition);
  matchReviewedStandaloneCards(api,book?.edition);
  if(book?.edition==='2025 / n°33')for(const p of api.rows){
   const rule=lucMirrorVariants[p.id];
   if(!rule||pid(p.url)!==p.id||!p.typeIds.includes(22))continue;
   p.refs=Object.keys(rule.refs);p.tariffCollection='Arcadia';p.label=rule.label;
   p.docs=[...new Set([...p.docs,lucSheet(rule)])];
  }
  matchBathAssemblyCards(api);
  for(const p of api.rows)if(kantoModel(p,book)){p.label='Vasque Kanto avec tablette en céramique';p.docs=[...new Set([...p.docs,kantoSheet])];}
  for(const p of api.rows){const m=plinioModel(p,book);if(!m)continue;p.label='Meuble vasque Plinio '+m.width+' cm';p.docs=[...new Set([...p.docs,plinioSheet(m),plinioInstall])];}
  for(const p of api.rows){const m=elleModel(p,book);if(!m)continue;p.label='Meuble vasque Elle '+m.name;p.docs=[...new Set([...p.docs,elleSheet(m)])];}
  for(const p of api.rows){
   if(p.id==='143'){
    const d=catinoTariffs(catinoOvaleCard(p,29),book);
    p.catinoOvaleReady=d&&[d.bowls,d.frames,d.shelves].every(x=>x.length>0)?[29]:[];
   }
   const data=catinoTariffs(p,book);if(!data||![data.bowls,data.frames,data.shelves].every(x=>x.length))continue;
   p.catinoOfficialId=data.m.officialId;p.label='Meuble vasque Catino '+data.m.name+' avec tablette';
   p.docs=[...new Set([...p.docs,catinoSheet(data.m),catinoInstall])];
   if(p.id==='139'){
    p.catinoOvaleReady=[26,27,28].filter(id=>{
     const variant=catinoTariffs(catinoOvaleCard(p,id),book);
     return !!variant&&[variant.bowls,variant.frames,variant.shelves].every(x=>x.length>0);
    });
   }
  }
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
    collectionIds:[c.id],typeIds:isVerifiedTray?[17]:rec.sourceEdition===newEdit&&noveltyCatalogueType(rec)?[noveltyCatalogueType(rec)]:[],
    url:rec.reference==='TEBAT'&&rec.sourceEdition===newEdit?newTetiUrl:'',image:rec.reference==='TEBAT'&&rec.sourceEdition===newEdit?newTetiPhoto:modelPhoto?.image||'',
    docs:traySheet?[traySheet]:rec.reference==='TEBAT'&&rec.sourceEdition===newEdit?[newTetiSheet]:[],tariffs,gallery:[],modelPhoto});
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
  if(row?.sourceEdition===newEdit&&(!noveltyDirect.has(row.reference)||noveltyCompositions[product?.id]))return null;
  if(row?.collection==='Arcadia'&&['DABAT','FEBAT'].includes(row.reference))return null;
  if(typeof onAdd!=='function'||priceBasis!=='HT'||!product?.tariffs?.includes(row)||
    row.pricingStatus!=='public-source'||!(verifiedAddRefs===true||verifiedAddRefs.includes(clean(row.reference)+'|'+norm(row.collection)))||!Number.isSafeInteger(row.publicPriceCents)||row.publicPriceCents<=0)return null;
  const code=[row.reference,row.finishCode].map(clean).filter(Boolean).join(' ');
  if(!code||product.tariffs.filter(x=>clean(x.reference)===clean(row.reference)&&clean(x.finishCode)===clean(row.finishCode)).length!==1)return null;
  const luc=lucSelection(product,row);
  const img=official(luc?.image||product.image,'image')||cataloguePhotoPath(product.image);
  const pdf=luc?.sheet||product.bidetEvidence?.technicalSheet||(product.docs||[]).map(u=>exactDoc(u,row.reference)).find(Boolean);
  const typeGroups=groups.filter(g=>g[1].some(([id])=>product.typeIds?.includes(id))).map(g=>g[0]);
  const category=product.bidetEvidence?'Bidet':typeGroups.includes('Vasques')?'Lavabo':typeGroups.includes('WC et bidets')?'WC':product.typeIds?.includes(17)?'Receveur de douche':product.typeIds?.includes(8)?'Baignoire':typeGroups[0]||'Article';
  return {manufacturer:'Ceramica Cielo',reference:code,collection:clean(row.collection),category,productType:product.bidetEvidence?'Bidet':typeGroups[0]||'Article',designation:[luc?.designation||(product.bidetEvidence?product.label:itacaRoundDrain(row)?'Lavabo rond sur pied Itaca, sortie '+itacaRoundDrain(row):clean(row.designation)||product.label),clean(row.finish)].filter(Boolean).join(' · '),
    finish:clean(row.finish),quantity:1,pricingUnit:'piece',price:row.publicPriceCents/100,totalPrice:row.publicPriceCents/100,pricingStatus:'verified',configuratorType:'cielo-2025',
    manufacturerUrl:official(product.url),imageSource:luc?'Photo fabricant de la version sélectionnée':img?'Photo fabricant du modèle · finition illustrative':'',image:img,images:img?[img]:[],imageFinishMatch:luc&&img?'exact':img?'model-only':'missing',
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
 function renderBidetSelection(selection,detailStatus,picked,bidet,options,buttons,close){
  const controls=el('div','','cielo-wc-options');selection.append(controls);
  const label=el('label',bidet.requiresDrain?'Bonde assortie (obligatoire) ':'Bonde assortie (facultative au devis) ');
  const chooser=el('select');chooser.setAttribute('aria-label','Bonde assortie');
  chooser.add(new Option(bidet.requiresDrain?'Choisir une bonde':'Sans bonde',''));
  for(const [i,row] of bidet.drains.entries())chooser.add(new Option(row.reference+' · '+row.designation+' · '+eur(Math.round(row.price*100))+' HT',String(i)));
  if(!bidet.drains.length){chooser.disabled=true;controls.append(el('p','Aucune bonde assortie avec un prix vérifié pour cette finition.'));}
  label.append(chooser);controls.append(label);
  const total=el('p','','cielo-wc-total');total.setAttribute('aria-live','polite');controls.append(total);
  const add=el('button','Ajouter '+picked.reference+' au devis','cielo-add');add.type='button';
  const chosen=()=>chooser.value===''?null:bidet.drains[Number(chooser.value)];
  function update(){
   const drain=chosen();add.disabled=bidet.requiresDrain&&!drain;
   total.textContent=drain?'Total bidet + bonde : '+eur(Math.round(picked.price*100)+Math.round(drain.price*100))+' HT':'';
   add.textContent=drain?'Ajouter bidet et bonde au devis':'Ajouter '+picked.reference+' au devis';
  }
  chooser.onchange=update;update();
  add.onclick=async()=>{
   const drain=chosen();
   const payload=drain?withBidetDrain(picked,bidet,drain):bidet.requiresDrain?null:picked;
   if(!payload)return;
   add.disabled=true;chooser.disabled=true;buttons.forEach(b=>b.disabled=true);
   try{if(!await options.onAdd(payload))throw Error('Article non ajouté.');close();}
   catch(e){detailStatus.textContent=e?.message||'Article non ajouté.';chooser.disabled=!bidet.drains.length;buttons.forEach(b=>b.disabled=false);update();}
  };
  selection.append(add);
 }
 // Manufacturer sheets DABAT / FEBAT state SHCOMEC is required, not included.
 // Product page, manufacturer configurator and tariff reference are separate IDs.
 const bathAssemblyModels=Object.freeze({
  '172':{ref:'DABAT',officialId:69,label:'Baignoire îlot Dafne en Solid Surface',size:'130 × 80 × 55 cm',start:433},
  '174':{ref:'FEBAT',officialId:70,label:'Baignoire îlot Febe en Solid Surface',size:'140 × 80 × 57 cm',start:443}
 });
 const bathFinishes=Object.freeze([
  ['BI','MATT WHITE'],['AN','ARENARIA'],['BR','BRINA'],['AG','AGAVE'],['AV','AVENA'],
  ['BA','BASALTO'],['CM','CEMENTO'],['LN','LINO'],['LV','LAVAGNA'],['PM','POMICE']
 ]);
 const bathWasteReference='SHCOMEC';
 function bathAssemblyModel(product){
  const id=product?.studioProductId||product?.id,model=bathAssemblyModels[id];
  if(!model||pid(product.url)!==id||!product.typeIds?.includes(8)||
     (product.officialConfigId!==undefined&&product.officialConfigId!==model.officialId))return null;
  return model;
 }
 function matchBathAssemblyCards(api){
  for(const p of api.rows){
   const model=bathAssemblyModel(p);if(!model)continue;
   p.refs=[model.ref];p.tariffCollection='Arcadia';p.label=model.label;p.sizeNote=model.size;
   p.docs=[...new Set([...p.docs,'https://img.ceramicacielo.it/prodotti-pdf/'+model.ref+'.pdf'])];
  }
 }
 function exactBathTariffs(product,book){
  const model=bathAssemblyModel(product);
  if(!model||book?.edition!=='2025 / n°33'||book?.currency!=='EUR'||!Array.isArray(book.rows))return null;
  const good=r=>r.pricingStatus==='public-source'&&Number.isSafeInteger(r.publicPriceCents)&&r.publicPriceCents>0;
  const waste=book.rows.filter(r=>r.reference===bathWasteReference&&r.collection==='Ricambi e accessori'&&!clean(r.finishCode));
  if(waste.length!==1||!good(waste[0])||waste[0].workbookRow!==6278||waste[0].finish!=='N/A')return null;
  const choices=new Map();
  bathFinishes.forEach(([code,name],i)=>{
   const rows=book.rows.filter(r=>r.reference===model.ref&&r.collection==='Arcadia'&&r.finishCode===code);
   if(rows.length===1&&good(rows[0])&&rows[0].workbookRow===model.start+i&&rows[0].finish===name)
    choices.set(code,rows[0]);
  });
  return {model,waste:waste[0],choices};
 }
 const kantoSheet='https://img.ceramicacielo.it/prodotti-pdf/KALS_KALSSF_KAML.pdf';
 const kantoBowl={KALS:['Monotrou, sans trop-plein',9642],KALSSF:['Sans trou, sans trop-plein',9694],KALSTR:['Monotrou, avec trop-plein',9668],KALSTRSF:['Sans trou, avec trop-plein',9720]};
 const kantoPlumbing={chrome:['Chrome','PIL01','SISP',13700],mat:['Noir mat','PIL01NM','SIFN',20000],bronze:['Bronze / siphon bronze brossé','PIL01BR','SIFBR',22700],cemento:['Cemento','PIL01CM','SIFCM',20000]};
 const authorizedKanto=new WeakSet();
 function kantoModel(product,book){return product?.id==='369'&&pid(product.url)==='369'&&product.typeIds.includes(15)&&book?.edition==='2025 / n°33'&&book.currency==='EUR'&&Array.isArray(book.rows);}
 function kantoRows(product,book,reference){
  if(!kantoModel(product,book)||!Object.hasOwn(kantoBowl,reference))return null;
  const start=kantoBowl[reference][1];
  const good=r=>r.pricingStatus==='public-source'&&Number.isSafeInteger(r.publicPriceCents)&&r.publicPriceCents>0;
  const filter=(base,from,white,other)=>book.rows.filter(r=>r.collection==='Kanto'&&r.workbookRow>=from&&r.workbookRow<from+26&&good(r)&&
   (r.reference===base||(r.reference===base+'N'&&!r.finishCode&&r.finish==='GLOSS BLACK'))&&
   r.publicPriceCents===(r.finish==='GLOSS WHITE'?white:other));
  const bowl=filter(reference,start,37100,50500),shelf=filter('KAML',9746,32600,40400);
  const support=book.rows.filter(r=>r.collection==='Kanto'&&r.reference==='KAFI'&&r.finishCode==='NM'&&r.finish==='NERO'&&r.workbookRow===9772&&r.publicPriceCents===17000&&good(r));
  if(support.length!==1)return null;
  const choices=new Map();
  for(const a of bowl){
   if(bowl.filter(r=>r.finish===a.finish).length!==1)continue;
   const b=shelf.filter(r=>r.finish===a.finish&&clean(r.finishCode)===clean(a.finishCode));
   if(b.length===1)choices.set(a.finish,[a,b[0]]);
  }
  return {choices,support:support[0]};
 }
 function kantoPlumbingRows(book,finish,finishCode,key){
  const pair=Object.hasOwn(kantoPlumbing,key)?kantoPlumbing[key]:null;if(!pair)return null;
  const exact=(base,code,expectedFinish,amount)=>book.rows.filter(r=>r.collection==='Ricambi e accessori'&&r.reference===base&&clean(r.finishCode)===code&&r.finish===expectedFinish&&r.pricingStatus==='public-source'&&Number.isSafeInteger(r.publicPriceCents)&&r.publicPriceCents>0&&(amount===undefined||r.publicPriceCents===amount));
  const white=finish==='GLOSS WHITE',black=finish==='GLOSS BLACK';
  const drains=exact(pair[1]+(white?'B':black?'N':''),white||black?'':finishCode,finish);
  const siphons=exact(pair[2],'',key==='mat'?'MATT BLACK':key==='bronze'?'BRUSHED BRONZE':key==='cemento'?'CEMENTO':'CHROME',pair[3]);
  if(drains.length!==1||siphons.length!==1)return null;
  return [drains[0],siphons[0]];
 }
 function kantoSelection(product,book,{reference,finish,plumbing},{onAdd,priceBasis,verifiedAddRefs=[]}={}){
  if(typeof onAdd!=='function'||priceBasis!=='HT'||typeof plumbing!=='string')return null;
  const data=kantoRows(product,book,reference),chosen=data?.choices.get(finish);if(!chosen)return null;
  const fittings=plumbing==='sans'?[]:kantoPlumbingRows(book,finish,clean(chosen[0].finishCode),plumbing);
  if(!fittings)return null;
  const rows=[...chosen,data.support,...fittings];
  if(rows.some(r=>!(verifiedAddRefs===true||verifiedAddRefs.includes(clean(r.reference)+'|'+norm(r.collection)))))return null;
  const image=official(product.image,'image')||cataloguePhotoPath(product.image);
  const titles=['Vasque suspendue Kanto · '+kantoBowl[reference][0],'Tablette Kanto en céramique','Support de fixation de la tablette Kanto','Bonde Kanto · corps '+(kantoPlumbing[plumbing]?.[0].split(' / ')[0]||'')+' · clapet céramique '+finish,'Siphon compatible Kanto'];
  const item=(r,i)=>Object.freeze({manufacturer:'Ceramica Cielo',reference:[r.reference,r.finishCode].map(clean).filter(Boolean).join(' '),
   collection:r.collection,category:['Lavabo','Tablette','Accessoire','Bonde','Siphon'][i],productType:i===0?'Lavabo':i===1?'Tablette':'Accessoire',
   designation:titles[i],finish:i===2?'Noir mat':i===4?r.finish:r.finish,quantity:1,pricingUnit:'piece',price:r.publicPriceCents/100,totalPrice:r.publicPriceCents/100,
   image:i===0?image:'',images:Object.freeze(i===0&&image?[image]:[]),imageSource:i===0&&image?'manufacturer':'',imageFinishMatch:i===0&&image?'model-only':'missing',
   technicalSheetUrl:i<3?kantoSheet:'',manufacturerUrl:i===0?official(product.url):'',pricingStatus:'verified',configuratorType:'cielo-2025'});
  const selected=Object.freeze({...item(rows[0],0),cieloComponents:Object.freeze(rows.slice(1).map((r,i)=>item(r,i+1)))});
  authorizedKanto.add(selected);return selected;
 }
 function renderKantoAssembly(body,product,book,options,close){
  const p=el('section','','cielo-pedestal');body.append(p);
  p.append(el('h4','Configurer la vasque Kanto avec tablette'));
  const field=(title,choices)=>{
   const label=el('label',title+' '),control=el('select');control.setAttribute('aria-label',title);
   for(const [key,name] of choices)control.add(new Option(name,key));label.append(control);p.append(label);return control;
  };
  const bowl=field('Vasque',[['','Choisir la vasque'],...Object.entries(kantoBowl).map(([k,v])=>[k,v[0]])]);
  const finish=field('Finition coordonnée',[]);
  const plumbing=field('Bonde et siphon',[]);
  const detail=el('div','','cielo-prices');p.append(detail);
  const status=el('p','','cielo-detail-status');status.setAttribute('role','status');p.append(status);
  p.append(el('p','Support de tablette chiffré séparément et compris dans cet ensemble. Robinetterie non comprise. Visuel du modèle · finition non illustrée.','cielo-finish-note'));
  const refill=(x,items)=>{const prev=x.value;x.replaceChildren(...items.map(([v,n])=>new Option(n,v)));if(items.some(([v])=>v===prev))x.value=prev;};
  function update(){
   const data=kantoRows(product,book,bowl.value),choices=data?.choices||new Map();
   refill(finish,[['','Choisir la finition'],...[...choices.keys()].map(x=>[x,x])]);
   const pair=choices.get(finish.value);
   refill(plumbing,[['','Choisir le raccordement'],...(pair?[['sans','Sans bonde ni siphon'],...Object.entries(kantoPlumbing).filter(([key])=>kantoPlumbingRows(book,finish.value,clean(pair[0].finishCode),key)).map(([key,v])=>[key,v[0]])]:[])]);
   detail.replaceChildren();status.textContent=bowl.value==='KALSTRSF'?'Blanc brillant : tarif de la vasque à confirmer.':'';
   const picked=kantoSelection(product,book,{reference:bowl.value,finish:finish.value,plumbing:plumbing.value},options);
   if(!picked)return;
   const lines=[picked,...picked.cieloComponents], list=el('div','','cielo-wc-options');
   for(const line of lines)list.append(el('p',line.designation+' · '+line.reference+' · '+eur(Math.round(line.price*100))+' HT'));
   list.append(el('p','Total : '+eur(lines.reduce((acc,r)=>acc+Math.round(r.price*100),0))+' HT','cielo-wc-total'));
   const add=el('button',plumbing.value==='sans'?'Ajouter l’ensemble sans raccordement':'Ajouter l’ensemble au devis','cielo-add');
   add.type='button';add.onclick=async()=>{add.disabled=bowl.disabled=finish.disabled=plumbing.disabled=true;
    try{if(!await options.onAdd(picked))throw Error('Ensemble non ajouté.');close();}
    catch(e){status.textContent=e?.message||'Ensemble non ajouté.';add.disabled=bowl.disabled=finish.disabled=plumbing.disabled=false;}
   };
   detail.append(list,add);
  }
  bowl.onchange=finish.onchange=plumbing.onchange=update;update();
 }
 // Plinio trade edition n°33 pp. 365–373: each cabinet needs one bowl, one
 // same-width frame and either a shelf or a drawer (never both).
 const plinioModels=Object.freeze({
  '184':{width:85,bowl:'PNLA85',frame:'PNST85',woodFrame:'PNST85E',parts:['PNPI85L','PNPI85E','PNC85L','PNC85E'],prices:[950,1282,1059,1146,1188,1702,313,376,435,1279,1683,1604],sheet:'PNLA85-PNLA85SF-PNST85E-PNST85-PNP85L-PNP85E-PNC85L-PNC85E-PNSC10-PNSC'},
  '252':{width:115,bowl:'PNLA115',frame:'PNST115',woodFrame:'PNST115E',parts:['PNPI115L','PNPI115E','PNC115L','PNC115E'],prices:[1105,1492,1215,1297,1322,1702,326,351,461,1466,1763,1705],sheet:'PNLA115-PNLA115SF-PNST115E-PNST115-PNP115L-PNP115E-PNC115L-PNC115E-PNSC10-PNSC'},
  '251':{width:140,bowl:'PNLA',frame:'PNST',woodFrame:'PNSTE',parts:['PNPIL','PNPIE','PNCL','PNCE'],prices:[1288,1807,1277,1297,1387,1746,326,349,461,1400,1638,1845],sheet:'PNLA-PNLASF-PNSTE-PNST-PNPIL-PNPIE-PNCL-PNCE-PNSC10-PNSC'}
 });
 const plinioInstall='https://img.ceramicacielo.it/prodotti-pdf/K1_istr_Siwa_Plinio_Delfo.pdf';
 const plinioSheet=m=>'https://img.ceramicacielo.it/prodotti-pdf/'+m.sheet+'.pdf';
 const plinioCeramic=['TL','AG','AN','AV','BA','BR','CA','CN','CM','CP','FN','LV','LN','MU','PL','PM'];
 const plinioWood=['RT','RN','RO','RS'];
 const plinioColors=['OL','SM','AL','CO','NI','AM','FU','TP'];
 const plinioLacquer=['TL','AG','AN','AV','BA','BR','CM','MU','PM'];
 const plinioPartNames=['Tablette laquée','Tablette en finition bois','Tiroir laqué','Tiroir en finition bois'];
 const authorizedPlinio=new WeakSet();
 function plinioModel(p,b){
  if(!p||!Object.hasOwn(plinioModels,p.id)||pid(p.url)!==p.id||!p.typeIds?.includes(15)||!p.collectionIds?.includes('29')||b?.edition!=='2025 / n°33'||b.currency!=='EUR'||!Array.isArray(b.rows))return null;
  return plinioModels[p.id];
 }
 function plinioTariffs(p,b){
  const m=plinioModel(p,b);if(!m)return null;
  const rows=(ref,codes,price)=>codes.flatMap(code=>{
   const exact=b.rows.filter(r=>r.collection==='Plinio'&&r.reference===ref&&clean(r.finishCode)===code);
   if(exact.length!==1)return [];
   const r=exact[0];
   return r.pricingStatus==='public-source'&&r.publicPriceCents===price(code)*100&&clean(r.finish)&&
    (code!==''||r.finish==='GLOSS WHITE')&&
    // n°33 French sheet says 115 cm, but Excel labels bleached oak frame 155 cm.
    !(ref==='PNST115E'&&code==='RS')?[r]:[];
  });
  const q=m.prices,c=[...plinioCeramic,...plinioColors],lac=[...plinioLacquer,...plinioColors];
  return {m,bowls:[m.bowl,m.bowl+'SF'].flatMap(ref=>rows(ref,['',...c],x=>x?q[1]:q[0])),
   frames:[...rows(m.frame,['NM','CM',...plinioColors],x=>x==='NM'?q[2]:x==='CM'?q[3]:q[4]),...rows(m.woodFrame,plinioWood,()=>q[5])],
   parts:[rows(m.parts[0],lac,x=>plinioLacquer.includes(x)?q[6]:q[7]),rows(m.parts[1],plinioWood,()=>q[8]),
    rows(m.parts[2],lac,x=>plinioLacquer.includes(x)?q[9]:q[10]),rows(m.parts[3],plinioWood,()=>q[11])].flat()};
 }
 const plinioRef=r=>[r.reference,r.finishCode].map(clean).filter(Boolean).join(' ');
 function plinioSelection(p,b,{bowl,frame,part},{onAdd,priceBasis,verifiedAddRefs=[]}={}){
  if(typeof onAdd!=='function'||priceBasis!=='HT')return null;
  const x=plinioTariffs(p,b);if(!x)return null;
  const rows=[x.bowls.find(r=>plinioRef(r)===bowl),x.frames.find(r=>plinioRef(r)===frame),x.parts.find(r=>plinioRef(r)===part)];
  if(rows.some(r=>!r||!(verifiedAddRefs===true||Array.isArray(verifiedAddRefs)&&verifiedAddRefs.includes(clean(r.reference)+'|plinio'))))return null;
  const {m}=x, drawer=m.parts.indexOf(rows[2].reference)>=2;
  // The catalogue asset illustrates the drawer, not the shelf configuration.
  const image=drawer?(official(p.image,'image')||cataloguePhotoPath(p.image)):'';
  const titles=[rows[0].reference.endsWith('SF')?'Vasque Plinio sans trou':'Vasque Plinio monotrou',
    rows[1].reference===m.frame?'Piètement Plinio en acier peint':'Piètement Plinio en bois',
    plinioPartNames[m.parts.indexOf(rows[2].reference)]+' Plinio'];
  const parts=rows.map((r,i)=>Object.freeze({manufacturer:'Ceramica Cielo',reference:plinioRef(r),collection:'Plinio',
   category:['Lavabo','Piètement',drawer?'Tiroir':'Tablette'][i],productType:i===0?'Lavabo':'Accessoire',
   designation:titles[i]+' '+m.width+' cm'+(i===0?' · mobilier seul, sans raccordement ; fixations murales 54/A et FIME à confirmer':''),finish:r.finish,quantity:1,pricingUnit:'piece',
   price:r.publicPriceCents/100,totalPrice:r.publicPriceCents/100,image:i===0?image:'',
   images:Object.freeze(i===0&&image?[image]:[]),imageSource:i===0&&image?'manufacturer':'',
   imageFinishMatch:i===0&&image?'model-only':'missing',technicalSheetUrl:plinioSheet(m),
   manufacturerUrl:i===0?official(p.url):'',pricingStatus:'verified',configuratorType:'cielo-2025'}));
  const selected=Object.freeze({...parts[0],cieloComponents:Object.freeze(parts.slice(1))});
  authorizedPlinio.add(selected);return selected;
 }
 function renderPlinioAssembly(body,product,book,opts,close){
  const data=plinioTariffs(product,book);if(!data)return;
  const {m,bowls,frames,parts}=data, p=el('section','','cielo-pedestal cielo-plinio-assembly');body.append(p);
  p.append(el('h4','Configurer le meuble vasque Plinio '+m.width+' cm'));
  const field=(name,start,rows,kind)=>{
   const label=el('label',name+' '),select=el('select');select.setAttribute('aria-label',name);
   select.add(new Option(start,''));
   for(const r of rows)select.add(new Option(kind(r)+' · '+r.finish+' · '+eur(r.publicPriceCents)+' HT',plinioRef(r)));
   label.append(select);p.append(label);return select;
  };
  const bowl=field('Vasque en céramique','Choisir le perçage et la finition',bowls,r=>r.reference.endsWith('SF')?'Sans trou':'Monotrou');
  const frame=field('Piètement','Choisir le piètement et sa finition',frames,r=>r.reference===m.frame?'Acier peint':'Bois');
  const part=field('Tablette ou tiroir','Choisir une tablette ou un tiroir',parts,r=>plinioPartNames[m.parts.indexOf(r.reference)]);
  p.append(el('p','Seuls la vasque, le piètement et la tablette ou le tiroir sont chiffrés. La notice prescrit des fixations murales 54/A et FIME : vérifier si elles sont fournies. Elles ne sont pas ajoutées. Bonde, siphon, robinetterie et panier non compris. Le visuel illustre le modèle avec tiroir.','cielo-finish-note'));
  if(m.width===115)p.append(el('p','Piètement en chêne blanchi : référence à confirmer, non proposée.','cielo-finish-note'));
  const state=el('p','','cielo-detail-status');state.setAttribute('role','status');p.append(state);
  const summary=el('div','','cielo-prices');p.append(summary);
  function update(){
   state.textContent='';summary.replaceChildren();
   const picked=plinioSelection(product,book,{bowl:bowl.value,frame:frame.value,part:part.value},opts);if(!picked)return;
   const rows=[picked,...picked.cieloComponents], list=el('div','','cielo-wc-options');
   for(const r of rows)list.append(el('p',r.designation+' · '+r.reference+' · '+eur(Math.round(r.price*100))+' HT'));
   list.append(el('p','Sous-total des 3 éléments : '+eur(rows.reduce((acc,r)=>acc+Math.round(r.price*100),0))+' HT','cielo-wc-total'));
   const add=el('button','Ajouter les 3 éléments au devis','cielo-add');add.type='button';
   add.onclick=async()=>{add.disabled=bowl.disabled=frame.disabled=part.disabled=true;
    try{if(!await opts.onAdd(picked))throw Error('Éléments non ajoutés.');close();}
    catch(e){state.textContent=e?.message||'Éléments non ajoutés.';add.disabled=bowl.disabled=frame.disabled=part.disabled=false;}};
   summary.append(list,add);
  }
  bowl.onchange=frame.onchange=part.onchange=update;update();
 }

 // n°33 pp.340/342/344/346: the with-mirror frame and the mirror are
 // separate items. Keep only the documented no-tap-hole configurations.
 const elleModels=Object.freeze({
  '194':{name:'Tonda',bowl:'ELLATSF',back:'ELP50',frame:'ELSTT',frameMirror:'ELSTTSP',mirror:'ELSPT',colourMirrorFrame:546,mirrorPrices:[621,899,649],mirrorLabel:'Miroir rectangulaire',white:646,colour:832,backPrice:247,black:504,bronze:760,colFrame:535,
   pdf:'ELLAT-ELLATSF-ELP50-ELSTT-ELSTTSP-ELPL-ELPM-ELSPT-ELM50'},
  '195':{name:'Ovale',bowl:'EKLAOSF',back:'ELP70',frame:'ELSTO',frameMirror:'ELSTOSP',mirror:'ELSPO',colourMirrorFrame:618,mirrorPrices:[1338,1811,1382],mirrorLabel:'Miroir ovale à éclairage LED périphérique',white:739,colour:926,backPrice:281,black:582,bronze:801,colFrame:618,
   pdf:'EKLAO_ELP70_ELSTO_ELSTOSP'}
 });
 const elleSheet=m=>'https://img.ceramicacielo.it/prodotti-pdf/'+m.pdf+'.pdf';
 const authorizedElle=new WeakSet();
 function elleModel(p,b){
  const m=p&&Object.hasOwn(elleModels,p.id)?elleModels[p.id]:null;
  return m&&pid(p.url)===p.id&&p.typeIds?.includes(15)&&p.collectionIds?.includes('24')&&b?.edition==='2025 / n°33'&&b.currency==='EUR'&&Array.isArray(b.rows)?m:null;
 }
 function elleTariffs(p,b,mirror='sans'){
  const m=elleModel(p,b);if(!m||!['sans','avec'].includes(mirror))return null;
  const rows=(ref,codes,price)=>codes.flatMap(code=>{
   const exact=b.rows.filter(r=>r.collection==='Elle'&&r.reference===ref&&clean(r.finishCode)===code&&
      (code!==''||r.finish==='GLOSS WHITE'));
   if(exact.length!==1)return [];
   const r=exact[0];
   return r.pricingStatus==='public-source'&&clean(r.finish)&&r.publicPriceCents===price(code)*100?[r]:[];
  });
  const ceramic=['',...plinioCeramic,...plinioColors];
  const fronts=rows(m.back,ceramic,()=>m.backPrice),choices=new Map();
  for(const r of rows(m.bowl,ceramic,code=>code?m.colour:m.white)){
   const backs=fronts.filter(f=>clean(f.finishCode)===clean(r.finishCode)&&f.finish===r.finish);
   if(backs.length===1)choices.set(plinioRef(r),[r,backs[0]]);
  }
  const codes=['NM','BZ','CM',...plinioColors], withMirror=mirror==='avec';
  const supports=rows(withMirror?m.frameMirror:m.frame,codes,code=>code==='BZ'?m.bronze:code==='NM'||code==='CM'?m.black:withMirror?m.colourMirrorFrame:m.colFrame);
  const mirrors=withMirror?rows(m.mirror,codes,code=>m.mirrorPrices[code==='BZ'?1:code==='NM'||code==='CM'?0:2]):[];
  const paired=new Map();
  for(const frame of supports){const candidates=mirrors.filter(r=>r.finishCode===frame.finishCode&&r.finish===frame.finish);if(candidates.length===1)paired.set(plinioRef(frame),candidates[0]);}
  return {m,choices,frames:withMirror?supports.filter(r=>paired.has(plinioRef(r))):supports,paired};
 }
 function elleSelection(p,b,{ceramic,frame,mirror='sans'},{onAdd,priceBasis,verifiedAddRefs=[]}={}){
  if(typeof onAdd!=='function'||priceBasis!=='HT')return null;
  const data=elleTariffs(p,b,mirror), pair=data?.choices.get(ceramic), support=data?.frames.find(r=>plinioRef(r)===frame);
  if(!pair||!support)return null;
  const withMirror=mirror==='avec', mirrored=data.paired.get(frame);if(withMirror&&!mirrored)return null;
  const rows=[...pair,support,...(withMirror?[mirrored]:[])],m=data.m;
  if(rows.some(r=>!(verifiedAddRefs===true||Array.isArray(verifiedAddRefs)&&verifiedAddRefs.includes(clean(r.reference)+'|elle'))))return null;
  const titles=['Vasque Elle '+m.name+' sans trou · mobilier seul, hors fixation murale, raccordement'+(withMirror?' et alimentation du miroir le cas échéant':' et miroir'),'Crédence en céramique Elle '+m.name,'Structure suspendue en acier Elle '+m.name+(withMirror?' pour miroir':''),m.mirrorLabel+' Elle '+m.name];
  const items=rows.map((r,i)=>Object.freeze({manufacturer:'Ceramica Cielo',reference:plinioRef(r),collection:'Elle',
    category:['Lavabo','Crédence','Structure','Miroir'][i],productType:i===0?'Lavabo':i===3?'Miroir':'Accessoire',designation:titles[i],finish:r.finish,quantity:1,pricingUnit:'piece',
    price:r.publicPriceCents/100,totalPrice:r.publicPriceCents/100,image:'',images:Object.freeze([]),imageSource:'',imageFinishMatch:'missing',
    technicalSheetUrl:elleSheet(m),manufacturerUrl:i===0?official(p.url):'',pricingStatus:'verified',configuratorType:'cielo-2025'}));
  const selected=Object.freeze({...items[0],cieloComponents:Object.freeze(items.slice(1))});authorizedElle.add(selected);return selected;
 }
 function renderElleAssembly(body,product,book,options,close){
  const data=elleTariffs(product,book);if(!data)return;
  const {m,choices}=data,p=el('section','','cielo-pedestal cielo-plinio-assembly');body.append(p);
  p.append(el('h4','Configurer Elle '+m.name+' sans trou'));
  const field=(title,items,initial='')=>{
   const label=el('label',title+' '),select=el('select');select.setAttribute('aria-label',title);
   if(!initial)select.add(new Option('Choisir…',''));for(const [value,name] of items)select.add(new Option(name,value));
   if(initial)select.value=initial;
   label.append(select);p.append(label);return select;
  };
  const ceramic=field('Finition vasque et crédence',[...choices].map(([k,[r]])=>[k,r.finish]));
  const mirror=field('Miroir',[['sans','Sans miroir'],['avec','Avec '+m.mirrorLabel.toLowerCase()]],'sans');
  const frame=field('Finition de la structure',[]),note=el('p','','cielo-finish-note');p.append(note);
  function refreshFrames(){
   const choices=elleTariffs(product,book,mirror.value)?.frames||[],previous=frame.value;
   frame.replaceChildren(new Option('Choisir…',''),...choices.map(r=>new Option(r.finish+' · '+eur(r.publicPriceCents)+' HT',plinioRef(r))));
   if(choices.some(r=>plinioRef(r)===previous))frame.value=previous;
   note.textContent='Sous-total de la vasque sans trou, de la crédence et de la structure '+(mirror.value==='avec'?'pour miroir, avec un miroir assorti chiffré séparément. Pose et alimentation électrique éventuelle non comprises.':'sans miroir.')+' Bonde, siphon, robinetterie, accessoires et fixation murale non chiffrés. Visuel du modèle, non repris au devis.'+(m.name==='Ovale'&&mirror.value==='avec'?' Miroir Cemento non proposé : libellé de finition à confirmer.':'');
  }
  refreshFrames();
  const status=el('p','','cielo-detail-status');status.setAttribute('role','status');p.append(status);
  const detail=el('div','','cielo-prices');p.append(detail);
  function update(){
   status.textContent='';detail.replaceChildren();
   const picked=elleSelection(product,book,{ceramic:ceramic.value,frame:frame.value,mirror:mirror.value},options);if(!picked)return;
   const lines=[picked,...picked.cieloComponents], list=el('div','','cielo-wc-options');
   for(const r of lines)list.append(el('p',r.designation+' · '+r.reference+' · '+eur(Math.round(r.price*100))+' HT'));
   list.append(el('p','Sous-total des '+lines.length+' éléments : '+eur(lines.reduce((acc,r)=>acc+Math.round(r.price*100),0))+' HT','cielo-wc-total'));
   const add=el('button','Ajouter les '+lines.length+' éléments au devis','cielo-add');add.type='button';
   add.onclick=async()=>{add.disabled=ceramic.disabled=mirror.disabled=frame.disabled=true;
    try{if(!await options.onAdd(picked))throw Error('Éléments non ajoutés.');close();}
    catch(e){status.textContent=e?.message||'Éléments non ajoutés.';add.disabled=ceramic.disabled=mirror.disabled=frame.disabled=false;}};
   detail.append(list,add);
  }
  ceramic.onchange=frame.onchange=update;mirror.onchange=()=>{refreshFrames();update();};update();
 }
 // n°33 pp. 266/268, 292/294: bowl, frame and shelf are mandatory.
 const catinoModels=Object.freeze({
  '138':{name:'Tondo',officialId:24,bowl:'CALAT',frame:'CASTT',shelf:'CAPIT',marble:'CAPITM',prices:[646,832,933,1256,1010,218,254,600],
   pdf:'CASTT-CAPIT-CAPITM-CALAT',excluded:[]},
  '139':{name:'Ovale',officialId:25,bowl:'CALAO',frame:'CASTO',shelf:'CAPIO',marble:'CAPIOM',prices:[774,988,1103,1463,1181,244,315,833],
   pdf:'CASTO-CAPIO-CAPIOM-CALAOF-CACOL-CACOE-CALAO',excluded:['AV','AN','CM','CN','FU','TP']}
 });
 // n°33 pp.269–271,294–295: the monotrou CALAOF is delivered with one
 // hole, prepared for three. CALAO remains exclusive to the no-hole cards.
 const catinoOvaleVariants=Object.freeze({
  26:Object.freeze({...catinoModels['139'],officialId:26,drawer:true}),
  27:Object.freeze({...catinoModels['139'],officialId:27,bowl:'CALAOF',drilled:true}),
  28:Object.freeze({...catinoModels['139'],officialId:28,bowl:'CALAOF',drilled:true,drawer:true}),
  29:Object.freeze({name:'Doppio',officialId:29,bowl:'CALAD',frame:'CASTD',shelf:'CAPIDL',marble:'CAPIDM',double:true,
   prices:[939,1365,1192,1669,1311],pdf:'CASTD-CAPIDL-CAPIDE-CAPIDM-CALAD-CACDL-CACDE'})
 });
 function catinoOvaleCard(p,id){
  const m=catinoOvaleVariants[id];
  return {...p,id:'official-'+id,studioProductId:m.double?'143':'139',catinoOfficialId:id,officialConfigId:id,
   label:'Meuble vasque Catino '+m.name+' '+(m.drilled?'monotrou ':'')+'avec '+(m.drawer?'tiroir':'tablette')};
 }
 const catinoHoles=m=>m.double?'deux trous, prédisposé à six':m.drilled?'monotrou, prédisposé à trois':'sans trou';
 // RO and RG are not corroborated by the finish chart and exact workbook labels.
 const catinoDrawerLacquer=['TL','AG','AN','AV','BA','BR','CM','PM','MU'];
 const catinoDrawerWood=Object.freeze({RN:'ROVERE NATURALE',RT:'ROVERE TINTO NOCE',RS:'ROVERE SBIANCATO',EU:'EUCALIPTO'});
 const catinoInstall='https://img.ceramicacielo.it/prodotti-pdf/TM1_istr_i%20catini.pdf';
 const catinoSheet=m=>'https://img.ceramicacielo.it/prodotti-pdf/'+m.pdf+'.pdf';
 const catinoFinishes=Object.freeze({'':'GLOSS WHITE',TL:'TALCO',AG:'AGAVE',AN:'ARENARIA',AV:'AVENA',BA:'BASALTO',BR:'BRINA',CA:'CACAO',CN:'CANAPA',CM:'CEMENTO',CP:'CIPRIA',FN:'FANGO',LV:'LAVAGNA',LN:'LINO',MU:'MUSCHIO',PL:'POLVERE',PM:'POMICE',OL:'OLTREMARE',SM:'SMERALDO',AL:'ALGA',CO:'CORALLO',NI:'NINFEA',AM:'ANEMONE',FU:'FUMO',TP:'TALPA',NM:'MATT BLACK',BZ:'BRUSHED BRONZE',MN:'NERO MARQUINA',AZ:'AZUL NOCHE'});
 const authorizedCatino=new WeakSet();
 function catinoModel(p,b){
  const id=p?.officialConfigId;
  const native=id===29?'143':'139';
  const variant=Number.isSafeInteger(id)&&Object.hasOwn(catinoOvaleVariants,id)&&p.id==='official-'+id&&p.studioProductId===native&&p.catinoOfficialId===id;
  const m=variant?catinoOvaleVariants[id]:p&&Object.hasOwn(catinoModels,p.id)?catinoModels[p.id]:null;
  return m&&pid(p.url)===(variant?native:p.id)&&p.typeIds?.includes(15)&&p.collectionIds?.includes('1')&&b?.edition==='2025 / n°33'&&b.currency==='EUR'&&Array.isArray(b.rows)?m:null;
 }
 function catinoTariffs(p,b){
  const m=catinoModel(p,b);if(!m)return null;
  const rows=(ref,codes,price,finishes=catinoFinishes)=>codes.flatMap(code=>{
   const exact=b.rows.filter(r=>r.collection==='I Catini'&&r.reference===ref&&clean(r.finishCode)===code);
   if(exact.length!==1)return [];
   const r=exact[0];
   return r.finish===finishes[code]&&r.pricingStatus==='public-source'&&r.publicPriceCents===price(code)*100?[r]:[];
  });
  const ceramic=['',...plinioCeramic,...plinioColors],q=m.prices;
  return {m,bowls:rows(m.bowl,m.double?ceramic.filter(x=>x!=='AG'):ceramic,x=>x?q[1]:q[0]),frames:rows(m.frame,['NM','BZ','CM',...plinioColors],x=>x==='BZ'?q[3]:x==='NM'||x==='CM'?q[2]:q[4]),
   shelves:m.double?
    [...rows('CAPIDL',[...catinoDrawerLacquer,...plinioColors],x=>catinoDrawerLacquer.includes(x)?380:390),
     ...rows('CAPIDM',['MN','AZ'],()=>1073)]:m.drawer?
    [...rows('CACOL',[...catinoDrawerLacquer,...plinioColors],x=>catinoDrawerLacquer.includes(x)?1196:1575),
     ...rows('CACOE',Object.keys(catinoDrawerWood),x=>x==='EU'?1621:1386,catinoDrawerWood)]:
    [...rows(m.shelf,ceramic.filter(x=>!m.excluded.includes(x)),x=>x?q[6]:q[5]),...rows(m.marble,['MN','AZ'],()=>q[7])]};
 }
 function catinoSelection(p,b,{bowl,frame,shelf},{onAdd,priceBasis,verifiedAddRefs=[]}={}){
  if(typeof onAdd!=='function'||priceBasis!=='HT')return null;
  const data=catinoTariffs(p,b);if(!data)return null;
  const {m,bowls,frames,shelves}=data,rows=[bowls.find(r=>plinioRef(r)===bowl),frames.find(r=>plinioRef(r)===frame),shelves.find(r=>plinioRef(r)===shelf)];
  if(rows.some(r=>!r||!(verifiedAddRefs===true||Array.isArray(verifiedAddRefs)&&verifiedAddRefs.includes(clean(r.reference)+'|i catini'))))return null;
  const titles=['Vasque Catino '+m.name+' '+catinoHoles(m)+' · mobilier seul, hors fixation au sol, pose et raccordement'+(m.drawer?' ; siphon compatible tiroir non compris':''),
   'Piètement en acier Catino '+m.name,m.drawer?'Tiroir Catino Ovale'+(rows[2].reference==='CACOL'?' laqué':' en bois'):
   'Tablette Catino '+m.name+(rows[2].reference===m.marble?' en marbre':m.double?' laquée':' en céramique')];
  const items=rows.map((r,i)=>Object.freeze({manufacturer:'Ceramica Cielo',reference:plinioRef(r),collection:'I Catini',
    category:['Lavabo','Piètement',m.drawer?'Tiroir':'Tablette'][i],productType:i===0?'Lavabo':'Accessoire',designation:titles[i],finish:r.finish,quantity:1,pricingUnit:'piece',
    price:r.publicPriceCents/100,totalPrice:r.publicPriceCents/100,image:'',images:Object.freeze([]),imageSource:'',imageFinishMatch:'missing',
    technicalSheetUrl:catinoSheet(m),manufacturerUrl:i===0?official(p.url):'',pricingStatus:'verified',configuratorType:'cielo-2025'}));
  const selected=Object.freeze({...items[0],cieloComponents:Object.freeze(items.slice(1))});authorizedCatino.add(selected);return selected;
 }
 function renderCatinoAssembly(body,product,book,opts,close){
  const data=catinoTariffs(product,book);if(!data)return;
  const {m,bowls,frames,shelves}=data,p=el('section','','cielo-pedestal cielo-plinio-assembly');body.append(p);
  p.append(el('h4','Configurer Catino '+m.name+' '+catinoHoles(m)+', avec '+(m.drawer?'tiroir':'tablette')));
  if(m.double)p.append(el('p','Livré avec deux trous de robinetterie, prédisposé à six ; perçages supplémentaires non compris.','cielo-finish-note'));
  if(m.drilled)p.append(el('p','Livré avec un trou de robinetterie, prédisposé à trois. Aucun perçage supplémentaire ni trop-plein compris.','cielo-finish-note'));
  const field=(title,rows,kind=()=>null)=>{
   const label=el('label',title+' '),select=el('select');select.setAttribute('aria-label',title);
   select.add(new Option('Choisir…',''));
   for(const r of rows)select.add(new Option([kind(r),r.finish,eur(r.publicPriceCents)+' HT'].filter(Boolean).join(' · '),plinioRef(r)));
   label.append(select);p.append(label);return select;
  };
  const bowl=field('Finition de la vasque',bowls),frame=field('Finition de la structure',frames);
  const shelf=field(m.drawer?'Finition du tiroir':'Finition de la tablette',shelves,r=>m.drawer?(r.reference==='CACOL'?'Laqué':'Bois'):r.reference===m.marble?'Marbre':m.double?'Laqué':'Céramique');
  p.append(el('p',m.drawer?'Mobilier seul : vasque, structure et tiroir. Bonde, siphon, robinetterie, pose et fixation au sol optionnelle non compris. Cielo recommande un siphon compatible tiroir (SISP, SIFN, SIFCM ou SIFBR). Visuel du modèle, non repris au devis.':
   'Mobilier seul : vasque, structure et tablette. Bonde, siphon, robinetterie, pose et fixation au sol optionnelle non compris. Visuel du modèle, non repris au devis.','cielo-finish-note'));
  const state=el('p','','cielo-detail-status');state.setAttribute('role','status');p.append(state);
  const summary=el('div','','cielo-prices');p.append(summary);
  function update(){
   state.textContent='';summary.replaceChildren();
   const picked=catinoSelection(product,book,{bowl:bowl.value,frame:frame.value,shelf:shelf.value},opts);if(!picked)return;
   const lines=[picked,...picked.cieloComponents], list=el('div','','cielo-wc-options');
   for(const r of lines)list.append(el('p',r.designation+' · '+r.reference+' · '+eur(Math.round(r.price*100))+' HT'));
   list.append(el('p','Sous-total des 3 éléments : '+eur(lines.reduce((acc,r)=>acc+Math.round(r.price*100),0))+' HT','cielo-wc-total'));
   const add=el('button','Ajouter les 3 éléments au devis','cielo-add');add.type='button';
   add.onclick=async()=>{add.disabled=bowl.disabled=frame.disabled=shelf.disabled=true;
    try{if(!await opts.onAdd(picked))throw Error('Éléments non ajoutés.');close();}
    catch(e){state.textContent=e?.message||'Éléments non ajoutés.';add.disabled=bowl.disabled=frame.disabled=shelf.disabled=false;}};
   summary.append(list,add);
  }
  bowl.onchange=frame.onchange=shelf.onchange=update;update();
 }
 const authorizedBathAssembly=new WeakSet();
 function isVerifiedCieloComponents(item){return isVerifiedItacaPedestalComposition(item)||!!item&&(authorizedBathAssembly.has(item)||authorizedKanto.has(item)||authorizedPlinio.has(item)||authorizedElle.has(item)||authorizedCatino.has(item)||authorizedNovelty.has(item));}
 function bathAssemblySelection(product,book,finishCode,{onAdd,priceBasis,verifiedAddRefs=[]}={}){
  if(typeof onAdd!=='function'||priceBasis!=='HT')return null;
  const data=exactBathTariffs(product,book),bath=data?.choices.get(finishCode);
  if(!bath)return null;
  const check=r=>verifiedAddRefs===true||verifiedAddRefs.includes(clean(r.reference)+'|'+norm(r.collection));
  if(!check(bath)||!check(data.waste))return null;
  const img=official(product.image,'image')||cataloguePhotoPath(product.image);
  const base=(r)=>({
   manufacturer:'Ceramica Cielo',reference:[r.reference,r.finishCode].map(clean).filter(Boolean).join(' '),
   collection:r.collection,quantity:1,pricingUnit:'piece',price:r.publicPriceCents/100,totalPrice:r.publicPriceCents/100,
   pricingStatus:'verified',configuratorType:'cielo-2025'
  });
  const part=Object.freeze({...base(data.waste),category:'Accessoire',productType:'Composant',
   designation:'Vidage siphonné obligatoire pour baignoire',finish:'',image:'',images:Object.freeze([]),
   imageSource:'',imageFinishMatch:'missing'});
  const item=Object.freeze({...base(bath),category:'Baignoire',productType:'Baignoires et receveurs',
   designation:data.model.label+' · '+bath.finish,finish:bath.finish,manufacturerUrl:official(product.url),
   image:img,images:Object.freeze(img?[img]:[]),imageSource:img?'Visuel du modèle · finition non illustrée':'',
   imageFinishMatch:img?'model-only':'missing',technicalSheetUrl:'https://img.ceramicacielo.it/prodotti-pdf/'+data.model.ref+'.pdf',
   technicalSheetLabel:'Fiche technique fabricant du modèle',cieloComponents:Object.freeze([part])});
  authorizedBathAssembly.add(item);return item;
 }
 function renderBathAssembly(body,product,book,options,close){
  const block=el('section','','cielo-bath-assembly');
  const choices=exactBathTariffs(product,book)?.choices;
  const caption=el('h4','Baignoire et vidage obligatoire');
  const picker=el('fieldset','','cielo-finish-group'),grid=el('div','','cielo-finish-grid'),output=el('div','','cielo-prices');
  const message=el('p','','cielo-detail-status');message.setAttribute('role','status');
  block.append(caption,picker,output,message);body.append(block);
  if(!choices?.size){picker.hidden=true;message.textContent='Tarif de la baignoire et du vidage non vérifié.';return;}
  picker.append(el('legend','Finition'),grid);
  output.append(el('p','Choisissez une finition pour afficher le prix de l’ensemble.'));
  for(const [code,row] of choices){
   const chip=finishChip(row.finish),button=el('button','','cielo-finish');button.type='button';
   button.setAttribute('aria-pressed','false');button.setAttribute('aria-label',row.finish+' · '+row.reference+' '+code);
   if(chip.color){const mark=el('span','','cielo-finish-dot');mark.style.setProperty('--swatch',chip.color);
    mark.setAttribute('aria-hidden','true');button.append(mark);}
   button.append(el('span',row.finish));grid.append(button);
   button.onclick=()=>{
    for(const node of grid.children)node.setAttribute('aria-pressed',String(node===button));
    const data=exactBathTariffs(product,book),item=bathAssemblySelection(product,book,code,options);
    const total=el('p','Total baignoire + vidage : '+eur(row.publicPriceCents+data.waste.publicPriceCents)+' HT','cielo-selected-price');
    total.setAttribute('aria-live','polite');
    const parts=el('ul');
    parts.append(el('li',row.reference+' '+code+' · Baignoire · '+eur(row.publicPriceCents)+' HT'),
     el('li',bathWasteReference+' · Vidage obligatoire · '+eur(data.waste.publicPriceCents)+' HT'));
    output.replaceChildren(total,parts);
    if(!item)return;
    const add=el('button','Ajouter la baignoire et son vidage au devis','cielo-add');add.type='button';output.append(add);
    add.onclick=async()=>{
     const controls=[...grid.children,add];controls.forEach(b=>b.disabled=true);
     try{if(!await options.onAdd(item))throw Error('Ensemble non ajouté.');close();}
     catch(e){message.textContent=e?.message||'Ensemble non ajouté.';controls.forEach(b=>b.disabled=false);}
    };
   };
  }
 }
 function open(data,cardsByType,book,supplemental,options={}){

  document.querySelector('#cielo-configurator')?.close();
  const prices=pricingIndex(book);
  const api=joinPrices(visualSeed(data,cardsByType,supplemental),book,options.modelPhotos||[]),d=el('dialog','','cielo-catalogue');d.id='cielo-configurator';d.setAttribute('aria-labelledby','cielo-title');
  const top=el('header','','cielo-header'),title=el('h2','Catalogue Ceramica Cielo'),close=el('button','Fermer');title.id='cielo-title';
  close.type='button';close.onclick=()=>d.close();top.append(title,close);d.append(top);
  const back=el('button','← Retour','cielo-back studio-conf-back');back.type='button';back.setAttribute('aria-label','Retour');top.prepend(back);
  const modes=el('div','','cielo-modes'),byCollection=el('button','Par collection'),byType=el('button','Par type de produit');
  byCollection.type=byType.type='button';modes.append(byCollection,byType);d.append(modes);
  const search=el('input');search.type='search';search.placeholder='Collection, type, modèle ou référence';search.setAttribute('aria-label','Rechercher chez Cielo');
  const status=el('p');status.setAttribute('role','status');
  const body=el('div');d.append(search,status,body);let mode='collections',group=null,product=null,limit=36;
  const catalogue=browseModels(api,options.officialManifest);
  const show=p=>{product=p;refresh();body.querySelector('h3')?.focus();d.scrollTop=0;};
  back.onclick=()=>{
   if(product){const id=product.id;product=null;refresh();[...body.querySelectorAll('button[data-cielo-card]')].find(x=>x.dataset.cieloCard===id)?.focus();}
   else {group=null;limit=36;refresh();search.focus();}
  };
  function refresh(){
   body.replaceChildren();const q=norm(search.value),hasDetail=!!product;
   modes.hidden=search.hidden=status.hidden=hasDetail;back.hidden=!product&&!group;
   title.textContent=hasDetail?'Ceramica Cielo':'Catalogue Ceramica Cielo';d.classList.toggle('cielo-detail-open',hasDetail);
   status.textContent='';
   byCollection.setAttribute('aria-pressed',String(mode==='collections'));byType.setAttribute('aria-pressed',String(mode==='types'));
   if(product){
     const heading=el('h3',product.label,'cielo-model-title');heading.tabIndex=-1;body.append(heading);
     if(product.sizeNote)body.append(el('p',product.sizeNote,'cielo-model-size'));
     const gallery=el('div','','cielo-gallery'),pictures=product.gallery.length?product.gallery:[{url:product.image,caption:''}];
     if(product.officialImage){const fig=el('figure');fig.append(modelThumbnail(product));gallery.append(fig);}
     else for(const p of pictures){const fig=el('figure');fig.append(visual(p.url,p.caption||product.label));if(p.caption)fig.append(el('figcaption',p.caption));gallery.append(fig);}
     body.append(gallery);
     const photoNote=el('small','Visuel du modèle · finition illustrative.','cielo-photo-note');
     if(product.officialImage||product.image||product.gallery.length)body.append(photoNote);
     const details=el('details','','cielo-technical'),technicalLabel=el('summary','Détails techniques');
     const external=product.officialConfigId?publicProductPreviewUrl(product.officialConfigId):official(product.url)||manufacturerPreviewUrl(product.url);
     let own;if(external){own=el('a','Voir chez Cielo ↗','cielo-official-action');own.href=external;own.target='_blank';own.rel='noopener noreferrer';}
     for(const u of product.docs){const doc=link(u,'Fiche technique · '+new URL(u).pathname.split('/').pop().replace(/\.pdf$/i,''),'pdf');if(doc)details.append(doc);}
     if(details.childElementCount)details.prepend(technicalLabel);
     if(product.wcNote)body.append(el('p',product.wcNote,'cielo-finish-note'));
     if(product.bidetEvidence){
      const fix=product.bidetEvidence.wallHung?'Fixations du bidet incluses. Étriers muraux 508 et protection PAA non ajoutés automatiquement.':'Fixation au sol 52L non ajoutée automatiquement : à confirmer selon la pose.';
      body.append(el('p',fix+' '+(product.bidetEvidence.requiresDrain?'Bonde obligatoire à sélectionner.':'Bonde et robinetterie non compris.'),'cielo-finish-note'));
     }
     if(noveltyParts(product,book)){
      renderNoveltyAssembly(body,product,book,options,()=>d.close());
      if(details.childElementCount)body.append(details);if(own)body.append(own);
      return;
     }
     if(bathAssemblyModel(product)){
      renderBathAssembly(body,product,book,options,()=>d.close());
      if(details.childElementCount)body.append(details);if(own)body.append(own);
      return;
     }
     if(itacaPedestalRows(product,book)){
      const detailStatus=el('p','','cielo-detail-status');detailStatus.setAttribute('role','status');body.append(detailStatus);renderItacaPedestal(body,detailStatus,product,book,options,()=>d.close());
     }else if(product.catinoOfficialId&&catinoModel(product,book)){
      renderCatinoAssembly(body,product,book,options,()=>d.close());
     }else if(elleModel(product,book)){
      renderElleAssembly(body,product,book,options,()=>d.close());
     }else if(plinioModel(product,book)){
      renderPlinioAssembly(body,product,book,options,()=>d.close());
     }else if(kantoModel(product,book)){
      renderKantoAssembly(body,product,book,options,()=>d.close());
     }else if(product.tariffs?.length){
      const label=el('h4','Tarif public Cielo'+(options.priceBasis==='HT'?' HT':'')+(product.tariffs.some(r=>r.sourceEdition===newEdit)?' · Nouveautés ISalone 2026':' · édition 2025'));
      const picker=el('div','','cielo-finish-picker'), selection=el('div','','cielo-prices');
      const detailStatus=el('p','','cielo-detail-status');detailStatus.setAttribute('role','status');
      const summary=el('p',product.tariffs.length>1?'Choisissez une finition pour afficher la référence et le prix.':'','cielo-selected-price');
      summary.setAttribute('aria-live','polite');selection.append(summary);
      const buttons=[];
      function select(row,btn){
       buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
       summary.textContent=[row.reference,row.finishCode,row.finish,
         row.pricingStatus==='needs-review'?'Combinaison à vérifier':eur(row.publicPriceCents)+(options.priceBasis==='HT'?' HT':'')].filter(Boolean).join(' · ');
       selection.replaceChildren(summary);
       const luc=lucSelection(product,row);
       if(luc){
        gallery.replaceChildren(visual(luc.image,luc.designation));
        photoNote.textContent='Photo fabricant · éclairage à '+luc.side+'.';
        summary.textContent=luc.designation+' · '+row.reference+' · '+eur(row.publicPriceCents)+(options.priceBasis==='HT'?' HT':'');
       }
       const picked=quoteSelection(product,row,options);
       if(picked){
        const bidet=bidetOptions(product,row,prices);
        if(bidet){renderBidetSelection(selection,detailStatus,picked,bidet,options,buttons,()=>d.close());return;}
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
         catch(e){detailStatus.textContent=e?.message||'Article non ajouté.';add.disabled=false;buttons.forEach(b=>b.disabled=false);if(seatPicker)seatPicker.disabled=false;}};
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
      }else if(product.tariffs.some(r=>lucSelection(product,r))){
       const choices=el('div','','cielo-finish-grid'),field=el('fieldset','','cielo-finish-group');
       field.append(el('legend','Côté de l’éclairage'),choices);picker.append(field);
       summary.textContent='Choisissez le côté de l’éclairage pour afficher la référence et le prix.';
       for(const row of product.tariffs){
        const luc=lucSelection(product,row);if(!luc)continue;
        const btn=el('button','Éclairage à '+luc.side,'cielo-finish');btn.type='button';
        btn.setAttribute('aria-pressed','false');btn.onclick=()=>select(row,btn);
        buttons.push(btn);choices.append(btn);
       }
      }else showFinishes(product.tariffs);
      body.append(picker,el('p','Teintes indicatives à l’écran.','cielo-finish-note'));
      body.append(selection,detailStatus);
     }else{const unavailable=el('p',product.priceNote||'Prix HT à confirmer.','cielo-selected-price');const panel=el('div','','cielo-prices');panel.append(unavailable);body.append(panel);}
     if(details.childElementCount||own){const links=el('div','','cielo-detail-links');if(details.childElementCount)links.append(details);if(own)links.append(own);body.append(links);}
     return;
   }
   const collectionLabels=new Map(catalogue.collections.map(c=>[c.id,c.label]));
   if(group||q){
    const candidates=catalogue.rows.filter(p=>!group||(mode==='collections'?p.collectionIds.includes(group.id):p.typeIds.includes(group.id)));
    const exact=q?candidates.filter(p=>p.tariffs.some(row=>norm([row.reference,row.finishCode].map(clean).filter(Boolean).join(' '))===q)):[];
    const exactModel=q&&/^\d+$/.test(q)?candidates.filter(p=>String(p.officialConfigId)===q):[];
    const rows=exact.length||exactModel.length?[...new Set([...exact,...exactModel])]:candidates.filter(p=>!q||q.split(/\s+/).every(word=>
     norm([p.label,p.searchAlias,...p.refs,...p.collectionIds.map(id=>collectionLabels.get(id))].filter(Boolean).join(' ')).includes(word)));
    if(group)body.append(el('h3',group.label));
    status.textContent=rows.length?rows.length+' modèles':'Aucun modèle correspondant.';
    const grid=el('div','','cielo-grid');body.append(grid);
    for(const p of rows.slice(0,limit))grid.append(card(p,()=>show(p)));
    if(rows.length>limit){const more=el('button','Afficher plus de modèles');more.type='button';more.onclick=()=>{limit+=36;refresh();};body.append(more);}
    return;
   }
   status.textContent=catalogue.officialCount?catalogue.officialCount+' modèles fabricant · catalogue Studio intégré':'Catalogue Studio · finitions et prix vérifiés.';
   const select=c=>{group=c;limit=36;refresh();d.scrollTop=0;};
   if(mode==='collections'){
    const grid=el('div','','cielo-grid');body.append(grid);
    for(const c of catalogue.collections)grid.append(card(c,()=>select(c)));
   }else{
    for(const [label,items] of groups){
     const visible=items.filter(([id])=>api.types.has(id)||catalogue.rows.some(p=>p.typeIds.includes(id)));
     if(!visible.length)continue;
     body.append(el('h3',label));const grid=el('div','','cielo-grid');body.append(grid);
     for(const [id,name] of visible){const t={...(api.types.get(id)||{id}),label:name};grid.append(card(t,()=>select(t)));}
    }
    if(catalogue.types.length){
     body.append(el('h3','Autres types du fabricant'));
     const grid=el('div','','cielo-grid');body.append(grid);
     for(const t of catalogue.types)grid.append(card(t,()=>select(t)));
    }
   }
  }
  function card(item,action){const b=el('button','','cielo-card');b.type='button';b.dataset.cieloCard=item.id;b.append(modelThumbnail(item,''),el('strong',item.label));b.onclick=action;return b;}
  function change(m){mode=m;group=product=null;limit=36;refresh();}
  byCollection.onclick=()=>change('collections');byType.onclick=()=>change('types');search.oninput=()=>{limit=36;refresh();};
  if(options.initialReference)search.value=clean(options.initialReference);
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
    read('/cielo-model-codes-extra.json'),read('/cielo-pdf-model-photos.json'),read('/cielo-isalone-2026.json')])
    .then(([d,c,b,s,p,novelties])=>[d,c,{...b,novelties},s,p]).catch(e=>{studioData=null;throw e;});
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
     if(!quote&&row.pricingStatus!=='needs-review'&&row.sourceEdition!==newEdit)return [];
     const displayed=quote??{reference:[row.reference,row.finishCode].map(clean).filter(Boolean).join(' '),designation:clean(row.designation)||product.label,
      collection:clean(row.collection),finish:clean(row.finish),category:'Article',productType:'Article',
      manufacturerUrl:official(product.url),technicalSheetUrl:doc,image,imageFinishMatch:image?'model-only':'missing',pricingStatus:'consultation-only',
      ...(row.sourceEdition===newEdit&&row.pricingStatus==='public-source'?{price:row.publicPriceCents/100, isaloneUnitPrice:true,
        ...(row.reference==='TEBAT'?{pricingStatus:'configuration-required',category:'Baignoire'}:{})}:{})};
     const types=product.typeIds.map(id=>groups.flatMap(g=>g[1]).find(([n])=>n===id)?.[1]).filter(Boolean);
     return [{...displayed,...(quote&&bidetDrainRequired(quote.reference)?{pricingStatus:'configuration-required'}:{}),productType:types.length===1?types[0]:displayed.productType,search:searchNorm([displayed.reference,displayed.designation,displayed.collection,displayed.finish,displayed.category,...types].join(' '))}];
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
 async function openStudio({onAdd,initialReference}={}){
  const [data,cards,book,supplemental,modelPhotos]=await loadStudioData();
  // User-confirmed public HT. Reject ambiguous rows and duplicate SKUs in quoteSelection.
  const officialManifest=await fetch('/cielo-official-configurator-catalogue.json',{credentials:'same-origin'}).then(r=>r.ok?r.json():null).catch(()=>null);
  return open(data,cards,book,supplemental,{priceBasis:'HT',verifiedAddRefs:true,modelPhotos,officialManifest,onAdd,initialReference});
 }
 return {open,openStudio,browseCatalogue,visualSeed,official,pid,exactDoc,groups,pricingIndex,joinPrices,quoteSelection,finishChip,wcOptions,isVerifiedWcComposition,manufacturerPreviewUrl,officialTariffCard,browseModels,noveltyRows,noveltyParts,noveltySelection,itacaPedestalFinishes,itacaPedestalSelection,isVerifiedItacaPedestalComposition,bathAssemblySelection,isVerifiedCieloComponents,bidetDrainRequired,bidetOptions,withBidetDrain,isVerifiedBidetComposition,kantoSelection,plinioTariffs,plinioSelection,elleTariffs,elleSelection,catinoTariffs,catinoSelection};
});
