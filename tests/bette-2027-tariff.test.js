'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),assert=require('node:assert/strict'),{test}=require('node:test');
const dir=path.join(__dirname,'../public/brand-data');
const decode=files=>JSON.parse(zlib.gunzipSync(Buffer.from(files.map(f=>fs.readFileSync(path.join(dir,f),'utf8').trim()).join(''),'base64')));
const cfg=decode(['bette-config-01.b64','bette-config-02.b64','bette-config-03.b64']);
const catalog=decode(['bette-catalog-01.b64']);
const variants=cfg.groups.flatMap(g=>g.variants);
const see=ref=>variants.find(r=>r.reference===ref)||catalog.find(r=>r.reference===ref);
test('Bette 2027: exact HT prices are dated; uncertain variants stay explicitly unconfirmed',()=>{
 assert.equal(variants.length,62457);
 assert.equal(cfg.tariff2027.verifiedVariants,61743);
 assert.equal(variants.filter(p=>p.tariffSourceYear===2027).length,61743);
 assert.equal(variants.filter(p=>p.tariffStatus==='unconfirmed-2027').length,714);
 for(const [ref,price] of [['5930-000AS,T1',718],['5931-000AE,T1',841],['2680-000CFXXK,AS',5118],['2680-350CFXXK',7413],['Q050-807FH814',1426],['B350-035',10376],['Z0020435',15]]){
  const found=see(ref);
  assert.equal(found?.price,price,ref);assert.equal(found?.tariffSourceYear,2027,ref);
 }
});
test('Stock France applies to 28 exact configurations and 10 accessories, not similar codes',()=>{
 assert.equal(variants.filter(p=>p.stockFrance72h).length,28);
 assert.equal(catalog.filter(p=>p.stockFrance72h).length,10);
 for(const ref of ['5930-000AS,T1','1210-000','B568-000AX','B23-1500'])assert.equal(see(ref)?.leadTime,'72 h',ref);
 for(const ref of ['5930-000','5930-001','5931-000AE,T1','B568-000AY','1210-001'])assert.notEqual(see(ref)?.leadTime,'72 h',ref);
});
