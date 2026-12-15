'use strict';
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict'),test=require('node:test');
const data=require('../public/tda-configurator-index.json');
const {find,available,limits,common,chosenRows,price}=require('../public/tda-visual-configurator.js');
test('TDA official assemblies use exact source tariff identities, dimensions and heights',()=>{
 assert.equal(data.recipes.length,233);
 assert.equal(new Set(data.recipes.map(x=>x.g)).size,20);
 const tariff=JSON.parse(zlib.gunzipSync(fs.readFileSync(require.resolve('../tda_tariff_2026.json.gz'))));
 const ids=new Set(tariff.rows.map(r=>[tariff.dicts[0][r[0]],tariff.dicts[1][r[1]],tariff.dicts[3][r[3]],tariff.dicts[11][r[11]]].join('|')));
 assert.ok(Object.values(data.models).every(x=>x.data.every(v=>ids.has([x.g,x.m,v.b,v.a].join('|')))));
 assert.ok(data.recipes.every(r=>r.parts.length===r.axes.length&&r.parts.every(p=>data.models[p])));
 assert.ok(data.recipes.every(r=>r.site.startsWith('https://www.tda.it/')));
});
test('a joint range cannot be flattened or gap filled, and verified height is enforced',()=>{
 const opts={layout:'angle',opening:'coulissante',dimensions:[99,79],height:200};
 const matches=find(data,opts);
 const enzo=matches.find(x=>x.g==='Enzo'&&x.codes.join('+')==='EN-PSCF+EN-F');
 assert.ok(enzo);assert.equal(available(data,enzo,opts.dimensions,200).length,2);
 assert.ok(!find(data,{...opts,dimensions:[99,81]}).some(r=>r.id===enzo.id));
 assert.ok(!find(data,{...opts,height:201}).some(r=>r.id===enzo.id));
 assert.ok(!find(data,{...opts,dimensions:[99,79,80]}).some(r=>r.id===enzo.id));
 assert.deepEqual(available(data,enzo,[98,78],200).map(r=>r[0].a),['98-100','78-80']);
 assert.ok(limits(data,find(data,{layout:'angle',opening:'coulissante'})).axes.length>=2);
});
test('known opening appears under its correct type; missing return is not guessed',()=>{
 assert.ok(find(data,{layout:'niche',opening:'battante',dimensions:[78],height:200}).some(r=>r.g==='Elio'&&r.codes[0]==='EL-PBA'));
 assert.ok(!find(data,{layout:'niche',opening:'coulissante',dimensions:[78],height:200}).some(r=>r.codes.includes('EL-PBA')));
 assert.ok(!data.recipes.some(x=>x.codes.includes('EL-PBAF')));
 assert.ok(find(data,{layout:'baignoire',opening:'pliante',dimensions:[140]}).some(x=>x.codes[0]==='CO-SVF'));
 assert.ok(data.recipes.find(x=>x.codes[0]==='OT-PSCF'&&x.codes.includes('OT-F')));
});
test('only common exact options; duplicates and missing prices never generate a guessed total',()=>{
 const row=(reference,profileCode,price)=>({reference,profileCode,price});
 const a=[[row('A','60',333.36),row('B','20',455.60)],[row('C','20',122.70)]];
 assert.deepEqual(common(a,'profileCode'),['20']);
 assert.equal(price(chosenRows(a,['B','C'])),578.30);
 assert.equal(price(chosenRows(a,['B','wrong'])),null);
 assert.equal(price(chosenRows([[row('X','20',12),row('X','20',13)]],['X'])),null);
});
test('Dino R380 keeps only officially documented radius and requires both measured sides',()=>{
 const api=require('../public/tda-visual-configurator.js');
 const exact={layout:'angle',opening:'coulissante',dimensions:[69,89],height:200,radius:380};
 const matches=api.find(data,exact);
 assert.deepEqual(matches.map(r=>r.id),['Dino|angle|DN-GI38|']);
 assert.ok(!api.find(data,{...exact,radius:550}).length);
 assert.ok(!api.find(data,{...exact,dimensions:[69,91]}).length);
 assert.equal(api.completeDimensions(matches[0],[69]),false);
 assert.equal(api.completeDimensions(matches[0],[69,89]),true);
 assert.equal(api.pictogramKey('angle','coulissante'),'opening:angle:slide');
 assert.equal(api.pictogramKey('central','fixe'),'');
});
