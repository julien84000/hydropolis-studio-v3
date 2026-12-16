const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {catalogLink}=require('../public/nicolazzi-retailer-links');
const p={manufacturer:'Nicolazzi',base:'2525..01',reference:'2525NL01',finishCode:'NL'};
test('links to retailer page only after authenticated catalogue selection',()=>{
 assert.equal(catalogLink(p,true),'https://thebathroomsociety.com.au/products/nicolazzi-classic-provincial-z2525');
 assert.equal(catalogLink({...p,base:'2625..60'},true),'https://thebathroomsociety.com.au/products/nicolazzi-classic-provincial-z2625');
 assert.equal(catalogLink(p,false),'');
 assert.equal(catalogLink(p,undefined),'');
 assert.equal(catalogLink({...p,base:'2525..60'},true),'');
 assert.equal(catalogLink({...p,manufacturer:'Other'},true),'');
 assert.equal(catalogLink({...p,base:'__proto__'},true),'');
 assert.equal(catalogLink({...p,base:undefined},true),'');
 assert.equal(p.manufacturerUrl,undefined);
 assert.equal(p.image,undefined);
});
test('only the on-screen catalogue uses the retailer resolver',()=>{
 const app=fs.readFileSync(require.resolve('../public/app.js'),'utf8');
 assert.equal(app.split('HydroNicolazziRetailerLinks?.catalogLink').length,2);
 assert.match(app,/catalogLink\(p,!!cloud.token\)/);
 assert.match(app,/noopener noreferrer.*Photos du modèle/);
});
