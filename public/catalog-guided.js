/* Natural-language pilot: only canonical catalogue rows can match. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory();else root.HydroCatalogGuided=factory();
})(globalThis,()=>{
 const norm=x=>String(x??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’'–-]/g,' ').replace(/\s+/g,' ').trim();
 const rules={
  usage:{Lavabo:/\b(lavabo|lavatory|basin|vasque)\b/,Douche:/\b(douche|shower)\b/,Bain:/\b(bain|baignoire|bath)\b/,Cuisine:/\b(cuisine|kitchen|evier|sink)\b/,Bidet:/\bbidets?\b/},
  installation:{Mural:/\b(mural\w*|mur|wall\s*(mounted|mount|mtd))\b/,'Sur plage':/\b(sur plage|sur gorge|sur le lavabo|sur plan|deck\s*(mounted|mount|mtd)|sur table|sur banc)\b/},
  mounting:{Encastré:/\b(encastr\w*|concealed|built in)\b/,Apparent:/\b(apparent\w*|exposed)\b/},
  type:{Mitigeur:/\b(mitigeurs?|single lever|monocommande|one handle)\b/,Mélangeur:/\b(melangeurs?|two handles?)\b/,Thermostatique:/\b(thermostati\w*|thermostatic)\b/},
  tone:{Doré:/\b(dor\w*|gold|laiton|brass|or|champagne)\b/,Chrome:/\b(chrom\w*|chrome)\b/,Nickel:/\b(nickel)\b/,Inox:/\b(inox\w*|stainless steel)\b/,Bronze:/\b(bronze)\b/,Cuivre:/\b(cuivre\w*|copper)\b/,Noir:/\b(noir\w*|black)\b/,Blanc:/\b(blanc\w*|white)\b/},
  surface:{Brossé:/\b(bross\w*|brushed|spazzolat\w*)\b/,Mat:/\b(mat|mate|mats|mattes?|opaco)\b/,Poli:/\b(poli\w*|polished|brillan\w*|shiny|glossy)\b/,Patiné:/\b(patin\w*|vieilli\w*|antiqu\w*|aged)\b/},
  style:{Classique:/\b(classique|classic|croisillons?)\b/,Rétro:/\b(retro|vintage|art deco)\b/,'Contemporain doux':/\b(contemporain doux|contemporain|arrondi\w*)\b/,Minimaliste:/\b(minimaliste|minimal|epure\w*)\b/,Industriel:/\b(industriel\w*|industrial)\b/,Transitionnel:/\b(transitionnel\w*|transitional)\b/},
  detail:{Moleté:/\b(molet\w*|knurl\w*)\b/,Croisillon:/\b(croisillon\w*|crossbar|cross bar|crosshead)\b/,Rainuré:/\b(rainur\w*|cannel\w*|fluted|grooved)\b/}
 };
 const labels={usage:'Usage',installation:'Position',mounting:'Pose',type:'Type',tone:'Teinte',surface:'Aspect',style:'Style',detail:'Détail',finishLabel:'Finition déclarée',holes:'Percements',outlets:'Sorties',budget:'Prix public HT max.',brand:'Marque'};
 const collections={
  'lefroy brooks':{classic:['Classique','Rétro'],'belle aire':['Classique','Rétro'],mackintosh:['Rétro'],fifth:['Rétro'],xo:['Minimaliste']},
  dornbracht:{madison:['Classique','Rétro'],tara:['Classique'],mem:['Minimaliste'],meta:['Minimaliste'],vaia:['Contemporain doux','Transitionnel']},
  coalbrook:{bank:['Classique','Rétro','Industriel'],bay:['Contemporain doux'],decca:['Industriel'],domo:['Minimaliste']},
  hotbath:{chap:['Classique','Rétro'],archie:['Minimaliste'],'cobber x':['Industriel']},
  gessi:{origini:['Contemporain doux']},alpi:{london:['Classique','Rétro']},treemme:{romantica:['Classique','Rétro']}
 };
 const brands=['Lefroy Brooks','Dornbracht','Coalbrook','Hotbath','Alpi','Treemme','Gessi','Nicolazzi','Ritmonio','Zucchetti','Amphora'];
 const supported=new Set(brands.map(norm));
 const values=(s,re)=>Object.entries(re).filter(([,r])=>r.test(s)).map(([k])=>k);
 const numbers={un:1,une:1,mono:1,one:1,single:1,deux:2,two:2,due:2,trois:3,three:3,tre:3,quatre:4,four:4,quattro:4,cinq:5,five:5,cinque:5};
 const marker={holes:'trous?|percements?|holes?|fori|foro',outlets:'sorties?|voies?|outlets?|ways?|uscit[ae]|vi[ae]'};
 const names={holes:['1 trou','2 trous','3 trous','4 trous','5 trous'],outlets:['1 sortie','2 sorties','3 sorties','4 sorties','5 sorties']};
 const numeral='[1-5]|'+Object.keys(numbers).join('|');
 function counts(q,key){
  const found=[...q.matchAll(new RegExp('\\b('+numeral+')\\s+(?:'+marker[key]+')\\b','g'))];
  if(key==='holes'&&/\b(monotrou|monoforo)\b/.test(q))found.push(['','one']);
  const vals=[...new Set(found.map(r=>names[key][(numbers[r[1]]||Number(r[1]))-1]))];
  return vals;
 }
 function parse(raw){
  const q=norm(raw), f={};
  if(!q||/\b(carrelage|paroi|receveur|meuble|wc|toilettes|caniveau)\b/.test(q))return {filters:f,valid:false};
  for(const [key,re] of Object.entries(rules)){
   const v=values(q,re);if(v.length)f[key]=v;
  }
  if(/\b(?:annees? (?:19)?30|art deco)\b/.test(q))f.style=['Rétro'];
  if(/\b(?:laiton|brass)\s+(?:bross\w*|brushed)\b|\bbrushed brass\b/.test(q))f.finishLabel=['Laiton brossé'];
  if(/\b(pas|non|sans)\s+(trop\s+)?(brillant\w*|poli\w*)\b/.test(q))f.surface=['Brossé','Mat'];
  // Do not turn an exclusion into a positive criterion. The only supported
  // negative expression is the existing "pas / non / sans brillant".
  const unsupportedNegation=q.replace(/\b(?:pas|non|sans)\s+(?:trop\s+)?(?:brillant\w*|poli\w*)\b/g,' ');
  if(/\b(?:pas|non|sans|hors|sauf|ni|eviter|exclur\w*)\b/.test(unsupportedNegation))return {filters:{},valid:false,unsupported:true};
  const b=q.match(/(?:moins de|jusqu a|max(?:imum)?|budget(?: de)?|sous)\s*(\d{1,5}(?:[.,]\d{1,2})?)\s*(?:€|eur\b|euros?\b)/);
  if(b&&Number(b[1].replace(',','.'))>0)f.budget=Number(b[1].replace(',','.'));
  const maker=brands.find(x=>(' '+q+' ').includes(' '+norm(x)+' '));if(maker)f.brand=[maker];
  // Only definite, explicit quantities. No dimensions inferred from product names.
  if(/\d\s*(?:mm|cm|m)\b|\d\s*[x×]\s*\d|\b(laiton massif|acier massif|sans plomb)\b/.test(q))return {filters:f,valid:false,unsupported:true};
  for(const key of Object.keys(names)){
   const v=counts(q,key);
   const p=new RegExp('\\b(?:'+numeral+')\\s+(?:a|ou|et|sur)\\s+(?:'+numeral+')\\s+(?:'+marker[key]+')\\b');
   const uncertain=new RegExp('\\b(?:pas|sans|moins de|plus de|au moins|au maximum)\\s+(?:'+numeral+')\\s+(?:'+marker[key]+')\\b');
   if(v.length>1||p.test(q)||uncertain.test(q)||(!v.length&&new RegExp('\\b(?:'+marker[key]+')\\b').test(q)))return {filters:f,valid:false,unsupported:true};
   if(v.length)f[key]=v;
  }
  if(!coveredVocabulary(raw))return {filters:f,valid:false,unsupported:true};
  return {filters:f,valid:!!Object.keys(f).length||/\brobinet\w*\b/.test(q)};
 }
 // A Groq request accepts only catalogue vocabulary, not a customer's address,
 // contact details, quote, a free-form instruction, or an account identifier.
 function coveredVocabulary(raw){
  if(typeof raw!=='string'||raw.length>220||/[\u0000-\u001f]|@|https?:|www\.|[\[\]{}<>]/i.test(raw))return false;
  const normalized=norm(raw);
  let q=normalized;
  for(const name of brands)q=q.replace(new RegExp('(?:^|\\s)'+norm(name)+'(?=$|\\s)','g'),' ');
  q=q.replace(/\b(?:annees? (?:19)?30|art deco)\b/g,' ')
   .replace(/\b(?:[1-5]|un|une|deux|trois|quatre|cinq)\s*(?:trous?|percements?|sorties?|voies?)\b/g,' ')
   .replace(/(?:moins de|jusqu a|max(?:imum)?|budget(?: de)?|sous)\s*\d{1,5}(?:[.,]\d{1,2})?\s*(?:€|eur\b|euros?\b)/g,' ');
  const dictionary=/\b(?:je|veux|voudrais|cherche|recherche|souhaite|un|une|du|de|des|d|le|la|en|sur|pour|avec|et|style|finition|aspect|teinte|couleur|robinets?|robinetterie|mitigeurs?|melangeurs?|thermostatique|lavabo|vasque|bain|douche|cuisine|mural|murale|mur|encastre|encastree|apparent|apparente|plage|laiton|dore|doree|or|chrome|nickel|inox|bronze|cuivre|noir|noire|blanc|blanche|brosse|brossee|mat|mate|poli|polie|patine|patinee|industriel|industrielle|classique|retro|vintage|minimaliste|contemporain|doux|moletage|molete|rainure|croisillon|pas|sans|trop|mais|brillant|brillante|monotrou|transitionnel|transitionnelle|croisillons|rainure|cannelure)\b/g;
  return !q.replace(dictionary,'').replace(/[\s.,;:!?ʼ'’«»()-]/g,'');
 }
 const canSend=raw=>coveredVocabulary(raw)&&parse(raw).valid;
 const cache=new WeakMap();
 function attrs(p){
  if(cache.has(p))return cache.get(p);
  const maker=norm(p.manufacturer);
  if(!supported.has(maker)){cache.set(p,null);return null;}
  const d=norm([p.designation,p.originalDescription,p.productType].filter(Boolean).join(' ')), cat=norm(p.category);
  const collection=norm(p.collection);
  if(!d||/^(accessoires|autres|vidage|wc|pieces detachees)/.test(cat)||/\b(incassi|built in parts|rough in parts|corps d encastrement)\b/.test(collection)||/^(corps d encastrement|encastre part|rough in|spare|cartouche|rallonge|garniture|replacement|cartridge)\b/.test(d)||!/\b(robinet\w*|mitigeur\w*|melangeur\w*|thermosta\w*|mixer\w*|faucet\w*|taps?)\b/.test(d)){cache.set(p,null);return null;}
  const term=norm(p.finish);
  const lbRef=maker==='lefroy brooks'?norm(p.reference).replace(/[\s-]/g,''):'';
  // Manufacturer installation guide 20-065-234C: TH 1233 / TL 1233, three-hole basin mixers.
  const tenTenBasin1233=/^t[hl]1233(?:ag|cp|nk|pb)$/.test(lbRef);
  const tenTenMixer=tenTenBasin1233||/^th1044(?:ag|cp|nk|pb)$/.test(lbRef);
  const style=tenTenMixer?['Industriel']:(collections[maker]?.[norm(p.collection)]||[]);
  const technicalCounts=Object.fromEntries(Object.keys(names).map(k=>{
    // Quantities referring to optional accessories or alternative configurations are not proof.
    const primary=norm([p.designation,p.originalDescription].filter(Boolean).join(' ')).split(/\b(?:compatible avec|compatible with|can be combined|abbinabile|a combiner|pour raccordement|suitable for)\b/)[0];
    const v=counts(primary,k);return [k,v.length===1?v:!v.length&&k==='holes'&&tenTenBasin1233?['3 trous']:[]];
  }));
  const detail=values(d,rules.detail);
  if(maker==='coalbrook'&&collection==='bank'&&!detail.includes('Croisillon'))detail.push('Croisillon');
  const finishLabel=/\b(?:laiton|brass)\b/.test(term)&&/\b(?:bross\w*|brushed)\b/.test(term)?['Laiton brossé']:[];
  const result={...technicalCounts,detail,finishLabel,usage:values(cat||d,rules.usage),installation:values(d,rules.installation),mounting:values(d,rules.mounting),type:tenTenMixer?['Mélangeur']:values(d,rules.type),tone:values(term,rules.tone),surface:values(term,rules.surface),style,brand:[p.manufacturer]};
  cache.set(p,result);return result;
 }
 function matches(p,filters,priceFn){
  const a=attrs(p); if(!a)return false;
  return Object.entries(filters).every(([k,v])=>{
   if(k==='budget'){const price=priceFn(p);return Number.isFinite(price)&&price>0&&price<=v;}
   return Array.isArray(v)&&v.some(x=>a[k]?.includes(x));
  });
 }
 const choices={...Object.fromEntries(Object.entries(rules).map(([k,v])=>[k,Object.keys(v)])),...names,finishLabel:['Laiton brossé'],brand:brands};
 function validateInterpretation(out){
  if(!out||typeof out!=='object'||Array.isArray(out)||Object.keys(out).length!==Object.keys(labels).length+1||!['ok','unsupported','unclear'].includes(out.status))return null;
  const filters={};
  for(const key of Object.keys(labels)){
   const value=out[key];
   if(value===null)continue;
   if(key==='budget'){
    if(typeof value!=='number'||!Number.isFinite(value)||value<=0||value>99999)return null;
    filters[key]=value;
   }else{
    if(!Array.isArray(value)||!value.length||new Set(value).size!==value.length||value.some(v=>!choices[key].includes(v)))return null;
    filters[key]=value;
   }
  }
  return {status:out.status,filters};
 }
 return {parse,matches,labels,choices,validateInterpretation,canSend};
});

/* Budget public HT, indépendant du moteur de famille et de l'interprétation distante. */
(function(api){
 const amount=String.raw`(\d{1,3}(?: \d{3})+|\d+)([,.]\d{1,2})?`;
 const currency='(?:€|euros?\\b|eur\\b)';
 const pattern=new RegExp("(?:(?:à|\\ba) )?(?:(entre) "+amount+" *(?:"+currency+" *)?et |(moins de|jusqu['’ ]à|jusqu a|sous|max(?:imum)?|budget(?: de)?) )?"+amount+" *"+currency+" *(?:ht\\b *)?(/ *m[²2]|par m[²2])? *(max(?:imum)?\\b)? *(?:ht\\b)?","i");
 const cents=(n,d)=>Number(n.replaceAll(' ',''))*100+Number((d||'').slice(1).padEnd(2,'0'));
 function split(raw){
  const text=raw.replace(/\s+/g,' ').trim();
  const m=pattern.exec(text);
  if(!m)return /€|\beuros?\b|\beur\b/i.test(text)?{invalid:true}:{query:raw};
  const query=text.replace(m[0],' ').replace(/\s+/g,' ').trim();
  const min=m[1]?cents(m[2],m[3]):0,max=cents(m[5],m[6]);
  if(!Number.isSafeInteger(max)||min>max||/€|\beuros?\b|\beur\b|\bttc\b|\/\s*m[²2]/i.test(query)||
     /[\d.,]$/.test(text.slice(0,m.index).trimEnd())&&/[\d.,]/.test(text[m.index-1]||''))return {invalid:true};
  return {query,limit:{min,max,strict:/moins de|sous/i.test(m[4]||''),sqm:!!m[7],text:m[0].trim()}};
 }
 function label(b){
  const fmt=n=>(n/100).toLocaleString('fr-FR',{maximumFractionDigits:2});
  return (b.min?fmt(b.min)+' – ':b.strict?'< ':'≤ ')+fmt(b.max)+' € HT'+(b.sqm?'/m²':'');
 }
 function eligible(p,b,display){
  if(!b)return true;
  if(!p.reference||b.sqm&&p.pricingUnit!=='sqm'||p.fromPrice||p.provisional||p.priceProvisional||
     p.configurationRequired||p.mandatoryOptionsUnpriced||p.requiresConfiguration||
     ['Vismaravetro','Samo'].includes(p.manufacturer)||
     /ttc/i.test([p.taxBasis,p.priceBasis,p.priceType,p.priceUnit].join(' '))||
     p.internalReference&&!(Number(p.internalPrice)>0)||
     p.pricingStatus&&!['verified','manufacturer-authenticated','pdf'].includes(p.pricingStatus))return false;
  const price=p.guidedScopedMaker?p.price:display(p);
  if(p.guidedScopedMaker&&p.pricingStatus!=='verified')return false;
  const value=Math.round(price*100);
  return Number.isFinite(price)&&value>0&&value>=b.min&&(b.strict?value<b.max:value<=b.max);
 }
 function priced(p,tables){
  const brand=p.manufacturer;
  const source=({'Florim':'florim','CEDIT':'florim','Marazzi':'marazzi','WOW Design':'wowdesign','41zero42':'41zero42'})[brand];
  if(!source)return p;
  const cents=tables[source]?.[source==='41zero42'?p.reference:brand+'|'+p.reference];
  if(!Number.isSafeInteger(cents)||cents<=0)return null;
  return {...p,price:cents/100,totalPrice:cents/100,pricingStatus:'verified'};
 }
 api.budgetFilter={split,label,eligible,priced};
})(typeof module==='object'&&module.exports?module.exports:window.HydroCatalogGuided);
