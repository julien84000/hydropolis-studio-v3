"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const catalogue = require("../public/sanycces-catalogue.json");
const { filter, safeLink, matchingVariants } = require("../public/sanycces-configurator.js");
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
      assert.equal(v.taxBasis, "unconfirmed");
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
