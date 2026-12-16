(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.HydroCatalogGuidedTiles=api;
})(typeof window==='undefined'?null:window,function(){
 'use strict';
 const norm=x=>String(x??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
 const num=x=>Number(String(x).replace(',','.'));
 const canonical=(a,b)=>[a,b].map(x=>Number(x.toFixed(5))).sort((x,y)=>x-y).join(' × ')+' cm';
 const known=['Carrelage','Carrelages','Carrelages et revêtements'].map(norm);
 const effects={marbre:'Marbre',pierre:'Pierre',beton:'Béton',bois:'Bois',terrazzo:'Terrazzo',metal:'Métal',tissu:'Tissu'};
 const officialTone={'Marazzi|MANE':'vert','Marazzi|MAF0':'vert'}; // Marazzi Grande Marble Look : Verde Aver et Verde Borgogna.
 const toneLabels={vert:'Vert',bleu:'Bleu',noir:'Noir',blanc:'Blanc',beige:'Beige',gris:'Gris',brun:'Brun',rouge:'Rouge',rose:'Rose',jaune:'Jaune',orange:'Orange',violet:'Violet',indigo:'Indigo',turquoise:'Turquoise',creme:'Crème',ocre:'Ocre',terracotta:'Terracotta',bordeaux:'Bordeaux',anthracite:'Anthracite'};
 const tones={vert:/\b(?:vert(?:e|es|s)?|verde|green)\b/,bleu:/\b(?:bleu(?:e|es|s)?|blu|blue|azul|azzurr[oaie])\b/,noir:/\b(?:noir(?:e|es|s)?|nero|black)\b/,blanc:/\b(?:blanc(?:he|hes|s)?|bianco|white)\b/,beige:/\bbeige\b/,gris:/\b(?:gris|grigia|grigio|grey|gray)\b/,brun:/\b(?:brun(?:e|es|s)?|marron(?:e|es|s)?|brown|marrone)\b/,rouge:/\b(?:rouges?|rosso|red)\b/,rose:/\b(?:roses?|rosa|pink)\b/,jaune:/\b(?:jaunes?|giallo|yellow)\b/,orange:/\b(?:oranges?|arancione)\b/,violet:/\b(?:violet(?:te|tes|s)?|viola|purple)\b/};
 Object.assign(tones,{
  indigo:/\b(?:indigo|indaco|anil)\b/,
  turquoise:/\b(?:turquoise|turchese|turquesa)\b/,
  creme:/\b(?:creme|cream|crema|ivoire|ivory|avorio|marfil|ecru|blanc casse|off white)\b/,
  ocre:/\b(?:ocre|ochre|ocra|moutarde|mustard|senape|mostaza)\b/,
  terracotta:/\b(?:terracotta|terracota|terre cuite)\b/,
  bordeaux:/\b(?:bordeaux|burgundy|bordeauxrot|bordeaux red|burdeos|rouge vin)\b/,
  anthracite:/\b(?:anthracite|antracite|antracita|charcoal)\b/
 });
 // Une nuance explicite prend le pas sur sa famille quand elles sont nommées ensemble.
 const hueParent={indigo:'bleu',turquoise:'bleu',creme:'beige',ocre:'jaune',terracotta:'orange',bordeaux:'rouge',anthracite:'gris'};
 function namedTones(raw){
  const found=Object.entries(tones).filter(([,re])=>re.test(raw)).map(([k])=>k);
  return found.filter(k=>!found.some(shade=>hueParent[shade]===k));
 }
 function parse(raw){
  const q=norm(raw);
  if(!/\b(?:carrelages?|gres\s+cerame|dalles?|marbr\w*|r(?:9|10|11|12|13))\b/.test(q))return null;
  if(/\b(?:vasque|baignoire|paroi|receveur|mitigeur|lavabo|wc|caniveau)\b/.test(q))return null;
  const levels=[...new Set([...q.matchAll(/\br(9|10|11|12|13)\b/g)].map(m=>'R'+m[1]))];
  const sizes=[...q.matchAll(/(\d{1,4}(?:[.,]\d+)?)\s*[x×]\s*(\d{1,4}(?:[.,]\d+)?)\s*(mm|cm|m)?\b/g)];
  const thick=[...q.matchAll(/\b(\d{1,2}(?:[.,]\d+)?)\s*mm\b/g)].filter(m=>!sizes.some(s=>m.index>=s.index&&m.index<s.index+s[0].length));
  const effect=Object.keys(effects).filter(e=>new RegExp('\\b'+e+'\\w*\\b').test(q));
  const neg=/(?:\bsans\b|\bpas\b|\bnon\b|\bhors\b|\bau moins\b|\bau maximum\b|\bminimum\b|\bmaximum\b|\bentre\b)/.test(q);
  const knownTone=namedTones(q);
  // Unsupported comparisons or alternatives must not be interpreted as exact.
  if(neg||knownTone.length>1||levels.length>1||sizes.length>1||effect.length>1||thick.length>1||/\b(?:r[0-8]|r1[4-9])\b|\u20ac|\beuros?\b|\b(?:exterieur|interieur|antigel|gelive|piscine|pieds nus)\b/.test(q))return {valid:false};
  const s=sizes[0], k=s?.[3]==='mm'?0.1:s?.[3]==='m'?100:1;
  if(s&&(![num(s[1]),num(s[2])].every(x=>Number.isFinite(x)&&x>0&&x*k<=400)))return {valid:false};
  if(!s&&/\d\s*[x×]\s*\d/.test(q))return {valid:false};
  if((!levels.length&&/\bantiderap\w*\b/.test(q))||/\b(?:marbre naturel|vrai marbre|pierre naturelle)\b/.test(q))return {valid:false};
  const leftover=Object.values(tones).reduce((s,re)=>s.replace(new RegExp(re.source,'g'),' '),[...sizes,...thick].reduce((t,m)=>t.replace(m[0],' '),q))
   .replace(/\br(?:9|10|11|12|13)\b/g,' ')
   .replace(/\b(?:je|veux|voudrais|cherche|recherche|souhaite|un|une|du|de|des|d|le|la|en|pour|et|avec|tres|plutot|assez|effet|imitation|format|finition|epaisseur|classement|ton|teinte|couleur|carrelages?|gres|cerame|dalles?|marbr\w*|pierre|beton|bois|terrazzo|metal|tissu|vein\w*|vert\w*|verde|green|bleu\w*|blu|blue|noir\w*|nero|black|blanc\w*|bianco|white|beige|gris|grigia|grigio|grey|gray|mat|mate|mats|brillant|brillante|poli\w*|antiderap\w*)\b/g,' ')
   .replace(/[\s.,;:!?ʼ'’«»()-]/g,'');
  if(leftover)return {valid:false};
  const filters={family:['Carrelage']};
  if(s)filters.tileFormat=[canonical(num(s[1])*k,num(s[2])*k)];
  if(levels[0])filters.tileR=levels;
  if(thick[0])filters.tileThickness=[num(thick[0][1])+' mm'];
  if(effect[0])filters.tileEffect=[effect[0]];
  if(knownTone[0]&&!/\bplutot\b/.test(q))filters.tileTone=[toneLabels[knownTone[0]]];
  if(/\b(?:mat|mate|mats)\b/.test(q))filters.tileFinish=['Mat'];
  if(/\b(?:brillant|brillante|polis?|polie)\b/.test(q)){
   if(filters.tileFinish)return {valid:false};
   filters.tileFinish=['Brillant / poli'];
  }
  return {valid:true,filters,preferredTone:knownTone[0]||'',preferredVein:/\b(?:vein\w*|veinage)\b/.test(q)};
 }
 const labels={family:'Famille',tileFormat:'Format',tileR:'Antidérapance',tileThickness:'Épaisseur',tileEffect:'Effet',tileFinish:'Finition',tileTone:'Couleur'};
 const format=(product)=>{
  const raw=norm(product.format),m=raw.match(/^(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)(?=$|\s)/);
  if(!m)return '';
  return canonical(num(m[1]),num(m[2]));
 };
 function collEffect(p, manifests){
  const data=manifests?.[p.manufacturer],rows=data?.collections;
  if(!rows)return [];
  const key=p.florimCollectionKey;
  const label=norm(p.collection);
  const hits=rows.filter(x=>x.brand===p.manufacturer&&((key&&x.key===p.manufacturer+'|'+key)||(!key&&label&&norm(x.label)===label)));
  if(hits.length!==1||!Array.isArray(hits[0].effects)||hits[0].effects.length!==1)return [];
  const e=hits[0].effects[0], aliases={
   'carrelage-imitation-marbre-effets':'marbre','imitation-marbre':'marbre','carrelage-imitation-bois-effets':'bois','imitation-bois':'bois','effet-bois':'bois',
   'carrelage-imitation-pierre-en-gres-cerame-effets':'pierre','carrelage-imitation-beton-effets':'beton','effet-granito-effets':'terrazzo','effet-metal-effets':'metal'
  };
  return [aliases[e]||e];
 }
 function matches(p,filters,{grades={},manifests={}}={}){
  if(!known.includes(norm(p.category))&&!known.includes(norm(p.family)))return false;
  const id=p.manufacturer+'|'+p.reference;
  if(!p.reference)return false;
  const f=norm(p.finish);
  return Object.entries(filters).every(([key,v])=>{
   const value=v[0];
   switch(key){
    case 'family':return value==='Carrelage';
    case 'tileFormat':return format(p)===value;
    case 'tileR':return Object.hasOwn(grades,id)&&grades[id]===value;
    case 'tileThickness':{const raw=p.florimThickness??p.thickness,m=String(raw??'').trim().match(/^(\d+(?:[.,]\d+)?)\s*(?:mm)?$/i);return !!m&&num(m[1])+' mm'===value;}
    case 'tileTone':return toneMatches(p,value);
    case 'tileEffect':return collEffect(p,manifests).includes(value);
    case 'tileFinish':return value==='Mat'?/\b(?:mat|mate|matte|mptv|opaco)\b/.test(f):/\b(?:brillant|glossy|poli|polished|lucido)\b/.test(f);
    default:return false;
   }
  });
 }
 // Exact SKU evidence takes precedence. Do not infer the base colour from collection or finish names.
 function productTone(p){
  const key=p.manufacturer+'|'+p.reference;
  if(Object.hasOwn(officialTone,key))return officialTone[key];
  const found=namedTones(norm([p.color,p.colour,p.variantName].filter(Boolean).join(' ')));
  return found.length===1?found[0]:'';
 }
 function toneMatches(p,label){const hue=productTone(p);return !!hue&&(toneLabels[hue]===label||toneLabels[hueParent[hue]]===label);}
 function score(p,pref){return pref?.preferredTone&&toneMatches(p,toneLabels[pref.preferredTone])?1:0;}
 const choices={
  tileFormat:[[10,10],[10,40],[20,20],[30,60],[60,60],[60,120],[80,80],[90,90],[80,160],[100,100],[120,120],[120,240],[120,278],[160,160],[160,320]].map(([a,b])=>canonical(a,b)),
  tileThickness:[3,6,9,10,12,20].map(x=>x+' mm'),
  tileTone:Object.values(toneLabels),tileFinish:['Mat','Brillant / poli'],tileR:['R9','R10','R11','R12','R13']
 };
 return {parse,matches,score,labels,effects,choices};
});
