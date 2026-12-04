/* Vismaravetro official collection photographs: representative only, never claimed exact finish/model. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.HydroVismaraPhotos=api;
})(typeof window==='object'?window:null,function(){
 'use strict';
 const map=Object.freeze({
  'serie 7200':'https://www.vismaravetro.it/App_Assets/Moduli/0942/2402/md-vismaravetro-box-doccia-serie7200-09.jpg',
  'frame':'https://www.vismaravetro.it/App_Assets/Moduli/0971/2357/md-vismaravetro-box-doccia-frame-02.jpg',
  'smack mk':'/vismara-2027-media/smack-mk.webp',
  'serie f.line':'/vismara-2027-media/serie-f-line.webp',
  'smack':'https://www.vismaravetro.it/App_Assets/Moduli/0994/2405/md-vismaravetro-box-doccia-smack-2.jpg',
  'supersintesi':'https://www.vismaravetro.it/App_Assets/Moduli/0634/1491/md-vismaravetro-box-doccia-supersintesi-1-4.jpg',
  'serie 8000':'https://www.vismaravetro.it/App_Assets/Moduli/0229/394/md-vismaravetro-box-doccia-serie80003.jpg',
  'sk-in':'https://www.vismaravetro.it/App_Assets/Moduli/0219/798/md-vismaravetro-box-doccia-sk-in5.jpg',
  'link':'https://www.vismaravetro.it/App_Assets/Moduli/0679/2056/md-vismaravetro-link-4.jpg',
  'gliss':'https://www.vismaravetro.it/App_Assets/Moduli/0232/400/md-vismaravetro-box-doccia-gliss3.jpg',
  'flare 2.0':'https://www.vismaravetro.it/App_Assets/Moduli/0211/1824/md-vismaravetro-box-doccia-flare204.jpg',
  'linea':'https://www.vismaravetro.it/App_Assets/Moduli/0223/379/md-vismaravetro-box-doccia-linea5.jpg',
  'replay':'https://www.vismaravetro.it/App_Assets/Moduli/0217/357/md-vismaravetro-box-doccia-replay3.jpg',
  'sintesi':'https://www.vismaravetro.it/App_Assets/Moduli/0215/794/md-vismaravetro-box-doccia-sintesi-tiquadro.jpg',
  'junior':'https://www.vismaravetro.it/App_Assets/Moduli/0225/1838/md-vismaravetro-box-doccia-junior-header-03.jpg',
  'serie f':'https://www.vismaravetro.it/App_Assets/Moduli/0578/1061/md-vismaravetro-box-doccia-serie-f3.jpg',
  'solutions pour baignoires':'https://www.vismaravetro.it/App_Assets/Moduli/0227/389/md-vismaravetro-box-doccia-vasche3.jpg'
 });
 function get(collection){return map[String(collection||'').trim().toLowerCase()]||'';}
 // Self-hosted thumbnails for the visual picker; retain the full manufacturer source for dossiers.
 function thumb(collection){
  const key=String(collection||'').trim().toLowerCase();
  return map[key]?'/vismara-2027-media/'+key.replace(/[^a-z0-9]+/g,'-')+'.webp':'';
 }
 // The atlas uses map order; rebuild with scripts/build-vismara-collection-atlas.py after edits.
 const atlasKeys=Object.keys(map);
 const atlas=Object.freeze({
  src:'/vismara-2027-media/collections.webp',columns:5,rows:Math.ceil(atlasKeys.length/5),
  index(collection){return atlasKeys.indexOf(String(collection||'').trim().toLowerCase())}
 });
 return {get,thumb,map,atlas};
});