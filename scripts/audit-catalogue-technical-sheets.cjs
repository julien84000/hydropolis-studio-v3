'use strict';
// Local read-only baseline; excludes runtime-only catalogues and expensive online resolution.
// "candidate" is metadata only, never a statement of PDF validity or manufacturer coverage.
const fs=require('node:fs/promises'),path=require('node:path'),zlib=require('node:zlib');
const dir=path.join(__dirname,'..','public');
const manifest=require('../public/catalog_manifest.json');
const catalano=require('../public/catalano-drawings');
const amphora=require('../public/amphora-technical-documents');
const dornbracht=require('../public/dornbracht-technical-documents');
const alpi=require('../public/alpi-technical-documents.json');
const plansAlpi=require('../public/alpi-catalogue-drawings.json');
const read=async file=>{
 let data=await fs.readFile(path.join(dir,file));
 if(file.endsWith('.gz'))data=zlib.gunzipSync(data);
 return JSON.parse(data);
};
const rank={introuvable_dans_index:0,plan_ou_notice_seulement:1,fiche_candidate:2,fiche_index_verifie:3};
const isSheet=p=>p?.technicalSheetUrl&&(p.technicalSheetType==='pdf'||/\.pdf(?:[?#]|$)/i.test(p.technicalSheetUrl));
function entry(p){
 const maker=p.manufacturer, ref=p.reference;
 if(maker==='Catalano'){
  const d=catalano.lookup(p);
  const sheet=catalano.lookupTechnicalSheet(p);
  if(sheet)return ['fiche_index_verifie',sheet];
  if(d)return ['plan_ou_notice_seulement',d.source];
 }
 if(maker==='Dornbracht'){
  const d=dornbracht.get(p);
  if(d?.technicalSheet?.url)return ['fiche_index_verifie',d.technicalSheet.url];
  if(d?.drawing?.url||d?.installationGuide?.url)return ['plan_ou_notice_seulement',d?.drawing?.url||d?.installationGuide?.url];
 }
 if(isSheet(p))return ['fiche_candidate',p.technicalSheetUrl];
 if(maker==='Amphora'){
  const d=amphora.lookup(ref);if(d.drawing||d.installationGuide)return ['plan_ou_notice_seulement',d.drawing?.url||d.installationGuide?.url];
 }
 if(maker==='Alpi'){
  const a=alpi.references[ref],d=plansAlpi.references?.[ref];
  if(a?.technicalSheet?.url)return ['fiche_index_verifie',a.technicalSheet.url];
  if(a?.drawing?.url||d)return ['plan_ou_notice_seulement',a?.drawing?.url||'Plan recadré du catalogue Alpi'];
 }
 if(p.drawingUrl||p.installationGuideUrl)return ['plan_ou_notice_seulement',p.drawingUrl||p.installationGuideUrl];
 return ['introuvable_dans_index',''];
}
const csv=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
(async()=>{
 await catalano.load(async url=>({ok:true,json:()=>read(path.basename(url))}));
 const entries=new Map();
 for(const x of manifest.chunks){
  if(!/^[a-z0-9_.-]+$/i.test(x.file))throw Error('Nom de catalogue invalide');
  for(const p of await read(x.file)){
   const manufacturer=String(p.manufacturer||'').trim(),reference=String(p.reference||'').trim();
   if(!manufacturer||!reference)continue;
   const key=manufacturer+'\t'+reference,[status,source]=entry(p);
   if(entries.has(key)&&rank[entries.get(key).status]>=rank[status])continue;
   entries.set(key,{manufacturer,reference,collection:p.collection||'',status,source});
  }
 }
 const sorted=[...entries.values()].sort((a,b)=>a.manufacturer.localeCompare(b.manufacturer)||a.reference.localeCompare(b.reference));
 const stats={};
 for(const e of sorted){
   const b=stats[e.manufacturer]??={references:0,fiche_index_verifie:0,fiche_candidate:0,plan_ou_notice_seulement:0,introuvable_dans_index:0};
   b.references++;b[e.status]++;
 }
 if(process.argv[2])await fs.writeFile(process.argv[2],['Marque;Référence;Collection;Statut;Source',...sorted.map(e=>Object.values(e).map(csv).join(';'))].join('\n')+'\n');
 console.log(JSON.stringify({referenceCount:sorted.length,brands:stats},null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
