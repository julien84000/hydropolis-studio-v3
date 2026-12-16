/* Internal use: run with an existing admin session token on an approved workstation. */
'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const {normalizeRef,validateManifest,verifiedPdf,BASE}=require('../lefroy-euro-specs-server');
async function run(){
 const [, , originArg,manifestName]=process.argv;
 const token=process.env.HYDROPOLIS_ADMIN_SESSION;
 if(!originArg||!manifestName||!token)throw Error('Usage: HYDROPOLIS_ADMIN_SESSION=<session admin> node scripts/import-lefroy-euro-specs.cjs <origine Studio> <inventaire privé.json>');
 const origin=new URL(originArg);
 if(origin.username||origin.password||origin.search||origin.hash||origin.pathname!=='/'||
    !(origin.protocol==='https:'&&origin.hostname==='hydropolis-studio-v3.onrender.com'||origin.protocol==='http:'&&['127.0.0.1','localhost'].includes(origin.hostname)))throw Error('Origine Studio non autorisée.');
 const name=await fs.realpath(manifestName),dir=path.dirname(name);
 const source=JSON.parse(await fs.readFile(name,'utf8'));
 const manifest=validateManifest({expectedRevision:null,references:source.references,orderReferences:source.orderReferences});
 if(!manifest||!source.files||typeof source.files!=='object'||Array.isArray(source.files))throw Error('Inventaire non conforme.');
 const relative=new Map();
 for(const sha of manifest.hashes){
  const filename=source.files[sha];
  if(typeof filename!=='string'||path.isAbsolute(filename))throw Error('Chemin de PDF invalide.');
  const resolved=await fs.realpath(path.join(dir,filename)),within=path.relative(dir,resolved);
  if(!within||within==='..'||within.startsWith('..'+path.sep)||path.isAbsolute(within))throw Error('PDF hors du dossier d’import.');
  const bytes=await fs.readFile(resolved);
  if(!verifiedPdf(bytes,sha))throw Error('PDF invalide ou différent de son empreinte : '+sha.slice(0,12));
  relative.set(sha,resolved);
 }
 const request=async(endpoint,options={})=>{
  const response=await fetch(new URL(BASE+endpoint,origin),{...options,headers:{Authorization:'Bearer '+token,...options.headers},
   credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error('Opération non confirmée (HTTP '+response.status+'). L’inventaire précédent reste actif si l’activation n’a pas réussi.');
  return await response.json();
 };
 const canonical=o=>JSON.stringify(Object.fromEntries(Object.entries(o||{}).sort(([a],[b])=>a.localeCompare(b))));
 const matches=current=>canonical(current.references)===canonical(manifest.references)&&canonical(current.orderReferences)===canonical(manifest.orderReferences);
 const current=await request('/manifest');
 if(matches(current)){
  console.log('Inventaire déjà actif : '+Object.keys(manifest.references).length+' références.');return;
 }
 for(const [sha,filename] of relative){
  const bytes=await fs.readFile(filename);
  if(!verifiedPdf(bytes,sha))throw Error('Un PDF a changé pendant l’import.');
  await request('/staging/'+sha,{method:'PUT',headers:{'Content-Type':'application/pdf'},body:bytes});
 }
 const result=await request('/manifest',{method:'PUT',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({expectedRevision:current.revision,references:manifest.references,orderReferences:manifest.orderReferences})});
 const active=await request('/manifest');
 if(!/^[a-f0-9]{64}$/.test(result.revision||'')||active.revision!==result.revision||!matches(active))throw Error('Activation non confirmée.');
 console.log('Fiches Europe activées : '+result.references+' références et '+result.pdfs+' PDF.');
}
if(require.main===module)run().catch(e=>{console.error(e.message);process.exitCode=1;});
