/* Natural-language pilot: only canonical catalogue rows can match. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory();else root.HydroCatalogGuided=factory();
})(globalThis,()=>{
 const norm=x=>String(x??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’'–-]/g,' ').replace(/\s+/g,' ').trim();
 const rules={
  usage:{Lavabo:/\b(lavabo|lavatory|basin|vasque)\b/,Douche:/\b(douche|shower)\b/,Bain:/\b(bain|baignoire|bath)\b/,Cuisine:/\b(cuisine|kitchen|evier|sink)\b/},
  installation:{Mural:/\b(mural\w*|mur|wall\s*(mounted|mount|mtd))\b/,'Sur plage':/\b(sur plage|sur gorge|sur le lavabo|sur plan|deck\s*(mounted|mount|mtd)|sur table|sur banc)\b/},
  mounting:{Encastré:/\b(encastr\w*|concealed|built in)\b/,Apparent:/\b(apparent\w*|exposed)\b/},
  type:{Mitigeur:/\b(mitigeurs?|single lever|monocommande|one handle)\b/,Mélangeur:/\b(melangeurs?|two handles?)\b/,Thermostatique:/\b(thermostati\w*|thermostatic)\b/},
  tone:{Doré:/\b(dor\w*|gold|laiton|brass|or|champagne)\b/,Chrome:/\b(chrom\w*|chrome)\b/,Nickel:/\b(nickel)\b/,Inox:/\b(inox\w*|stainless steel)\b/,Bronze:/\b(bronze)\b/,Cuivre:/\b(cuivre\w*|copper)\b/,Noir:/\b(noir\w*|black)\b/,Blanc:/\b(blanc\w*|white)\b/},
  surface:{Brossé:/\b(bross\w*|brushed|spazzolat\w*)\b/,Mat:/\b(mat|mate|mats|mattes?|opaco)\b/,Poli:/\b(poli\w*|polished|brillan\w*|shiny|glossy)\b/,Patiné:/\b(patin\w*|vieilli\w*|antiqu\w*|aged)\b/},
  style:{Classique:/\b(classique|classic|croisillons?)\b/,Rétro:/\b(retro|vintage|art deco)\b/,'Contemporain doux':/\b(contemporain doux|contemporain|arrondi\w*)\b/,Minimaliste:/\b(minimaliste|minimal|epure\w*)\b/,Industriel:/\b(industriel\w*|industrial|molet\w*)\b/}
 };
 const labels={usage:'Usage',installation:'Position',mounting:'Pose',type:'Type',tone:'Teinte',surface:'Aspect',style:'Style',budget:'Prix public HT max.',brand:'Marque'};
 const collections={
  'lefroy brooks':{classic:['Classique','Rétro'],'belle aire':['Classique','Rétro'],mackintosh:['Rétro'],fifth:['Rétro'],xo:['Minimaliste']},
  dornbracht:{madison:['Classique','Rétro'],tara:['Classique'],mem:['Minimaliste'],meta:['Minimaliste'],vaia:['Contemporain doux']},
  coalbrook:{bank:['Classique','Rétro'],bay:['Contemporain doux'],decca:['Industriel'],domo:['Minimaliste']},
  hotbath:{chap:['Classique','Rétro'],archie:['Minimaliste'],'cobber x':['Industriel']},
  alpi:{london:['Classique','Rétro']},treemme:{romantica:['Classique','Rétro']}
 };
 const brands=['Lefroy Brooks','Dornbracht','Coalbrook','Hotbath','Alpi','Treemme','Gessi','Nicolazzi','Ritmonio','Zucchetti','Amphora'];
 const supported=new Set(brands.map(norm));
 const values=(s,re)=>Object.entries(re).filter(([,r])=>r.test(s)).map(([k])=>k);
 function parse(raw){
  const q=norm(raw), f={};
  if(!q||/\b(carrelage|paroi|receveur|meuble|wc|toilettes|caniveau)\b/.test(q))return {filters:f,valid:false};
  for(const [key,re] of Object.entries(rules)){
   const v=values(q,re);if(v.length)f[key]=v;
  }
  if(/\b(pas|non|sans)\s+(trop\s+)?(brillant\w*|poli\w*)\b/.test(q))f.surface=['Brossé','Mat'];
  if(/\b(pas|non|sans)\s+(trop\s+)?(encastr\w*|apparent\w*|noir\w*|chrome\w*|dor\w*|bross\w*|mat)\b/.test(q))return {filters:{},valid:false};
  const b=q.match(/(?:moins de|jusqu a|max(?:imum)?|budget(?: de)?|sous)\s*(\d{1,5}(?:[.,]\d{1,2})?)\s*(?:€|eur\b|euros?\b)/);
  if(b&&Number(b[1].replace(',','.'))>0)f.budget=Number(b[1].replace(',','.'));
  const maker=brands.find(x=>(' '+q+' ').includes(' '+norm(x)+' '));if(maker)f.brand=[maker];
  // Dimensions, flow counts and handle counts are not yet represented by reliable fields.
  if(/\d\s*(?:mm|cm|m\b|trous?|sorties?|voies?)\b|\d\s*[x×]\s*\d/.test(q))return {filters:f,valid:false,unsupported:true};
  return {filters:f,valid:!!Object.keys(f).length||/\brobinet\w*\b/.test(q)};
 }
 const cache=new WeakMap();
 function attrs(p){
  if(cache.has(p))return cache.get(p);
  const maker=norm(p.manufacturer);
  if(!supported.has(maker)){cache.set(p,null);return null;}
  const d=norm([p.designation,p.originalDescription,p.productType].filter(Boolean).join(' ')), cat=norm(p.category);
  if(!d||/^(accessoires|autres|vidage|wc|pieces detachees)/.test(cat)||/^(corps d encastrement|rough in|spare|cartouche|rallonge|garniture|replacement|cartridge)\b/.test(d)||!/\b(robinet\w*|mitigeur\w*|melangeur\w*|thermosta\w*|mixer\w*|faucet\w*|taps?)\b/.test(d)){cache.set(p,null);return null;}
  const term=norm(p.finish);
  const style=collections[maker]?.[norm(p.collection)]||[];
  const result={usage:values(cat||d,rules.usage),installation:values(d,rules.installation),mounting:values(d,rules.mounting),type:values(d,rules.type),tone:values(term,rules.tone),surface:values(term,rules.surface),style,brand:[p.manufacturer]};
  cache.set(p,result);return result;
 }
 function matches(p,filters,priceFn){
  const a=attrs(p); if(!a)return false;
  return Object.entries(filters).every(([k,v])=>{
   if(k==='budget'){const price=priceFn(p);return Number.isFinite(price)&&price>0&&price<=v;}
   return Array.isArray(v)&&v.some(x=>a[k]?.includes(x));
  });
 }
 const choices={...Object.fromEntries(Object.entries(rules).map(([k,v])=>[k,Object.keys(v)])),brand:brands};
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
 return {parse,matches,labels,choices,validateInterpretation};
});
