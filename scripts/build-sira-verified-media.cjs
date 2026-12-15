'use strict';
// Export the manufacturer WooCommerce colour attributes and image URLs already
// recorded in the official-page fixtures; no filename or colour is inferred.
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const {parseSiraPage}=require('../official-assets-server');
const {models}=require('../public/sira_models.json');
const from=process.argv[2]||path.join(root,'tests/fixtures/official');
const data={};
for(const m of models){
  const filename=process.argv[2]?m.code+'.html':'sira-'+m.code+'.html';
  const page=path.join(from,filename);
  const fixture=fs.existsSync(page)?page:path.join(root,'tests/fixtures/official','sira-'+m.code+'.html');
  const model=parseSiraPage(fs.readFileSync(fixture,'utf8'),m.productUrl);
  const variants=Object.fromEntries(Object.entries(model.variants).filter(([,v])=>v.verified));
  if(Object.keys(variants).length)data[m.code]={...model,variants};
}
fs.writeFileSync(path.join(root,'sira-verified-media.json'),JSON.stringify(data)+'\n');
