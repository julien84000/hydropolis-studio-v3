'use strict';
// Stable build from official data snapshots; never execute website-supplied scripts.
const fs=require('node:fs'),z=require('node:zlib');
const [catalog,registry,checked,viewers,docInput,output,renderInput]=process.argv.slice(2);
if(!output)throw Error('catalog.gz official-products.js physical-check.json viewers.json documents.json output.gz [renders.json]');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const rows=JSON.parse(z.gunzipSync(fs.readFileSync(catalog))), index=new Map(rows.map(p=>[p.reference,p]));
const reg=fs.readFileSync(registry,'utf8');
const found=new Map(), refs=new Set(), rejected=new Set(), ucount=new Map();
const matches=[...reg.matchAll(/^\s*"([A-Z0-9_-]+)"\s*:\s*\{\s*dbid\s*:/gm)];
function field(block,name){return new RegExp('^\\s*'+name+':\\s*"([^"]*)"','m').exec(block)?.[1];}
for(let i=0;i<matches.length;i++){
 const m=matches[i],p=index.get(m[1]);
 if(!p||refs.has(p.reference))continue;
 const block=reg.slice(m.index,matches[i+1]?.index??reg.length);
 if(field(block,'nome')?.replace(/[^A-Z0-9_-]/gi,'').toUpperCase()!==p.reference)continue;
 const image=field(block,'immagine');
 if(!/^https:\/\/cdn\.rubinetterie3m\.it\/storage\/prodotti\/immagini\/[a-zA-Z0-9._%-]+\.(?:png|jpe?g|webp)$/i.test(image))continue;
 refs.add(p.reference);
 // The printed full reference encoded in a descriptive filename must agree.
 // An opaque supplier asset name is verified by the exact record key.
 const name=new URL(image).pathname.split('/').pop().toUpperCase();
 const parts=p.sourceReference.toUpperCase().split(/\s+/);
 const supplied=name.split('-').slice(0,parts.length);
 if(supplied.length===parts.length&&supplied[0]===parts[0]&&supplied[1]===parts[1]&&
  supplied.slice(2).every((x,j)=>x.length===parts[j+2].length&&/^[A-Z0-9]+$/.test(x))&&supplied.join('')!==p.reference){
  rejected.add(p.reference);continue;
 }
 found.set(p.reference,image);
 if(!ucount.has(image))ucount.set(image,new Set());
 ucount.get(image).add(p.finishCode);
}
const physical=read(checked),v=read(viewers),ds=read(docInput);
const physicalRefs=physical.variants||{};
const variants={};
for(const [ref,image] of found){
 const n=ucount.get(image).size;
 if(n!==1)continue;
 variants[ref]={image,source:'https://configuratore.rubinetterie3m.it/products.php?v=202612&collection=&draft=',
  verifiedBytes:physicalRefs[ref]?.image===image};
}
const renders=renderInput?read(renderInput):{};
for(const [ref,render] of Object.entries(renders)){
 if(index.has(ref)&&!variants[ref])variants[ref]=render;
}
const docs={};
for(const [ref,d] of Object.entries(ds.documents||{}))if(index.has(ref))docs[ref]=d;
const out={schema:'treemme-verified-media-v1',variants,viewers:v.viewers,swatches:v.swatches,documents:docs};
fs.writeFileSync(output,z.gzipSync(Buffer.from(JSON.stringify(out)),{level:9}));
console.log(JSON.stringify({catalogue:rows.length,publishedPhotos:found.size,ambiguousPhotoFilenames:rejected.size,
  variants:Object.keys(variants).length,physical:Object.values(variants).filter(x=>x.verifiedBytes).length,views:Object.keys(v.viewers).length,
  renders:Object.values(variants).filter(x=>x.kind==='render').length,docs:Object.keys(docs).length}));
