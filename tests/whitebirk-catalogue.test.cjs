const assert = require("node:assert/strict");
const { test } = require("node:test");
const rows = require("../public/catalog_whitebirk.json");
const { estimate, install, readCosts } = require("../whitebirk-purchase-server.js");

test("25 références exactes et tarif Hydropolis public, sans coût incorporé", () => {
  assert.equal(rows.length, 25);
  assert.equal(new Set(rows.map(r => r.reference)).size, 25);
  const by = new Map(rows.map(r => [r.reference, r]));
  assert.equal(by.get("WB-BELFAST").price, 506);
  assert.equal(by.get("WB-WADDINGTON-36").price, 1195);
  assert.equal(by.get("WB-LINEAR-PENDLETON").price, 1150);
  assert.equal(by.get("WB-BELFAST").whitebirkSalesTiers.professionnelHT, 380);
  assert.equal(rows.filter(r => r.image).length, 17);
  for (const r of rows) {
    assert.equal(r.price, r.whitebirkSalesTiers.publicHT);
    assert.equal(r.totalPrice, r.price);
    assert.equal(r.taxBasis, "HT");
    assert.equal(r.referenceType, "internal-model-key");
    assert.ok(!Object.keys(r).some(k => /purchase|cost/i.test(k)));
    if (r.image) assert.ok(r.image.endsWith(r.reference.slice(3).toLowerCase()+".webp"));
    if (r.technicalSheetUrl) assert.equal(new URL(r.technicalSheetUrl).hostname, "www.whitebirksink.co");
  }
});

test("l’achat est calculé par référence exacte et quantité ; aucune substitution", () => {
  const costs = readCosts('{"WB-BELFAST":20000,"WB-MELLOR":13343}');
  assert.deepEqual(estimate([{reference:"WB-BELFAST",quantity:2},{reference:"WB-MELLOR",quantity:3}], costs),
    {status:"estimated",netPurchase:800.29,currency:"EUR",taxBasis:"HT"});
  assert.deepEqual(estimate([{reference:"WB-LINEAR-BARLEY",quantity:1}], costs),
    {status:"missing",references:["WB-LINEAR-BARLEY"]});
  assert.equal(estimate([{reference:"WB-BELFAST",quantity:0.5}], costs).status,"invalid");
  assert.equal(readCosts('{"WB-BELFAST":12.3}'),null);
  assert.equal(readCosts('{"OTHER":1300}'),null);
});

test("la route exige authentification et rôle administrateur, sans cache", () => {
  const auth = () => {}, admin = () => {};
  let captured;
  install({post(...args) {captured=args;}}, {
    requireAuth:auth, requireAdmin:admin, env:{HYDRO_WHITEBIRK_COSTS_CENTS:'{"WB-BELFAST":20000}'}
  });
  const [route, a, b, handle] = captured;
  assert.equal(route,"/api/whitebirk/purchase-estimate");
  assert.equal(a,auth);
  assert.equal(b,admin);
  const reply={set(x){this.headers=x;return this;},status(x){this.code=x;return this;},json(x){this.body=x;return this;}};
  handle({body:{items:[{reference:"WB-BELFAST",quantity:1}]}},reply);
  assert.match(reply.headers["Cache-Control"],/private, no-store/);
  assert.equal(reply.body.netPurchase,200);
});

test("le parcours catalogue → projet conserve le prix public, le modèle et la page fabricant", () => {
  const fs = require("node:fs"), vm = require("node:vm");
  const source = fs.readFileSync(require.resolve("../public/app.js"),"utf8");
  const from = source.indexOf("function createSelectedProductRecord(");
  const to = source.indexOf("function commitSelectedRecords(",from);
  assert.ok(from > 0 && to > from);
  const create = vm.runInNewContext(source.slice(from,to)+"\ncreateSelectedProductRecord", {
    window:{},crypto:{randomUUID:()=> "test-item"},cachedManufacturerImage:()=>null,
    normalizedRoomId:x=>x,recorEmbeddedVisual:()=>null
  });
  const a = rows.find(r=>r.reference==="WB-BELFAST");
  const line = create(a,"cuisine");
  assert.equal(line.roomId,"cuisine");
  assert.equal(line.catalogPrice,506);
  assert.equal(line.reference,"WB-BELFAST");
  assert.equal(line.technicalSheetPage,7);
  assert.ok(line.image.endsWith("/belfast.webp"));
  assert.equal(line.purchasePrice,undefined);
});
