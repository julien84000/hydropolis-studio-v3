/* Integration helper for merging on a branch with independent changes to app.js. */
'use strict';
const fs=require('node:fs');
const edit=(file,fn)=>{const a=fs.readFileSync(file,'utf8'),b=fn(a);if(a!==b)fs.writeFileSync(file,b)};
const replace=(s,a,b)=>{if(!s.includes(a)||s.indexOf(a)!==s.lastIndexOf(a))throw Error('Missing or ambiguous anchor: '+a.slice(0,100));return s.replace(a,b)};
edit('public/index.html',s=>{
 if(!s.includes('tda-visual-configurator.js'))s=replace(s,'<script src="vismara-2026-configurator.js?v=__APP_VERSION__"></script>','<script src="vismara-2026-configurator.js?v=__APP_VERSION__"></script>\n<script src="tda-visual-configurator.js?v=__APP_VERSION__"></script>');
 if(!s.includes('tda-visual-configurator.css'))s=replace(s,'</head>','<link rel="stylesheet" href="tda-visual-configurator.css?v=__APP_VERSION__">\n</head>');
 if(!s.includes('tdaCatalogLauncher'))s=replace(s,'<section id="vismaraCatalogLauncher"','<section id="tdaCatalogLauncher" class="galassia-launcher" hidden><div><span class="eyebrow">TDA · TARIF 2026</span><h3>Configurer une paroi TDA</h3><p>Implantation, ouverture et dimensions, puis les collections compatibles. Assemblages et références exactes du tarif TDA.</p></div><button type="button" class="btn primary tda-direct-open">Configurer TDA</button></section><section id="vismaraCatalogLauncher"');
 return s;
});
edit('public/app.js',s=>{
 if(!s.includes('const tdaLauncher='))s=replace(s,'   if(vismaraLauncher)vismaraLauncher.hidden=!vismaraActive;',String.raw`   if(vismaraLauncher)vismaraLauncher.hidden=!vismaraActive;
   const tdaLauncher=$("#tdaCatalogLauncher");
   if(tdaLauncher)tdaLauncher.hidden=!(fs.manufacturer==="TDA"||(!fs.manufacturer&&/^tda\b/i.test(String(q).trim())));`);
 if(!s.includes('window.HydroTdaVisual.open')){
  const start=s.indexOf('/* SOURCE public/tda-configurator.js */');
  const end=s.indexOf('/* SOURCE public/vismara-configurator.js',start);
  if(start<0||end<0)throw Error('Missing known TDA block');
  s=s.slice(0,start)+String.raw`/* SOURCE public/tda-visual-configurator.js */
(()=>{
 'use strict';
 function launch(p,roomId){
  if(!window.HydroTdaVisual?.open){alert('Configurateur TDA non chargé.');return;}
  return window.HydroTdaVisual.open(p,normalizedRoomId(roomId),(choices,selectedRoom)=>{
   if(!choices?.length||choices.some(x=>x.manufacturer!=='TDA'||!x.reference||!Number.isFinite(x.price)||x.price<=0))
    throw new Error('Un élément ne dispose pas d’une référence et d’un prix TDA exacts.');
   const records=choices.map(x=>{
    const record=createSelectedProductRecord(x,selectedRoom);
    if(!record)throw new Error('Impossible de préparer la ligne TDA.');
    const visuals=x.image?[x.image]:[];
    return Object.assign(record,x,{catalogPrice:x.price,catalogTotalPrice:x.price,pdfImage:x.image||'',images:visuals,pdfImages:visuals});
   });
   commitSelectedRecords(records,{showProject:true});
  }).catch(e=>{console.error('[TDA]',e);alert('TDA : '+(e.message||e));});
 }
 $("#tdaCatalogLauncher .tda-direct-open")?.addEventListener('click',()=>launch(null,$("#targetRoom")?.value||state.rooms[0]?.id||""));
 const previous=addCatalogProduct;
 addCatalogProduct=function(ref,roomId,key='',...args){
  const p=productFromCatalogSources(ref,key);
  if(/^TDA$/i.test(p?.manufacturer||''))return launch(p,roomId);
  return previous(ref,roomId,key,...args);
 };
})();

;
`+s.slice(end);
 }
 // Preserve official guided image and technical documentation instead of
 // replacing them with a generic collection lookup on initial addition.
 if(!s.includes('if(item.configuratorType!=="tda-2026-tariff" && '))s=s.replace(/^(    if\()(.+enqueueSelectedImageSearch\(item\);)$/m,'$1item.configuratorType!=="tda-2026-tariff" && $2');
 return s;
});
edit('tariff-server.js',s=>{
 if(!s.includes('const guided=req.query.guided')){
  s=replace(s,'const d=load(),fields={gamme:0,model:1,base:3,profile:5,glass:8,reference:2};',`const d=load(),fields={gamme:0,model:1,base:3,profile:5,glass:8,reference:2,range:11};
      const guided=req.query.guided==='1'&&['gamme','model','base','range'].every(k=>typeof req.query[k]==='string'&&req.query[k].length>0&&req.query[k].length<=120);`);
  s=replace(s,'const matches=rows.length<=200?', 'const matches=rows.length<=(guided?900:200)?');
 }
 return s;
});
