'use strict';
// Count exact references (each only once); report fallback and documented gaps.
// This is a manifest audit, not a network reachability test for every CDN URL.
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const media=require('../public/treemme-media');
const dir=path.join(__dirname,'../public');
const load=n=>JSON.parse(z.gunzipSync(fs.readFileSync(path.join(dir,n+'.json.gz'))));
const rows=load('catalog_treemme'),payload=load('treemme-product-media');
media.hydrate(rows,payload);
const blank=()=>({references:0,exact:0,canSimulate:0,illustrationOnly:0,pictogram:0,noVisual:0,drawing:0,sheet:0,notice:0,withTechnical:0});
const collections={},report={total:blank(),collections,missing:[]};
for(const p of rows){
 const group=collections[p.collection]??=(blank());
 for(const counts of [group,report.total]){
  counts.references++;
  if(!media.imageUrl(p.image))counts.noVisual++;
  else if(p.imageFinishMatch==='exact')counts.exact++;
  else if(p.treemmeImageKind==='pictogram')counts.pictogram++;
  else if(media.simulationUrl(p))counts.canSimulate++;
  else counts.illustrationOnly++;
  if(p.drawingUrl)counts.drawing++;
  if(p.technicalSheetUrl||p.technicalSheetAsset?.file)counts.sheet++;
  if(p.installationGuideUrl)counts.notice++;
  if(p.drawingUrl||p.technicalSheetUrl||p.technicalSheetAsset?.file||p.installationGuideUrl)counts.withTechnical++;
 }
 if(!p.image||!(p.drawingUrl||p.technicalSheetUrl))report.missing.push({
  reference:p.reference,collection:p.collection,photo:!!p.image,planOuFiche:!!(p.drawingUrl||p.technicalSheetUrl)
 });
}
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(report,null,2));
console.log(JSON.stringify({total:report.total,collections:Object.keys(collections).length}));
