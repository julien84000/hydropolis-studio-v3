'use strict';
// Unpack only pre-rendered manufacturer WebP assets. No runtime PDF conversion.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),packs=path.join(root,'zero42-model-packs');
const dest=path.join(root,'public','41zero42','models');
const entries=require(path.join(packs,'members.json'));
fs.mkdirSync(dest,{recursive:true});
const bins=new Map();
for(const [id,[part,offset,length,hash]] of Object.entries(entries)){
 if(!/^410[0-9]{4}$/.test(id)||!/^[a-f0-9]{64}$/.test(hash)||
  ![part,offset,length].every(Number.isSafeInteger)||part<0||part>99||offset<0||length<16||length>150_000)
  throw Error('Invalid 41zero42 photo member');
 if(!bins.has(part))bins.set(part,fs.readFileSync(path.join(packs,'part-'+String(part).padStart(2,'0')+'.bin')));
 const b=bins.get(part).subarray(offset,offset+length);
 if(b.length!==length||b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WEBP'||crypto.createHash('sha256').update(b).digest('hex')!==hash)
  throw Error('Invalid 41zero42 photo bytes: '+id);
 fs.writeFileSync(path.join(dest,id+'.webp'),b);
}
