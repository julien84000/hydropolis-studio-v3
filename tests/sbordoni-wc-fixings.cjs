'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const catalog=Array.from({length:6},(_,n)=>require('../public/catalog_sbordoni_'+(n+1)+'.json')).flat();
let rows,controls,seq=0;
const overlay={querySelector:s=>controls[s]??={},querySelectorAll:()=>[],addEventListener(){},remove(){}};
const context={
 document:{createElement:()=>overlay,getElementById:()=>null,body:{appendChild(){}}},
 window:{HydroSbordoniModel:{wcImage:()=>'',imageFields:()=>({})}},
 CATALOG:catalog,esc:String,euro:String,normalizedRoomId:x=>x,showView(){},
 createSelectedProductRecord:(p,roomId,accessoryFor)=>({...p,id:String(++seq),roomId,accessoryFor}),
 commitSelectedRecords:items=>{rows=items;return rows.map(x=>x.id)}
};
vm.runInNewContext(fs.readFileSync('public/sbordoni-wc-configurator.js','utf8'),context);
const api=context.window.HydroSbordoniWCConfigurator;
function run(collection,reference){
 controls={};rows=null;
 api.open({collection,reference},'test');
 controls['.sb-wc-confirm'].onclick();
}
let count=0;
for(const [collection,systems] of Object.entries(api.config))for(const system of systems)for(const [ref] of system.bowls){
 run(collection,ref);
 const expected=ref==='5033'?'SBKIT33/44':'SBKITWC';
 assert.ok(rows,ref+' '+controls['.recor-config-error']?.textContent);
 const kits=rows.filter(r=>r.reference.startsWith('SBKIT'));
 assert.equal(kits.length,1);const kit=kits[0];
 assert.equal(kit.reference,expected);assert.equal(kit.price,ref==='5033'?18:15);
 assert.equal(kit.accessoryFor,rows[0].id);assert.equal(kit.quantityPerParent,1);
 assert.ok(rows[0].sbordoniWCConfiguration.references.includes(expected));
 assert.ok(overlay.innerHTML.includes('<b>'+rows.reduce((s,x)=>s+x.totalPrice,0)+' HT</b>'),ref);
 count++;
}
context.CATALOG=catalog.filter(x=>x.reference!=='SBKIT33/44');
run('Neoclassica','5033');assert.equal(rows,null);assert.match(overlay.innerHTML,/ajout bloqué/);
context.CATALOG=catalog.filter(x=>x.reference!=='SBKITWC');
run('Romana','9020');assert.equal(rows,null);
console.log(count,'cuvettes contrôlées, aucun ajout incomplet sans kit');
