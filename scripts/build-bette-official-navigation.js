/* Offline compiler: normalized SSR snapshots of the manufacturer's public French categories.
 * No browser or user request performs a bulk crawl.
 * Usage: node scripts/build-bette-official-navigation.js <directory-of-category-html>.
 */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),zlib=require('node:zlib');
const sourceDir=process.argv[2];if(!sourceDir)throw Error('Missing Bette French HTML snapshot directory');
const publicDir=path.resolve(__dirname,'../public');
const bd=path.join(publicDir,'brand-data');
const cfg=JSON.parse(zlib.gunzipSync(Buffer.from(fs.readdirSync(bd).filter(f=>/^bette-config-\d+\.b64$/.test(f)).sort().map(f=>fs.readFileSync(path.join(bd,f),'utf8').trim()).join(''),'base64')));
const routes=fs.readFileSync(path.join(sourceDir,'urls'),'utf8').trim().split(/\s+/);
const pageRoot='https://www.my-bette.com/fr/produits/';
const compact=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const families={baignoires:'baths','receveurs-de-douche':'showers',vasques:'basins','equipement-encastrement':'equipment','gammes-design':'design',nouveautes:'news'};
const out={verifiedAt:'2026-12-08',categories:{},facets:{},models:{},typeByGroup:{}};
const sources={};
const cleanImage=url=>{if(typeof url!=='string'||!url.startsWith('/'))return '';let u=new URL(url,'https://content.my-bette.com');return u.hostname==='content.my-bette.com'?u.href:'';};
const currentImage=resolutions=>cleanImage(resolutions?.find(x=>x.resolution===1)?.url||resolutions?.[0]?.url);
for(const route of routes){
 const file=path.join(sourceDir,route.replace(/\//g,'_')+'.html');
 if(!fs.existsSync(file)){console.error('Missing',route);continue;}
 const text=fs.readFileSync(file,'utf8');
 const match=text.match(/window\.__NUXT__=(\(function\([\w,$]+\)\{[\s\S]+?)<\/script>/);
 if(!match){console.error('No category payload',route);continue;}
 // Decode the standard Nuxt SSR data literal, not the page JavaScript. No
 // Node globals/imports/network are supplied, and generated code is disabled.
 const context=vm.createContext({window:{}},{codeGeneration:{strings:false,wasm:false}});
 vm.runInContext('window.__NUXT__='+match[1],context,{timeout:1000});
 const payload=context.window.__NUXT__, parts=route.split('/'), family=families[parts[0]];
 const stage=payload.data?.[0]?.content?.find(x=>x?.__typename==='object_StageContent');
 const blocks=Object.entries(payload.fetch||{}).filter(([name,obj])=>/^ProductList:\d+$/.test(name)&&Array.isArray(obj.products));
 const products=blocks.flatMap(([,obj])=>obj.products);
 const ids=[];
 for(const p of products){
  if(!p?.id||!p.name||!p.slug)continue;
  const modelKey=String(p.id);
  if(ids.includes(modelKey))continue;ids.push(modelKey);
  const old=out.models[modelKey];
  const image=currentImage(p.localeImages?.find(x=>x.gallery?.resolutions)?.gallery?.resolutions);
  out.models[modelKey]={name:p.name,slug:p.slug,page:new URL('/fr/produit/'+p.slug,'https://www.my-bette.com').href,
    id:modelKey,image:image||old?.image||'',type:old?.type||family,hits:old?.hits||[],articlesByGroup:old?.articlesByGroup||{}};
  const seen=new Set(p.variants?.map(v=>String(v.externalKey||'').split(' ')[0]).filter(Boolean));
  if(!seen.size)continue;
  for(const g of cfg.groups){
   const slug=p.slug.split('/').pop();
   const knownAlias=p.slug==='vasques/bettelux-shape'&&g.id==='bettelux-shape-vasque-en-ilot';
   const exactGroup=knownAlias||compact(g.family)===compact(p.name)||compact(g.id)===compact(slug);
   const names=compact(p.name);
   const exactModel=v=>compact(v.model)===names||compact(v.model)===names+'avecsupportminimum';
   const matched=new Set(g.variants.filter(v=>seen.has(v.reference.slice(0,4))&&(exactGroup||exactModel(v))).map(v=>v.reference.slice(0,4)));
   if(!matched.size)continue;
   out.models[modelKey].articlesByGroup[g.id]=[...matched].sort();
   if(!out.models[modelKey].hits.includes(g.id))out.models[modelKey].hits.push(g.id);
   if(['baths','showers','basins','equipment'].includes(family)){
    if(!out.typeByGroup[g.id]||out.typeByGroup[g.id]===family)out.typeByGroup[g.id]=family;
    else throw Error('Conflicting product type: '+g.id);
   }
  }
 }
 const image=currentImage(stage?.image?.image?.srcset?.[0]?.resolutions)||currentImage(stage?.image?.image?.resolutions);
 const value={label:stage?.headline||'',url:pageRoot+route,image,models:ids,listVerified:blocks.length>0};
 if(parts.length===1)out.categories[family]=value;else out.facets[parts[1]]=value;
 sources[route]=text;
}
// The design showcases use ordinary product links instead of ProductList.
// Count only exact product URLs for that line; discard linked unrelated
// recommendations, other brands and links to the general product category.
for(const [route,text] of Object.entries(sources)){
 if(!route.startsWith('gammes-design/'))continue;
 const slug=route.split('/')[1],target=out.facets[slug];
 for(const match of text.matchAll(/href="(\/fr\/produit\/[^"#?]+)"/g)){
  const url=new URL(match[1],'https://www.my-bette.com').href;
  const productSlug=decodeURIComponent(url.split('/').pop());
  if(!(productSlug===slug||productSlug.startsWith(slug+'-')))continue;
  const hit=Object.entries(out.models).find(([,p])=>p.page===url);
  if(hit&&!target.models.includes(hit[0]))target.models.push(hit[0]);
 }
 target.listVerified=target.models.length>0;
}
// The news page has explicit editorial product links rather than a model list.
if(sources.nouveautes){
 for(const result of sources.nouveautes.matchAll(/href="(\/fr\/produit\/[^"#?]+)"/g)){
  const url=new URL(result[1],'https://www.my-bette.com').href;
  const hit=Object.entries(out.models).find(([,p])=>p.page===url);
  if(hit&&!out.categories.news.models.includes(hit[0]))out.categories.news.models.push(hit[0]);
 }
 out.categories.news.listVerified=out.categories.news.models.length>0;
}
fs.writeFileSync(path.join(publicDir,'bette-official-navigation.js'),
 '/* Generated from French my-bette.com listings. Models, not finish-level renders. */\n'+
 '(function(data){if(typeof module==="object"&&module.exports)module.exports=data;if(typeof window==="object")window.HydroBetteOfficialNavigation=data;})('+JSON.stringify(out)+');\n');
for(const [k,v] of Object.entries({...out.categories,...out.facets}))console.log(k,v.listVerified,v.models.length,
 v.models.filter(id=>out.models[id]?.hits.length).length,Boolean(v.image));
