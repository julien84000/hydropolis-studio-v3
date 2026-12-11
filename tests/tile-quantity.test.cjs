'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const surf=require('../public/florim-configurator'),z42=require('../public/41zero42-configurator');
const devis=require('../public/devis-hydropolis');
const {surfaceTarget,quote}=surf;
test('exact minimum surface, opt-in 10% before full boxes, and four-digit areas',()=>{
 const row={manufacturer:'Fioranese',pricingUnit:'sqm',sqmPerBox:1.44};
 assert.equal(quote(row,surfaceTarget(27),10000).quantity,27.36);
 assert.equal(quote(row,surfaceTarget(27,true),10000).quantity,30.24);
 assert.equal(surfaceTarget(27,true),29.7);
 for(const maker of ['Florim','CEDIT','Fioranese']){
  const p={manufacturer:maker,pricingUnit:'sqm',florimPackArea:1.6416};
  assert.equal(quote(p,1.6416,10000).packs,1);
 }
 assert.equal(z42.quote({pricingUnit:'sqm',sqmPerBox:.4061},.4061,10000).boxes,1);
 assert.equal(quote({manufacturer:'Marazzi',configuratorType:'marazzi-2027',pricingUnit:'sqm',marazziPackStep:.9556},1.9112,10000).quantity,1.9112);
 assert.equal(surfaceTarget(.9556,true),1.0512);
});
test('both filters must hit the same variation and format is independent from thickness',()=>{
 const rows=[{format:'120X120 SP.6MM',finish:'MAT'},{format:'60X120',finish:'POLI'}];
 assert.equal(rows.some(p=>surf.matches(p,{format:'120 × 120 cm',finish:'POLI'},{})),false);
 assert.equal(rows.some(p=>surf.matches(p,{format:'120 × 120 cm',finish:'MAT'},{})),true);
 assert.equal(z42.matches({collection:'Hops',format:'5×20 cm',variantName:'Hops Matte Bianco'},'5×20 cm','Mat'),true);
 assert.equal(z42.matches({collection:'Hops',format:'5×20 cm',variantName:'Hops Matte Bianco'},'5×20 cm','Brillant / poli'),false);
});
test('quantity formula survives a custom designation; French precision retained in the portrait PDF HTML',()=>{
 const source=fs.readFileSync(require.resolve('../public/app.js'),'utf8');
 const start=source.indexOf('const tileQtyFormat='),end=source.indexOf('function quoteLineDesignation',start);
 const ctx=vm.createContext({Intl});
 vm.runInContext(source.slice(start,end),ctx);
 assert.equal(ctx.quoteTilePacking({manufacturer:'Marazzi',pricingUnit:'sqm',marazziPackStep:.9556},1.9112),'2 boîtes × 0,9556 m² = 1,9112 m² commandés');
 assert.match(ctx.quoteTilePacking({manufacturer:'Fioranese',pricingUnit:'sqm',sqmPerBox:1.44,tileSafetyRequested:27},30.24),/21 boîtes × 1,44 m² = 30,24 m² commandés · marge de 10 % incluse/);
 assert.equal(ctx.quoteTilePacking({manufacturer:'Florim',pricingUnit:'sqm',florimPackArea:3.36,florimPackKind:'slab'},26.88),'');
 const implementation=fs.readFileSync(require.resolve('../public/devis-hydropolis.js'),'utf8');
 assert.match(implementation,/p\.hasPacking\?qtyNumber\.format/);
});
