const test=require('node:test');
const assert=require('node:assert/strict');
const p=require('../public/geodis-packing-preview');
test('carton weight only, exact catalog references, no pallets or fake zeros for missing documentation',()=>{
 const rows=[{manufacturer:'Florim',reference:'775046',qty:40},
             {manufacturer:'Sanycces',reference:'X1',qty:1,designation:'Vasque'},
             {manufacturer:'Florim',reference:'775046',qty:1}];
 const index={'Florim|775046':[1.44,27.734,[60,120],'other',30,27.98]};
 const known=p.fromProject(rows,index,x=>x.qty);
 assert.deepEqual(known,{covered:2,cartons:29,grossCartons:804.286,missing:[{maker:'Sanycces',ref:'X1',label:'Vasque'}]});
});
test('gross and volume from outer package dimensions, with incompleteness independently flagged',()=>{
 const a={qty:2,weightKg:402.266,lengthCm:120,widthCm:80,heightCm:80};
 assert.deepEqual(p.fromPackages([a]),{weightKg:804.532,volumeM3:1.536,weightComplete:true,volumeComplete:true});
 assert.deepEqual(p.fromPackages([{...a,heightCm:NaN}]),{weightKg:804.532,volumeM3:0,weightComplete:true,volumeComplete:false});
 assert.deepEqual(p.fromPackages([{...a,weightKg:NaN}]),{weightKg:0,volumeM3:1.536,weightComplete:false,volumeComplete:true});
});
