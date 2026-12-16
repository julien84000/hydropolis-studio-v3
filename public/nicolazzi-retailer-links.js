/* Internal catalogue reference links, not image URLs or product/export data. */
(function(root,factory){
  if (typeof module === 'object' && module.exports) module.exports=factory();
  else root.HydroNicolazziRetailerLinks=factory();
})(globalThis,()=>{
  const models=Object.freeze({
  "2601..60": "nicolazzi-classic-provincial-z2601",
  "2505..": "nicolazzi-classic-provincial-z2505",
  "2600..60": "nicolazzi-classic-provincial-z2600",
  "2500..01": "nicolazzi-classic-provincial-z2500",
  "2632..": "nicolazzi-classic-provincial-z2632",
  "2609..60": "nicolazzi-classic-provincial-z2609",
  "2509..01": "nicolazzi-classic-provincial-z2509",
  "2608..60": "nicolazzi-classic-provincial-z2608",
  "2508..01": "nicolazzi-classic-provincial-z2508",
  "2625..60": "nicolazzi-classic-provincial-z2625",
  "2525..01": "nicolazzi-classic-provincial-z2525",
  "2501..01": "nicolazzi-classic-provincial-z2501",
  "1481IN..": "nicolazzi-agora-1481in",
  "1485IN..": "nicolazzi-agora-1485in",
  "1486IN..": "nicolazzi-agora-1486in",
  "1497IN..": "nicolazzi-agora-1497in",
  "5574..": "nicolazzi-classico-5574",
  "3306..44": "nicolazzi-modena-arena-z3306",
  "3430..": "nicolazzi-molise-z3430",
  "2605..": "nicolazzi-classic-provincial-z2605"
});
  const origin='https://thebathroomsociety.com.au/products/';
  function catalogLink(product,authenticated){
    if (authenticated!==true || product?.manufacturer!=='Nicolazzi') return '';
    const base=String(product.base??'').trim().toUpperCase();
    return Object.hasOwn(models,base) ? origin+models[base] : '';
  }
  return Object.freeze({catalogLink});
});
