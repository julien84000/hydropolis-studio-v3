'use strict';
// Run outside Render. Input: saved HTML for exact French SKU product pages.
// No product-page crawling and no document downloading in app runtime.
const fs=require('node:fs'),path=require('node:path');
const cheerio=require('cheerio');
const install=require('../dornbracht-media-server');
const root=path.resolve(__dirname,'..');
function prepare(directory){
 const api=install({get(){}});
 const exact=/^[0-9A-Z]{7,14}(?:-[0-9A-Z]{2,3})?$/;
 const records={};
 for(const file of fs.readdirSync(directory).sort()){
  const ref=file.replace(/\.html$/,'');
  if(!file.endsWith('.html')||!exact.test(ref))continue;
  const $=cheerio.load(fs.readFileSync(path.join(directory,file),'utf8'));
  const $canonical=$('link[rel="canonical"]'),url=$canonical.attr('href')||$canonical.attr('content')||'';
  if(!api.validRefPage($,url,ref))continue;
  const record=api.technicalDocumentsFromPayload($,ref);
  if(record?.drawing)records[ref]={...record,manufacturerUrl:url};
 }
 return records;
}
if(require.main===module){
 const input=process.argv[2];if(!input)throw new Error('Provide the folder of official French HTML files (SKU.html)');
 process.stdout.write(JSON.stringify(prepare(path.resolve(input)),null,2)+'\n');
}
module.exports={prepare};
