'use strict';
// Pass a local copy of https://www.catalano.it/tutti-i-prodotti/ .
const fs=require('node:fs'),z=require('node:zlib'),path=require('node:path');
const media=require('../catalano-product-media-server');
const html=fs.readFileSync(process.argv[2],'utf8');
const out={};
for(const name of Object.keys(media.COLLECTIONS)){
 const {exact,models,shared}=media.parseCollection(html,name);
 if(!Object.keys(models).length)throw Error('Missing official product cards: '+name);
 out[name]={exact,models,shared};
}
fs.writeFileSync(path.join(__dirname,'../catalano-official-media.json.gz'),z.gzipSync(JSON.stringify(out),{level:9}));
