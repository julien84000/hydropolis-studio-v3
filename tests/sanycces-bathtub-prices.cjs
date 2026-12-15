"use strict";
const assert=require("node:assert/strict");
const {models}=require("../public/sanycces-catalogue.json");
const cfg=require("../public/sanycces-configurator");
const tubs=models.filter(x=>x.family==="Baignoires");
const newlyPriced={"modern-bathtub":[3,38],"bathtub_rondo":[10,41],trento:[10,72],cube:[48,75],serena:[42,77]};
assert.equal(tubs.length,18);
assert.equal(tubs.flatMap(x=>x.variants||[]).length,208);
assert.deepEqual(tubs.filter(x=>!x.variants?.length).map(x=>x.id),["bali","rust"]);
for(const [id,[count,page]] of Object.entries(newlyPriced)){
 const {variants}=tubs.find(x=>x.id===id);
 assert.equal(variants.length,count);
 assert.equal(new Set(variants.map(x=>x.ref)).size,count);
 assert.ok(variants.every(x=>x.priceSource.pdf==="BATHTUBS_E_2026.pdf"&&x.priceSource.page===page&&x.taxBasis==="HT"&&cfg.quoteRecord(tubs,id,x.ref)?.price===x.price));
}
for(const [id,ref,price] of [["modern-bathtub","BN303170080WM",2860],["bathtub_rondo","BN312170080WG",3025],["trento","BN125150075WG",1595],["cube","BN121190120E",6861],["serena","BN11814070",307]]){
 assert.equal(cfg.quoteBundle(tubs,id,ref)[0].price,price);
 assert.equal(cfg.browseRows(cfg.indexModels(tubs),{q:ref,exact:"1"}).rows[0].price,price);
}
assert.equal(cfg.quoteBundle(tubs,"modern-bathtub","BN303170080CMA"),null);
assert.equal(cfg.quoteBundle(tubs,"modern-bathtub","BN303170080CMA",{shade:"RAL 9001"})[0].price,4505);
console.log("Baignoires Sanycces : 113 tarifs nouveaux, 208 exacts, 2 modèles sans tarif, options et ColorMateria vérifiées.");
