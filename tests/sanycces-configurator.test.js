"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const catalogue = require("../public/sanycces-catalogue.json");
const { filter, safeLink, matchingVariants, quoteRecord } = require("../public/sanycces-configurator.js");
const { readSanyccesPurchaseTerms, computeSanyccesPurchase } = require("../sanycces-purchase-server.js");

test("unique manufacturer model IDs; source and document origins are restricted", () => {
  const { models } = catalogue;
  assert.ok(models.length > 200);
  assert.equal(new Set(models.map(r => r.id)).size, models.length);
  for (const r of models) {
    assert.ok(safeLink(r.source));
    if (r.image) assert.ok(safeLink(r.image, "drawings"));
    for (const d of r.documents) assert.ok(safeLink(d.href, "documents"));
    for (const v of r.variants || []) {
      assert.ok(v.ref && v.price > 0 && v.priceSource.pdf && v.priceSource.page > 0);
      assert.equal(v.taxBasis, "HT");
    }
  }
});

test("families and accent-insensitive search restrict actual rows", () => {
  const { models } = catalogue;
  assert.equal(filter(models, "WCM50149WM blanc", "WC et bidets")[0].id, "arc-compact-wall-hung-toilet");
  assert.deepEqual(filter(models, "wcm50149wm", "Vasques"), []);
  assert.ok(filter(models, "carrare", "Accessoires").some(r => r.id === "duna-marble-soap-tray"));
  assert.equal(models.find(r => r.id === "arc-compact-wall-hung-toilet").image, "");
});

test("URLs cannot switch domain or include userinfo", () => {
  assert.equal(safeLink("https://sanycces.es.example.net/p"), "");
  assert.equal(safeLink("https://mail@sanycces.es/p"), "");
  assert.equal(safeLink("javascript:alert(1)", "documents"), "");
  assert.ok(safeLink("https://drive.google.com/file/d/example/view", "documents"));
});

test("unknown commercial terms yield unknown results, not zero shipping", () => {
  const terms = readSanyccesPurchaseTerms({ SANYCCES_DISCOUNT_PERCENT: "25", SANYCCES_FRANCO_EUR: "300" });
  assert.deepEqual(computeSanyccesPurchase(400, terms), { net: 300, freight: null });
  assert.deepEqual(computeSanyccesPurchase(400, {...terms,thresholdBasis:"net"}), { net: 300, freight: 0 });
  assert.deepEqual(computeSanyccesPurchase(399.98, {...terms,thresholdBasis:"net"}), { net: 299.99, freight: null });
  assert.deepEqual(computeSanyccesPurchase(399.98, {...terms,thresholdBasis:"net",belowThresholdShipping:8}), { net: 299.99, freight: 8 });
});

test("configuration selects exact Sanycces variant rather than a synthetic reference", () => {
  const { models } = catalogue;
  const noa=models.find(r=>r.id==="noa_bathtub");
  const m=matchingVariants(noa.variants,["Ø 190 cm","Avec tablier","Elegance"]);
  assert.deepEqual(m.map(x=>[x.ref,x.price]),[["BN155D190EF",9233]]);
  assert.equal(matchingVariants(noa.variants,["Ø 170 cm"]).length,0);
  const a=models.find(r=>r.id==="arc-angolo_bathtub");
  assert.deepEqual(matchingVariants(a.variants,["Droite","Blanc brillant"]).map(x=>x.ref),["BN158160075DWG"]);
  assert.ok(a.officialConfigurator.includes("Arc-angolo"));
  assert.ok(filter(models,"","Robinetterie","","Inox").length>0);
});

test("quotes only verified HT variants with exact reference and unchanged unit price", () => {
  const { models } = catalogue;
  const r=quoteRecord(models,"noa_bathtub","BN155D190EF");
  assert.equal(r.reference,"BN155D190EF");
  assert.equal(r.price,9233);
  assert.equal(r.totalPrice,9233);
  assert.equal(r.pricingUnit,"piece");
  assert.equal(r.quantity,1);
  assert.match(r.designation,/Ø 190 cm.*Avec tablier.*Elegance/);
  assert.equal(r.purchasePrice,undefined);
  assert.equal(r.purchaseDiscount,undefined);
  assert.equal(quoteRecord(models,"arc_bathtub_freestanding","BN155D190EF"),null);
  assert.equal(quoteRecord(models,"tempo-2","BN152170075WM"),null);
  assert.equal(quoteRecord(models,"arc-compact-wall-hung-toilet","WCM50149WG").price,374);
  assert.equal(quoteRecord(models,"arc-compact-wall-hung-toilet","WCM50149WG").image,"");
  const noHt=[{id:"s",family:"Baignoires",variants:[{ref:"f",currency:"EUR",price:10,taxBasis:"TTC",priceSource:{page:1}}]}];
  assert.equal(quoteRecord(noHt,"s","f"),null);
});


test("BASINS 2026: 72 variantes exactes HT et choix de dimensions et de côté",()=>{
 const {models}=catalogue;
 const variants=models.filter(m=>m.family==="Vasques").flatMap(m=>m.variants||[]);
 assert.equal(variants.length,72);
 assert.equal(new Set(variants.map(v=>v.ref)).size,72);
 for(const v of variants)assert.equal(v.priceSource.pdf,"BASINS_E_2026.pdf");
 for(const [model,ref,price] of [["duna-basin","LV301D43WM",435],["oasis-countertop-basin","LV302434313WM",462],["tempo-2","LV352D4090WG",1650],["mini","LV5280412111DWG",134],["cardiff-muro","LV30712046102SWM",682],["bol","LV311D4112WM",220],["cuadra-joy","LV3170404090DWMMA",1452],["vistabella","LV320D4590WM",990]]){
  const row=quoteRecord(models,model,ref);assert.equal(row.reference,ref);assert.equal(row.totalPrice,price);
 }
 assert.equal(quoteRecord(models,"tempo-2","LV352D4090WMRAL"),null);
});

test("standard list contains all models, paginates and resolves exact verified references",()=>{
 const cfg=require("../public/sanycces-configurator.js"),{models}=catalogue;
 const index=cfg.indexModels(models),first=cfg.browseRows(index),next=cfg.browseRows(index,{page:1});
 assert.equal(first.total,models.length);assert.equal(first.rows.length,32);assert.notEqual(first.rows[0].modelId,next.rows[0].modelId);
 const exact=cfg.browseRows(index,{q:"LV301D43WM",exact:"1"});
 assert.equal(exact.total,1);assert.equal(exact.rows[0].price,435);
 assert.equal(cfg.browseRows(index,{q:"LV301D43WM",exact:"1",finish:"Inconnue"}).total,0);
 assert.ok(cfg.browseRows(index,{q:"Duna"}).rows.some(x=>x.modelId==="duna-step"&&x.price===undefined));
});

test("Single Custom : prix séparés du standard, bonnes tranches et incompatibilités",()=>{
 const {singleCustomPrice:f}=require("../public/sanycces-configurator.js");
 const q={width:200,height:200,glass:"Transparent",profile:"CR Chromé"};
 assert.equal(f("single-central-swing-door",q).total,1693);
 assert.equal(f("double-swing-door-with-fixed-panels",q).total,1870);
 assert.equal(f("double-swing-door-with-fixed-panels",{...q,glass:"Fumé"}).total,2395);
 assert.equal(f("single-central-swing-door",{...q,width:200.1}).total,1785);
 assert.equal(f("double-swing-door-with-fixed-panels",{...q,height:200.1}),null);
 assert.equal(f("double-swing-door-with-fixed-panels",{...q,glass:"Decor"}),null);
 assert.equal(f("single-fixed-panel",{...q,width:130,glass:"Fumé",fixation:0}).total,1228);
 assert.equal(f("single-fixed-panel",{...q,width:130,glass:"Fumé",fixation:2}),null);
 assert.equal(f("single-fixed-panel",{...q,width:130,glass:"Flute",height:240,fixation:0}),null);
});

test("Tarif Single 2026 p. 33/35/37 : portes en niche et Combi",()=>{
 const {singleCustomPrice:f}=require("../public/sanycces-configurator.js");
 const q={width:90,height:200,glass:"Transparent",profile:"CR Chromé"};
 const swing="single-swing-door-shower-enclosure", double="single-double-swing-door", combi="single-combi-door-shower-enclosure";
 assert.equal(f(swing,q).total,750);
 assert.equal(f(swing,{...q,glass:"Ice Fume"}).total,1361);
 assert.equal(f(swing,{...q,width:90.01,glass:"Fumé",profile:"BM Noir mat"}).total,1159);
 assert.equal(f(swing,{...q,glass:"Flute"}),null);
 assert.equal(f(swing,{...q,height:200.1}),null);
 assert.equal(f(double,{...q,width:70,glass:"Coffee"}).total,955);
 assert.equal(f(double,{...q,width:80,profile:"BM Noir mat"}).total,871);
 assert.equal(f(combi,{...q,width:120}).total,999);
 assert.equal(f(combi,{...q,width:180,glass:"Ice Coffee",profile:"BG Doré brossé"}).total,2549);
 assert.equal(f(combi,{...q,width:180.1}),null);
});

test("Tarif Slim sur mesure p.71/79 et cotes standard pivot p.76",()=>{
 const {singleCustomPrice:f,optionDescription}=require("../public/sanycces-configurator.js");
 const q={width:100,height:200,glass:"Ice Fume",profile:"CR Chromé"};
 assert.equal(f("slim-pivot-door",q).total,2000);
 assert.equal(f("slim-sliding-door",{...q,glass:"Fumé"}).total,1429);
 assert.equal(f("slim-pivot-door",{...q,width:140.01}),null);
 assert.equal(f("slim-pivot-door",{...q,glass:"Miroir"}),null);
 assert.deepEqual(optionDescription({id:"slim-pivot-door"},"Version / dimension","MP151140 · transparent"),{
  title:"Largeur 138–140 cm · hauteur 200 cm",detail:"Verre transparent · cote A1 : 138–139 cm (voir plan)",icon:"ruler",code:"MP151140"
 });
});

test("Compositions des parois standard : retour compatible ou chiffrage bloqué",()=>{
 const {quoteBundle,validBundle}=require("../public/sanycces-configurator.js");
 const q=(id,ref,selection)=>quoteBundle(catalogue.models,id,ref,selection);
 const slim="slim-sliding-door";
 assert.equal(q(slim,"MP152092CR"),null);
 assert.equal(q(slim,"MP152092CR",{shower:{side:"MP150070LNB"}}),null);
 const side=q(slim,"MP152092CR",{shower:{side:"MP150070LCR"}});
 assert.deepEqual(side.map(x=>[x.reference,x.price]),[["MP152092CR",595],["MP150070LCR",303]]);
 assert.equal(validBundle(catalogue.models,side),true);
 assert.equal(validBundle(catalogue.models,[side[0],{...side[1],price:304}]),false);
 const style=q("style-pivot-door","MP101070NB",{shower:{side:"MP100070LNB",inline:"MP10230NB",options:["MPACC015"]}});
 assert.deepEqual(style.map(x=>[x.reference,x.price]),[["MP101070NB",611],["MP10230NB",289],["MP100070LNB",328],["MPACC015",117]]);
 assert.equal(validBundle(catalogue.models,style),true);
 assert.equal(q("single-fixed-panel","MP905070CR",{shower:{wing:"MP90530PCR"}})[1].price,221);
});

test("Sur mesure : options et montage vérifiés, sans transposer les cotes",()=>{
 const {customAssembly:f}=require("../public/sanycces-configurator.js");
 const q={width:200,height:200,glass:"Transparent",profile:"CR Chromé"};
 const double="double-swing-door-with-fixed-panels", swing="single-swing-door-shower-enclosure";
 assert.equal(f(double,{...q,extras:{drilling:"GLASSHOLE"}}).total,1982);
 assert.equal(f(double,{...q,width:250,height:210}),null);
 assert.equal(f(double,{...q,glass:"Decor"}),null);
 assert.match(f(double,{...q,width:200.1}).main.fixingLabel,/100 cm/);
 assert.equal(f("single-shower-enclosure-for-bathtubs",{...q,width:85,height:140,glass:"Decor"}).total,724);
 assert.deepEqual(f("single-combi-to-wall",{...q,width:120,side:"custom-MP920L",sideWidth:80}).addOn.parts,{base:509,glass:0,profile:111,fixing:0});
 assert.equal(f(swing,{...q,width:90,side:"custom-MP920L-low",sideWidth:80,sideHeight:120}).addOn.total,657);
 assert.equal(f(swing,{...q,width:90,side:"custom-MP920L-low",sideWidth:80,sideHeight:120,extras:{opening:"MPACC039"}}),null);
 assert.equal(f("single-fixed-panel",{...q,width:130,side:"custom-MP905P",sideWidth:35,fixation:3}),null);
 const c=f("slim-pivot-door",{...q,width:99,side:"custom-MP150L",sideWidth:80,glass:"Ice Fume"});
 assert.equal(c.total,3129);
});
