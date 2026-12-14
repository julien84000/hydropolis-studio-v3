"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const options=require("../public/sanycces-options.js");
const table=require("../public/sanycces-options/oasis-semitotem-options.json");
const model=require("../public/sanycces-catalogue.json").models.find(x=>x.id===table.modelId);
const pick={basin:"LV302434335WM",pedestal:"SPILVWM",accessories:["SOLIDMEC","LV302ACC01"]};
const appText=fs.readFileSync(path.join(__dirname,"../public/app.js"),"utf8");

test("Oasis Semitotem catalogue has 36 exact illustrated tariff rows",()=>{
 assert.ok(options.validateTable(model,table));
 assert.equal(table.rows.length,36);
 assert.equal(table.source.page,53);
 assert.deepEqual(table.source.printedPages,[104,105]);
 for(const x of table.rows){assert.ok(options.thumbnail(x.thumbnail));assert.notEqual(x.priceHT,0);}
 assert.ok(!options.validateTable(model,{...table,rows:[...table.rows,table.rows[0]]}));
 assert.equal(options.thumbnail("data:image/svg+xml;base64,abc"),"");
});

test("options price separately and never change the selected basin tariff",()=>{
 const rows=options.composition(model,table,pick);
 assert.deepEqual(rows.map(x=>[x.reference,x.price]),[["LV302434335WM",770],["SPILVWM",1045],["SOLIDMEC",73],["LV302ACC01",55]]);
 assert.equal(rows.reduce((sum,x)=>sum+x.price,0),1943);
 for(const x of rows){assert.equal(x.totalPrice,x.price);assert.equal(x.quantity,1);assert.equal(x.image,x.sanyccesComposition.thumbnail);assert.equal(x.purchasePrice,undefined);}
});

test("incompatible side components and missing custom shade cannot be added",()=>{
 assert.throws(()=>options.composition(model,table,{...pick,pedestal:"SPILV3000"}),/compatible/);
 assert.throws(()=>options.composition(model,table,{...pick,accessories:["ACCLV018","ACCLV003"]}),/un seul siphon/);
 assert.throws(()=>options.composition(model,table,{...pick,basin:"LV302434335WMRAL"}),/Précisez le RAL/);
 const rec=options.composition(model,table,{...pick,basin:"LV302434335WMRAL",colors:{LV302434335WMRAL:"ral 9016"}})[0];
 assert.match(rec.designation,/RAL 9016/);
 assert.equal(rec.imageFinishMatch,"model-only");
});

test("live app entry adds one grouped commit preserving links and thumbnails",()=>{
 const fn=appText.slice(appText.indexOf("function addSanyccesToProject("),appText.indexOf("function addClouToProject("));
 const calls=[], room={id:"bath",title:"Salle d’eau test"}, cloud={currentProjectId:"p1",loadingProject:false};
 let id=0,broken=false;
 const run=new Function("cloud","roomById","window","createSelectedProductRecord","commitSelectedRecords","toast",fn+";return addSanyccesToProject;")(
   cloud,k=>k===room.id?room:null,{SanyccesOptions:options},(p,r,parent)=>{
     if(broken&&p.reference==="SOLIDMEC")return null;
     return {...p,id:"x"+(++id),roomId:r,accessoryFor:parent||"",image:"cached-wrong",pdfImage:"cached-wrong"};
   },(rows, settings)=>{calls.push([rows,settings]);return rows.map(x=>x.id);},()=>{}
 );
 const rows=options.composition(model,table,pick);
 assert.ok(run(rows,room.id,"p1"));
 assert.equal(calls.length,1);
 const [saved,settings]=calls[0];
 assert.equal(settings.showProject,true);
 assert.equal(saved.length,4);
 assert.ok(saved.slice(1).every(r=>r.accessoryFor===saved[0].id&&r.roomId===room.id));
 const restore=JSON.parse(JSON.stringify(saved));
 assert.ok(restore.every((r,i)=>r.image===rows[i].image&&r.pdfImage===r.image));
 assert.throws(()=>run(rows,room.id,"other"),/projet a changé/);
 broken=true;
 assert.throws(()=>run(rows,room.id,"p1"),/Aucun article ajouté/);
 assert.equal(calls.length,1);
});


test("Calma needs exactly one verified support; exposed waste needs black feet",()=>{
 const data=require("../public/sanycces-options/calma-options.json");
 const m=require("../public/sanycces-catalogue.json").models.find(x=>x.id==="calma");
 assert.ok(options.validateTable(m,data));
 assert.equal(data.rows.length,15);
 assert.equal(data.source.page,58);
 assert.deepEqual(data.source.printedPages,[114,115]);
 const basin="BN154170080WG", feet="PIBN154170080BM", waste="BNACC154";
 assert.throws(()=>options.composition(m,data,{basin}),/socle ou les pieds obligatoires/);
 assert.throws(()=>options.composition(m,data,{basin,pedestal:"ZOBN154170080WG",accessories:[waste]}),/compatible/);
 assert.throws(()=>options.composition(m,data,{basin,pedestal:"ZOBN154170080WGRAL"}),/Précisez le RAL/);
 const rec=options.composition(m,data,{basin,pedestal:feet,accessories:[waste]});
 assert.deepEqual(rec.map(x=>[x.reference,x.price]),[[basin,2888],[feet,715],[waste,165]]);
 assert.equal(rec.reduce((sum,x)=>sum+x.price,0),3768);
 assert.equal(rec[0].category,"Bain");
 for(const r of rec){assert.ok(options.thumbnail(r.image));assert.ok(r.sanyccesComposition.thumbnailSource.startsWith("https://sanycces.es/"));}
});

test("Oasis Totem : vasque de 13 cm et piédestal ne sont pas ceux du Semitotem",()=>{
 const totem=require("../public/sanycces-options/oasis-totem-options.json");
 const m=require("../public/sanycces-catalogue.json").models.find(x=>x.id===totem.modelId);
 assert.equal(totem.rows.length,30);
 assert.ok(options.validateTable(m,totem));
 const p={basin:"LV302434313WM",pedestal:"PILV4000",accessories:["LV302ACC01"]};
 const rows=options.composition(m,totem,p);
 assert.deepEqual(rows.map(x=>[x.reference,x.price]),[["LV302434313WM",462],["PILV4000",1650],["LV302ACC01",55]]);
 assert.match(rows[1].designation,/Piédestal · Noyer américain/);
 assert.equal(rows.reduce((a,x)=>a+x.price,0),2167);
 assert.throws(()=>options.composition(m,totem,{...p,pedestal:"SPILVWM"}),/incompatible/);
 assert.throws(()=>options.composition(m,totem,{...p,accessories:["SOLIDMEC"]}),/compatible/);
});
