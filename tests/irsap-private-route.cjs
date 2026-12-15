const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const z=require('node:zlib');
const express=require('express');
const {install}=require('../irsap-catalogue-server');
(async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'irsap-preview-'));
 const app=express();app.use(express.json({limit:'32kb'}));
 const requireAuth=(req,res,next)=>{const a=req.get('authorization');if(a!=='Bearer admin'&&a!=='Bearer member')return res.sendStatus(401);req.user={id:a,role:a==='Bearer admin'?'admin':'user'};next();};
 const requireAdmin=(req,res,next)=>req.user.role==='admin'?next():res.sendStatus(403);
 const terms={discountBasisPoints:5000,francoNetCents:30000,portCents:3000};
 install(app,{requireAuth,requireAdmin,dataDir:dir,production:false,clock:()=> '2026-12-14',getTerms:()=>terms});
 const server=await new Promise(r=>{const s=app.listen(0,'127.0.0.1',()=>r(s));});
 const url='http://127.0.0.1:'+server.address().port+'/api/irsap-catalogue';
 const h=(user,type)=>({...user?{Authorization:'Bearer '+user}:{},...type?{'Content-Type':type}:{}});
 const r={reference:'IRSAP-TEST-01',kind:'seche-serviettes',energy:'eau-chaude',range:'Gamme test',designation:'Appareil de test',tariffDate:'2027-01-04',finishCode:'01',finishLabel:'Blanc test',price4:6000000,eco4:300,status:'A',tariffUnitQuantity:1,unit:'EA',powerW:710,powerBasis:'DT50'};
 const body=z.gzipSync(JSON.stringify({schema:'hydropolis-irsap-v1',manufacturerEffective:'2027-01-04',studioEffective:'2026-12-14',rows:[r,{...r,reference:'IRSAP-TEST-02',status:'F'}]}));
 try{
  assert.equal((await fetch(url+'/groups')).status,401);
  assert.equal((await fetch(url,{method:'PUT',headers:h('member','application/gzip'),body})).status,403);
  assert.equal((await fetch(url,{method:'PUT',headers:h('admin','application/gzip'),body})).status,201);
  const a=await fetch(url+'/quote?reference=IRSAP-TEST-01',{headers:h('member')});
  assert.equal(a.status,200);assert.match(a.headers.get('cache-control'),/no-store/);
  const eq=await a.json();assert.equal(eq.saleHT,600);assert.equal(eq.ecoHT,0.03);assert.ok(!('purchaseNetHT' in eq));
  assert.equal((await fetch(url+'/quote?reference=IRSAP-TEST-02',{headers:h('member')})).status,404);
  const post=JSON.stringify({items:[{reference:'IRSAP-TEST-01',quantity:1}]});
  assert.equal((await fetch(url+'/purchase',{method:'POST',headers:h('member','application/json'),body:post})).status,403);
  const p=await fetch(url+'/purchase',{method:'POST',headers:h('admin','application/json'),body:post});
  assert.deepEqual(await p.json(),{netHT:300,supplierFreightHT:0});
  assert.equal((await fetch(url,{method:'PUT',headers:h('admin','application/gzip'),body:Buffer.from('bad')})).status,400);
  assert.equal((await fetch(url+'/quote?reference=IRSAP-TEST-01',{headers:h('member')})).status,200);
  console.log('IRSAP HTTP : accès, import préservé en cas d’erreur, prix HT et port interne validés.');
 }finally{await new Promise(r=>server.close(r));await fs.rm(dir,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});
