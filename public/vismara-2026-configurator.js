/* Vismaravetro, tariff and installation diagrams, France 2027 rev. 1.1.
   Keep the loader's public API name for the existing catalogue integration. */
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.HydroVismara2026=api;
})(typeof window==='object'?window:null,function(root){
 'use strict';
 let tariffPromise=null;
 const version=root?new URL(root.document.currentScript?.src||root.location.href).search:'';
 const illustrationPromises=new Map();
 function loadIllustration(path){
  if(!path)return Promise.resolve('');
  if(!illustrationPromises.has(path)){
   const controller=new AbortController();
   const timer=setTimeout(()=>controller.abort(),12000);
   let url='';
   const promise=fetch(path+version,{credentials:'same-origin',signal:controller.signal})
    .then(r=>{if(!r.ok)throw Error('Visuels indisponibles');return r.blob()})
    .then(blob=>{
     url=root.URL.createObjectURL(blob);
     const img=new root.Image();img.src=url;
     return img.decode().then(()=>{
      if(img.naturalWidth<=0||img.naturalHeight<=0)throw Error('Visuels illisibles');
      return url;
     });
    })
    .catch(()=>{if(url)root.URL.revokeObjectURL(url);illustrationPromises.delete(path);return ''})
    .finally(()=>clearTimeout(timer));
   illustrationPromises.set(path,promise);
  }
  return illustrationPromises.get(path);
 }
 // The same-origin image is decoded directly (no fetch-to-blob dependency).
 function loadArtwork(path){
  if(!illustrationPromises.has(path)){
   const promise=new Promise(resolve=>{
    const img=new root.Image();
    const src=path+version;
    const finish=ok=>{clearTimeout(timer);img.onload=img.onerror=null;resolve(ok?src:'')};
    const timer=setTimeout(()=>finish(false),12000);
    img.onload=()=>finish(img.naturalWidth>0);img.onerror=()=>finish(false);img.src=src;
   }).then(src=>{if(!src)illustrationPromises.delete(path);return src});
   illustrationPromises.set(path,promise);
  }
  return illustrationPromises.get(path);
 }
 const uniq=a=>[...new Set(a)];
 const euros=n=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(n);
 const norm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 const displayNames={'serie f':'Serie F','serie f.line':'Serie F.line','smack mk':'Smack MK','sk-in':'Sk-in','flare 2.0':'Flare 2.0','serie 8000':'Serie 8000','serie 7200':'Serie 7200'};
 const title=x=>displayNames[x]||x.charAt(0).toUpperCase()+x.slice(1);
 const cent=x=>Math.round(x*100);
 const key=x=>JSON.stringify([x.type,x.range,x.dimensions||'']);
 const matches=(p,k,f,g)=>p.matrix.filter(x=>key(x)===k&&x.profiles.includes(f)&&x.glasses.includes(g));
 const priceKey=x=>JSON.stringify([x.price,x.note||'']);
 // Order options read against the FR 2027 tariff, not inferred from the collection name.
 const fHandleModels=['HL','HLF','HN','HNF','H2'];
 const sintesiSquare=['SN','SM','SA','TRS'],sintesiRound=['ST','SH','SX','SD','SL'];
 const towelModels='PKF PKS XF XG FF FG DF DG SK CK SJ SB S2 LF LG SF SG RF RG CF CG FB SI LV HV'.split(' ');
 // Page 322 has superseded values overprinted. These are the last-drawn 2027 rows.
 const towelRates={
  PST:[['21',[267,275,294]],['09 15 31 61',[294,306,321]],['32 38 39 84',[306,319,334]],['23',[508,536,566]]],
  PSR:[['21',[169,179,196]],['09 15 31 61',[173,183,201]],['32 38 39 73 84',[183,201,209]],['23 33 52 53 54',[196,213,220]]]
 };
 function towelRate(code,width,finish){
  const column=width===50?0:[60,80].includes(width)?1:[100,120].includes(width)?2:-1;
  return towelRates[code]?.find(([codes])=>codes.split(' ').includes(finish))?.[1][column]??null;
 }
 const as10Models='DN D3 D4 DQ DF DA DG SK CK SJ S2 CN C3 C4 CQ CF CA CG'.split(' ');
 const mopaModels=['SK','SB','PKT','PKF'];
 const roundPrices={SK:339,SB:564};
 const handleLabels={P3Q:'Carrée · 32 mm',P3T:'Ronde · Ø 34 mm',P0T:'Perçage du verre · Ø 50 mm',M11F:'Arc · 334 mm',P2C:'Verre transparent',P2S:'Verre satiné',M3L:'Poignée M3L'};
 function handleOffers(model,profile){
  const entries=fHandleModels.includes(model)?[['P3Q',0,true],['P3T',0],['P0T',0],['M11F',36]]:
   sintesiSquare.includes(model)||sintesiRound.includes(model)?[
    [sintesiSquare.includes(model)?'P3Q':'P3T',0,true],[sintesiSquare.includes(model)?'P3T':'P3Q',null],['P2C',null],['P2S',null],['M3L',40]
   ]:model==='HV'?[['',0,true],['P0T',83]]:[];
  return entries.filter(([code])=>code!=='M11F'||profile!=='23');
 }
 const optionAmount=p=>(p.orderOptions||[]).reduce((s,o)=>s+cent(o.amount||0),0);
 const optionPending=p=>(p?.orderOptions||[]).some(o=>o.amount===null||o.review);
 const totals=parts=>parts.reduce((s,p)=>s+cent(p.price)+cent(p.radiante?.price||0)+cent(p.rigidity?.amount||0)+cent(p.specialFixedWidth||0)+optionAmount(p),0)/100;
 // Vismaravetro Tarif 2027 FR, printed pp. 326–327 (PDF pp. 328–329).
 const rigidSystems={
  bracketP:['Étrier P',0,328],bracketQ:['Étrier Q',1,328],bracketG:['Étrier G',1,328],bracketZ:['Étrier Z',2,328],
  barK:['Barre K',3,329],barK100:['Barre K100',3,132],barKT:['Barres K + T',4,329],barR:['Barre R',5,329],barRJ:['Barre R + J',6,329],
  barP:['Barre P',7,329],barPJ:['Barre P + J',8,329],barZ:['Barre Z',9,329],barPKR:['Barre PKR',null,329]
 };
 const rigidByCollection={
  link:['bracketZ','barZ'],supersintesi:['bracketP','barP','barPJ'],
  'flare 2.0':['bracketQ','barR','barRJ'],sintesi:['bracketQ','barR','barRJ'],linea:['bracketQ','barR','barRJ'],
  junior:['bracketG'],'sk-in':['barK','barKT'],frame:['barPKR']
 };
 function rigidityOffer(model,type,collection){
  // F2 note (1) is attached to all custom bands but not to the standard table.
  const included=model==='F2'&&type==='Sur mesure'?'bracketQ':model==='SK'?'barK100':mopaModels.includes(model)&&model.startsWith('PK')?'barPKR':'';
  return {included,options:(model==='SK'?[]:model==='F2'?['bracketQ','barR']:(rigidByCollection[collection]||[])).filter(id=>id!==included)};
 }

 function configurationDocuments(data,codes,recipePage){
  const items=[], prices=new Set(data.pages.map(row=>Number(row.pdfPage)));
  const add=(page,label)=>{
   if(!Number.isSafeInteger(page)||page<1||prices.has(page)||items.some(d=>d.page===page))return;
   items.push({url:urlFor(data,page),preview:'/vismara-technical/'+page+'.jpg',page,label,scope:'configuration'});
  };
  add(Number(recipePage),'Plan d’implantation Vismara');
  for(const code of [...new Set(codes||[])]){
   const model=data.pages.find(m=>m.model===code);
   if(model&&model.modelPage!==model.pdfPage)add(Number(model.modelPage),'Cotes et sens · '+code);
  }
  return items;
 }
 const urlFor=(d,p)=>d.sourceUrl+(p?'#page='+p:'');
 const catalogCompatible=(p,recipe)=>p.matrix.filter(x=>!(recipe.codes.length>1&&(p.noStandardCombination||p.standardCompanion&&!recipe.codes.includes(p.standardCompanion))&&x.type==='Standard'));
 function load(){
  if(!tariffPromise){
   const controller=new AbortController();
   const timer=setTimeout(()=>controller.abort(),18000);
   tariffPromise=fetch('/vismara_tariff_2027.json'+version,{credentials:'same-origin',signal:controller.signal})
    .then(r=>{if(!r.ok)throw Error('Tarif 2027 inaccessible (HTTP '+r.status+')');return r.json()})
    .then(d=>{if(d.year!==2027||!d.typologies||!d.pages?.length||!d.recipes?.length)throw Error('Tarif Vismaravetro 2027 incomplet');return d})
    .catch(err=>{
     tariffPromise=null;
     if(controller.signal.aborted)throw Error('Le tarif Vismara met trop de temps à répondre.');
     throw err;
    }).finally(()=>clearTimeout(timer));
  }
  return tariffPromise;
 }
 const recipeTariffs=new Map();
 function loadRecipeTariff(recipe){
  if(!recipeTariffs.has(recipe.id)){
   const controller=new AbortController();
   const timer=setTimeout(()=>controller.abort(),18000);
   const params=new URLSearchParams(version);
   params.set('recipe',recipe.id);
   const p=fetch('/api/vismara-tariff?'+params,{credentials:'same-origin',signal:controller.signal})
    .then(r=>{
     if(r.status===409)throw Error('Une nouvelle version du configurateur est disponible. Actualise la page.');
     if(!r.ok)throw Error('Tarif Vismara inaccessible (HTTP '+r.status+')');
     return r.json();
    })
    .then(d=>{
     if(d.year!==2027||d.recipe!==recipe.id||(params.has('v')&&d.version!==params.get('v'))||
       !Array.isArray(d.pages)||!recipe.codes.every(code=>d.pages.some(page=>page.model===code))||
       !d.glassLabels||!d.profileLabels||!d.radiante?.models)throw Error('Grille de cet assemblage indisponible.');
     return d;
    })
    .catch(error=>{
     recipeTariffs.delete(recipe.id);
     if(controller.signal.aborted)throw Error('Le tarif de cet assemblage met trop de temps à répondre.');
     throw error;
    }).finally(()=>clearTimeout(timer));
   recipeTariffs.set(recipe.id,p);
  }
  return recipeTariffs.get(recipe.id);
 }
 function eligibleRecipes(data,type,col){
  return data.recipes.filter(r=>(!type||r.type===type)&&(!col||r.collection===col));
 }
 const sideLabels={DX:'Droite (DX)',SX:'Gauche (SX)',REV:'Réversible',SYM:'Sans sens droite/gauche'};
 const mmRange=(text,scale)=>{
  const m=String(text||'').trim().match(/^(\d+(?:,\d+)?)\s*[-÷]\s*(\d+(?:,\d+)?)(?:\s*(cm|mm))?$/i);
  if(!m)return null;
  const factor=m[3]==='mm'?1:m[3]==='cm'?10:scale;
  return m.slice(1,3).map(n=>Math.round(Number(n.replace(',','.'))*factor));
 };
 const inside=(n,band)=>n>=band[0]&&n<=band[1];
 function widthBands(rule,row,installation){
  if(rule?.width)return [rule.width];
  const [type,ref,dimension]=Array.isArray(row)?row:JSON.parse(row);
  const two=String(dimension||'').match(/^côté court (.+?) · côté long (.+)$/i);
  if(two)return [mmRange(two[1],10),mmRange(two[2],10)];
  const seriesF=/^(HLF?|HNF?|H2)\b/.test(ref);
  const plainRange=mmRange(ref,1);
  if(plainRange)return [plainRange];
  const range=ref.match(/^[A-Z][A-Z0-9]{0,3} (\d+)\s*(?:…|\.\.\.)\s*[A-Z][A-Z0-9]{0,3} (\d+)$/);
  if(range){
   const bands=range.slice(1).map(n=>Number(n)*(seriesF?1:10));
   if(type==='Sur mesure'&&/^S[KJ] 78 [.…]+ S[KJ] 97$/.test(ref))bands[0]=500;
   return [bands];
  }
  const printed=mmRange(dimension,10)||mmRange(ref.match(/(\d+(?:,\d+)?\s*÷\s*\d+(?:,\d+)?)$/)?.[1],10);
  if(printed)return [printed];
  if(ref==='VR')return [[600,900]];
  const nominal=ref.match(/^([A-Z][A-Z0-9]{0,3}) (\d+)$/);
  const extension=String(dimension||'').trim().match(/^(Niche )?\+?(\d+) mm$/i);
  if(nominal&&extension&&((extension[1]&&installation==='niche')||(!extension[1]&&type==='Standard'&&/^Z/.test(nominal[1]))||ref==='TRS 90')){
   const min=Number(nominal[2])*10;return [[min,min+Number(extension[2])]];
  }
  return [];
 }
 // The tariff band is a pricing key, never the order reference.
 function orderReference(model,row,{widthMm,side,profile,glass,handle,mopa=false}){
  if(!/^[A-Z][A-Z0-9]{0,3}$/.test(model)||!/^\d{2}$/.test(profile)||!/^\d{2}$/.test(glass))return '';
  const range=String(row?.range||'').trim();
  const nominal=range.match(/^([A-Z][A-Z0-9]{0,3}) (\d+)$/);
  const band=range.match(/^([A-Z][A-Z0-9]{0,3}) (\d+)\s*(?:…|\.\.\.)\s*([A-Z][A-Z0-9]{0,3}) (\d+)$/);
  let length;
  if(nominal?.[1]===model){
   // Standard stock and explicitly numbered special articles (including two-side kits).
   length=nominal[2];
  }else if(row?.type==='Sur mesure'&&band?.[1]===model&&band[3]===model){
   const divisor=/^(HLF?|HNF?|H2)$/.test(model)?1:10;
   const width=widthMm/divisor;
   // Do not guess a supplier article for a fractional nominal size.
   const minimum=/^S[KJ]$/.test(model)&&band[2]==='78'&&band[4]==='97'?50:Number(band[2]);
   if(!Number.isInteger(width)||width<minimum||width>Number(band[4]))return '';
   length=String(width);
  }else return '';
  if(!['DX','SX','REV','SYM'].includes(side))return '';
  if(handle&&!handleOffers(model,profile).some(([code])=>code===handle))return '';
  return [mopa&&mopaModels.includes(model)?model+'-M':model,length,profile,glass,...(['DX','SX'].includes(side)?[side]:[]),...(handle?[handle]:[])].join('.');
 }
 function widthSummary(bands){
  const valid=bands.filter(b=>Array.isArray(b)&&b.length===2&&Number.isFinite(b[0])&&Number.isFinite(b[1]));
  return valid.length?[Math.min(...valid.map(b=>b[0])),Math.max(...valid.map(b=>b[1]))]:null;
 }
 function searchWidthIndex(recipe,pages,rules){
  const active=recipe.codes.flatMap((code,i)=>openingByModel[code]&&openingByModel[code]!=='none'?[i]:[]);
  const candidates=active.length?active:recipe.codes.map((_,i)=>i);
  return candidates.map(i=>{
   const code=recipe.codes[i], page=pages.get(code);
   if(!page)return {i,bands:[],review:true};
   const rows=catalogCompatible(page,recipe);
   const widths=uniq(rows.filter(row=>!row.unpriced).map(key)).map(k=>widthBands(rules[code],k,recipe.type)[0]);
   const bands=[...new Map(widths.filter(b=>widthSummary([b])).map(b=>[b.join(':'),b])).values()];
   return {i,bands,review:!widths.length||widths.some(b=>!widthSummary([b])),...(code==='LM'?{special:[1200,1379]}:code==='LN'?{special:[500,649]}:code==='F2'?{special:[900,979]}:{})};
  });
 }
 // Lower limits absent from the French price tables, checked on model sheets:
 // vismaravetro.it/en/model/pivot-shower-enclosure-Link-K3-KC (K3 component);
 // corresponding KN/KB/K2/KZ model sheets, Linea LM/LN and Sintesi SM.
 const verifiedMinimumHeight={KN:1500,KB:1500,K2:1500,K3:1500,KZ:1500,LM:1500,LN:1500,SM:1500};
 function heightsFor(model,rule){
  if(!rule?.base||rule.disputed)return {min:null,max:null};
  const [low,high]=rule.base;
  return {min:rule.fixedOnly||rule.below===undefined?low:(verifiedMinimumHeight[model]??null),
   max:rule.fixedOnly?high:(rule.above?.at(-1)?.max??high)};
 }
 function formatHeights({min,max}){
  if(min!==null&&min===max)return 'Hauteur fixe : '+max+' mm.';
  return (min===null?'Minimum : à confirmer':'Minimum : '+min+' mm')+' · '+(max===null?'Maximum : à confirmer':'Maximum chiffrable : '+max+' mm')+'.';
 }
 function heightPrice(rule,{height,width,doorWidth,confirmation,base}){
  if(!rule?.base)return {ok:false,reason:'Hauteur à confirmer auprès de Vismaravetro.'};
  if(!Number.isFinite(height)||height<=0)return {ok:false,reason:'Saisir la hauteur finie en mm.'};
  if(rule.disputed&&inside(height,rule.disputed))return {ok:false,reason:'Cote de référence contradictoire (1 500 / 1 505 mm). Faire confirmer le prix par Vismaravetro.'};
  const [min,max]=rule.base;
  if(inside(height,rule.base))return {ok:true,pct:0,amount:0,price:base,pdfPage:rule.pdfPage};
  if(rule.fixedOnly)return {ok:false,reason:'Le fabricant ne propose pas de hauteur spéciale pour ce modèle.'};
  let band;
  if(height<min&&rule.below!==undefined)band={pct:rule.below};
  if(height>max)band=rule.above?.find(b=>height<=b.max);
  if(!band){
   const limit=rule.above?.at(-1)?.max;
   if(height>max&&limit)return {ok:false,reason:rule.aboveOnRequest?
    'Au-delà de '+limit+' mm, uniquement sur demande d’après le tarif Vismara.' :
    'Hauteur maximale du modèle au tarif : '+limit+' mm. Choisir une autre paroi.'};
   return {ok:false,reason:'Cette hauteur n’est pas prévue par le tarif pour ce modèle.'};
  }
  if(band.widthMax&&width>band.widthMax)return {ok:false,reason:'À cette hauteur, la largeur tarifée est limitée à '+band.widthMax+' mm.'};
  if(band.doorMax&&(!doorWidth||doorWidth>band.doorMax||doorWidth>width))return {
   ok:false,doorMax:band.doorMax,reason:'À cette hauteur, renseigner la largeur réelle de la porte (max. '+band.doorMax+' mm).'
  };
  if(band.confirm&&!confirmation)return {ok:false,confirm:band.confirm,reason:'Faire vérifier la cote au graphique fabricant p. 88 avant de chiffrer.'};
  const amount=Math.round(cent(base)*band.pct/100)/100;
  return {ok:true,pct:band.pct,amount,price:(cent(base)+cent(amount))/100,pdfPage:rule.pdfPage,
   special:true,doorMax:band.doorMax,confirm:band.confirm,technicalPdfPage:band.pdfPage};
 }
 // Options beyond the matrix are drawn only from checked lines of the 2027 tariff.
 function finishGeometry(rule,row,width){
  if(width>0&&((rule.minWidthMm&&width<rule.minWidthMm)||(rule.maxWidthMm&&width>rule.maxWidthMm)))return 'outside';
  if(!rule.minRefCm&&!rule.maxRefCm)return 'ok';
  const nominal=String(row.range||'').match(/^[A-Z][A-Z0-9]{0,3} (\d+)(?:\s*(?:…|\.\.\.)\s*[A-Z][A-Z0-9]{0,3} (\d+))?$/);
  if(!nominal)return 'manual';
  const lo=Number(nominal[1]),hi=Number(nominal[2]||nominal[1]);
  if((rule.minRefCm&&hi<rule.minRefCm)||(rule.maxRefCm&&lo>rule.maxRefCm))return 'outside';
  if((rule.minRefCm&&lo<rule.minRefCm)||(rule.maxRefCm&&hi>rule.maxRefCm))return 'manual';
  return 'ok';
 }
 function verifiedFinishRows(rows,rules,width){
  if(!rules)return rows;
  const profiles=rules.profiles||[],extras=rules.glasses||[];
  const restrictions=extras.filter(rule=>rule.kind==='restriction');
  const originals=rows.flatMap(row=>{
   if(!restrictions.length)return [row];
   const safe=[],manual=[];
   for(const g of row.glasses){
    const rules=restrictions.filter(r=>r.codes.includes(g));
    const checks=rules.map(r=>finishGeometry(r,row,width));
    if(checks.includes('outside'))continue;
    (checks.includes('manual')?manual:safe).push(g);
   }
   return [...(safe.length?[{...row,glasses:safe}]:[]),
    ...(manual.length?[{...row,glasses:manual,unpriced:true,price:null}]:[])];
  });
  const result=[...originals], hasCustom=originals.some(r=>r.type!=='Standard');
  const supplement=(r,rule,review)=>{
   const specified=Number.isFinite(rule.pct)||Number.isFinite(rule.amount);
   const disabled=review||!!rule.manual||!!rule.manualReview||!!rule.requiresSide||!specified||!Number.isFinite(r.price);
   const amount=disabled?0:rule.amount??Math.round(cent(r.price)*rule.pct/100)/100;
   return {disabled,amount,price:disabled?null:(cent(r.price)+cent(amount))/100};
  };
  for(const [kind,list] of [['profile',profiles],['glass',extras.filter(r=>r.kind!=='restriction')]]){
   const axis=kind==='profile'?'profiles':'glasses',other=kind==='profile'?'glasses':'profiles';
   for(const rule of list){
    const rowsForRule=kind==='glass'&&rule.kind==='glass'?[...originals,...result.filter(row=>row.finishSupplement?.kind==='profile')]:originals;
    for(const r of rowsForRule){
     if(r.type==='Standard'&&hasCustom&&rule.mode!=='standard')continue;
     const geometry=finishGeometry(rule,r,width);
     if(geometry==='outside')continue;
     // Keep a decoration with no explicit base visible but unpriced.
     if(rule.kind==='tpa'&&/TPA inclus/i.test(r.note||''))continue;
     const sources=rule.kind==='tpa'?r.glasses.filter(g=>!g.includes('TPA')&&!g.includes('D')&&g!=='05'&&!(rule.excluded||[]).includes(g)):
      r[axis].filter(value=>value===(rule.base||(rule.kind==='quote'&&r[axis].includes('44')?'44':'04'))&&!(rule.excluded||[]).includes(value));
     for(const base of sources){
      const calc=supplement(r,rule,!!r.finishSupplement||geometry==='manual'||(!rule.base&&rule.kind!=='tpa'));
      const codes=rule.kind==='tpa'?[base+'TPA']:(rule.codes||[]);
      for(const finishCode of codes){
       const code=['screenprint','personal','etched'].includes(rule.kind)?base+finishCode:finishCode;
       // A direct price on the same tariff range takes precedence.
       const options=r[other].filter(value=>!originals.some(d=>key(d)===key(r)&&d[axis].includes(code)&&d[other].includes(value)));
       if(!options.length)continue;
       result.push({...r,[axis]:[code],[other]:options,price:calc.price,unpriced:calc.disabled,
        note:[r.note,rule.condition].filter(Boolean).join(' · '),
        finishSupplement:{kind,code,base,percent:rule.pct,amount:calc.amount,pdfPage:rule.pdfPage,
         label:rule.kind==='tpa'?'Traitement TPA':rule.labels?.[finishCode]||rule.label}});
      }
     }
    }
   }
  }
  return result;
 }
 function choosePricing(p,range,profile,glass,selected){
  if(!p||!p.matrix.length)return {ok:false,manual:true};
  const rows=matches(p,range,profile,glass);
  const variants=[...new Map(rows.map(row=>[priceKey(row),row])).values()];
  if(variants.length&&variants.every(row=>row.unpriced))return {ok:false,manual:true};
  if(variants.length===1)return {ok:true,row:variants[0],price:variants[0].price};
  const chosen=variants.find(row=>!row.unpriced&&priceKey(row)===selected);
  return chosen?{ok:true,row:chosen,price:chosen.price,variants}:{ok:false,variants};
 }
 // Simplified plan views: slate = walls, blue = glass; gaps suggest access.
 const plans={
  niche:['M24 49V13H96V49','M24 49H56 M69 49H96'],
  walkin:['M22 14H100 M22 14V51','M22 50H74'],
  angle:['M27 51V14H94','M94 14V51H74 M61 51H27'],
  arrondi:['M27 51V13H93','M93 13V25Q93 51 59 51H27'],
  trois:['M24 13H96','M24 13V51H49 M65 51H96V13'],
  pentagone:['M25 51V13H96','M96 13V31L73 51H25'],
  muret:['M23 13V51 M23 51H58','M27 46H62'],
  baignoire1:['M20 13H101V52H20Z','M21 43H63','tub'],
  baignoire2:['M20 13H101V52H20Z','M20 14V43H69','tub'],
  special:['M23 50V13H94','M94 13V29L81 42H63V51H25','special']
 };
 // Plain-language families by model, checked against the technical descriptions in the tariff.
 const openingGroups={
  swing:'KN KB K2 KZ KM K3 KA XN XM XA FN F2 FA HL HLF HN HNF H2 LN LB L2 LZ LM L3 LA LT LTX SL SN SM SA TRS SH ST SD SX MN MB M2 MA GA G2 LV HV',
  slide:'DN D3 D4 DQ DA CK CN CL C3 C4 CQ CA ZN ZQ ZA ZD ZT B4 BN',
  fold:'RN RM RA GN GM NP SV',
  none:'PKT PKF PKB PKS KF KC KG KP XF XG XP FF FG DF DG DP SK SJ SB SZ SY S2 LF LG LP SF SG FP SP RF RG RV CF CG CP MK MF MG MP GF GP ZP ZF ZG FB SI',
  mixed:'VR PV'
 };
 const openingByModel=Object.fromEntries(Object.entries(openingGroups).flatMap(([kind,codes])=>codes.split(' ').map(code=>[code,kind])));
 const tallies={
  KB:[2,0],K2:[1,1],KZ:[1,1],KM:[1,2],K3:[2,1],F2:[1,1],H2:[1,1],D4:[2,2],C4:[2,2],
  LB:[2,0],L2:[1,1],LZ:[1,1],LM:[1,2],L3:[2,1],SM:[1,2],LT:[2,0],LTX:[2,0],SH:[2,0],ST:[2,0],
  MB:[2,0],M2:[1,1],G2:[1,1],GM:[1,1],B4:[1,1],BN:[1,1]
 };
 const arrangementHints={
  K2:'Réglage de largeur : 30 mm',KZ:'Réglage de largeur : 40 mm en niche',
  XN:'Sans cadre',XM:'Pour une niche de plus de 98 cm',SL:'Pour une niche de moins de 80 cm',
  SM:'Pour une niche de plus de 98 cm',RM:'Pour une niche de plus de 95 cm',
  HN:'Avec profilé vertical de fermeture',HNF:'Cadre fin avec profilé de fermeture',
  HLF:'Porte au cadre aluminium fin',PKT:'Verre feuilleté',PKF:'Verre trempé',
  SY:'Panneau d’appoint mobile',D3:'Ouverture centrale',C3:'Ouverture centrale',
  LV:'Panneau pivotant à 180°',SH:'Rayon 50 cm',ST:'Rayon 55 cm',
  SV:'Deux panneaux repliables',VR:'Coulissant et pivotant',PV:'Avec une partie fixe et une partie mobile',
  TRS:'Pour receveur pentagonal'
 };
 const installationHelp={
  niche:'Entre deux murs',walkin:'Accès ouvert à la douche',angle:'Douche dans le coin de la pièce',
  arrondi:'Receveur d’angle à bord courbe',trois:'Contre un mur, trois côtés vitrés',
  pentagone:'Receveur à cinq côtés, angle coupé',muret:'Un panneau fixé sur un muret',
  baignoire1:'Écran sur un seul côté de la baignoire',baignoire2:'Écrans sur deux côtés de la baignoire',
  special:'Sous-pente, découpe ou configuration hors standard'
 };
 const openingLabels={swing:'Battante / pivotante',slide:'Coulissante',fold:'Pliante',none:'Paroi fixe',mixed:'Ouverture mixte'};
 function openingKind(recipe){
  const kinds=uniq(recipe.codes.map(code=>openingByModel[code]).filter(k=>k&&k!=='none'));
  return kinds.length===1?kinds[0]:kinds.length>1?'mixed':recipe.codes.length?'none':'';
 }
 function assemblyTitle(option){
  if(!option.codes.length)return 'Installation sur devis';
  const kind=openingKind(option);
  if(option.type==='niche'&&option.codes.length===1&&option.codes[0]==='SM')return 'Porte battante centrale + 2 panneaux fixes';
  if(option.codes.length===1&&option.codes[0]==='C3')return 'Porte coulissante centrale + 2 panneaux fixes';
  if(option.codes.length===1&&option.codes[0]==='D3')return 'Ouverture coulissante centrale';
  if(kind==='mixed')return option.codes.includes('VR')?'Paroi coulissante et pivotante':'Paroi avec partie mobile';
  let doors=0,fixed=0;
  for(const code of option.codes){
   const k=openingByModel[code];
   if(tallies[code]){doors+=tallies[code][0];fixed+=tallies[code][1]}
   else if(k==='none'&&code!=='SY')fixed++;
   else if(k&&k!=='none')doors++;
  }
  const motion=kind==='swing'?'battante':kind==='slide'?'coulissante':'pliante';
  const screen=option.type.startsWith('baignoire');
  if(kind==='none')return option.codes.includes('SY')?'Paroi avec panneau mobile':(screen?'Pare-baignoire fixe':fixed>1?'Plusieurs panneaux fixes':'Paroi fixe sans porte');
  if(screen&&kind==='fold')return 'Pare-baignoire pliant'+(fixed?' et retour fixe':'');
  if(screen&&kind==='swing')return 'Pare-baignoire pivotant';
  return (doors>1?doors+' portes '+motion+'s':'Porte '+motion)+(fixed?' + '+(fixed===1?'panneau fixe':fixed+' panneaux fixes'):'');
 }
 function plan(doc,type){
  const [walls,glass,kind]=plans[type]||plans.special;
  const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 120 64');svg.setAttribute('aria-hidden','true');
  function path(d,color,width,dash){
   const el=doc.createElementNS(ns,'path');
   for(const [k,v] of Object.entries({d,fill:'none',stroke:color,'stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round'}))el.setAttribute(k,v);
   if(dash)el.setAttribute('stroke-dasharray',dash);svg.append(el);
  }
  if(kind==='tub')path('M28 34V29Q28 21 38 21H84Q93 21 93 29V38Q93 45 84 45H40Q28 45 28 34','#aab9bf',1.5);
  path(walls,'#445760',kind==='tub'?2.5:5);
  path(glass,'#00738a',3,kind==='special'?'5 4':'');
  return svg;
 }
 function ui(ov,data,source,roomId,save,opener,photos,assemblyArtwork,pictograms){
  const doc=ov.ownerDocument;
  const make=(tag,label,cls)=>{const a=doc.createElement(tag);if(label!==undefined)a.textContent=label;if(cls)a.className=cls;return a};
  const frame=make('div',undefined,'v1153-modal vismara-modal');
  frame.setAttribute('role','dialog');frame.setAttribute('aria-modal','true');frame.setAttribute('aria-label','Configurateur Vismaravetro 2027');
  const head=make('header'),intro=make('div'),close=make('button','×','icon');
  close.type='button';close.setAttribute('aria-label','Fermer');
  const dismiss=()=>{ov.remove();if(opener?.isConnected)opener.focus()};
  close.onclick=dismiss;
  frame.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismiss()}});
  intro.append(make('div','VISMARAVETRO · TARIF 2027 FR · PRIX HT','eyebrow'),make('h2','Configurer une installation'),make('p','Implantation → ouverture → largeur → collection → assemblage → finitions'));
  head.append(intro,close);frame.append(head);ov.append(frame);
  const scroll=make('div',undefined,'vismara-layout');
  const left=make('section'),first=make('div',undefined,'vismara-fields'),partsHost=make('div'),aside=make('aside',undefined,'vismara-aside');
  const layoutStart=make('section',undefined,'vismara-layout-start'), layoutPicker=make('div',undefined,'vismara-plans');
  const step=make('h3','1. Choisir l’implantation'), picked=make('h3','', 'vismara-picked');
  const change=make('button','Modifier l’implantation','btn ghost');change.type='button';
  const compact=make('div',undefined,'vismara-step-summary');compact.hidden=true;compact.append(picked,change);
  const legend=make('p','Visuels Vismaravetro : configurateur et tarif. Le visuel propre à chaque modèle apparaît à l’étape de l’assemblage.','vismara-tip');
  layoutStart.append(step,layoutPicker,legend);
  left.append(layoutStart,compact,first,partsHost);scroll.append(left,aside);frame.append(scroll);
  const note=make('span','','vismara-total');note.setAttribute('aria-live','polite');
  const add=make('button','Ajouter l’installation au projet','btn primary');add.type='button';add.disabled=true;
  const foot=make('footer');foot.append(note,add);frame.append(foot);
  const imgHost=make('div',undefined,'vismara-photo'),preview=make('section'),pdf=make('a','Consulter le tarif officiel Vismaravetro');
  pdf.href=urlFor(data);pdf.target='_blank';pdf.rel='noopener noreferrer';
  aside.append(imgHost,preview,pdf);
  function labelled(label,el,into){
   const wrap=make('label',label);el.setAttribute('aria-label',label);wrap.append(el);into.append(wrap);return wrap;
  }
  function select(label,opts,into){
   const el=make('select');labelled(label,el,into);fill(el,opts);return el;
  }
  function fill(el,opts,keep){
   el.replaceChildren();
   for(const [k,label] of opts){const o=make('option',label);o.value=k;el.append(o);}
   if(keep&&opts.some(x=>x[0]===keep))el.value=keep;
   el.disabled=!opts.length;
  }
  let installation='',collectionKey='',recipeKey='',opening='',filterWidth=0,widthBypassed=false,includeUnverified=false;
  const preferred=norm(source?.collection);
  if(preferred&&!data.recipes.some(x=>x.collection===preferred)){
   first.before(make('p','Cette collection n’a pas de grille dans le tarif 2027 fourni. Aucun ancien prix ne sera repris automatiquement.','vismara-alert'));
  }
  function stage(title,className){
   const section=make('section',undefined,'vismara-visual-stage '+className);
   const h=make('h3',title);h.tabIndex=-1;
   const grid=make('div',undefined,'vismara-card-grid');
   const copy=make('p',undefined,'vismara-tip');
   section.append(h,copy,grid);
   first.before(section);
   return {section,h,grid,copy};
  }
  const collections=stage('4. Choisir la collection','vismara-collection-stage');
  const openingFilters=make('div',undefined,'vismara-opening-filters');openingFilters.setAttribute('role','group');openingFilters.setAttribute('aria-label','Filtrer par type d’ouverture');
  const openingSection=make('section',undefined,'vismara-opening-stage');
  const openingHeader=make('div',undefined,'vismara-opening-heading');
  const openingTitle=make('h3','2. Type d’ouverture');openingTitle.tabIndex=-1;
  const openingReset=make('button','Toutes les ouvertures','btn ghost');openingReset.type='button';
  openingHeader.append(openingTitle,openingReset);
  openingSection.append(openingHeader,openingFilters);
  openingSection.hidden=true;
  collections.section.before(openingSection);
  openingReset.onclick=()=>{opening='';widthBypassed=true;renderVisualStages();openingReset.focus()};
  const widthStage=make('section',undefined,'vismara-width-stage');
  const widthTitle=make('h3','3. Largeur du côté ouverture');widthTitle.tabIndex=-1;
  const widthFields=make('div',undefined,'vismara-width-search');
  const widthSearch=make('input');widthSearch.type='number';widthSearch.min='1';widthSearch.step='1';widthSearch.inputMode='numeric';
  labelled('Largeur à équiper (mm)',widthSearch,widthFields);
  widthSearch.placeholder='Ex. 1 200 mm';
  const skipWidth=make('button','Comparer sans saisir de largeur','btn ghost');skipWidth.type='button';
  const verifyWidth=make('input');verifyWidth.type='checkbox';
  labelled('Afficher aussi les modèles dont la cote reste à vérifier',verifyWidth,widthFields);
  const widthHint=make('p','','vismara-tip');widthHint.setAttribute('aria-live','polite');
  widthStage.append(widthTitle,widthFields,skipWidth,widthHint);widthStage.hidden=true;
  collections.section.before(widthStage);
  widthSearch.oninput=()=>{
   const value=Number(widthSearch.value);
   filterWidth=Number.isInteger(value)&&value>0?value:0;widthBypassed=false;renderVisualStages();
  };
  skipWidth.onclick=()=>{widthSearch.value='';filterWidth=0;widthBypassed=true;includeUnverified=false;verifyWidth.checked=false;renderVisualStages();collections.h.focus()};
  verifyWidth.onchange=()=>{includeUnverified=verifyWidth.checked;renderVisualStages()};
  const widthLookup=()=>root.HydroVismaraWidthIndex;
  function widthMatch(option){
   const entries=widthLookup()?.[option.id]||[];
   if(!filterWidth)return {ok:true,indices:[]};
   const indices=entries.filter(x=>x.bands.some(b=>inside(filterWidth,b))).map(x=>x.i);
   if(indices.length)return {ok:true,indices};
   const special=entries.filter(x=>x.special&&inside(filterWidth,x.special)).map(x=>x.i);
   const review=!entries.length||!!special.length||entries.some(x=>x.review);
   return {ok:review&&includeUnverified,review,indices:special};
  }
  const assemblies=stage('5. Choisir l’assemblage','vismara-assembly-stage');
  const summary=make('div',undefined,'vismara-step-summary vismara-choice-summary');
  const collectionPicked=make('strong'), assemblyPicked=make('strong');
  const collectionBack=make('button','Changer de collection','btn ghost'), assemblyBack=make('button','Changer d’assemblage','btn ghost');
  collectionBack.type=assemblyBack.type='button';
  const actions=make('div',undefined,'vismara-choice-actions');actions.append(collectionBack,assemblyBack);
  const pickedLabels=make('div');pickedLabels.append(collectionPicked,assemblyPicked);
  summary.append(pickedLabels,actions);collections.section.before(summary);
  const detailTitle=make('h3','6. Régler les dimensions et les finitions');detailTitle.tabIndex=-1;
  first.before(detailTitle);
  const descriptions={
   'serie 7200':'Porte coulissante · verre 6 mm','frame':'Walk-in avec cadre','smack':'Porte pivotante ou paroi fixe',
   'smack mk':'Paroi fixe · verre 8 mm','supersintesi':'Porte battante sans cadre · sur mesure',
   'serie 8000':'Porte coulissante · verre 8 mm','sk-in':'Walk-in sans porte · verre 8 mm',
   'link':'Porte pivotante aux lignes minimalistes','gliss':'Porte coulissante','flare 2.0':'Porte pivotante',
   'linea':'Porte pivotante, selon la configuration','replay':'Porte pliante façon livre','sintesi':'Porte battante sans cadre · sur mesure',
   'junior':'Porte battante ou pliante avec cadre','serie f':'Porte battante sur mesure',
   'serie f.line':'Déclinaison Serie F.line sur mesure','solutions pour baignoires':'Écrans pour baignoire',
   'projets sur mesure':'Découpe, sous-pente et autres cas particuliers'
  };
  function picture(key){
   const library=root.HydroVismaraPhotos,atlas=library?.atlas, index=atlas?.index(key)??-1;
   const src=library?.thumb?.(key)||library?.get?.(key)||'';
   const media=make('div',undefined,'vismara-collection-media');
   const alt=make('div',undefined,'vismara-collection-placeholder');
   alt.append(plan(doc,installation),make('small',key==='projets sur mesure'?'Étude fabricant':'Schéma indicatif'));
   media.append(alt);
   if(!src)return media;
   function showPhoto(node){
    if(!media.isConnected)return;
    media.replaceChildren(node);
   }
   function individual(){
    const img=make('img');img.alt='';img.decoding='async';
    img.onload=()=>{if(img.naturalWidth>0)showPhoto(img)};
    img.src=src+(src.startsWith('/')?version:'');
   }
   if(index<0){queueMicrotask(individual);return media}
   photos.then(photoUrl=>{
    if(!media.isConnected)return;
    if(!photoUrl){individual();return}
    const tile=make('div',undefined,'vismara-collection-tile');
    tile.dataset.photoIndex=index;
    tile.setAttribute('aria-hidden','true');
    tile.style.backgroundImage='url("'+photoUrl+'")';
    tile.style.backgroundSize=(atlas.columns*100)+'% '+(atlas.rows*100)+'%';
    tile.style.backgroundPosition=(index%atlas.columns*100/(atlas.columns-1))+'% '+(Math.floor(index/atlas.columns)*100/(atlas.rows-1))+'%';
    showPhoto(tile);
   });
   return media;
  }
  const official=root.HydroVismaraPictograms;
  // Do not substitute the generic opening icon for the drawing of a specific recipe.
  function setSprite(tile,url,index,id,source){
   tile.style.backgroundImage='url("'+url+'")';
   tile.style.backgroundSize=(index.columns*100)+'% '+(index.rows*100)+'%';
   tile.style.backgroundPosition=(index.columns>1?id%index.columns*100/(index.columns-1):0)+'% '+(index.rows>1?Math.floor(id/index.columns)*100/(index.rows-1):0)+'%';
   tile.dataset.vismaraVisual=source;
   tile.replaceChildren();
   tile.setAttribute('aria-hidden','true');
  }
  function officialIcon(key,fallback){
   const id=official?.tiles?.[key];
   if(id==null)return fallback;
   const tile=make('span',undefined,'vismara-official-icon');
   if(fallback)tile.append(fallback);
   pictograms.then(url=>{if(url&&tile.isConnected)setSprite(tile,url,official,id,'wizard')});
   return tile;
  }
  function layoutIcon(type){
   // The quote wizard groups some shapes or omits them. Use a matching opening
   // pictogram or a verified tariff illustration rather than duplicating a tile.
   const tariffExamples={
    walkin:'walkin:sk-in:SK',
    baignoire2:'baignoire2:solutions pour baignoires:SV+SI',
    special:'special'
   };
   const example=tariffExamples[type];
   const tile=make('span',undefined,'vismara-official-icon');
   tile.setAttribute('aria-hidden','true');
   if(example){
    const index=root.HydroVismaraDiagrams, match=index?.recipes?.[example];
    if(match)assemblyArtwork.then(url=>{
     if(url&&tile.isConnected)setSprite(tile,url,index,match[0],'tariff');
    });
    return tile;
   }
   const key=type==='pentagone'?'opening:pentagone:swing':'layout:'+type;
   return officialIcon(key)||tile;
  }
  function openingIcon(type,key){
   const group={baignoire2:'baignoire1',walkin:'trois'}[type]||type;
   return officialIcon('opening:'+group+':'+key)||officialIcon('opening:niche:'+key);
  }
  function diagram(option){
   const index=root.HydroVismaraDiagrams, match=index?.recipes?.[option.id];
   const id=official?.tiles?.['model:'+option.id];
   const tile=make('span',undefined,'vismara-diagram-tile');
   tile.append(make('small',match||id!=null?'Chargement du visuel fabricant…':'Aucun visuel fabricant associé'));
   if(!match&&id==null)return tile;
   const show=(url,atlas,n,source)=>{
    if(!tile.isConnected)return;
    if(url)setSprite(tile,url,atlas,n,source);
    else tile.firstElementChild.textContent='Visuel indisponible · consulter le tarif';
   };
   const showTariff=()=>{
    if(match)assemblyArtwork.then(url=>show(url,index,match[0],'tariff'));
    else show('',null,null,null);
   };
   if(id!=null)pictograms.then(url=>url?show(url,official,id,'model'):showTariff());
   else showTariff();
   return tile;
  }
  function choiceCard(kind,label,detail,visual){
   const card=make('button',undefined,'vismara-choice-card');card.type='button';
   card.classList.add('vismara-'+kind+'-card');
   card.append(visual,make('strong',label),make('small',detail));return card;
  }
  let recipe=null,pickers=[],priceStage=0;
  const follow=document.createElement('a');follow.target='_blank';follow.rel='noopener noreferrer';first.append(follow);
  const dimsWarning=make('p','Saisir les cotes finies en millimètres pour chaque élément. Le côté droit ou gauche se lit sur le schéma fabricant. La référence de commande est distincte de la plage de prix.','vismara-tip');
  first.after(dimsWarning);
  const extraBox=make('fieldset');extraBox.append(make('legend','Suppléments confirmés du tarif'));
  const extra=make('input');extra.type='number';extra.min='0';extra.step='0.01';extra.value='0';
  const extraDesc=make('input');extraDesc.placeholder='Motif, référence et page du tarif';
  labelled('Montant HT en €',extra,extraBox);labelled('Motif du supplément',extraDesc,extraBox);
  left.append(extraBox);
  function clearMeasurements(){
   extra.value='0';extraDesc.value='';
  }
  function top(target){
   scroll.scrollTop=0;target?.focus({preventScroll:true});
  }
  function chooseInstallation(type){
   installation=type;collectionKey='';recipeKey='';opening='';filterWidth=0;widthBypassed=false;includeUnverified=false;verifyWidth.checked=false;widthSearch.value='';clearMeasurements();
   layoutStart.hidden=!!type;compact.hidden=!type;

   picked.textContent=type?'Implantation : '+data.typologies[type]:'';
   renderVisualStages();
  }
  function renderVisualStages(){
   const all=installation?eligibleRecipes(data,installation,collectionKey):[];
   const openingMatches=opening?all.filter(r=>openingKind(r)===opening):all;
   const rs=openingMatches.filter(r=>widthMatch(r).ok);
   const choosing=!!installation&&!collectionKey;
   const kinds=['swing','slide','fold','none','mixed'].filter(kind=>all.some(r=>openingKind(r)===kind));
   openingSection.hidden=!choosing||!kinds.length;
   widthStage.hidden=!choosing||(!opening&&!widthBypassed)||installation==='special';
   collections.section.hidden=!choosing||(installation!=='special'&&!widthBypassed&&!(opening&&filterWidth));
   if(!widthStage.hidden){
    const bounds=widthSummary(openingMatches.flatMap(r=>(widthLookup()?.[r.id]||[]).flatMap(e=>e.bands)));
    const note=bounds?'Largeurs repérées : '+bounds.join(' à ')+' mm selon le modèle. ':'';
    widthHint.textContent=note+(filterWidth?rs.length+' assemblage(s) à cette cote.':'Saisir la largeur finie du côté qui reçoit l’ouverture, pas le passage libre ni la largeur du vantail.');
    if(filterWidth&&!rs.length)widthHint.textContent+=' Vérifie la cote ou affiche les modèles à vérifier.';
   }
   assemblies.section.hidden=!collectionKey||!!recipeKey;
   summary.hidden=!collectionKey;
   collectionPicked.textContent=collectionKey?'Collection : '+title(collectionKey):'';
   assemblyPicked.textContent=recipeKey?'Assemblage : '+assemblyTitle(rs.find(x=>x.id===recipeKey)):'';
   assemblyPicked.hidden=!recipeKey;assemblyBack.hidden=!recipeKey;
   if(choosing){
    const keys=uniq(rs.map(r=>r.collection));
    collections.copy.textContent='Les visuels présentent les collections, pas une finition précise.';
    openingSection.hidden=kinds.length===0;
    openingReset.hidden=kinds.length<2;
    openingReset.setAttribute('aria-pressed',String(!opening));
    openingFilters.replaceChildren(...kinds.map(key=>{
     const card=make('button',undefined,'vismara-plan vismara-opening-card');card.type='button';card.dataset.opening=key;
     card.setAttribute('aria-pressed',String(key===opening));
     const icon=openingIcon(installation,key);
     if(icon)card.append(icon);
     card.append(make('strong',openingLabels[key]));
     card.onclick=()=>{opening=key;renderVisualStages();if(!widthBypassed)widthSearch.focus({preventScroll:true});else openingFilters.querySelector('[data-opening="'+key+'"]')?.focus()};
     return card;
    }));
    collections.grid.replaceChildren(...keys.map(k=>{
     const n=rs.filter(r=>r.collection===k).length;
     const detail=[descriptions[k],n+' '+(n>1?'choix possibles':'choix possible'),k===preferred?'Fiche consultée':''].filter(Boolean).join(' · ');
     const card=choiceCard('collection',title(k),detail,picture(k));card.dataset.collection=k;
     card.onclick=()=>{collectionKey=k;recipeKey='';clearMeasurements();renderVisualStages();top(assemblies.h)};
     return card;
    }));
   }else collections.grid.replaceChildren();
   if(!assemblies.section.hidden){
    assemblies.copy.textContent='Compare la forme de la paroi et le type d’ouverture. Les références du fabricant figurent sous chaque schéma.';
    assemblies.grid.replaceChildren(...rs.map(option=>{
     const count=option.codes.length, atlas=root.HydroVismaraDiagrams?.recipes?.[option.id];
     const hint=count===1?arrangementHints[option.codes[0]]:'';
     const span=widthSummary((widthLookup()?.[option.id]||[]).flatMap(entry=>entry.bands));
     const h=count===1?heightsFor(option.codes[0],root.HydroVismaraDimensions?.[option.codes[0]]):null;
     const heightHint=h?.min!=null&&h?.max!=null?'H : '+(h.min===h.max?h.max:h.min+'–'+h.max)+' mm':h?.max!=null?'H max. : '+h.max+' mm':'';
     const detail=count?[option.codes.join(' + '),hint,heightHint,span?'Côté ouverture : '+span.join('–')+' mm':'',widthMatch(option).review?'Cote à confirmer':'',atlas?.[1]?'Autre vue du fabricant':'p. '+option.printedPage].filter(Boolean).join(' · '):'Étude technique requise';
     const card=choiceCard('assembly',assemblyTitle(option),detail,diagram(option));card.dataset.recipe=option.id;
     if(option.codes.length&&!option.codes.every(code=>data.pages?.some(row=>row.model===code))){
      const preload=()=>void loadRecipeTariff(option).catch(()=>{});
      let hoverTimer;
      card.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')hoverTimer=setTimeout(preload,100)});
      card.addEventListener('pointerleave',()=>clearTimeout(hoverTimer));
      card.addEventListener('focus',preload);
      if(rs.length===1)preload();
     }
     card.onclick=()=>{recipeKey=option.id;clearMeasurements();renderVisualStages();top(option.codes.length?detailTitle:partsHost.firstElementChild)};
     return card;
    }));
   }else assemblies.grid.replaceChildren();
   selectRecipe(rs.find(x=>x.id===recipeKey)||null);
  }
  for(const [type,label] of Object.entries(data.typologies)){
   const recipes=eligibleRecipes(data,type);
   if(!recipes.length)continue;
   const card=make('button',undefined,'vismara-plan');card.type='button';
   card.dataset.typology=type;
   const n=uniq(recipes.map(r=>r.collection)).length;
   card.append(layoutIcon(type),make('strong',label),make('small',installationHelp[type]),make('small',type==='special'?'Étude fabricant':n+' collection'+(n>1?'s':'')+' compatible'+(n>1?'s':'')));
   card.onclick=()=>{chooseInstallation(type);top(openingSection.hidden?collections.h:openingTitle)};
   layoutPicker.append(card);
  }
  change.onclick=()=>{const last=installation;chooseInstallation('');top(layoutPicker.querySelector('[data-typology="'+last+'"]'))};
  collectionBack.onclick=()=>{collectionKey='';recipeKey='';clearMeasurements();renderVisualStages();top(openingSection.hidden?collections.h:openingTitle)};
  assemblyBack.onclick=()=>{recipeKey='';clearMeasurements();renderVisualStages();top(assemblies.h)};
  function component(model,i){
   const f=make('fieldset',undefined,'vismara-component'), p=data.pages.find(p=>p.model===model);
   const name=model+' · élément '+(i+1), allowed=catalogCompatible(p,recipe);
   const sintesiNiche=model==='SM'&&recipe.type==='niche'&&recipe.codes.length===1;
   f.append(make('legend',sintesiNiche?'SM · Ensemble complet':name));
   if(sintesiNiche)f.append(make('p','La référence SM comprend la porte centrale et les deux panneaux fixes. Saisir la largeur totale de la niche, pas celle de la porte.','vismara-tip'));
   const link=make('a','Grille fabricant · p. '+p.printedPage);link.href=urlFor(data,p.pdfPage);link.target='_blank';link.rel='noopener noreferrer';f.append(link);
   if(p.note)f.append(make('p',p.note,'vismara-alert'));
   const fields=make('div',undefined,'vismara-fields');f.append(fields);
   const rule=root.HydroVismaraDimensions?.[model],heightLimits=heightsFor(model,rule);
   function numeric(label,placeholder,into=fields){
    const input=make('input');input.type='number';input.min='1';input.step='1';input.inputMode='numeric';
    input.placeholder=placeholder;labelled(label,input,into);return input;
   }
   const width=numeric((model==='ZD'?'Côté court fini':'Largeur finie')+' (mm) · '+name,sintesiNiche?'Ex. 1200':'Ex. 900');
   const prefill=widthMatch(recipe).indices;
   if(filterWidth&&prefill.length===1&&prefill[0]===i)width.value=String(filterWidth);
   const longWidth=model==='ZD'?numeric('Côté long fini (mm) · '+name,'Ex. 1000'):null;
   const height=numeric('Hauteur finie (mm) · '+name,'Ex. 2000');
   if(rule?.defaultHeight)height.value=String(rule.defaultHeight);
   const options=[['','Choisir le côté…'],['DX',sideLabels.DX],['SX',sideLabels.SX]];
   if(model!=='SK'&&rule?.side==='reversible')options.push(['REV',sideLabels.REV]);
   if(model!=='SK'&&rule?.side==='symmetric')options.push(['SYM',sideLabels.SYM]);
   const side=select('Côté de pose · '+name,options,fields);
   if(model!=='SK'&&rule?.side)side.value=rule.side==='reversible'?'REV':'SYM';
   const technical=make('a','Cotes et sens · p. '+(p.modelPage-2));technical.href=urlFor(data,p.modelPage);technical.target='_blank';technical.rel='noopener noreferrer';
   f.append(technical);
   if(rule?.base){
    const [min,max]=rule.base;
    const base=rule.disputed?'Hauteur de référence à confirmer (1 500 / 1 505 mm).':min===max?'Hauteur de référence : '+min+' mm.':'Hauteurs au tarif de base : '+min+' à '+max+' mm.';
    height.parentElement.append(make('small',formatHeights(heightLimits)+' '+base,'vismara-height-limits'));
   }else height.parentElement.append(make('small',formatHeights(heightLimits),'vismara-height-limits'));
   function dimensions(){
    const w=Number(width.value), h=Number(height.value), l=longWidth?Number(longWidth.value):null;
    if(!Number.isInteger(w)||w<=0||!Number.isInteger(h)||h<=0||!side.value||(longWidth&&(!Number.isInteger(l)||l<=0)))return null;
    return {widthMm:w,heightMm:h,side:side.value,...(l?{longWidthMm:l}:{}),
     dimensions:w+(l?' × '+l:'')+' mm · H '+h+' mm · '+sideLabels[side.value]};
   }
   partsHost.append(f);
   if(!allowed.length){
    const checked=make('input');checked.type='checkbox';
    const ref=make('input'),amount=make('input'),finish=make('input');amount.type='number';amount.min='0.01';amount.step='0.01';
    labelled('Référence confirmée par le fabricant',ref,fields);
    labelled('Prix HT confirmé',amount,fields);
    labelled('Profil et verre confirmés',finish,fields);
    labelled('J’ai vérifié ces données auprès de Vismaravetro',checked,f);
    const manualDetail=make('p','','vismara-tip');f.append(manualDetail);
    for(const input of [checked,ref,amount,finish,width,height,side,longWidth].filter(Boolean))input.oninput=refresh;
    return ()=>{
     const d=dimensions();
     if(!d){manualDetail.textContent='Renseigner la largeur, la hauteur et le côté de pose.';return null}
     if(rule?.fixedOnly&&!inside(d.heightMm,rule.base)){manualDetail.textContent='Le fabricant ne propose pas de hauteur spéciale pour ce modèle.';return null}
     manualDetail.textContent='Utiliser uniquement le prix final confirmé par Vismaravetro.';
     return checked.checked&&ref.value.trim()&&finish.value.trim()&&Number(amount.value)>0?
      {model,reference:ref.value.trim(),price:Number(amount.value),finish:finish.value.trim(),...d,pdfPage:p.pdfPage,manual:true}:null;
    };
   }
   const catalogueOptions=make('section',undefined,'vismara-catalogue-options');
   const optionFields=make('div',undefined,'vismara-fields');
   const handles=handleOffers(model);
   const hasMopa=mopaModels.includes(model),hasAs10=as10Models.includes(model),hasTowel=towelModels.includes(model);
   const roundedPrice=roundPrices[model];
   let handle=null,handleAmount=null,handleAmountWrap=null;
   let mopa=null,ceiling=null,as10=null,as10Amount=null,rounded=null,towel=null,towelSize=null,towelAmount=null,towelFinish=null,towelPriceKey='';
   const sourceOption=(parent,label,pdfPage)=>{
    const a=make('a',label);a.href=urlFor(data,pdfPage);a.target='_blank';a.rel='noopener noreferrer';parent.append(a);
   };
   const optionMoney=(label,parent)=>{
    const input=make('input');input.type='number';input.min='0';input.step='0.01';input.placeholder='À confirmer';
    labelled(label,input,parent);input.oninput=refresh;return input;
   };
   const toggleOption=(label,parent)=>{
    const input=make('input');input.type='checkbox';labelled(label,input,parent);input.onchange=refresh;return input;
   };
   const amountIfConfirmed=input=>input?.value!==''&&input?.validity.valid&&Number.isFinite(Number(input.value))?Number(input.value):null;
   if(handles.length||hasMopa||hasAs10||hasTowel||roundedPrice){
    catalogueOptions.append(make('strong','Options de commande · '+model),optionFields);
    f.append(catalogueOptions);
   }
   const handleGallery=make('div',undefined,'vismara-handle-gallery');
   const handleNote=make('small',undefined,'vismara-tip');
   let lastHandleProfile='';
   if(handles.length){
    handle=select('Poignée · '+name,[],optionFields);
    handleAmount=optionMoney('Plus-value de poignée confirmée (HT) · '+name,optionFields);
    handleAmountWrap=handleAmount.parentElement;handleAmountWrap.hidden=true;
    catalogueOptions.append(handleGallery,handleNote);
    const handlePage=fHandleModels.includes(model)||model==='HV'?92:177;
    sourceOption(catalogueOptions,'Photos et caractéristiques des poignées · p. '+(handlePage-2),handlePage);
    handle.onchange=()=>{handleAmount.value='';refresh()};
   }
   if(hasMopa){
    mopa=toggleOption(model+'-M · Patte au plafond (MOPA), sans supplément hors hauteur spéciale',optionFields);
    ceiling=make('input');ceiling.type='number';ceiling.min='1';ceiling.step='1';
    labelled('Hauteur receveur-plafond (mm) · '+name,ceiling,optionFields);ceiling.parentElement.hidden=true;ceiling.oninput=refresh;
   }
   if(hasAs10){
    as10=toggleOption('AS10 · Profilé mural réduit, extensibilité 10 mm',optionFields);
    as10Amount=optionMoney('Plus-value AS10 confirmée (HT) · '+name,optionFields);
   }
   if(roundedPrice)rounded=toggleOption('Angle supérieur arrondi R300 · +'+euros(roundedPrice)+' HT',optionFields);
   if(hasTowel){
    const towelCodes=model==='CK'?['PSR']:['PST','PSR'];
    towel=select('Porte-serviettes extérieur · '+name,[['','Sans porte-serviettes'],...towelCodes.map(code=>[code,code])],optionFields);
    towelSize=select('Largeur du porte-serviettes · '+name,[['','Choisir…'],...[50,60,80,100,120].map(v=>[String(v),v+' cm'])],optionFields);
    towelFinish=select('Finition du porte-serviettes · '+name,[['','Identique au profil'],...Object.keys(data.profileLabels).filter(code=>/^\d{2}$/.test(code)).map(code=>[code,code+' · '+data.profileLabels[code]])],optionFields);
    towelAmount=optionMoney('Plus-value porte-serviettes confirmée (HT) · '+name,optionFields);
    towel.onchange=towelSize.onchange=towelFinish.onchange=()=>{towelAmount.value='';refresh()};
    sourceOption(catalogueOptions,'Porte-serviettes : vérifier le prix et la compatibilité avec le verre · p. 322',324);
   }
   if(model==='SK'){
    const gallery=make('div',undefined,'vismara-handle-gallery');catalogueOptions.append(gallery);
    for(const [i,label] of ['Barre K100 incluse','Patte au plafond SK-M','Angle arrondi R300','Porte-serviettes PST / PSR'].entries()){
     const tile=make('span',label);
     const art=make('span',undefined,'vismara-handle-art');
     art.style.backgroundImage='url("/vismara-2027-media/sk-options.webp'+version+'")';
     art.style.backgroundPosition=String(i*100/3)+'% 0';
     tile.prepend(art);gallery.append(tile);
    }
   }
   function orderOptionSelection(profileCode){
    const selections=[];
    if(handle){
     const keyProfile=profileCode==='23'?'23':'other';
     if(keyProfile!==lastHandleProfile){
      lastHandleProfile=keyProfile;
      const previousHandle=handle.value;
      const offers=handleOffers(model,profileCode);
      fill(handle,offers.map(([code,amount,standard])=>[code,(code?code+' · '+handleLabels[code]:'Fourniture prévue')+' · '+(standard?'inclus':amount===null?'prix à confirmer':amount===0?'sans supplément':'+'+euros(amount)+' HT')]),previousHandle);
      if(previousHandle!==handle.value)handleAmount.value='';
      if(fHandleModels.includes(model)||model==='HV'){
       handleGallery.replaceChildren(...offers.filter(([code])=>code).map(([code])=>{
        const art=make('span',undefined,'vismara-handle-art');
        art.style.backgroundImage='url("/vismara-2027-media/handles.webp'+version+'")';
        art.style.backgroundPosition=String(['P3Q','P3T','P0T','M11F'].indexOf(code)*100/3)+'% 0';
        const card=choiceCard('handle',code,handleLabels[code],art);card.dataset.handle=code;
        card.onclick=()=>{if(handle.value!==code){handle.value=code;handle.onchange()}};
        return card;
       }));
      }
     }
     const [code,price,standard]=handleOffers(model,profileCode).find(([id])=>id===handle.value)||[];
     handleAmountWrap.hidden=price!==null;
     const item=code?{code,kind:'handle',label:'Poignée '+code+' · '+handleLabels[code],amount:price===null?amountIfConfirmed(handleAmount):price,included:!!standard,pdfPage:fHandleModels.includes(model)?92:model==='HV'?313:177}:null;
     if(item)selections.push(item);
     for(const card of handleGallery.children)card.setAttribute('aria-pressed',String(card.dataset.handle===code));
     handleNote.textContent=[fHandleModels.includes(model)&&profileCode==='23'?'M11F non disponible en finition 23 or brillant.':'',code==='P0T'?'Perçage : des projections peuvent passer par l’ouverture.':''].filter(Boolean).join(' ');
    }
    if(mopa){
     ceiling.parentElement.hidden=!mopa.checked;
     if(mopa.checked){
      const size=Number(ceiling.value);
      selections.push({code:model+'-M',kind:'mopa',label:'Patte au plafond MOPA',amount:0,ceilingMm:size>0&&Number.isInteger(size)?size:null,pdfPage:p.modelPage});
     }
    }
    if(as10){
     as10Amount.parentElement.hidden=!as10.checked;
     if(as10.checked)selections.push({code:'AS10',kind:'profile',label:'Profilé mural réduit AS10 (extensibilité 10 mm)',amount:amountIfConfirmed(as10Amount),pdfPage:p.modelPage});
    }
    if(rounded?.checked)selections.push({code:'R300',kind:'rounded',label:'Angle supérieur arrondi R300',amount:roundedPrice,pdfPage:p.pdfPage});
    if(towel){
     const widthCm=Number(towelSize.value)||null,finishCode=towelFinish.value||profileCode;
     const key=[towel.value,widthCm,finishCode].join('|');
     if(towelPriceKey!==key){towelPriceKey=key;towelAmount.value='';}
     const price=towelRate(towel.value,widthCm,finishCode);
     towelSize.parentElement.hidden=towelFinish.parentElement.hidden=!towel.value;
     towelAmount.parentElement.hidden=!towel.value||!widthCm||price!==null;
     if(towel.value)selections.push({code:towel.value,kind:'towel',label:'Porte-serviettes '+towel.value+(widthCm?' · '+widthCm+' cm':'')+' · finition '+finishCode,widthCm,finishCode,amount:price??amountIfConfirmed(towelAmount),pdfPage:324});
    }
    return selections;
   }
   let rigidityChoice='',rigidityListKey='';
   const rig=make('details',undefined,'vismara-rigidity');rig.hidden=true;
   const rigSummary=make('summary','Étriers et barres de rigidité');rig.append(rigSummary);
   const rigInfo=make('p','','vismara-tip'),rigCards=make('div',undefined,'vismara-card-grid');
   const rigClear=make('button','Revenir à la fourniture prévue','btn ghost');rigClear.type='button';
   const rigAmount=make('input');rigAmount.type='number';rigAmount.min='0';rigAmount.step='0.01';rigAmount.placeholder='Laisser vide si non confirmé';
   const rigAmountWrap=labelled('Plus-value de rigidité confirmée (HT) · '+name,rigAmount,rig);
   const rigLinks=make('p',undefined,'vismara-tip');
   for(const [label,pdfPage] of [['Étriers · p. 326',328],['Barres · p. 327',329]]){
    const a=make('a',label);a.href=urlFor(data,pdfPage);a.target='_blank';a.rel='noopener noreferrer';
    if(rigLinks.children.length)rigLinks.append(' · ');
    rigLinks.append(a);
   }
   rig.insertBefore(rigInfo,rigAmountWrap);rig.insertBefore(rigCards,rigAmountWrap);rig.insertBefore(rigClear,rigAmountWrap);
   rig.append(rigLinks);f.append(rig);
   const fixedSpecial=make('input');fixedSpecial.type='checkbox';
   const fixedSpecialWrap=labelled('F2 : largeur spéciale du fixe confirmée (+230 € HT)',fixedSpecial,f);
   fixedSpecialWrap.hidden=model!=='F2';
   fixedSpecial.onchange=rigAmount.oninput=refresh;
   if(model==='F2'){
    const extrasSheet=make('details',undefined,'vismara-f2-supplements');
    extrasSheet.append(make('summary','Plus-values F2 · tarif p. 79'),
     make('p','Verre sur mesure : TPA +190 € HT (hors Timeless 05), sérigraphie +223 € HT, Personal Glass +329 € HT. Pour le TPA en standard, le prix est celui de la ligne standard dédiée.','vismara-tip'),
     make('p','Hauteur : sous 2 000 mm +5 % ; jusqu’à 2 150 mm +15 % (porte max. 800 mm) ; jusqu’à 2 300 mm +30 % (porte max. 700 mm).','vismara-tip'),
     make('p','Largeur sous F2 98 : +10 % sur F2 98, minimum F2 90, à confirmer. Largeur spéciale du fixe : +230 € HT, seulement si l’option est confirmée.','vismara-tip'));
    f.append(extrasSheet);
   }
   function rigiditySelection(row){
    const {included,options}=rigidityOffer(model,row?.type,recipe.collection);
    rig.hidden=!included&&!options.length;
    rigSummary.textContent=included?rigidSystems[included][0]+' inclus · options de rigidité':'Étriers et barres de rigidité';
    const valid=options.includes(rigidityChoice);if(!valid){rigidityChoice='';rigAmount.value=''}
    const selected=rigidSystems[rigidityChoice];
    const listKey=[included,rigidityChoice,...options].join('|');
    if(rigidityListKey!==listKey){
     rigidityListKey=listKey;
     rigInfo.textContent=included?rigidSystems[included][0]+' inclus dans le tarif. '+(model==='F2'?'La barre R peut le remplacer sur demande, si la configuration le permet.':''):
      'Choisir uniquement un système compatible. Les options non confirmées ne sont pas incluses dans le total.';
     rigCards.replaceChildren(...[...(included?[included]:[]),...options].map(id=>{
      const [label,index]=rigidSystems[id];
      const art=make('span',undefined,'vismara-rigidity-art');
      if(index!==null){
       art.style.backgroundImage='url("/vismara-2027-media/rigidity.webp'+version+'")';
       art.style.backgroundSize='400% 300%';
       art.style.backgroundPosition=((index%4)*100/3)+'% '+(Math.floor(index/4)*50)+'%';
      }else art.textContent='Voir le tarif fabricant';
      const card=choiceCard('rigidity',label,id===included?'Inclus, sans supplément':id===rigidityChoice?'Option retenue':'Sur demande',art);
      card.dataset.rigidity=id;
      card.disabled=id===included;
      card.setAttribute('aria-pressed',String(id===rigidityChoice||id===included&&!rigidityChoice));
      card.onclick=()=>{
       if(rigidityChoice!==id){rigidityChoice=id;rigAmount.value=''}
       refresh();rigCards.querySelector('[data-rigidity="'+id+'"]')?.focus();
      };
      return card;
     }));
    }
    rigAmountWrap.hidden=rigClear.hidden=!selected;
    rigClear.onclick=()=>{rigidityChoice='';rigAmount.value='';refresh();rig.querySelector('summary')?.focus()};
    if(!included&&!selected)return null;
    const amount=rigAmount.value===''?null:Number(rigAmount.value);
    return {included:included?rigidSystems[included][0]:null,selected:selected?.[0]||null,
     replacement:!!(included&&selected),amount:selected&&Number.isFinite(amount)&&amount>=0?amount:null,pdfPage:selected?.[2]||rigidSystems[included]?.[2]||328};
   }
   let eligibleKeys=[],finishRows=allowed,manualRange='';
   const finishRules=root.HydroVismaraFinishRules?.[model];
   const shortSk=()=>['SK','SJ'].includes(model)&&Number(width.value)>=500&&Number(width.value)<780;
   const page={...p,matrix:allowed};
   const range=select('Plage tarifaire · '+name,[],fields);
   const widthConfirm=make('input');widthConfirm.type='checkbox';
   const widthVerify=labelled('J’ai vérifié la cote et la plage de référence sur le schéma du fabricant',widthConfirm,f);
   widthVerify.hidden=true;
   const opens=!!openingByModel[model]&&openingByModel[model]!=='none';
   const fixedCount=tallies[model]?.[1]||0;
   const split=make('div',undefined,'vismara-fields vismara-measures');
   let passage=null, secondLeafWidth=null, fixedWidths=[];
   if(opens){
    f.append(make('strong','Cotes de porte, de passage et de vitrages'),split);
    if(tallies[model]?.[0]===2)secondLeafWidth=numeric('Largeur souhaitée du deuxième vantail (mm) · '+name,'Facultatif',split);
    passage=numeric('Passage libre souhaité (mm) · '+name,'À confirmer avec le fabricant',split);
    fixedWidths=Array.from({length:fixedCount},(_,j)=>numeric('Largeur souhaitée du panneau fixe '+(j+1)+' (mm) · '+name,'Facultatif',split));
    f.append(make('p','Cotes souhaitées à faire valider par Vismara. Le passage libre n’est pas la largeur du vantail. Les adaptations ne sont pas incluses automatiquement dans le prix.','vismara-tip'));
   }
   const doorWidth=numeric('Largeur réelle de la porte (mm) · '+name,'Facultatif',opens?split:fields);
   const doorWrap=doorWidth.parentElement;doorWrap.hidden=!opens;
   if(opens)split.prepend(doorWrap);
   const doorHint=make('small','','vismara-width-limits');doorWrap.append(doorHint);
   if(model==='LM')f.append(make('p','Linea LM : hors demande spéciale, porte d’environ la moitié de l’ensemble, max. 800 mm. Le tarif p. 157 prévoit un supplément pour une largeur spéciale du fixe, à confirmer.','vismara-tip'));
   const hingeConfirm=make('input');hingeConfirm.type='checkbox';
   const hingeWrap=labelled('Compatibilité et troisième charnière vérifiées (tarif p. 88)',hingeConfirm,f);hingeWrap.hidden=true;
   const hingeLink=make('a','Schéma de faisabilité · p. 88');hingeLink.href=urlFor(data,90);hingeLink.target='_blank';hingeLink.rel='noopener noreferrer';hingeWrap.append(hingeLink);
   const widthOptions=uniq(allowed.map(key)).map(k=>{
    const [mode,ref,d]=JSON.parse(k);
    return {k,mode,label:ref+' · '+mode+(d?' · '+d:''),bands:widthBands(rule,k,installation)};
   });
   const available=widthSummary(widthOptions.map(x=>x.bands[0]));
   const second=widthSummary(widthOptions.map(x=>x.bands[1]));
   const boundsCopy=available?'Largeur chiffrable : '+available.join(' à ')+' mm selon la plage tarifaire.':'Largeur : vérifier au plan fabricant.';
   const specialWidth=model==='F2'?' De 900 à 979 mm : fabrication spéciale, +10 % sur F2 98 à confirmer (tarif p. 79).':model==='LM'?' De 1 200 à 1 379 mm : fabrication spéciale à confirmer (tarif p. 157).':model==='LN'?' De 500 à 649 mm : fabrication spéciale à confirmer (tarif p. 149).':'';
   width.parentElement.append(make('small',boundsCopy+specialWidth+(['SK','SJ'].includes(model)?' De 500 à 779 mm : sans supplément de largeur (base de la première plage sur mesure). En dessous : sur demande.':''),'vismara-width-limits'));
   if(longWidth&&second)longWidth.parentElement.append(make('small','Côté long : '+second.join(' à ')+' mm selon le côté court.','vismara-width-limits'));
   function onWidths(){
    const prior=range.value,w=Number(width.value),l=Number(longWidth?.value);
    const matches=widthOptions.filter(v=>!w||!v.bands.length||
     (inside(w,v.bands[0])&&(!v.bands[1]||!l||inside(l,v.bands[1]))));
    const known=matches.filter(v=>v.bands.length);
    const relevantForWidth=w&&known.length?known:matches;
    const customHeight=model==='SK'&&Number(height.value)>0&&Number(height.value)!==2000;
    const relevant=customHeight?relevantForWidth.filter(v=>v.mode!=='Standard'):relevantForWidth;
    const priorStandard=relevant.find(v=>v.k===prior&&v.mode==='Standard');
    const standard=relevant.find(v=>v.mode==='Standard');
    const keep=(priorStandard||standard||relevant.find(v=>v.k===prior))?.k;
    manualRange='';eligibleKeys=relevant.map(v=>v.k);
    finishRows=verifiedFinishRows(allowed.filter(r=>eligibleKeys.includes(key(r))),finishRules,w);
    page.matrix=finishRows;
    fill(range,relevant.map(v=>[v.k,v.label]),keep);
    widthConfirm.checked=false;hingeConfirm.checked=false;
    onRange();
   }
   const profile=select('Profil de '+name,[],fields), glass=select('Verre de '+name,[],fields);
   const variant=select('Ligne tarifaire de '+name,[],fields);variant.parentElement.hidden=true;
   const ledArea=make('div',undefined,'vismara-radiante');f.append(ledArea);
   let radiante=null,radConfirm=null;
   if(data.radiante.models.includes(model)){
    radiante=select('Option Radiante pour '+name,[['','Sans paroi chauffante'],...data.radiante.bands.map(b=>[b.ref,b.label+' · '+euros(b.price)+' HT'])],ledArea);
    radConfirm=make('input');radConfirm.type='checkbox';
    labelled('Cotes, hauteur et profilé AS20 s’il est requis vérifiés (p. 316–317)',radConfirm,ledArea);
    radConfirm.parentElement.hidden=true;
    radiante.onchange=()=>{radConfirm.checked=false;radConfirm.parentElement.hidden=!radiante.value;refresh()};
    radConfirm.oninput=refresh;
   }
   const detail=make('p','','vismara-tip');f.append(detail);
   const decorationConfirm=make('input');decorationConfirm.type='checkbox';
   const decorationWrap=labelled('Fabricant : compatibilité du décor et base verre 04 confirmées',decorationConfirm,f);decorationWrap.hidden=true;
   decorationConfirm.onchange=refresh;
   if(model==='SK'){
    const sheet=make('details',undefined,'vismara-f2-supplements');
    sheet.append(make('summary','Tous les suppléments SK · tarif p. 131'),
     make('p','Verre : TPA +155 € HT (SK 78–97), +213 € HT (SK 98–199), hors Timeless 05 ; sérigraphie +155 € HT (D50 ≤ 1 800 mm, autres décors ≤ 1 400 mm) ; Personal Glass +259 € HT (≤ 1 570 mm) ; dépoli à l’acide +535 € HT (≤ 1 990 mm) ; verre 34 +20 % sur le 08 satiné (jusqu’à SK 157).'),
     make('p','Profilés : +25 % sur le 21 pour 15, 33, 38, 73, 84, 23, 43, 52, 53, 54 et 59 ; +1 098 € HT pour 34 et 35.'),
     make('p','Fabrication : hauteur sous 2 000 mm +5 % ; au-dessus, jusqu’à 2 300 mm +15 %, puis jusqu’à 2 500 mm +40 %. Largeur de 500 à 779 mm : sans supplément de largeur. Angle R300 : +339 € HT.'),
     make('p','Porte-serviettes PST / PSR : selon largeur et finition. Radiante : chiffrage séparé. Verre 11 : jusqu’à SK 158 (158 à 160 cm). Sur demande : Securplus stratifié, autres cotes, découpes et configurations spéciales.'));
    sourceOption(sheet,'Consulter les suppléments SK et les plans spéciaux',p.pdfPage);f.append(sheet);
   }
   const referenceInfo=make('p',undefined,'vismara-reference-result');
   referenceInfo.hidden=true;
   const manualCode=make('input');
   manualCode.placeholder='Saisir uniquement la référence confirmée par Vismara';
   const manualCodeWrap=labelled('Référence produit confirmée · '+name,manualCode,f);
   manualCodeWrap.hidden=true;
   manualCode.oninput=refresh;
   f.append(referenceInfo);
   function finishLabel(code,kind){
    const labels=kind==='profiles'?data.profileLabels:data.glassLabels;
    const rows=finishRows.filter(r=>r[kind].includes(code)&&(kind==='profiles'||r.profiles.includes(profile.value)));
    const derived=rows.find(r=>r.finishSupplement?.code===code)?.finishSupplement;
    const label=labels[code]||(derived?.label?(kind==='glasses'?(code==='SECURPLUS_CUSTOM'?'':(labels[derived.base]||derived.base)+' · ')+derived.label:derived.label):'Code fabricant');
    const limited=rows.length&&rows.every(r=>r.type!=='Standard');
    const supplement=rows.length&&rows.every(r=>r.finishSupplement?.kind===(kind==='profiles'?'profile':'glass'));
    const unpriced=rows.length&&rows.every(r=>r.unpriced);
    return code+' · '+label+(unpriced?' · à confirmer':supplement?' · avec supplément':limited&&eligibleKeys.some(k=>JSON.parse(k)[0]==='Standard')?' · sur mesure':'');
   }
   function onGlass(){
    const choices=finishRows.filter(r=>r.profiles.includes(profile.value)&&r.glasses.includes(glass.value));
    if(!choices.some(r=>key(r)===manualRange))manualRange='';
    const preferred=choices.find(r=>key(r)===manualRange)||choices.find(r=>r.type==='Standard'&&!r.unpriced)||
     choices.find(r=>key(r)===range.value&&!r.unpriced)||choices.find(r=>!r.unpriced)||choices[0];
    if(preferred)range.value=key(preferred);
    const a=choosePricing(page,range.value,profile.value,glass.value,'');
    variant.parentElement.hidden=!a.variants?.length;
    fill(variant,a.variants?.length?[['','Vérifier et choisir la ligne du PDF…'],...a.variants.filter(r=>!r.unpriced).map(r=>[priceKey(r),'Ligne '+r.row+' · '+euros(r.price)+' HT'+(r.note?' · '+r.note:'')])]:[]);
    if(radiante){
     ledArea.hidden=glass.value!==data.radiante.glass;
     if(ledArea.hidden){radiante.value='';radConfirm.checked=false;radConfirm.parentElement.hidden=true;}
    }
    refresh();
   }
   function onProfile(){
    const rows=finishRows.filter(r=>r.profiles.includes(profile.value));
    const allowedGlass=uniq(rows.flatMap(r=>r.glasses));
    const current=rows.find(r=>key(r)===range.value)?.glasses?.[0];
    fill(glass,allowedGlass.map(g=>[g,finishLabel(g,'glasses')]),glass.value||current);onGlass();
   }
   function onRange(){
    const current=finishRows.find(r=>key(r)===range.value)?.profiles?.[0];
    fill(profile,uniq(finishRows.flatMap(r=>r.profiles)).map(k=>[k,finishLabel(k,'profiles')]),profile.value||current);
    onProfile();
   }
   range.onchange=()=>{
    manualRange=range.value;widthConfirm.checked=false;hingeConfirm.checked=false;decorationConfirm.checked=false;
    const group=finishRows.filter(r=>key(r)===manualRange), current=group.find(r=>r.profiles.includes(profile.value)&&r.glasses.includes(glass.value));
    if(!current&&group.length){
     const compatible=group.find(r=>r.profiles.includes(profile.value)&&!r.unpriced)||group[0];
     profile.value=compatible.profiles[0];
     // onProfile will refill the list with the first compatible glass for this range.
     glass.value='';
    }
    onRange();
   };
   profile.onchange=()=>{decorationConfirm.checked=false;onProfile()};glass.onchange=()=>{decorationConfirm.checked=false;onGlass()};variant.onchange=refresh;
   width.oninput=()=>{decorationConfirm.checked=false;onWidths()};if(longWidth)longWidth.oninput=onWidths;
   height.oninput=()=>{hingeConfirm.checked=false;decorationConfirm.checked=false;if(model==='SK')onWidths();else refresh()};
   side.onchange=widthConfirm.onchange=hingeConfirm.onchange=refresh;
   for(const input of [doorWidth,secondLeafWidth,passage,...fixedWidths].filter(Boolean))input.oninput=refresh;
   onWidths();
   return ()=>{
    delete f.dataset.priceBlocker;
    referenceInfo.hidden=manualCodeWrap.hidden=true;
    const blocked=message=>{detail.textContent=message;f.dataset.priceBlocker=model+' : '+message;return null};
    const selection=choosePricing(page,range.value,profile.value,glass.value,variant.value);
    let r=selection.row;
    const decorRule=model==='SK'&&!r&&glass.value.startsWith('04')&&finishRules?.glasses?.find(g=>['screenprint','personal','etched'].includes(g.kind)&&g.codes.includes(glass.value.slice(2)));
    const decorBase=decorRule&&choosePricing(page,range.value,profile.value,'04','').row;
    const decorAmount=decorRule&&decorBase&&finishGeometry(decorRule,decorBase,Number(width.value))==='ok'?decorRule.amount:null;
    decorationWrap.hidden=decorAmount===null;
    if(decorAmount!==null&&decorationConfirm.checked){
     r={...decorBase,price:(cent(decorBase.price)+cent(decorAmount))/100,
      finishSupplement:{kind:'glass',base:'04',code:glass.value.slice(2),label:decorRule.label+' '+glass.value.slice(2),amount:decorAmount,pdfPage:decorRule.pdfPage}};
    }
    const orderOptions=orderOptionSelection(profile.value);
    const cap=orderOptions.find(o=>o.kind==='mopa'),reduced=orderOptions.find(o=>o.code==='AS10');
    const chosenHandle=orderOptions.find(o=>o.kind==='handle');
    const rigidity=cap?null:rigiditySelection(r);
    if(cap)rig.hidden=true;

    fixedSpecialWrap.hidden=model!=='F2'||r?.type!=='Sur mesure';
    if(fixedSpecialWrap.hidden)fixedSpecial.checked=false;
    const specialFixedWidth=fixedSpecial.checked?230:0;
    if(shortSk())orderOptions.push({code:'larg-inf',kind:'width',label:'Largeur inférieure à 780 mm',amount:0,pdfPage:p.pdfPage});

    const units=dimensions(), widthOption=widthOptions.find(v=>v.k===range.value);
    widthVerify.hidden=!units||!widthOption||widthOption.bands.length>0;
    doorWrap.hidden=!opens;doorHint.textContent='';hingeWrap.hidden=true;
    if(!units){
     if(!Number(width.value)||longWidth&&!Number(longWidth.value))return blocked('Renseigner la largeur finie.');
     if(!Number(height.value))return blocked('Renseigner la hauteur finie.');
     if(!side.value)return blocked('Choisir le côté de pose.');
     return blocked('Vérifier les cotes saisies en millimètres.');
    }
    if(heightLimits.min!==null&&units.heightMm<heightLimits.min)return blocked('Hauteur '+units.heightMm+' mm hors tarif (min. '+heightLimits.min+' mm). Faisabilité et prix à confirmer auprès de Vismara.');
    if(!widthOption)return blocked('Aucune plage tarifaire ne correspond à la largeur saisie. '+boundsCopy+specialWidth);
    if(!widthVerify.hidden&&!widthConfirm.checked)return blocked('Vérifier la cote et la référence sur le plan fabricant.');
    if(!r&&decorAmount!==null)return blocked('Décor '+glass.value.slice(2)+' : +'+euros(decorAmount)+' HT. Confirmer la compatibilité et le tarif de base verre 04.');
    if(!r)return blocked(selection.manual?'Finition indiquée au tarif, prix ou compatibilité à confirmer auprès de Vismaravetro.':'Choisir la ligne tarifaire exacte dans le PDF.');
    if(cap&&!cap.ceilingMm)return blocked('Renseigner la hauteur exacte du receveur au plafond pour la patte MOPA.');
    if(reduced&&/^[A-Z0-9]+ \d+$/.test(r.range)&&widthOption.bands[0]?.[1]-widthOption.bands[0]?.[0]===20&&units.widthMm>widthOption.bands[0][0]+10)return blocked('Le profilé réduit AS10 ne permet que 10 mm d’extension. Choisir une plage adaptée ou le profilé normal.');
    if(orderOptions.some(o=>o.kind==='towel'&&!o.widthCm))return blocked('Choisir la largeur du porte-serviettes.');
    const h=heightPrice(rule,{height:units.heightMm,width:units.widthMm,doorWidth:Number(doorWidth.value),confirmation:hingeConfirm.checked,base:r.price});
    doorWrap.hidden=!opens&&!h.doorMax;hingeWrap.hidden=!h.confirm;
    doorHint.textContent=h.doorMax?'Obligatoire à cette hauteur : max. '+h.doorMax+' mm.':'';
    if(!h.ok){
     const max=rule?.above?.at(-1)?.max;
     return blocked(max&&units.heightMm>max?'Hauteur '+units.heightMm+' mm hors tarif (max. '+max+' mm). Faisabilité et prix à confirmer auprès de Vismara.':h.reason);
    }
    const desired=[doorWidth,secondLeafWidth,passage,...fixedWidths].filter(Boolean);
    const bad=desired.find(input=>input.validity.badInput||input.value&&(!Number.isInteger(Number(input.value))||Number(input.value)<=0||Number(input.value)>units.widthMm));
    if(secondLeafWidth?.value&&h.doorMax&&Number(secondLeafWidth.value)>h.doorMax)
     return blocked('À cette hauteur, la largeur du deuxième vantail ne doit pas dépasser '+h.doorMax+' mm.');
    if(bad)return blocked('Vérifier la cote « '+bad.getAttribute('aria-label').split(' · ')[0]+' » : elle doit être positive et ne pas dépasser la largeur finie.');
    const requested={...(doorWidth.value&&!h.doorMax?{doorWidthMm:Number(doorWidth.value)}:{}),
     ...(secondLeafWidth?.value?{secondLeafWidthMm:Number(secondLeafWidth.value)}:{}),
     ...(passage?.value?{clearPassageMm:Number(passage.value)}:{}),
     ...(fixedWidths.some(input=>input.value)?{fixedPanelWidthsMm:fixedWidths.map(input=>input.value?Number(input.value):null)}:{})};
    const hasRequested=Object.keys(requested).length>0;
    const surcharge=h.pct?' · Hauteur spéciale +'+h.pct+' % ('+euros(h.amount)+' HT)':h.special?' · Hauteur spéciale sans supplément':'';
    const tpaBase=glass.value.match(/^(\d{2})TPA$/)?.[1];
    let finishSupplement=r.finishSupplement;
    if(!finishSupplement&&tpaBase){
     const bases=uniq(finishRows.filter(row=>key(row)===key(r)&&row.profiles.includes(profile.value)&&row.glasses.includes(tpaBase)&&!row.unpriced).map(row=>cent(row.price)));
     if(bases.length===1&&cent(r.price)>bases[0])finishSupplement={
      kind:'tpa',code:'TPA',base:tpaBase,label:'Traitement TPA',amount:(cent(r.price)-bases[0])/100,pdfPage:p.pdfPage
     };
    }
    const finishExtra=finishSupplement?' · Supplément '+(finishSupplement.label||(finishSupplement.kind==='profile'?'profil':'verre'))+' '+euros(finishSupplement.amount)+' HT':'';

    detail.textContent=euros(h.price)+' HT'+finishExtra+surcharge+' · '+(r.note||'Tarif p. '+p.printedPage)+(hasRequested?' · Hors adaptations à confirmer':'');
    const band=radiante?.value?data.radiante.bands.find(x=>x.ref===radiante.value):null;
    if(band){
     const ranges={'R-78':[780,800],'R-88':[880,900],'R-78-87':[780,870],'R-88-98':[880,980]};
     if(ranges[band.ref]&&!inside(units.widthMm,ranges[band.ref]))return blocked('La largeur saisie ne correspond pas à cette plage Radiante.');
     if(reduced)return blocked('Vérifier le profilé Radiante avec Vismara avant de sélectionner un profilé réduit AS10.');
    }
    if(band&&!radConfirm?.checked)return blocked('Confirmer les conditions de l’option Radiante.');
    if(reduced&&r.type==='Sur mesure')reduced.review=true;
    if(cap&&rounded?.checked)cap.review=true;
    if(orderOptions.some(o=>o.kind==='towel'&&o.widthCm*10>=units.widthMm))return blocked('La largeur du porte-serviettes doit être inférieure à la largeur de l’élément.');
    const generated=orderReference(model,r,{...units,profile:profile.value,glass:tpaBase||glass.value,handle:chosenHandle?.code,mopa:!!cap});
    const keyNow=JSON.stringify([units.widthMm,units.longWidthMm,units.side,profile.value,glass.value,range.value,chosenHandle?.code,!!cap]);
    if(manualCode.dataset.configuration!==keyNow){manualCode.value='';manualCode.dataset.configuration=keyNow;}
    manualCodeWrap.hidden=!!generated;
    const typed=manualCode.value.trim();
    const productReference=generated||typed;
    referenceInfo.hidden=false;
    referenceInfo.textContent=productReference?'Référence produit : '+productReference:'Référence produit à confirmer. La plage ci-dessus sert uniquement au prix.';
    return {model,reference:productReference||model+' · réf. à confirmer',productReference:productReference||null,tariffRange:r.range,type:r.type,...units,price:h.price,basePrice:r.price,
     ...(h.special?{heightSupplement:{percent:h.pct,amount:h.amount,pdfPage:h.pdfPage,technicalPdfPage:h.technicalPdfPage}}:{}),
     ...(h.doorMax?{doorWidthMm:Number(doorWidth.value)}:{}),
     ...(hasRequested?{requestedDimensions:requested}:{}),
     ...(orderOptions.length?{orderOptions}:{}),...(rigidity?{rigidity}:{}),...(specialFixedWidth?{specialFixedWidth}:{}),
     ...(finishSupplement?{finishSupplement}:{}),
     profile:profile.value,glass:glass.value,note:r.note||'',pdfPage:p.pdfPage,manual:!!selection.variants||!!(decorRule&&decorationConfirm.checked),
     ...(band?{radiante:{reference:'R-'+model,label:band.label,price:band.price}}:{})};
   };
  }
  function selectRecipe(option){
   const stage=++priceStage;
   recipe=option;pickers=[];partsHost.replaceChildren();
   first.hidden=!recipe;detailTitle.hidden=!recipe?.codes.length;
   imgHost.replaceChildren();
   dimsWarning.hidden=extraBox.hidden=aside.hidden=!recipe?.codes.length;
   foot.hidden=!recipe;
   if(recipe){
    follow.href=urlFor(data,recipe.pdfPage);follow.textContent='Plan d’implantation fabricant · p. '+recipe.printedPage;
    if(root.HydroVismaraPhotos?.get?.(recipe.collection)){
     imgHost.append(picture(recipe.collection),make('small','Visuel illustratif de la collection'));
    }
    if(recipe.codes.length&&root.HydroVismaraDiagrams?.recipes?.[recipe.id]){
     const technical=make('section',undefined,'vismara-selected-diagram');
     technical.append(make('strong','Schéma de l’assemblage'),diagram(recipe));
     imgHost.prepend(technical);
    }
    if(!recipe.codes.length){const warning=make('p','Découpes, sous-pente, installations PMR et autres réalisations spéciales : faisabilité et prix à confirmer auprès du fabricant. Aucun tarif indicatif ne sera ajouté.','vismara-alert');warning.tabIndex=-1;partsHost.append(warning);}
    else if(recipe.codes.every(code=>data.pages?.some(row=>row.model===code)))pickers=recipe.codes.map(component);
    else{
     const status=make('p','Chargement du tarif de cet assemblage…','vismara-tip');status.setAttribute('role','status');
     const retry=make('button','Réessayer le tarif','btn ghost');retry.type='button';retry.hidden=true;
     partsHost.append(status,retry);
     async function prices(){
      status.textContent='Chargement du tarif de cet assemblage…';retry.hidden=true;refresh();
      try{
       const scoped=await loadRecipeTariff(option);
       if(stage!==priceStage||!ov.isConnected)return;
       const pages=[...new Map([...(data.pages||[]),...scoped.pages].map(row=>[row.model,row])).values()];
       Object.assign(data,{pages,glassLabels:scoped.glassLabels,profileLabels:scoped.profileLabels,radiante:scoped.radiante});
       partsHost.replaceChildren();pickers=option.codes.map(component);refresh();
      }catch(error){
       if(stage!==priceStage||!ov.isConnected)return;
       status.textContent=(error?.name==='TypeError'?'Le tarif Vismara n’a pas pu être téléchargé.':String(error?.message||'Le tarif n’a pas pu être chargé.'))+' Ton choix est conservé.';
       retry.hidden=false;refresh();
      }
     }
     retry.onclick=prices;void prices();
    }
   }else follow.removeAttribute('href'),follow.textContent='';
   refresh();
  }
  function optionText(o){
   return o.label+(o.ceilingMm?' · hauteur receveur-plafond '+o.ceilingMm+' mm':'')+' · '+
    (o.included?'inclus':o.amount===null?'plus-value à confirmer, non incluse':o.amount===0?'sans supplément':'+'+euros(o.amount)+' HT')+(o.review?' · faisabilité à confirmer':'');
  }
  function refresh(){
   const p=pickers.map(fn=>fn());
   const extras=Number(extra.value), label=extraDesc.value.trim();
   const ready=!!recipe&&p.length===recipe.codes.length&&p.length>0&&p.every(Boolean)&&Number.isFinite(extras)&&extras>=0&&(!extras||!!label);
   add.disabled=!ready;
   add.hidden=!!recipe&&!recipe.codes.length;
   preview.replaceChildren(make('h3','Références et prix HT'));
   for(const a of p.filter(Boolean)){
    preview.append(make('p',a.reference+' · '+euros((a.basePrice??a.price)-(a.finishSupplement?.amount||0))));
    if(a.tariffRange)preview.append(make('p','Plage tarifaire : '+a.tariffRange,'vismara-tip'));
    if(a.finishSupplement)preview.append(make('p','Supplément '+(a.finishSupplement.kind==='profile'?'profil '+a.finishSupplement.code:(a.finishSupplement.label||a.finishSupplement.code))+' · +'+euros(a.finishSupplement.amount)+' HT'));
    if(a.heightSupplement)preview.append(make('p','Hauteur '+a.heightMm+' mm · '+(a.heightSupplement.percent?'+'+a.heightSupplement.percent+' % · '+euros(a.heightSupplement.amount)+' HT':'sans supplément')));
    if(a.specialFixedWidth)preview.append(make('p','Largeur spéciale du fixe · +'+euros(a.specialFixedWidth)+' HT'));
    if(a.rigidity?.included)preview.append(make('p',a.rigidity.included+' inclus'+(a.rigidity.replacement?' dans la fourniture de base':'')));
    if(a.rigidity?.selected)preview.append(make('p',a.rigidity.selected+(a.rigidity.replacement?' en remplacement':' en option')+' · '+(a.rigidity.amount===null?'plus-value à confirmer':'+'+euros(a.rigidity.amount)+' HT')));
    for(const o of a.orderOptions||[])preview.append(make('p',optionText(o)));
    if(a.radiante)preview.append(make('p',a.radiante.reference+' · '+euros(a.radiante.price)));
   }
   if(extras>0&&label)preview.append(make('p',label+' · '+euros(extras)));
   const total=p.every(Boolean)&&p.length?(cent(totals(p))+cent(extras||0))/100:null;
   const blocker=partsHost.querySelector('[data-price-blocker]')?.dataset.priceBlocker;
   const pending=partsHost.querySelector('[role="status"]')?.textContent;
   note.textContent=total===null?(blocker||pending||'Sélectionner et vérifier les éléments pour chiffrer'):
    (extras>0&&!label?'Renseigner le motif du supplément · ':'')+euros(total)+' HT · ensemble hors remise'+(p.some(x=>x?.requestedDimensions||optionPending(x)||x?.rigidity?.selected&&x.rigidity.amount===null)?' · hors adaptations à confirmer':'');
   return ready?{p,total,extras,label}:null;
  }
  extra.oninput=extraDesc.oninput=refresh;
  add.onclick=()=>{
   const check=refresh();if(!check)return;
   const {p,total,extras,label}=check;
   const heightSupplements=p.reduce((s,x)=>s+cent(x.heightSupplement?.amount||0),0)/100;
   const ref=p.map(x=>x.reference).join(' + '),photo=root.HydroVismaraPhotos?.get?.(recipe.collection)||'';
   const finish=p.map(x=>x.finish||x.profile+' / '+x.glass).join(' · ');
   const standardParts=p.map(x=>{
    const d=x.requestedDimensions;
    const requested=[d?.doorWidthMm?'vantail '+d.doorWidthMm+' mm':'',d?.secondLeafWidthMm?'vantail 2 '+d.secondLeafWidthMm+' mm':'',d?.clearPassageMm?'passage libre '+d.clearPassageMm+' mm':'',
     ...(d?.fixedPanelWidthsMm||[]).map((w,i)=>w?'fixe '+(i+1)+' '+w+' mm':'')].filter(Boolean);
    return x.model+(x.dimensions?' ('+x.dimensions+')':'')+(requested.length?' · Cotes souhaitées à confirmer, hors adaptations : '+requested.join(', '):'');
   }).join(' + ');
   const accessorySupplements=p.reduce((sum,x)=>sum+cent(x.specialFixedWidth||0)+cent(x.rigidity?.amount||0)+optionAmount(x),0)/100;
   const accessories=p.flatMap(x=>{
    const r=x.rigidity;
    return [
     ...(x.orderOptions||[]).map(optionText),
     x.heightSupplement?.amount?'Hauteur spéciale : +'+euros(x.heightSupplement.amount)+' HT':null,
     x.finishSupplement?.amount?(x.finishSupplement.label||x.finishSupplement.code)+' : +'+euros(x.finishSupplement.amount)+' HT':null,
     r?.selected?r.selected+(r.replacement?' en remplacement de '+r.included:' en option')+' ('+(r.amount===null?'plus-value à confirmer, non incluse':euros(r.amount)+' HT')+')':r?.included?r.included+' inclus':null,
     x.specialFixedWidth?'Largeur spéciale du fixe : +'+euros(x.specialFixedWidth)+' HT':null
    ].filter(Boolean);
   });
   const first=p[0], radiante=p.filter(x=>x.radiante).map(x=>x.radiante.reference);
   try{
    save({...source,manufacturer:'Vismaravetro',collection:title(recipe.collection),reference:ref,
     designation:title(recipe.collection)+' · '+data.typologies[recipe.type]+' · '+standardParts+(radiante.length?' + Radiante':'')+(accessories.length?' · '+accessories.join(' · '):''),
     finish,vat:'HT',price:total,totalPrice:total,purchaseDiscount:data.purchaseDiscount,
     image:photo,imageSource:photo?'Vismaravetro officiel · visuel de collection illustratif':'',
     pricingStatus:p.some(x=>x.manual)?'vismara-2027-verified-manual':'vismara-2027-matrix',
     pricingSource:data.source+' · '+uniq(p.map(x=>'p. '+(x.pdfPage-2))).join(', '),
     technicalSheetUrl:'',technicalSheetType:'',technicalSheetLabel:'',
     configurationDocuments:configurationDocuments(data,recipe.codes,recipe.pdfPage),
     showerConfiguration:{model:recipe.codes.join('+'),year:2027,installation:recipe.type,collection:recipe.collection,
      sourcePdfPage:first.pdfPage,sourceRecipePage:recipe.pdfPage,basePrice:(cent(totals(p))-cent(heightSupplements)-cent(accessorySupplements))/100,heightSupplements,supplements:extras,accessorySupplements,
      supplementDescription:label,reference:ref,finish,dimensions:p.map(x=>x.model+': '+x.dimensions).join(' | '),components:p,manualPriceReview:p.some(x=>x.manual||x.requestedDimensions||optionPending(x)||x.tariffRange&&!x.productReference||x.rigidity?.selected&&x.rigidity.amount===null)}},roomId);
    ov.remove();
   }catch(error){note.textContent=error.message||String(error)}
  };
  chooseInstallation('');
  layoutPicker.querySelector('button')?.focus();
 }
 async function open(source,roomId,save){
  if(!root?.document||typeof save!=='function')throw Error('Configurateur indisponible');
  const doc=root.document;
  const existing=doc.getElementById('vismaraTariffModal');
  if(existing)return existing;
  const opener=doc.activeElement;
  const ov=doc.createElement('div');ov.id='vismaraTariffModal';ov.className='v1153-overlay vismara-2027-overlay';
  const style=doc.createElement('style');style.textContent=`
   .vismara-2027-overlay .vismara-load-body{padding:18px 24px}
   .vismara-2027-overlay .vismara-load-body button{margin-top:12px}
   .vismara-2027-overlay [hidden]{display:none!important}
   .vismara-2027-overlay .vismara-modal{width:min(96vw,1150px);max-width:1150px;display:grid;grid-template-rows:auto minmax(0,1fr) auto;max-height:92dvh;background:#fff;overflow:hidden}
   .vismara-2027-overlay header h2,.vismara-2027-overlay header p{margin:4px 0}
   .vismara-2027-overlay .vismara-layout{display:grid;grid-template-columns:minmax(0,1fr) 265px;gap:14px;overflow:auto;min-height:0;padding:16px;overscroll-behavior:contain}
   .vismara-2027-overlay .vismara-choosing,.vismara-2027-overlay .vismara-layout:has(aside[hidden]){grid-template-columns:1fr}
   .vismara-2027-overlay .vismara-plans{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));gap:10px}
   .vismara-2027-overlay .vismara-plan{display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;padding:8px;color:#213b44;background:#f8fbfc;border:1px solid #c9d9df;border-radius:8px;cursor:pointer}
   .vismara-2027-overlay .vismara-plan:hover,.vismara-2027-overlay .vismara-plan:focus-visible{background:#e8f4f6;outline:2px solid #00738a;outline-offset:1px}
   .vismara-2027-overlay .vismara-plan svg{width:min(120px,100%);height:auto}
   .vismara-2027-overlay .vismara-official-icon{display:grid;place-items:center;aspect-ratio:156/142;width:min(100%,108px);background-repeat:no-repeat}
   .vismara-2027-overlay .vismara-width-stage{margin:8px 0 20px}
   .vismara-2027-overlay .vismara-width-search{max-width:400px}
   #vismaraTariffModal .vismara-height-limits,.vismara-2027-overlay .vismara-width-limits{color:#254650;font-weight:600}
   .vismara-2027-overlay .vismara-opening-stage{margin:8px 0 20px}
   .vismara-2027-overlay .vismara-opening-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
   .vismara-2027-overlay .vismara-opening-heading h3{margin:0}
   .vismara-2027-overlay .vismara-opening-card{justify-content:center;min-height:110px}
   .vismara-2027-overlay .vismara-opening-card .vismara-official-icon{width:min(100%,112px);flex-shrink:0}
   .vismara-2027-overlay .vismara-plan small{margin-top:auto;color:#435962}
   .vismara-2027-overlay .vismara-step-summary{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
   .vismara-2027-overlay .vismara-visual-stage{margin:8px 0 16px}
   .vismara-2027-overlay .vismara-opening-filters{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(126px,100%),175px));gap:10px;margin-top:8px}
   @media(max-width:460px){.vismara-2027-overlay .vismara-opening-filters{grid-template-columns:repeat(2,minmax(0,1fr))}}
   .vismara-2027-overlay .vismara-opening-stage [aria-pressed="true"]{background:#e8f4f6;border-color:#00738a;color:#163d46}
   .vismara-2027-overlay .vismara-card-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(150px,100%),1fr));gap:12px}
   .vismara-2027-overlay .vismara-choice-card{padding:0 0 10px;display:flex;flex-direction:column;align-items:stretch;text-align:left;overflow:hidden;border:1px solid #d5dfe2;border-radius:10px;background:#fff;color:#213b44;cursor:pointer}
   .vismara-2027-overlay .vismara-choice-card:hover,.vismara-2027-overlay .vismara-choice-card:focus-visible{outline:2px solid #00738a;outline-offset:1px}
   .vismara-2027-overlay .vismara-choice-card>strong,.vismara-2027-overlay .vismara-choice-card>small{margin:5px 10px 0}
   .vismara-2027-overlay .vismara-choice-card>small{line-height:1.35;color:#435962}
   .vismara-2027-overlay .vismara-collection-media{aspect-ratio:4/3;display:grid;place-items:center;overflow:hidden;background:#eaf0f1}
   .vismara-2027-overlay .vismara-collection-tile{width:100%;height:100%;background-repeat:no-repeat}
   .vismara-2027-overlay .vismara-collection-placeholder{width:100%;display:grid;place-items:center;gap:3px;color:#435962}
   .vismara-2027-overlay .vismara-collection-placeholder svg{max-width:95px}
   .vismara-2027-overlay .vismara-collection-media img{width:100%;height:100%;object-fit:cover}
   .vismara-2027-overlay .vismara-collection-media svg,.vismara-2027-overlay .vismara-assembly-card>svg{width:100%;max-height:120px}
   .vismara-2027-overlay .vismara-diagram-tile{display:flex;flex-direction:column;justify-content:center;align-items:center;width:min(100%,165px);aspect-ratio:156/142;align-self:center;background-repeat:no-repeat}
   .vismara-2027-overlay .vismara-diagram-tile svg{width:85%;max-height:90px}
   .vismara-2027-overlay .vismara-choice-summary{background:#f2f7f8;border-radius:8px;margin:9px 0;padding:9px 12px}
   .vismara-2027-overlay .vismara-choice-summary strong{display:block}
   .vismara-2027-overlay .vismara-choice-actions{display:flex;flex-wrap:wrap;gap:7px}
   .vismara-2027-overlay{box-sizing:border-box}
   #vismaraTariffModal .vismara-modal{width:min(100%,1180px);max-width:1180px;min-width:0;margin:0}
   .vismara-2027-overlay .vismara-layout>section{min-width:0}
   .vismara-2027-overlay .vismara-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
   .vismara-2027-overlay label{display:grid;gap:3px;margin:6px 0;font-size:12px}
   .vismara-2027-overlay select,.vismara-2027-overlay input:not([type=checkbox]){width:100%;min-width:0;padding:8px;border:1px solid #cdd8dd;background:#fff;color:#1f3038;border-radius:6px;font:inherit}
   .vismara-2027-overlay fieldset,.vismara-2027-overlay aside section{min-width:0;margin:10px 0;padding:12px;border:1px solid #dfe5e7;border-radius:8px;background:#fafcfc}
   .vismara-2027-overlay legend{font-weight:700;color:#254650}
   .vismara-2027-overlay .vismara-photo img{width:100%;max-height:245px;object-fit:contain}
   .vismara-2027-overlay .vismara-aside{font-size:12px}
   .vismara-2027-overlay .vismara-tip,.vismara-2027-overlay .vismara-alert{font-size:12px;line-height:1.45}
   .vismara-2027-overlay .vismara-alert{padding:9px;background:#fff8e7;color:#614819}
   .vismara-2027-overlay footer{background:#fff;justify-content:space-between}
   #vismaraTariffModal .vismara-modal footer .btn:disabled{background:#e8e4de!important;color:#59534a!important;cursor:not-allowed;opacity:1!important;box-shadow:none!important}
   #vismaraTariffModal .vismara-catalogue-options{margin:12px 0;padding:12px;border:1px solid #d5dfe2;border-radius:8px;display:grid;gap:8px}
   #vismaraTariffModal .vismara-handle-gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px}
   #vismaraTariffModal .vismara-handle-gallery:empty{display:none}
   #vismaraTariffModal .vismara-handle-art{display:block;width:100%;aspect-ratio:9/7;background-size:400% 100%;background-repeat:no-repeat}
   #vismaraTariffModal .vismara-handle-card[aria-pressed="true"]{border:2px solid #00738a}
   #vismaraTariffModal .vismara-rigidity,#vismaraTariffModal .vismara-f2-supplements{margin:12px 0;padding:8px 10px;border:1px solid #d5dfe2;border-radius:8px}
   #vismaraTariffModal .vismara-rigidity summary,#vismaraTariffModal .vismara-f2-supplements summary{cursor:pointer;font-weight:650}
   #vismaraTariffModal .vismara-rigidity-art{display:grid;place-items:center;width:100%;aspect-ratio:7/4;background-repeat:no-repeat;background-color:white}
   #vismaraTariffModal .vismara-rigidity-card[aria-pressed="true"]{border:2px solid #00738a}
   #vismaraTariffModal .vismara-reference-result{font-weight:700;color:#254650}
   #vismaraTariffModal .vismara-component>strong{display:block;margin-top:8px}
   .vismara-2027-overlay .vismara-total{font-weight:700;color:#254650}
   @media(max-width:720px){.vismara-2027-overlay .vismara-layout{grid-template-columns:1fr}}
   @media(max-width:460px){.vismara-2027-overlay .vismara-fields{grid-template-columns:1fr}}
  `;
  const photos=loadIllustration(root.HydroVismaraPhotos?.atlas?.src);
  const assemblyArtwork=loadArtwork('/vismara-2027-media/assemblages.webp');
  const pictograms=loadArtwork('/vismara-2027-media/official-pictograms.webp');
  const browse=root.HydroVismaraBrowse;
  if(browse?.year===2027&&browse.typologies&&browse.recipes?.length){
   ov.append(style);doc.body.append(ov);
   try{ui(ov,{...browse},source,roomId,save,opener,photos,assemblyArtwork,pictograms)}
   catch(error){ov.remove();throw error}
   return ov;
  }
  const frame=doc.createElement('div');frame.className='v1153-modal';
  frame.setAttribute('role','dialog');frame.setAttribute('aria-modal','true');
  frame.setAttribute('aria-label','Configurateur Vismaravetro 2027');
  const head=doc.createElement('header'),h=doc.createElement('h2'),close=doc.createElement('button');
  h.textContent='Configurer une installation Vismara';
  close.type='button';close.className='icon';close.textContent='×';close.setAttribute('aria-label','Fermer');
  const dismiss=()=>{ov.remove();if(opener?.isConnected)opener.focus()};
  close.onclick=dismiss;
  frame.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismiss()}});
  head.append(h,close);
  const body=doc.createElement('div');body.className='vismara-load-body';
  const status=doc.createElement('p');status.setAttribute('role','status');
  const retry=doc.createElement('button');retry.type='button';retry.className='btn primary';retry.textContent='Réessayer';
  body.append(status,retry);frame.append(head,body);ov.append(style,frame);doc.body.append(ov);
  close.focus();
  async function attempt(){
   status.textContent='Chargement du tarif Vismara 2027…';retry.hidden=true;
   try{
    const data=await load();
    if(!ov.isConnected)return;
    ui(ov,data,source,roomId,save,opener,photos,assemblyArtwork,pictograms);frame.remove();
   }catch(error){
    if(!ov.isConnected)return;
    // Keep retry and dismissal available, even after a timeout or failed request.
    for(const node of [...ov.children])if(node!==style&&node!==frame)node.remove();
    status.textContent=(error?.name==='TypeError'?'Le tarif Vismara n’a pas pu être téléchargé.':String(error?.message||'Le tarif Vismara n’a pas pu être chargé.'))+' Tu peux réessayer.';
    retry.hidden=false;retry.focus();
   }
  }
  retry.onclick=attempt;
  void attempt();
  return ov;
 }
 return {open,load,configurationDocuments,choosePricing,eligibleRecipes,catalogCompatible,key,totals,heightPrice,widthBands,widthSummary,searchWidthIndex,orderReference,rigidityOffer,handleOffers,towelRate,verifiedFinishRows};
});
