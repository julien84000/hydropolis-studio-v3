'use strict';
const fs=require('fs'),path=require('path'),zlib=require('zlib');
module.exports=function(app){
  let data=null,releaseTimer=null;
  app.locals.tdaCacheStats=()=>({loaded:!!data,rows:data?.rows?.length||0,releaseAfterSeconds:60});
  const scheduleRelease=()=>{
    if(releaseTimer)clearTimeout(releaseTimer);
    releaseTimer=setTimeout(()=>{data=null;releaseTimer=null;},60*1000);
    releaseTimer.unref?.();
  };
  const load=()=>{
    if(!data)data=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'tda_tariff_2026.json.gz'))));
    scheduleRelease();
    return data;
  };
  const value=(d,row,col)=>col===2||col===10?row[col]:d.dicts[col][row[col]];
  let vismara=null;
  app.get('/api/vismara-tariff', (req,res)=>{
    const id=req.query.recipe;
    if(typeof id!=='string'||!id||id.length>120)return res.status(400).json({error:'Assemblage Vismara invalide'});
    try{
      const version=require('./package.json').version;
      if(req.query.v&&req.query.v!==version)return res.status(409).json({error:'Actualisez le configurateur Vismara'});
      if(!vismara){
        const d=require('./public/vismara_tariff_2027.json');
        vismara={year:d.year,glassLabels:d.glassLabels,profileLabels:d.profileLabels,radiante:d.radiante,
         recipes:new Map(d.recipes.map(r=>[r.id,r])),pages:new Map(d.pages.map(page=>[page.model,page]))};
      }
      const recipe=vismara.recipes.get(id);
      if(!recipe?.codes.length)return res.status(404).json({error:'Aucune grille tarifaire pour cet assemblage'});
      const pages=[...new Set(recipe.codes)].map(code=>vismara.pages.get(code));
      if(pages.some(page=>!page))return res.status(503).json({error:'Grille Vismara indisponible'});
      const {year,glassLabels,profileLabels,radiante}=vismara;
      res.set('Cache-Control',req.query.v?'public, max-age=86400':'no-cache');
      res.json({year,version,recipe:recipe.id,pages,glassLabels,profileLabels,radiante});
    }catch(error){
      console.error('[Vismara tariff]',error.message);
      res.status(503).json({error:'Tarif Vismara indisponible'});
    }
  });
  app.get('/api/tda-tariff', (req,res)=>{
    try{
      const d=load(),fields={gamme:0,model:1,base:3,profile:5,glass:8,reference:2,range:11};
      const guided=req.query.guided==='1'&&['gamme','model','base','range'].every(k=>typeof req.query[k]==='string'&&req.query[k].length>0&&req.query[k].length<=120);
      let rows=d.rows;
      for(const [key,col] of Object.entries(fields))if(req.query[key]!==undefined&&req.query[key]!==''){
        const raw=String(req.query[key]),wanted=col===2?raw:d.dicts[col].indexOf(raw);rows=rows.filter(r=>r[col]===wanted);
      }
      const options=(c,label)=>{const seen=new Map();for(const row of rows){const v=value(d,row,c);if(!seen.has(v))seen.set(v,{value:v,label:label?label(row):v});}return [...seen.values()];};
      const matches=rows.length<=(guided?900:200)?rows.map(r=>Object.fromEntries(d.columns.map((k,i)=>[k,value(d,r,i)]))):[];
      res.json({source:d.source,year:d.year,total:d.count,count:rows.length,gammes:options(0),models:options(1),bases:options(3,r=>`${value(d,r,4)} · ${value(d,r,11)} · ${value(d,r,3)}`),profiles:options(5,r=>`${value(d,r,6)} (${value(d,r,5)})`),glasses:options(8,r=>`${value(d,r,9)} (${value(d,r,8)})`),matches});
    }catch(e){console.error('[TDA tariff]',e.message);res.status(500).json({error:'Tarif TDA indisponible'});}
  });
};
