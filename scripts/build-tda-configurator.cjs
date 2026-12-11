/* Rebuild the static guided index from the imported tariff and captured official pages.
 * Run: node scripts/build-tda-configurator.cjs <official-pages-dir>
 * Folder contains official.json and model-*.html / series-*.html from TDA's public catalogue.
 * Never writes a second copy of the supplier prices. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const source=process.argv[2];if(!source)throw Error('Missing official pages directory');
const out=process.env.TDA_OUTPUT_DIR||'public';
const readFile=file=>{try{return fs.readFileSync(path.join(source,file),'utf8')}catch{return ''}};
const importPath=process.env.TDA_TARIFF_PATH||'tda_tariff_2026.json.gz';
const tariff=JSON.parse(zlib.gunzipSync(fs.readFileSync(importPath)));
const rows=new Map(),alias=new Map(),raw=new Map();
const norm=t=>String(t||'').trim().replace(/\s+/g,' ');
const url=t=>{try{let u=new URL(String(t||'').replace(/&amp;/g,'&').replace(/&#43;|&plus;/g,'+').trim());if(u.protocol==='https:'&&u.hostname==='www.tda.it'){u.pathname=u.pathname.replace(/\/{2,}/g,'/');return u.href}}catch{} return ''};
const html=t=>norm(String(t).replace(/<[^>]*>/g,' ').replace(/&#43;|&plus;/g,'+').replace(/&amp;/g,'&').replace(/&nbsp;/g,' ').replace(/&#39;/g,"'"));
const bounds=s=>{const parts=String(s).trim().replace(/,/g,'.').split(/[xX+\/]/).map(s=>s.split('-').map(Number));if(!String(s).trim()||parts.length>2||parts.some(a=>a.length>2||!a.every(x=>Number.isFinite(x)&&x>0)||(a[1]!=null&&a[1]<a[0])))return null;return parts.map(a=>[a[0],a.at(-1)])};
const hOf=s=>{let m=String(s).match(/\bH\s*[.:=]?\s*(\d{3,4})(?!\d)/i);if(!m)return null;let n=+m[1];return n>=1000?n/10:n};
const idName=t=>t.toLowerCase().replace(/ /g,'-');
for(const row of tariff.rows){
 const [g,m,_,b,d,,,s,,,,a]=row.map((v,i)=>i===2||i===10?v:tariff.dicts[i][v]);
 const range=bounds(a);if(!range)continue;
 const model=m.split(' [')[0];
 let k=g+'|'+model, modelData=raw.get(k);if(!modelData){modelData={g,m,bases:new Map()};raw.set(k,modelData)}
 const desc=norm(d),hand=desc.match(/\b(DX|SX)\b/)?.[1]||'',h=hOf(desc);
 const id=b+'|'+a,prior=modelData.bases.get(id);
 if(!prior)modelData.bases.set(id,{b,a,range,d:desc,hand,h,s});
 else {
  if(prior.hand!==hand)prior.hand=''; if(prior.h!==h)prior.h=null;
  if(!prior.d)prior.d=desc;
 }
 const related=m.match(/\[([^\]]+)\.([^\.\]]+)\]/);
 if(related)alias.set(related[1]+'|'+related[2],k);
 if(g==='Italo'&&model==='B-6')alias.set('Sopravasca|B-6',k);
}
const official=JSON.parse(readFile('official.json'));
const collectionInfo={},modInfo={},recipes=[],seenRec=new Set(),usable=new Map();
const sourceColl=Object.fromEntries(JSON.parse(fs.readFileSync(process.env.TDA_CATALOG_PATH||'public/catalog_tda_web.json')).map(p=>[p.collection,p]));
for(const [g,id,page,img,desc,doc] of official){
 const key=g+'|'+id;
 const file=readFile('model-'+idName(g)+'-'+idName(id)+'.html');
 const height=file.match(/<li>\s*Height:\s*(\d+(?:[.,]\d+)?)\s*cm\s*<\/li>/i);
 const width=file.match(/<li>\s*(?:opening|entry)\s+(?:width|space):\s*(\d+(?:[.,]\d+)?)\s*cm\s*<\/li>/i);
 const photo=url(img),site=url(page),sheet=url(doc);
 const notice=url(file.match(/href="([^"]+_MONT_EN\.pdf)"/i)?.[1]);
 modInfo[key]={photo,site,sheet,notice,height:height?+height[1].replace(',','.'):null,passage:width?+width[1].replace(',','.'):null};
 if(!collectionInfo[g]){
   const c=sourceColl[g];
   const start=readFile('series-'+idName(g)+'.html');
   const groupPhoto=[...start.matchAll(/<img[^>]+src="([^"]+\/images\/famiglie\/[^"]+)"/g)].map(x=>url(x[1])).find(x=>x&&/_\d+\.[a-z]+$/i.test(x));
   collectionInfo[g]={photo:groupPhoto||photo,site:url(c?.manufacturerUrl||page),description:c?.designation||''};
 }
}
const layouts={'IN NICHE':'niche',NICHE:'niche',CORNER:'angle','3 SIDES':'trois',SIDE:'mural',CENTRAL:'central',BATHTUB:'baignoire'};
const groupOf=parts=>{
 const p=parts[0],all=parts.join(' ');
 if(/^(?:IT|MI|MO)-SV$/.test(p))return p==='IT-SV'?'fixe':'battante';
 if(/-(?:PGI|PSA2|PSM|PBA(?:F|L)?|ABA(?:F)?|PIO|PFL|TBA2)\b/.test(all))return 'battante';
 if(/-(?:PSO|SVF|PFR|PBS|PFX)\b/.test(all))return 'pliante';
 if(/^(?:IT|VI|RO|L|B)-/.test(p)&&!/-SV$/.test(p))return 'fixe';
 if(/-(?:PSC(?:F|2|3|C)?|ASC[CRSTV]?|TSC|T38E?|T55E?|T61|AR55|GI38|VSC)\b/.test(all))return 'coulissante';
 return null;
};
function addRecipe(g,layout,codes,img,key){
 const opening=groupOf(codes);if(!opening)return;
 let parts=codes.map(c=>raw.has(g+'|'+c)?g+'|'+c:alias.get(g+'|'+c));
 if(parts.some(p=>!p))return;
 let lengths=parts.map(p=>[...raw.get(p).bases.values()].reduce((a,r)=>a.add(r.range.length),new Set()));
 // Only compile shapes whose catalogue dimensions are explicit on each component.
 if(lengths.some(l=>l.size!==1)&&!(parts.length===1&&lengths[0].has(2)))return;
 let axes=lengths.map(s=>s.has(2)?2:1);
 if(axes.reduce((a,b)=>a+b,0)>3)return;
 if(layout==='angle'&&axes.reduce((a,b)=>a+b,0)===1){
  if(!/-(?:T38E?|T55E?|T61|AR55|TBA2)\b/.test(codes[0]))return;
 }
 const pivot=codes.findIndex(c=>groupOf([c])&&groupOf([c])!=='fixe');
 if(pivot>0){for(const a of [codes,parts,axes])a.unshift(a.splice(pivot,1)[0]);}
 const id=[g,layout,codes[0],[...codes.slice(1)].sort().join('+')].join('|');
 if(seenRec.has(id))return;seenRec.add(id);
 const model=modInfo[key];
 for(const p of parts)usable.set(p,true);
 recipes.push({id,g,layout,opening,codes,parts,axes,image:url(img)||model?.photo||'',official:!!url(img),site:model?.site||collectionInfo[g]?.site||''});
}
for(const [g,id] of official){
 const key=g+'|'+id;
 const file=readFile('model-'+idName(g)+'-'+idName(id)+'.html');
 const assemblies=/<h5>\s*<b>([^<]+)<\/b>\s*<br\s*\/?>\s*([^<]+)<\/h5>(?:(?!<h5>)[\s\S])*?<img[^>]+src="([^"]+)"/gi;
 for(const [,label,entry,img] of file.matchAll(assemblies)){
   let desc=html(entry).toUpperCase().replace(/\b([A-Z]+)\s*-\s*([A-Z0-9]+)/g,'$1-$2').replace(/\b2X([A-Z]+-[A-Z0-9]+)/g,'$1+$1');
   // Only accept expressions in which all article tokens are recognizable; the
   // site's dash shorthand "OT-FA-OT-FA" means two separate returns.
   desc=desc.replace(/\s+(?:RH|LH|DX|SX)\s*$/i,'').replace(/\s*\+\s*/g,'+')
     .replace(/(-[A-Z0-9]+)-([A-Z]+-[A-Z0-9]+)/g,'$1+$2');
   const layout=g==='Sopravasca'?'baignoire':layouts[html(label).toUpperCase()];
   const codes=desc.split('+').filter(Boolean);
   if(!layout||!codes.length||codes.some(c=>!/^[A-Z0-9]+-[A-Z0-9]+$/.test(c)))continue;
   addRecipe(g,layout,codes,img,key);
 }
}
for(const [p,model] of raw){
 const m=modInfo[p]||Object.entries(alias).find(([,v])=>v===p)?.[0]&&modInfo[Object.entries(alias).find(([,v])=>v===p)[0]]||{};
 const data=[...model.bases.values()].map(({b,a,range,d,hand,h,s})=>({b,a,range,d,hand,h:h??m.height??null,s}));
 rows.set(p,{g:model.g,m:model.m,...m,data});
}
const missing=[...rows.keys()].filter(k=>!usable.has(k));
fs.writeFileSync(path.join(out,'tda-configurator-index.json'),JSON.stringify({year:tariff.year,collections:collectionInfo,models:Object.fromEntries(rows),recipes,unmapped:missing}));
console.log(JSON.stringify({models:rows.size,recipes:recipes.length,linkedModels:usable.size,collections:new Set(recipes.map(r=>r.g)).size,unmapped:missing},null,2));
