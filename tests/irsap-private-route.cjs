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
 const novo={...r,reference:'NOG040B01IR01NNN',range:'Novo',heightMm:1808,widthMm:400,price4:9450000};
 const net={...r,reference:'NTS050B01IR01NNN',range:'Net',heightMm:800,widthMm:500};
 const xilo={...r,reference:'XOG060B01IR01NNN',range:'Xilo',heightMm:1744,widthMm:606};
 const kart={...r,reference:'KAE050B01IR01NNN',range:'Kart',heightMm:1757,widthMm:500};
 const kart2={...kart,reference:'KDE050B01IR01NNN'};
 const rigo={...r,reference:'RIM052B01IR01NNN',range:'Rigo',heightMm:985,widthMm:520};
 const funky={...r,reference:'YRG060B01IR01NNN',range:'Funky_S',heightMm:1842,widthMm:600};
 const quadre={...r,reference:'QSE048B01IR01NNN',range:'Quadre',heightMm:1818,widthMm:480};
 const body=z.gzipSync(JSON.stringify({schema:'hydropolis-irsap-v1',manufacturerEffective:'2027-01-04',studioEffective:'2026-12-14',rows:[r,novo,net,funky,quadre,xilo,kart,kart2,rigo,{...rigo,reference:'RIS052B01IR01NNN',heightMm:373},{...kart,reference:'KAE050B01IR05NNN'},{...xilo,reference:'X2G060B01IR01NNN'},{...net,reference:'NTS050B01IR05NNN'},{...net,reference:'NTS060B01IR01NNN'},{...r,reference:'IRSAP-TEST-02',status:'F'},{...r,reference:'EIG043B50IR01NNN',range:'Ares'},{...r,reference:'EIG043B01IR01NNN',range:'Ares'},{...r,reference:'EIG053G01A403NNN',range:'Ares',energy:'mixte',price4:5034800,eco4:17500},{...r,reference:'EIG053G01A503NNN',range:'Ares',energy:'mixte'}]}));
 try{
  assert.equal((await fetch(url+'/groups')).status,401);
  assert.equal((await fetch(url,{method:'PUT',headers:h('member','application/gzip'),body})).status,403);
  assert.equal((await fetch(url,{method:'PUT',headers:h('admin','application/gzip'),body})).status,201);
  const a=await fetch(url+'/quote?reference=IRSAP-TEST-01',{headers:h('member')});
  assert.equal(a.status,200);assert.match(a.headers.get('cache-control'),/no-store/);
  const eq=await a.json();assert.equal(eq.saleHT,600);assert.equal(eq.ecoHT,0.03);assert.ok(!('purchaseNetHT' in eq));
  assert.equal((await fetch(url+'/quote?reference=IRSAP-TEST-02',{headers:h('member')})).status,404);
  const conversion=[['VALKITSQMIST01',255.48,0.02],['ANRE0750GFP01',285.32,0.92]];
  const q=(reference,parts)=>fetch(url+'/quote?'+new URLSearchParams(parts?{reference,options:parts.join(',')}:{reference}),{headers:h('member')});
  const base=(await (await q(novo.reference)).json());
  assert.deepEqual(base.availableAccessoryBundles.map(b=>[b.finish,b.watts,b.parts.length]),[['Blanc',750,2],['Chrome',750,2]]);
  assert.ok(!base.accessories);
  const cQuote=await q(novo.reference,conversion.map(x=>x[0]));
  assert.equal(cQuote.status,200);
  assert.deepEqual((await cQuote.json()).accessories.map(v=>[v.reference,v.saleHT,v.ecoHT]),conversion);
  assert.equal((await (await q(net.reference)).json()).availableAccessoryBundles[0].watts,500);
  const xiloQuote=await q(xilo.reference,['VALKITSQMIST50','ANRE1200GFP50']);
  assert.equal(xiloQuote.status,200);
  assert.deepEqual((await xiloQuote.json()).accessories.map(v=>[v.reference,v.saleHT,v.ecoHT]),[['VALKITSQMIST50',255.48,0.02],['ANRE1200GFP50',301.55,0.92]]);
  for(const reference of [kart.reference,kart2.reference]){
   const kq=await q(reference,['VALKITSQMIST01','ANRE1000GFP01']);
   assert.equal(kq.status,200);
   assert.equal((await kq.json()).availableAccessoryBundles[0].watts,1000);
  }
  assert.equal((await q(rigo.reference,['VALKITSQMIST01','ANRE0750GFP01'])).status,200);
  assert.ok(!(await (await q('RIS052B01IR01NNN')).json()).availableAccessoryBundles);
  const side=await q(funky.reference,['VALKITSQMISTS50','ANRE1000GFP50']);
  assert.equal(side.status,200);
  assert.deepEqual((await side.json()).accessories.map(v=>[v.reference,v.saleHT,v.ecoHT]),[['VALKITSQMISTS50',255.48,0.02],['ANRE1000GFP50',301.55,0.92]]);
  assert.equal((await q(quadre.reference,['VALKITSQMIST01','ANRE0800GFP01'])).status,200);
  const cases=[
   [funky.reference,['VALKITSQMIST50','ANRE1000GFP50']],
   [quadre.reference,['VALKITSQMISTS01','ANRE0800GFP01']],
   ['RIS052B01IR01NNN',['VALKITSQMIST01','ANRE0750GFP01']],
   ['KAE050B01IR05NNN',['VALKITSQMIST01','ANRE1000GFP01']],
   [rigo.reference,['VALKITSQMIST01','ANRE1000GFP01']],
   [xilo.reference,['VALKITSQMIST50','ANRE1500GFP50']],
   ['X2G060B01IR01NNN',['VALKITSQMIST50','ANRE1200GFP50']],
   [novo.reference,['VALKITSQMIST01']],
   [novo.reference,['ANRE0750GFP01']],
   [novo.reference,['VALKITSQMIST01','ANRE0750GFP50']],
   [novo.reference,['VALKITSQMIST01','ANRE0500GFP01']],
   [novo.reference,['VALKITSQMIST01','VALKITSQMIST01']],
   ['NTS050B01IR05NNN',['VALKITSQMIST01','ANRE0500GFP01']],
   ['NTS060B01IR01NNN',['VALKITSQMIST01','ANRE0500GFP01']],
   ['EIG053G01A403NNN',['VALKITSQMIST01','ANRE0750GFP01']]
  ];
  for (const [sku,parts] of cases)assert.equal((await q(sku,parts)).status,400);
  const costs=await fetch(url+'/purchase',{method:'POST',headers:h('admin','application/json'),body:JSON.stringify({items:conversion.map(([reference])=>({reference,quantity:2}))})});
  assert.deepEqual(await costs.json(),{netHT:540.80,supplierFreightHT:0});
  const params=new URLSearchParams({reference:'EIG043B50IR01NNN',options:'VALKIT50SQUCU01,VALKITCOPT5050'});
  const selected=await fetch(url+'/quote?'+params,{headers:h('member')});
  assert.equal(selected.status,200);
  const bundle=await selected.json();
  assert.deepEqual(bundle.accessories.map(v=>[v.reference,v.saleHT,v.ecoHT]),[['VALKIT50SQUCU01',200.64,0.02],['VALKITCOPT5050',90.21,0]]);
  for(const options of ['VALKITSQUCU01','VALKIT50SQUCU01,VALKIT50SQUCU50','REELETTRASM40','UNKNOWN']){
   assert.equal((await fetch(url+'/quote?'+new URLSearchParams({reference:'EIG043B50IR01NNN',options}),{headers:h('member')})).status,400);
  }
  assert.equal((await fetch(url+'/quote?reference=IRSAP-TEST-01&options=VALKIT50SQUCU01',{headers:h('member')})).status,400);
  const mixed='EIG053G01A403NNN';
  const mixedQuote=await fetch(url+'/quote?'+new URLSearchParams({reference:mixed,options:'VALKIT50SQUCU01,VALKITCOPT5001,REELETTRASM40'}),{headers:h('member')});
  assert.equal(mixedQuote.status,200);
  const irBundle=await mixedQuote.json();
  assert.equal(irBundle.saleHT,503.48);
  assert.deepEqual(irBundle.accessories.map(v=>[v.reference,v.saleHT,v.ecoHT]),[['VALKIT50SQUCU01',200.64,0.02],['VALKITCOPT5001',82.42,0],['REELETTRASM40',105.67,0.14]]);
  for(const [reference,options] of [[mixed,'VALKITSQUCU01'],[mixed,'REELETTRASM40,REELETTRASM40'],['EIG053G01A503NNN','REELETTRASM40']]){
   assert.equal((await fetch(url+'/quote?'+new URLSearchParams({reference,options}),{headers:h('member')})).status,400);
  }
  const componentCosts=await fetch(url+'/purchase',{method:'POST',headers:h('admin','application/json'),body:JSON.stringify({items:[{reference:'EIG043B50IR01NNN',quantity:1},{reference:'VALKIT50SQUCU01',quantity:1}]})});
  assert.deepEqual(await componentCosts.json(),{netHT:400.32,supplierFreightHT:0});
  const post=JSON.stringify({items:[{reference:'IRSAP-TEST-01',quantity:1}]});
  assert.equal((await fetch(url+'/purchase',{method:'POST',headers:h('member','application/json'),body:post})).status,403);
  const p=await fetch(url+'/purchase',{method:'POST',headers:h('admin','application/json'),body:post});
  assert.deepEqual(await p.json(),{netHT:300,supplierFreightHT:0});
  assert.equal((await fetch(url,{method:'PUT',headers:h('admin','application/gzip'),body:Buffer.from('bad')})).status,400);
  assert.equal((await fetch(url+'/quote?reference=IRSAP-TEST-01',{headers:h('member')})).status,200);
  console.log('IRSAP HTTP : accès, import préservé en cas d’erreur, prix HT et port interne validés.');
 }finally{await new Promise(r=>server.close(r));await fs.rm(dir,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});
