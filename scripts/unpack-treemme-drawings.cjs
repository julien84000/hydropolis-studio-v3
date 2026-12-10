'use strict';
// Materialize pre-cropped Treemme technical drawings. No source catalogue or
// price data is served. Never rasterize a catalogue on Render.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),packs=path.join(root,'treemme-drawing-packs');
const dest=path.join(root,'public','treemme','drawings');
const entries=require(path.join(packs,'members.json'));
fs.mkdirSync(dest,{recursive:true});
const bins=new Map();
for(const [id,[part,offset,length,hash]] of Object.entries(entries)){
 if(!/^[a-f0-9]{16}$/.test(id)||!/^[a-f0-9]{64}$/.test(hash)||!hash.startsWith(id)||
  ![part,offset,length].every(Number.isSafeInteger)||part<0||part>99||offset<0||length<16||length>100_000)
  throw Error('Invalid Treemme drawing member');
 if(!bins.has(part))bins.set(part,fs.readFileSync(path.join(packs,'part-'+String(part).padStart(2,'0')+'.bin')));
 const b=bins.get(part).subarray(offset,offset+length);
 if(b.length!==length||b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WEBP'||crypto.createHash('sha256').update(b).digest('hex')!==hash)
  throw Error('Invalid Treemme drawing bytes: '+id);
 fs.writeFileSync(path.join(dest,id+'.webp'),b);
}
