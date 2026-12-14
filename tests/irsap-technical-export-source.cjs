const assert=require('node:assert/strict');
const {allowed,read}=require('../technical-export-source');
const base='https://www.irsap.com',notice=base+'/fr/assistance/documento/48/7562/download',pdf=base+'/resources/images/products/technical_documents/FR/STEP_E_ELETTRICO.pdf';
const hosts=h=>h==='florim-cdn.thron.com';
for(const path of [notice,pdf])assert.equal(allowed(path,hosts).href,path);
for(const path of [notice+'?x=1',notice+'#x',base+'/account',base+'/fr/assistance/documento/47/7562/download',base+'/resources/images/style.css','https://irsap.com.test/resources/x.pdf'])assert.throws(()=>allowed(path,hosts));
(async()=>{
 const options={hostAllowed:hosts,assertPublic:async()=>{}};
 await assert.rejects(read(notice,{...options,request:async()=>({status:200,headers:{},data:Buffer.from('<!DOCTYPE html>')})}),/non PDF/);
 await assert.rejects(read(notice,{...options,request:async()=>({status:302,headers:{location:'https://florim-cdn.thron.com/else.pdf'}})}),/Redirection IRSAP/);
 const got=await read(notice,{...options,request:async url=>url===notice?{status:302,headers:{location:pdf}}:{status:200,headers:{},data:Buffer.from('%PDF-1.6') }});
 assert.equal(got.toString(),'%PDF-1.6');
 console.log('IRSAP : URL fabricant bornée, notice PDF valide, redirections tierces et HTML rejetés.');
})().catch(err=>{console.error(err);process.exit(1)});
