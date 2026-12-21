'use strict';
// Offline catalogue job, never loaded in Studio. Use a preinstalled Chromium,
// Playwright and Sharp. CATALOG_WORK contains only public supplier references.
const fs=require('node:fs/promises'),p=require('node:path'),z=require('node:zlib');
const {promisify}=require('node:util'),{createHash}=require('node:crypto'),{parseArgs}=require('node:util');
const unzip=promisify(z.gunzip),zip=promisify(z.gzip);
const O='https://configuratore.rubinetterie3m.it';
const REF=/^[A-Z0-9]{6,24}$/, FIN=/^(?:[A-Z]{2}|PVD\d{2})$/;
const normal=s=>String(s??'').toUpperCase().replace(/\s+/g,'');
const digest=b=>createHash('sha256').update(b).digest('hex');
const src=model=>O+'/?'+new URLSearchParams({model,lang:'fr'});
function plan(rows,data,media,collection){
 media.hydrate(rows,data);
 const candidates=new Map(),ignored=[]; let exact=0;
 for(const row of rows){
  if(row.manufacturer!=='Treemme'||collection&&row.collection!==collection)continue;
  if(row.imageFinishMatch==='exact'){exact++;continue;}
  const v=data.viewers?.[row.reference],handle=row.treemmeHandleCode||'';
  if(!REF.test(row.reference)||!v||!REF.test(v.model)||!FIN.test(v.finish)||
    handle&&!/^(?:K[1236O]|R[O2])$/.test(handle)){ignored.push(row.reference);continue;}
  const key=v.model;
  if(!candidates.has(key))candidates.set(key,[]);
  candidates.get(key).push({ref:row.reference,model:v.model,finish:v.finish,handle,collection:row.collection});
 }
 return {exact,ignored,candidates};
}
async function capture(page,q,model){
 let throttled=false;
 const spam=r=>{if(new URL(r.url()).origin===O&&r.status()===429)throttled=true;};
 page.on('response',spam);
 try{
  const anyModel=O+'/?lang=fr';
  if(page.url()!==anyModel){
   const response=await page.goto(anyModel,{waitUntil:'domcontentloaded',timeout:45000});
   if(response?.status()===429||response?.status()===403)throw Error('Accès limité par Treemme (HTTP '+response.status()+')');
   if(!response?.ok()||new URL(page.url()).origin!==O)throw Error('Le configurateur officiel est indisponible');
   await page.waitForFunction(()=>typeof CONFIGURATION==='object'&&typeof subject==='object'&&typeof oggetti==='object'&&typeof configto==='function',null,{timeout:35000});
  }
  await page.evaluate(m=>{
   if(CONFIGURATION.modello===m)return;
   const el=document.querySelector('[config="modello.'+m+'"]');
   if(!el||!oggetti[m]?.file||oggetti[m].active!=='2')throw Error('Modèle 3D non proposé : '+m);
   el.click();
  },model);
  await page.waitForFunction(m=>typeof CONFIGURATION==='object'&&CONFIGURATION.modello===m&&typeof subject==='object'&&
   subject.children.some(o=>o.name===m)&&is_3d_downloadable&&!LOADING_BIN.length,model,{timeout:35000});
  const found=[];
  for(const item of q){
   if(throttled)throw Error('Accès limité par Treemme (HTTP 429)');
   try{
    await page.evaluate(({finish,handle})=>{
      function choose(kind,key){
       const el=document.querySelector('[config="'+kind+'.'+key+'"]');
       if(!el||el.classList.contains('disabled'))throw Error('Option non proposée : '+key);
       if(CONFIGURATION[kind]!==key)el.click();
      }
      choose('colore',finish);
      if(handle&&handle!=='KO')choose(handle.startsWith('K')?'marmo':'vetro',handle);
    },item);
    await page.waitForFunction(({model,finish,handle,ref})=>{
     const shown=document.querySelector('#slot_codice')?.textContent?.trim().toUpperCase().replace(/\s+/g,'');
     if(shown!==ref||CONFIGURATION.modello!==model||CONFIGURATION.colore!==finish||
       handle&&handle!=='KO'&&CONFIGURATION[handle.startsWith('K')?'marmo':'vetro']!==handle||LOADING_BIN.length)return false;
     return is_3d_downloadable&&subject.children.some(o=>o.name===model);
    },item,{timeout:12000});
    const shown=await page.evaluate(()=>({png:printshot(),model:CONFIGURATION.modello,finish:CONFIGURATION.colore,ref:document.querySelector('#slot_codice').textContent}));
    if(shown.model!==item.model||shown.finish!==item.finish||normal(shown.ref)!==item.ref||
       !/^data:image\/png;base64,/.test(shown.png)||shown.png.length>2500000)throw Error('Capture hors référence ou invalide');
    found.push({item,png:Buffer.from(shown.png.split(',')[1],'base64')});
   }catch(e){found.push({item,error:String(e.message).split('\n')[0]});}
  }
  return found;
 } finally{page.off('response',spam);}
}
async function webp(sharp,png){
 const {data,info}=await sharp(png).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 if(info.width!==512||info.height!==512||info.channels!==4)throw Error('Format du rendu inattendu');
 let l=info.width,t=info.height,r=-1,b=-1,count=0;
 for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++)if(data[(y*info.width+x)*4+3]>150){
  l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);count++;
 }
 if(count<650||count>190000||r-l<24||b-t<24)throw Error('Rendu vide ou modèle incomplet');
 const left=Math.max(0,l-24),top=Math.max(0,t-24),width=Math.min(info.width,r+25)-left,height=Math.min(info.height,b+25)-top;
 return sharp(png).extract({left,top,width,height}).resize(400,370,{fit:'inside',withoutEnlargement:true}).webp({quality:89,effort:3}).toBuffer();
}
async function run(){
 const {values}=parseArgs({options:{repo:{type:'string',default:process.cwd()},out:{type:'string'},collection:{type:'string'},limit:{type:'string',default:'8'},only:{type:'string'},audit:{type:'boolean'},apply:{type:'boolean'}}});
 const repo=p.resolve(values.repo),media=require(p.join(repo,'public/treemme-media.js'));
 const gzipfile=p.join(repo,'public/treemme-product-media.json.gz');
 const readZip=async f=>JSON.parse(await unzip(await fs.readFile(f)));
 const [rows,data]=await Promise.all([readZip(p.join(repo,'public/catalog_treemme.json.gz')),readZip(gzipfile)]);
 const {exact,ignored,candidates}=plan(rows,data,media,values.collection);
 const models=[...candidates]; const byRef=new Map(models.flatMap(([,a])=>a.map(item=>[item.ref,item])));
 const coverage={alreadyExact:exact,public3dCandidates:byRef.size,models:models.length,noVerified3dMatch:ignored.length};
 console.log(JSON.stringify(coverage));
 if(values.audit)return;
 if(!values.out)throw Error('Répertoire de lot requis : --out');
 const out=p.resolve(values.out);await fs.mkdir(out,{recursive:true});
 const manifest=p.join(out,'manifest.json');
 const previous=await fs.readFile(manifest,'utf8').then(JSON.parse).catch(e=>{if(e.code==='ENOENT')return {};throw e;});
 if(values.apply){
  const mediaDir=p.join(repo,'public/treemme/media');await fs.mkdir(mediaDir,{recursive:true}); let added=0;
  for(const [ref,{model,finish,handle,source,sha}] of Object.entries(previous)){
   const current=byRef.get(ref);
   if(!current||current.model!==model||current.finish!==finish||current.handle!==handle||src(model)!==source)continue;
   const name=ref.toLowerCase()+'.webp',bytes=await fs.readFile(p.join(out,name));
   if(bytes.subarray(8,12).toString()!=='WEBP'||digest(bytes)!==sha)throw Error('WebP non vérifié : '+ref);
   await fs.writeFile(p.join(mediaDir,name),bytes);
   data.variants[ref]={image:'/treemme/media/'+name,source,kind:'render'};added++;
  }
  if(added)await fs.writeFile(gzipfile,await zip(Buffer.from(JSON.stringify(data)),{level:9}));
  console.log('Rendus rattachés : '+added);return;
 }
 const limit=Number(values.limit);if(!Number.isInteger(limit)||limit<1||limit>30)throw Error('Limite : 1–30 modèles par lot');
 const picked=models.filter(([k,a])=>(!values.only||values.only.split(',').includes(k))&&a.some(v=>!previous[v.ref])).slice(0,limit);
 const {chromium}=require('playwright'),sharp=require('sharp');
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),
  ...(process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{}),
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const context=await browser.newContext({viewport:{width:1280,height:910},ignoreHTTPSErrors:process.env.TREEMME_PROXY_TLS==='1'});
 const issues=[]; let added=0;
 const page=await context.newPage();
 try{
  for(const [model,entries] of picked){
   try{
    const seen=new Map(), accepted=[];
    for(const result of await capture(page,entries,model)){
     if(result.error){issues.push([result.item.ref,result.error]);continue;}
     try{
      const bytes=await webp(sharp,result.png),sha=digest(bytes);
      seen.set(sha,(seen.get(sha)||0)+1);accepted.push({item:result.item,bytes,sha});
     }catch(e){issues.push([result.item.ref,e.message]);}
    }
    let modelAdded=0;
    for(const {item,bytes,sha} of accepted){
     if(seen.get(sha)!==1){issues.push([item.ref,'Rendu identique à une autre finition du modèle']);continue;}
     await fs.writeFile(p.join(out,item.ref.toLowerCase()+'.webp'),bytes);
     previous[item.ref]={...item,source:src(model),sha};added++;modelAdded++;
    }
    await fs.writeFile(manifest+'.tmp',JSON.stringify(previous,null,2));
    await fs.rename(manifest+'.tmp',manifest);
    console.log(JSON.stringify({model,added:modelAdded,requested:entries.length}));
   }catch(e){
    issues.push([model,e.message.split('\n')[0]]);
    if(/Accès limité/.test(e.message))break;
   }
  }
 }finally{await browser.close();await fs.writeFile(p.join(out,'report.json'),JSON.stringify({coverage,added,issues},null,2));}
 console.log(JSON.stringify({added,issues:issues.length}));
}
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={plan,webp};
