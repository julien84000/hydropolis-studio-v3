'use strict';
// Pass a directory containing snapshots of Catalano's 8 official variants and Tonalità hub.
const fs=require('node:fs'),z=require('node:zlib'),path=require('node:path');
const cheerio=require('cheerio');
const {photoReference}=require('../catalano-product-media-server');
const catalogue=new Map(require('../public/catalog_catalano.json').map(row=>[row.reference,row]));
const root=process.argv[2];
const palette=[
 ['bianco','21',228,'Bianco','Blanc satiné','#ece9df'],
 ['nero','22',234,'Nero','Noir satiné','#272728'],
 ['cemento','23',229,'Cemento','Cemento satiné','#9a9b97'],
 ['acqua','28',226,'Acqua','Acqua satiné','#99a8a0'],
 ['sabbia','29',236,'Sabbia','Sabbia satiné','#bcaa8f'],
 ['lino','30',232,'Lino','Lino satiné','#cdcabd'],
 ['seta','31',237,'Seta','Seta satiné','#bcb7af'],
 ['tortora','32',238,'Tortora','Tortora satiné','#a4988e']
];
const href='https://www.catalano.it/en/all-collections/tonalita/';
const references={},colors=[];
for(const [slug,suffix,official,name,label,swatch] of palette){
 const $=cheerio.load(fs.readFileSync(path.join(root,slug+'.html'),'utf8'));
 if($('title').text().trim()!==name+' - Catalano')throw Error('Incorrect supplier page '+slug);
 let count=0;
 $('.products-grid-item').each((_,e)=>{
  const box=$(e);
  if(!String(box.attr('data-finish')||'').split(',').includes(String(official)))return;
  const codeList=String(box.attr('data-codes')||'').split(',').map(s=>s.replace(/\D/g,''));
  let thumbs=[];try{thumbs=JSON.parse(box.find('.product-thumb').attr('data-thumbs')||'[]')}catch{}
  const typed=thumbs.filter(t=>t.finish_id===official).map(t=>photoReference(t.image_url)).filter(r=>r.endsWith(suffix));
  for(const reference of codeList){
   const row=catalogue.get(reference);
   if(!row||!reference.endsWith(suffix))continue;
   // Do not infer the finish from an adjacent product or a contradictory image.
   if(!typed.some(code=>code.slice(0,6)===row.base)&&!typed.length&&thumbs.some(t=>t.finish_id===official&&photoReference(t.image_url)))continue;
   if(!references[reference])count++;
   references[reference]=slug;
  }
 });
 if(!count)throw Error('Missing finish '+slug);
 colors.push({id:slug,name,label,swatch,url:href+slug+'/'});
}
fs.writeFileSync(path.join(__dirname,'../catalano-tonalita.json.gz'),z.gzipSync(JSON.stringify({schema:1,href,colors,references}),{level:9}));
console.log(Object.keys(references).length,colors.map(x=>[x.name,Object.values(references).filter(id=>id===x.id).length]));
