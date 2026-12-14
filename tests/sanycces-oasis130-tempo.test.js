"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const opts=require("../public/sanycces-options.js");
const catalogue=require("../public/sanycces-catalogue.json").models;
const oasis=require("../public/sanycces-options/oasis-bath-130-options.json");
const tempo=require("../public/sanycces-options/tempo-bath-options.json");
const model=t=>catalogue.find(r=>r.id===t.modelId);
const pick=(table,config)=>opts.composition(model(table),table,config);
const sum=rows=>rows.reduce((z,x)=>z+x.price,0);

test("Oasis 130 uses its own exact 30 lines, including its Ø130 socles",()=>{
 assert.ok(opts.validateTable(model(oasis),oasis));
 assert.equal(oasis.rows.length,30);
 const rows=pick(oasis,{basin:"BN302D130WM",pedestal:"ZOBNB3000",accessories:["BA002BN302MA"]});
 assert.deepEqual(rows.map(x=>[x.reference,x.price]),[["BN302D130WM",4389],["ZOBNB3000",715],["BA002BN302MA",347]]);
 assert.equal(sum(rows),5451);
 assert.ok(rows.every(x=>x.image===x.sanyccesComposition.thumbnail&&opts.thumbnail(x.image)));
 assert.throws(()=>pick(oasis,{basin:"BN302D130WM",pedestal:"ZOBNA3000"}),/incompatible/);
 assert.throws(()=>pick(oasis,{basin:"BN302D130WM",accessories:["BA002BN302MA","BNACC208"]}),/une seule option/);
});

test("Oasis 130 bicolour persists two colours and cannot bill another socle",()=>{
 const basin="BN302D130CMB";
 const colors={[basin]:"RAL 9016"},secondaryColors={[basin]:"NCS S 0500-N"};
 assert.throws(()=>pick(oasis,{basin,colors}),/socle inclus/);
 assert.throws(()=>pick(oasis,{basin,colors,secondaryColors,pedestal:"ZOBNB3000"}),/inclut déjà/);
 const [row]=pick(oasis,{basin,colors,secondaryColors});
 assert.equal(row.price,6237);
 assert.match(row.designation,/Baignoire RAL 9016 · socle NCS S 0500-N/);
});

test("Tempo bath requires a CUBN kit, never a cheaper washbasin kit",()=>{
 assert.ok(opts.validateTable(model(tempo),tempo));
 assert.equal(tempo.rows.length,32);
 const basin="BN152170075WG";
 assert.throws(()=>pick(tempo,{basin}),/corde et sa fixation obligatoires/);
 assert.throws(()=>pick(tempo,{basin,pedestal:"CULA00701CR"}),/incompatible/);
 const rows=pick(tempo,{basin,pedestal:"CUBN15201CR",accessories:["BA002BN152MA"]});
 assert.equal(sum(rows),3306);
 assert.deepEqual(rows.map(x=>x.reference),[basin,"CUBN15201CR","BA002BN152MA"]);
 assert.ok(rows[1].sanyccesComposition.secondaryThumbnailSource.endsWith("/chrome.png"));
 assert.equal(tempo.rows.filter(x=>x.group==="support").length,21);
 const rm=tempo.rows.find(x=>x.reference==="CUBN15201RM");
 assert.match(rm.thumbnailNote,/n’est pas illustrée/);
 assert.equal(sum(pick(tempo,{basin,pedestal:rm.reference})),2959);
 assert.throws(()=>pick(tempo,{basin,pedestal:"CUBN15201CR",accessories:["BA002BN152MA","BABN001MA"]}),/une seule option/);
});

test("Tempo bicolour persists base and inner/top colours without treating the rope as a socle",()=>{
 const basin="BN152170075CMB",pedestal="CUBN15202NB", colors={[basin]:"RAL 9016"};
 assert.throws(()=>pick(tempo,{basin,pedestal,colors}),/dessus et de l’intérieur/);
 const rows=pick(tempo,{basin,pedestal,colors,secondaryColors:{[basin]:"RAL 7044"}});
 assert.match(rows[0].designation,/Fond RAL 9016 · dessus et intérieur RAL 7044/);
 assert.equal(sum(rows),4719);
 assert.equal(rows[1].reference,pedestal);
});
