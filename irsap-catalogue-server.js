'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const MAX_ZIP=3*1024*1024,MAX_JSON=32*1024*1024;
const TABLE='hydropolis_private.irsap_tariff';
const schemaSql=`CREATE SCHEMA IF NOT EXISTS hydropolis_private;
 REVOKE ALL ON SCHEMA hydropolis_private FROM PUBLIC;
 CREATE TABLE IF NOT EXISTS ${TABLE} (
 singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
 payload bytea NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), imported_by text NOT NULL
 );
 REVOKE ALL ON TABLE ${TABLE} FROM PUBLIC;
 ALTER TABLE ${TABLE} ENABLE ROW LEVEL SECURITY;`;
const kinds=new Set(['radiateurs','seche-serviettes']);
const energies=new Set(['eau-chaude','electrique','mixte','ventile']);
const measurement=v=>typeof v==='number'&&Number.isFinite(v)&&v>0&&v<=10000;
const sku=v=>typeof v==='string'&&/^[A-Z0-9._/-]{3,48}$/.test(v);
function small(v,max=250){return typeof v==='string'&&v.length>0&&v.length<=max&&!/[<>\u0000-\u001f]/.test(v);}
function date(v){if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
 const d=new Date(v+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;
}
const dayNow=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function media(value,type){
 if(!value)return '';
 const u=new URL(value);
 if(u.origin!=='https://www.irsap.com'||u.username||u.password||u.search||u.hash)throw Error('Média non autorisé.');
 if(type==='notice'&&/^\/fr\/assistance\/documento\/48\/[1-9]\d{0,7}\/download$/.test(u.pathname))return u.href;
 const generic=u.pathname.startsWith('/resources/')||u.pathname.startsWith('/cache/images/');
 if(!generic||!((type==='pdf'||type==='notice')?/\.pdf$/i:/\.(?:png|webp|jpe?g)$/i).test(u.pathname))throw Error('Média invalide.');
 return u.href;
}
function validate(bytes){
 if(!Buffer.isBuffer(bytes)||bytes.length<20||bytes.length>MAX_ZIP)throw Error('Fichier IRSAP invalide.');
 const bundle=JSON.parse(zlib.gunzipSync(bytes,{maxOutputLength:MAX_JSON}).toString('utf8'),(k,v)=>{
  if(['__proto__','constructor','prototype'].includes(k))throw Error('Clé non autorisée.');
  return v;
 });
 if(bundle.schema!=='hydropolis-irsap-v1'||!date(bundle.manufacturerEffective)||!date(bundle.studioEffective)||!Array.isArray(bundle.rows)||!bundle.rows.length||bundle.rows.length>60000||
  Object.keys(bundle).some(k=>!['schema','manufacturerEffective','studioEffective','documents','rows'].includes(k)))throw Error('Structure du tarif invalide.');
 const documents=bundle.documents??[];
 if(!Array.isArray(documents)||documents.length>500||documents.some(url=>!small(url,1024)))throw Error('Index documentaire invalide.');
 const documentUrl=(value,type)=>{
  if(typeof value==='number'){
   if(!Number.isSafeInteger(value)||value<1||value>documents.length)throw Error('Indice du document invalide.');
   return media(documents[value-1],type);
  }
  return media(value,type);
 };
 const byRef=new Map(),byGroup=new Map();
 for(const r of bundle.rows){
  if(!sku(r.reference)||byRef.has(r.reference)||!kinds.has(r.kind)||!energies.has(r.energy)||!small(r.range,94)||!small(r.designation)||!date(r.tariffDate)||
   !small(r.finishCode,12)||!small(r.finishLabel,94)||!Number.isSafeInteger(r.price4)||r.price4<=0||r.price4>10000000000||
   !Number.isSafeInteger(r.eco4)||r.eco4<0||r.eco4>1000000||!['A','F'].includes(r.status)||r.tariffUnitQuantity!==1||r.unit!=='EA')throw Error('Référence ou prix invalide.');
  if(r.powerW!==null&&(!Number.isSafeInteger(r.powerW)||r.powerW<1||r.powerW>100000))throw Error('Puissance invalide.');
  if(r.powerBasis!==null&&!small(r.powerBasis,16))throw Error('Base de puissance invalide.');
  const h=r.heightMm??null,w=r.widthMm??null;
  if((h!==null||w!==null)&&(!measurement(h)||!measurement(w)))throw Error('Dimensions article invalides.');
  const item={heightMm:h,widthMm:w,reference:r.reference,kind:r.kind,energy:r.energy,range:r.range,designation:r.designation,tariffDate:r.tariffDate,
   finish:{code:r.finishCode,label:r.finishLabel},powerW:r.powerW,powerBasis:r.powerBasis,price4:r.price4,eco4:r.eco4,status:r.status,
   photo:media(r.photo,'image'),photoMatch:r.photo&&r.photoMatch==='exact-reference-and-finish'?'exact-reference-and-finish':r.photo?'model-only':'missing',
   technicalSheet:documentUrl(r.technicalSheet,'pdf'),technicalSheetScope:['family-orientation','family-table','variant-table'].includes(r.technicalSheetScope)?r.technicalSheetScope:'',installation:documentUrl(r.installation,'notice')};
  byRef.set(item.reference,item);const groupKey=item.kind+'|'+item.range;
  if(!byGroup.has(groupKey))byGroup.set(groupKey,[]);byGroup.get(groupKey).push(item);
 }
 return {studioEffective:bundle.studioEffective,manufacturerEffective:bundle.manufacturerEffective,byRef,byGroup,
  hash:crypto.createHash('sha256').update(bytes).digest('hex')};
}
function active(catalogue,r,today){return catalogue.studioEffective<=today&&r.status==='A'&&(r.tariffDate<=today||r.tariffDate===catalogue.manufacturerEffective);}
const {sectionEvidence}=require('./public/irsap-configurator.js');
const accessories=require('./irsap-hydraulic-accessories');
const rangeCovers=new Map(require('./public/irsap-collection-covers.json').map(g=>[g.kind+'|'+g.name,g.cover]));
function coverFor(r){return rangeCovers.get(r.kind+'|'+r.range)?.byEnergy?.[r.energy]?.image||'';}
function sales(catalogue,r,today){
 const activeNow=active(catalogue,r,today);
 const {price4,eco4,status,...publicFields}=r;
 const groupPhoto=!r.photo?coverFor(r):'';
 const selections=activeNow?accessories.permitted(catalogue,r).map(accessories.publicAccessory):[];
 const bundles=activeNow?accessories.bundles(catalogue,r):[];
 return {...publicFields,...(bundles.length?{availableAccessoryBundles:bundles}:{}),...(selections.length?{availableAccessories:selections}:{}) ,...(groupPhoto?{photo:groupPhoto,photoMatch:'model-only'}:{}),saleHT:activeNow?price4/10000:null,ecoHT:activeNow?eco4/10000:null,status:activeNow?'price-verified':'consultation-only'};
}
function adminCosts(catalogue,items,today,terms){
 if(!Array.isArray(items)||!items.length||items.length>200||!terms||!Number.isSafeInteger(terms.discountBasisPoints)||
  terms.discountBasisPoints<0||terms.discountBasisPoints>10000||!Number.isSafeInteger(terms.francoNetCents)||terms.francoNetCents<=0||
  !Number.isSafeInteger(terms.portCents)||terms.portCents<0)return null;
 let total4=0n;
 for(const {reference,quantity} of items){const p=catalogue.byRef.get(reference)||accessories.lookup(catalogue,reference);if(!p||!active(catalogue,p,today)||!Number.isSafeInteger(quantity)||quantity<1||quantity>999)return null;
  total4+=BigInt(p.price4)*BigInt(quantity);}
 const net4xBP=total4*BigInt(10000-terms.discountBasisPoints);
 const franco4xBP=BigInt(terms.francoNetCents)*1000000n;
 const netCents=Number((net4xBP+500000n)/1000000n);
 return {netHT:netCents/100,supplierFreightHT:net4xBP>=franco4xBP?0:terms.portCents/100};
}
function termsFromEnvironment(env=process.env){
 const vars=[env.IRSAP_PURCHASE_DISCOUNT_BP,env.IRSAP_FRANCO_NET_CENTS,env.IRSAP_SUPPLIER_PORT_CENTS];
 if(!vars.every(v=>typeof v==='string'&&/^(0|[1-9]\d{0,8})$/.test(v)))return null;
 const [discountBasisPoints,francoNetCents,portCents]=vars.map(Number);
 return {discountBasisPoints,francoNetCents,portCents};
}
// Initial hosted activation only. No new endpoint and no payload in source control.
async function seedInitialCatalogue(pgPool,env=process.env){
 const digest=env.IRSAP_SEED_2027_SHA256;
 if(!digest)return {status:'disabled'};
 if(!pgPool||!/^[a-f0-9]{64}$/.test(digest))throw Error('invalid-environment');
 let rows;
 try{rows=(await pgPool.query('SELECT 1 FROM '+TABLE+' WHERE singleton=true')).rows;}
 catch(e){if(!['42P01','3F000'].includes(e?.code))throw e;}
 if(rows?.length)return {status:'already-installed'};
 const keys=Object.keys(env).filter(k=>/^IRSAP_SEED_2027_\d{2}$/.test(k)).sort();
 if(keys.length!==28||keys.some((k,i)=>k!==('IRSAP_SEED_2027_'+String(i).padStart(2,'0'))))throw Error('invalid-sequence');
 const encoded=keys.map(k=>env[k]).join('');
 if(encoded.length!==665544||crypto.createHash('sha256').update(encoded).digest('hex')!==digest)throw Error('invalid-digest');
 const fn=require('node:util').promisify;
 const raw=await fn(zlib.brotliDecompress)(Buffer.from(encoded,'base64'),{maxOutputLength:MAX_JSON});
 const gzip=await fn(zlib.gzip)(raw,{level:6});
 const c=validate(gzip);
 if(c.byRef.size!==47629||c.byGroup.size!==34||c.manufacturerEffective!=='2027-01-04'||c.studioEffective!=='2026-12-14')throw Error('invalid-catalogue');
 const client=await pgPool.connect();
 try{
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock($1)',[20270104]);
  await client.query(schemaSql);
  const added=await client.query('INSERT INTO '+TABLE+' (singleton,payload,imported_by) VALUES(true,$1,$2) ON CONFLICT(singleton) DO NOTHING',[gzip,'render-deployment']);
  await client.query('COMMIT');
  return added.rowCount===1?{status:'installed',count:c.byRef.size,groups:c.byGroup.size}:{status:'already-installed'};
 }catch(e){try{await client.query('ROLLBACK');}catch{}throw e;}finally{client.release();}
}
const catalogueFields=['collection','category','productType','finish'];
const normCatalogue=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const catalogueCategory=r=>r.kind==='seche-serviettes'?'Sèche-serviettes':'Radiateurs';
const catalogueEnergy={'eau-chaude':'Hydraulique',electrique:'Électrique',mixte:'Mixte',ventile:'Ventilé'};
const browseIndexes=new WeakMap();
function browseCatalogue(c,filters,today){
 let entries=browseIndexes.get(c);
 if(!entries){
  entries=[...c.byRef.values()].map(row=>({row,collection:row.range,category:catalogueCategory(row),productType:catalogueEnergy[row.energy],finish:row.finish.label,
   search:normCatalogue([row.reference,row.designation,row.range,row.finish.label,catalogueCategory(row),catalogueEnergy[row.energy],row.powerW,row.powerBasis].join(' '))}));
  // Show verified photos first on general pages. Explicit SKU searches remain exact.
  entries.sort((a,b)=>Number(!!b.row.photo)-Number(!!a.row.photo)||a.collection.localeCompare(b.collection,'fr')||a.row.reference.localeCompare(b.row.reference));
  browseIndexes.set(c,entries);
 }
 const words=normCatalogue(filters.q).split(' ').filter(Boolean);
 const base=filters.exact==='1'?entries.filter(x=>x.row.reference.toUpperCase()===filters.q.trim().toUpperCase()):words.length?entries.filter(row=>words.every(word=>row.search.includes(word))):entries;
 const facets=Object.fromEntries(catalogueFields.map(field=>[field,new Set()]));
 const found=[];
 for(const item of base){
  if(filters.powerW&&item.row.powerW!==filters.powerW)continue;
  const failed=catalogueFields.filter(field=>filters[field]&&item[field]!==filters[field]);
  if(!failed.length){found.push(item);for(const field of catalogueFields)if(item[field])facets[field].add(item[field]);}
  else if(failed.length===1&&item[failed[0]])facets[failed[0]].add(item[failed[0]]);
 }
 const limit=32,last=Math.max(0,Math.ceil(found.length/limit)-1),page=Math.min(last,filters.page);
 return {total:found.length,page,limit,facets:Object.fromEntries(catalogueFields.map(f=>[f,[...facets[f]]])),
  rows:found.slice(page*limit,(page+1)*limit).map(x=>({...sales(c,x.row,today),collection:x.collection,category:x.category,productType:x.productType}))};
}
// Technical metadata is separate from the tariff and leaves quotes, documents and terms untouched.
function mergeDimensions(bytes,metadata){
 const base=validate(bytes);
 if(metadata?.edition!==base.manufacturerEffective||!Array.isArray(metadata.rows)||!metadata.rows.length||metadata.rows.length>60000)throw Error('invalid-dimensions-edition');
 const dimensions=new Map();
 for(const x of metadata.rows){
  if(!Array.isArray(x)||x.length!==3||!sku(x[0])||!base.byRef.has(x[0])||dimensions.has(x[0])||!measurement(x[1])||!measurement(x[2]))throw Error('invalid-dimensions-reference');
  dimensions.set(x[0],[x[1],x[2]]);
 }
 const bundle=JSON.parse(zlib.gunzipSync(bytes,{maxOutputLength:MAX_JSON}));
 let changed=0;
 for(const r of bundle.rows){
  const pair=dimensions.get(r.reference);
  if(!pair)continue;
  if(r.heightMm===pair[0]&&r.widthMm===pair[1])continue;
  r.heightMm=pair[0];r.widthMm=pair[1];changed++;
 }
 if(!changed)return {bytes,count:dimensions.size,changed};
 const next=zlib.gzipSync(JSON.stringify(bundle));
 validate(next);
 return {bytes:next,count:dimensions.size,changed};
}
async function seedDimensions(pgPool,env=process.env){
 const sha=env.IRSAP_DIMENSIONS_SHA256;
 if(!sha)return {status:'disabled'};
 if(!pgPool||!/^[a-f0-9]{64}$/.test(sha))throw Error('invalid-dimensions-configuration');
 const keys=Object.keys(env).filter(k=>/^IRSAP_DIMENSIONS_CHUNK_\d{2}$/.test(k)).sort();
 if(!keys.length||keys.length>40||keys.some((k,i)=>k!=='IRSAP_DIMENSIONS_CHUNK_'+String(i).padStart(2,'0')))throw Error('invalid-dimensions-sequence');
 const encoded=keys.map(k=>env[k]).join('');
 if(encoded.length>1500000||crypto.createHash('sha256').update(encoded).digest('hex')!==sha)throw Error('invalid-dimensions-digest');
 const raw=zlib.brotliDecompressSync(Buffer.from(encoded,'base64'),{maxOutputLength:6000000});
 const metadata=JSON.parse(raw);
 const {rows}=await pgPool.query('SELECT payload FROM '+TABLE+' WHERE singleton=true');
 if(!rows[0]?.payload)throw Error('no-private-tariff');
 const previous=rows[0].payload,result=mergeDimensions(previous,metadata);
 if(!result.changed)return {status:'already-installed',count:result.count};
 const patched=await pgPool.query('UPDATE '+TABLE+' SET payload=$1,updated_at=now() WHERE singleton=true AND payload=$2',[result.bytes,previous]);
 return {status:patched.rowCount===1?'installed':'catalogue-changed',count:result.count};
}
function install(app,{requireAuth,requireAdmin,pgPool,dataDir,production,getTerms=termsFromEnvironment,clock=dayNow}){
 const express=require('express');const route='/api/irsap-catalogue',local=path.join(dataDir,'irsap-tariff-private.gz');
 let last=null;
 if(production&&(process.env.IRSAP_SEED_2027_SHA256||process.env.IRSAP_DIMENSIONS_SHA256)){
  void (async()=>{
   if(process.env.IRSAP_SEED_2027_SHA256){
    const result=await seedInitialCatalogue(pgPool);
    console.info('[irsap-seed]',result.status,result.count??'',result.groups??'');
   }
   if(process.env.IRSAP_DIMENSIONS_SHA256){
    const result=await seedDimensions(pgPool);
    console.info('[irsap-dimensions]',result.status,result.count??'');
   }
  })().catch(()=>{console.error('[irsap-seed] failed');});
 }
 const noStore=(req,res,next)=>{res.set({'Cache-Control':'private, no-store, max-age=0','Pragma':'no-cache','Surrogate-Control':'no-store','Vary':'Authorization'});next();};
 app.use(route,noStore,requireAuth);
 async function load(){
  if(!pgPool&&production)throw Error('Stockage privé indisponible.');
  let bytes;
  if(pgPool){try{bytes=(await pgPool.query(`SELECT payload FROM ${TABLE} WHERE singleton=true`)).rows[0]?.payload;}
   catch(e){if(!['42P01','3F000'].includes(e?.code))throw e;}}
  else {try{bytes=await fs.readFile(local);}catch(e){if(e.code!=='ENOENT')throw e;}}
  if(!bytes)return null;
  if(!last||!last.bytes.equals(bytes))last={bytes,catalogue:validate(bytes)};
  return last.catalogue;
 }
 function guarded(fn){return async(req,res)=>{try{
  const c=await load();if(!c)return res.status(404).json({error:'Tarif IRSAP non installé.'});
  return fn(req,res,c,clock());
 }catch{return res.status(503).json({error:'Catalogue IRSAP indisponible.'});}};}
 app.get(route+'/status',async(_req,res)=>{
  try{
   if(pgPool){
    const exists=await pgPool.query(`SELECT 1 FROM ${TABLE} WHERE singleton=true`);
    return res.json({ready:exists.rows.length>0});
   }
   if(production)return res.json({ready:false});
   await fs.access(local);return res.json({ready:true});
  }catch(e){
   if(['42P01','3F000','ENOENT'].includes(e?.code))return res.json({ready:false});
   return res.status(503).json({error:'Disponibilité du catalogue IRSAP non vérifiée.'});
  }
 });
 app.get(route+'/groups',guarded((req,res,c)=>res.json({manufacturerEffective:c.manufacturerEffective,studioEffective:c.studioEffective,groups:[...c.byGroup.values()].map(xs=>({kind:xs[0].kind,range:xs[0].range,count:xs.length,energy:[...new Set(xs.map(x=>x.energy))],sections:sectionEvidence(xs)}))})));
 app.get(route+'/group',guarded((req,res,c,today)=>{
  if(!kinds.has(req.query.kind)||!small(req.query.range,94))return res.status(400).json({error:'Collection non reconnue.'});
  const group=c.byGroup.get(req.query.kind+'|'+req.query.range);
  if(!group)return res.status(404).json({error:'Collection introuvable.'});
  return res.json({rows:group.map(r=>sales(c,r,today))});
 }));
 app.get(route+'/browse',guarded((req,res,c,today)=>{
  const filters={exact:req.query.exact==='1'?'1':'0',q:'',collection:'',category:'',productType:'',finish:'',page:0};
  for(const field of ['q',...catalogueFields])if(req.query[field]!==undefined){
   if(typeof req.query[field]!=='string'||req.query[field].length>(field==='q'?160:94))return res.status(400).json({error:'Filtre IRSAP invalide.'});
   filters[field]=req.query[field];
  }
  if(req.query.page!==undefined){
   if(typeof req.query.page!=='string'||!/^\d{1,5}$/.test(req.query.page))return res.status(400).json({error:'Page IRSAP invalide.'});
   filters.page=Number(req.query.page);
  }
  if(req.query.powerW!==undefined){
   if(typeof req.query.powerW!=='string'||!/^[1-9]\d{0,5}$/.test(req.query.powerW)||Number(req.query.powerW)>100000)
    return res.status(400).json({error:'Puissance IRSAP invalide.'});
   filters.powerW=Number(req.query.powerW);
  }
  return res.json(browseCatalogue(c,filters,today));
 }));
 app.get(route+'/quote',guarded((req,res,c,today)=>{
  if(!sku(req.query.reference))return res.status(400).json({error:'Référence invalide.'});
  const p=c.byRef.get(req.query.reference);
  if(!p||!active(c,p,today))return res.status(404).json({error:'Tarif de la référence non validé.'});
  const raw=req.query.options;
  if(raw!==undefined&&(typeof raw!=='string'||raw.length>80||!raw))return res.status(400).json({error:'Options IRSAP non valides.'});
  const chosen=accessories.choose(c,p,raw===undefined?[]:raw.split(','));
  if(!chosen)return res.status(400).json({error:'Option IRSAP incompatible avec cette référence.'});
  return res.json({...sales(c,p,today),...(chosen.length?{accessories:chosen}:{})});
 }));
 app.post(route+'/purchase',requireAdmin,guarded((req,res,c,today)=>{
  const sums=adminCosts(c,req.body?.items,today,getTerms());
  return sums?res.json(sums):res.status(400).json({error:'Calcul d’achat indisponible pour cette sélection.'});
 }));
 app.put(route,requireAdmin,express.raw({type:'application/gzip',limit:MAX_ZIP,inflate:false}),async(req,res)=>{
  if(!pgPool&&production)return res.status(503).json({error:'Stockage persistant requis.'});
  let c;try{c=validate(req.body);}catch{return res.status(400).json({error:'Import IRSAP invalide. Ancien tarif conservé.'});}
  try{
   if(pgPool){await pgPool.query(schemaSql);await pgPool.query(`INSERT INTO ${TABLE}(singleton,payload,imported_by) VALUES(true,$1,$2)
    ON CONFLICT(singleton) DO UPDATE SET payload=EXCLUDED.payload,imported_by=EXCLUDED.imported_by,updated_at=now()`,[req.body,req.user.id]);}
   else{await fs.mkdir(dataDir,{recursive:true});const tmp=local+'.'+crypto.randomUUID()+'.tmp';await fs.writeFile(tmp,req.body,{mode:0o600});await fs.rename(tmp,local);}
   last={bytes:req.body,catalogue:c};return res.status(201).json({ok:true,count:c.byRef.size,hash:c.hash});
  }catch{return res.status(503).json({error:'Import non enregistré. Ancien tarif conservé.'});}
 });
}
module.exports={install,validate,active,sales,adminCosts,seedInitialCatalogue,browseCatalogue,mergeDimensions,seedDimensions};
