const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const Cielo = require('../public/cielo-configurator');
const pub = path.resolve(__dirname, '../public');
const read = f => JSON.parse(fs.readFileSync(path.join(pub, f)));
const book = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(pub, 'cielo-public-prices.json.gz'))));
const data = read('cielo-evidence-seed.json');
const cards = read('cielo-cards-by-type.json');
const refs = read('cielo-model-codes-extra.json');
const photos = read('cielo-pdf-model-photos.json');
const compile = b => Cielo.joinPrices(Cielo.visualSeed(data, cards, refs), b, photos).rows;
const rows = compile(book);
const byId = new Map(rows.map(p => [p.id, p]));
const index = Cielo.pricingIndex(book);
const normalize = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const options = {onAdd() {}, priceBasis: 'HT', verifiedAddRefs: true};
const skus = new Set();
const pairs = [
  ["265","I Catini","CALAT45","CALAT45N"],
  ["281","I Catini","CALAT45","CALAT45N"],
  ["264","I Catini","CALAO55",""],
  ["282","I Catini","CALAO55",""],
  ["266","I Catini","CALAO65","CALAO65N"],
  ["283","I Catini","CALAO65","CALAO65N"],
  ["324","Le Bacinelle","BATO30",""],
  ["82","Shui","SHBA40",""],
  ["214","Shui","SHBA40","SHBA40N"],
  ["83","Shui","SHBA45",""],
  ["215","Shui","SHBA45","SHBA45N"],
  ["81","Shui","SHBA",""],
  ["216","Shui","SHBA","SHBAN"],
  ["232","Le Bacinelle","BAECO","BAECON"],
  ["132","Le Bacinelle","BAECO","BAECON"],
  ["233","Le Bacinelle","BAECO58","BAECO58N"],
  ["224","Le Bacinelle","BAECO58","BAECO58N"],
  ["234","Le Bacinelle","BAERA","BAERAN"],
  ["133","Le Bacinelle","BAERA","BAERAN"],
  ["235","Le Bacinelle","BAERA40","BAERA40N"],
  ["225","Le Bacinelle","BAERA40","BAERA40N"],
  ["236","Le Bacinelle","HALAT45","HALAT45N"],
  ["301","Theo","THLAT","THLATN"],
  ["321","Mare","MRLAT",""],
  ["268","Mare","MRLAT",""],
  ["302","Theo","THLAO","THLAON"],
  ["322","Mare","MRLAO",""],
  ["269","Mare","MRLAO",""],
  ["136","Le Bacinelle","BATA","BATAN"],
  ["270","Mare","MRLAR",""],
  ["8","Le Giare","LGLA60",""],
  ["42","Enjoy","EJLASIT",""],
  ["44","Enjoy","EJLASIQ",""],
  ["45","Enjoy","EJLASPT",""],
  ["46","Enjoy","EJLASPO",""],
  ["318","Arcadia","SPALX",""],
  ["180","Arcadia","SPSB",""],
  ["181","Arcadia","SPSTB",""],
  ["154","Arcadia","POSPL",""],
  ["178","Arcadia","SPEOML",""]
];
for (const [id, collection, ref, black] of pairs) {
  const product = byId.get(id);
  assert.ok(product?.image, id + ' native photograph');
  const expected = [ref, black].filter(Boolean).flatMap(code => index.get(code + '|' + normalize(collection)) || []);
  assert.ok(expected.length, id);
  assert.deepEqual(product.tariffs, expected, id);
  assert.ok(product.docs.includes('https://img.ceramicacielo.it/prodotti-pdf/' + ref + '.pdf'), id);
  for (const row of product.tariffs) {
    const quote = Cielo.quoteSelection(product, row, options);
    assert.ok(quote, id + ' ' + row.reference + ' ' + row.finishCode);
    assert.equal(quote.price, row.publicPriceCents / 100);
    assert.equal(quote.collection, collection);
    assert.equal(quote.imageFinishMatch, 'model-only');
    skus.add(quote.reference);
  }
  assert.equal(Cielo.quoteSelection(product, {...product.tariffs[0]}, options), null, 'no fabricated quotes');
}
assert.equal(skus.size, 603);
assert.equal(pairs.length, 40);
const lookup = (id, code, finish) => byId.get(id).tariffs.find(r => r.reference === code && r.finishCode === finish);
assert.equal(lookup('265', 'CALAT45', 'SM').publicPriceCents, 83200);
assert.equal(lookup('281', 'CALAT45', 'SM').publicPriceCents, 83200, 'cross-listed Catino keeps the same tariff');
assert.equal(lookup('180', 'SPSB', 'SM').publicPriceCents, 195500, 'Arcadia exact mirror');
assert.equal(lookup('82', 'SHBA40N', null), undefined, 'consumer card does not list gloss black');
assert.equal(lookup('214', 'SHBA40N', null).publicPriceCents, 53200, 'manufacturer card includes gloss black');
for (const id of ['402','403','175','415','416','262','263','426','427']) {
  assert.equal(byId.get(id).tariffs.length, 0, id + ' unsupported assembly retains no inferred price');
}
assert.equal(compile({...book, edition: 'nouvelle édition'}).find(p => p.id === '265').tariffs.length, 0);
console.log('Cielo : 40 fiches natives, 603 références finition et devis HT exacts.');
