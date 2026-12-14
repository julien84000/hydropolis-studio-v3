"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const opts=require("../public/sanycces-options.js");
const catalogue=require("../public/sanycces-catalogue.json").models;
const modern=require("../public/sanycces-options/modern-bath-options.json");
const rondo=require("../public/sanycces-options/rondo-bath-options.json");
const trento=require("../public/sanycces-options/trento-bath-options.json");
const cube=require("../public/sanycces-options/cube-bath-options.json");
const serena=require("../public/sanycces-options/serena-bath-options.json");
const model=t=>catalogue.find(r=>r.id===t.modelId);
const pick=(table,config)=>opts.composition(model(table),table,config);
const sum=rows=>rows.reduce((z,x)=>z+x.price,0);

test("Modern and Rondo are exact, separate configurations with model-matched photos",()=>{
 assert.ok(opts.validateTable(model(modern),modern));
 assert.ok(opts.validateTable(model(rondo),rondo));
 assert.equal(modern.rows.length,5);
 assert.equal(rondo.rows.length,12);
 assert.deepEqual(modern.source.printedPages,[74,75]);
 assert.deepEqual(rondo.source.printedPages,[80,81]);
 assert.equal(sum(pick(modern,{basin:"BN303170080WM",accessories:["BABN001MA","BNACC208"]})),3553);
 const rows=pick(rondo,{basin:"BN312150075WM",accessories:["BABN001MA"]});
 assert.equal(sum(rows),3080);
 assert.ok(rows.every(x=>opts.thumbnail(x.image)&&x.image===x.sanyccesComposition.thumbnail));
 assert.throws(()=>pick(rondo,{basin:"BN303170080WM"}),/Choisissez le modèle/);
 assert.throws(()=>pick(modern,{basin:"BN303170080CMA"}),/Précisez le RAL/);
});

test("Trento accessories have exact HT rates and honest non-photo markers",()=>{
 assert.ok(opts.validateTable(model(trento),trento));
 assert.equal(trento.rows.length,14);
 assert.equal(trento.source.page,72);
 const rows=pick(trento,{basin:"BN125170080WG",accessories:["BNACC202","SGBN001"]});
 assert.deepEqual(rows.map(x=>[x.reference,x.price]),[["BN125170080WG",1760],["BNACC202",387],["SGBN001",191]]);
 assert.equal(sum(rows),2338);
 assert.ok(rows.slice(1).every(x=>x.imageFinishMatch==="model-only"&&/pas de photo/.test(x.imageSource)));
});

test("Cube only includes six verified sizes and scope-limits the acrylic panel",()=>{
 assert.ok(opts.validateTable(model(cube),cube));
 assert.equal(cube.rows.filter(x=>x.group==="baignoire").length,36);
 assert.ok(cube.rows.every(x=>!x.reference.startsWith("BN12116070")&&!x.reference.startsWith("BN12117075")));
 assert.throws(()=>pick(cube,{basin:"BN12117070",accessories:["FAL121190120"]}),/dimension choisie/);
 const rec=pick(cube,{basin:"BN121190120",accessories:["FAL121190120","SGBN001"]});
 assert.equal(sum(rec),2546);
 assert.match(rec[0].designation,/Sans hydromassage · bonde non incluse/);
 assert.equal(rec[2].sanyccesVariant.priceSource.page,92);
});

test("Serena and Cube keep SH separate from exact hydromassage references",()=>{
 assert.ok(opts.validateTable(model(serena),serena));
 assert.equal(serena.rows.filter(x=>x.group==="baignoire").length,42);
 const rec=pick(serena,{basin:"BN11817075B",accessories:["SGBN001"]});
 assert.equal(sum(rec),1144);
 assert.match(rec[0].designation,/Confort/);
 assert.doesNotMatch(rec[0].designation,/bonde non incluse/);
 assert.match(pick(serena,{basin:"BN11817075"})[0].designation,/bonde non incluse/);
});
