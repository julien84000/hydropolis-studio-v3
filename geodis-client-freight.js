'use strict';

const DEPARTMENTS=[
 '84','04-13-26-30-83','06-07-34-38-42-43','01-11-12-48-66-69-71','05-09-31-39-73-81-82',
 '03-15-18-21-25-32-46-47-58-63-65-70-74','10-19-23-24-33-36-40-52-64-87-88-89-90',
 '16-28-37-41-45-51-54-55-57-67-68-75-77-78-86-91-92-93-94-95','02-08-17-27-49-53-60-61-72-79-85',
 '14-35-44-50-59-62-76-80','22-56','29','2A-2B'
].map(x=>x.split('-'));
const UPPER=[4,9,14,19,29,39,49,59,69,79,89,99,199,299,499,1000];
const MAX_ROWS=50, MAX_PACKAGES=100;
const goodCents=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000000;
function getTerms(text){
 try{
   const t=JSON.parse(text||'null');
   if(t && t.rates.length===13 && t.rates.every(row=>Array.isArray(row)&&row.length===16&&row.every(n=>goodCents(n)&&n>0)) &&
      goodCents(t.residentialCents)&&goodCents(t.securityCents))return t;
 }catch{}
 return null;
}
function stop(message){return {ok:false,message};}
function calculate(input, terms){
 if(!terms)return stop('Barème Geodis non configuré.');
 const {type, packages, packedSafely, residentialEligible, palletSafe}=input||{};
 const department=String(input?.department||'').trim().toUpperCase().padStart(2,'0');
 const zone=DEPARTMENTS.findIndex(row=>row.includes(department));
 if(zone<0)return stop('Département non couvert par ce barème Geodis.');
 const residential=type==='particulier';
 if(!residential&&type!=='pro')return stop('Préciser si le destinataire est un particulier ou un professionnel.');
 if(packedSafely!==true)return stop('Confirmer que la marchandise est correctement emballée.');
 if(residential&&residentialEligible!==true)return stop('Confirmer que le contenu est éligible à la livraison résidentielle (hors vitrerie et autres exclusions).');
 if(!Array.isArray(packages)||!packages.length||packages.length>MAX_ROWS)return stop('Renseigner les unités d’expédition emballées.');
 let kg=0, cm3=0, pallets=0, count=0;
 for(const p of packages){
   const {kind, qty, weightKg, lengthCm, widthCm, heightCm}=p||{};
   if(!['colis','palette'].includes(kind)||!Number.isInteger(qty)||qty<1||
      ![weightKg,lengthCm,widthCm,heightCm].every(n=>typeof n==='number'&&Number.isFinite(n)&&n>0&&n<=10000))
     return stop('Indiquer la quantité, le poids brut unitaire et les trois dimensions hors tout pour chaque emballage.');
   count+=qty;
   if(count>MAX_PACKAGES)return stop('Trop d’unités dans cet envoi. Cotation manuelle requise.');
   if(Math.max(lengthCm,widthCm)>(residential?300:400)||heightCm>(residential?180:200))
     return stop('Les dimensions dépassent le barème Geodis.');
   if(residential&&Math.max(lengthCm,widthCm)+2*(Math.min(lengthCm,widthCm)+heightCm)>400)
     return stop('Le développé dépasse 4 m. Cotation manuelle requise.');
   if(kind==='palette'){
     pallets+=qty;
     if(palletSafe!==true)return stop('Confirmer que les palettes sont préhensibles au transpalette et sans débord.');
     if(residential&&!(Math.max(lengthCm,widthCm)===120&&[80,100].includes(Math.min(lengthCm,widthCm))))
       return stop('Les seules palettes admises pour un particulier sont 80 × 120 cm et 100 × 120 cm.');
   }
   kg+=qty*weightKg;
   cm3+=qty*lengthCm*widthCm*heightCm;
 }
 if(residential&&pallets&&(pallets!==1||count!==1))return stop('Un seul support palette par envoi résidentiel ; combinaison avec des colis à faire confirmer.');
 if(pallets>3||kg>(residential?(pallets?150:70):1000)||cm3>(residential?2e6:4e6))
   return stop('Envoi hors limites Geodis. Demander une cotation manuelle, sans scinder automatiquement.');
 const rawBillable=Math.max(kg,cm3*150/1e6);
 const weight=Math.ceil(rawBillable-1e-9);
 const billableKg=weight>=100?Math.ceil(weight/10)*10:weight;
 const bracket=UPPER.findIndex(upper=>billableKg<=upper);
 if(bracket<0)return stop('Poids taxable hors barème ; demander une cotation manuelle.');
 const base=terms.rates[zone][bracket];
 const baseCents=bracket<12?base:Math.round(base*billableKg/100);
 const amountCents=baseCents+(residential?terms.residentialCents:0)+terms.securityCents;
 return {ok:true,amountCents,billableKg,caveat:'Estimation HT hors carburant et suppléments éventuels (zone urbaine, saison, rendez-vous, etc.).'};
}
function install(app,{requireAuth,env=process.env}){
 const terms=getTerms(env.GEODIS_CUSTOMER_FREIGHT_2026);
 app.post('/api/geodis/customer-freight',(_req,res,next)=>{
   res.set({'Cache-Control':'private, no-store, max-age=0','Pragma':'no-cache','Surrogate-Control':'no-store','Vary':'Authorization'});
   next();
 },requireAuth,(req,res)=>{
   const result=calculate(req.body,terms);
   return res.status(!terms?503:!result.ok?422:200).json(result.ok?result:{error:result.message});
 });
}
module.exports={getTerms,calculate,install};
