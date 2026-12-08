'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const docs=require('../public/bette-technical-documents');
const index=require('../public/bette-technical-index');
const snow={manufacturer:'Bette',reference:'1450-440PLUS'};
const flanell={manufacturer:'Bette',reference:'1730-008'};
test('saved BetteStarlet variants get the matching French datasheet and exact drawing',()=>{
 const rows=[{...snow},{...flanell}];
 assert(docs.hydrate(rows,index));
 assert.match(rows[0].drawingUrl,/1750-800-mm-\d+\/BE2D_Starlet_1450\.pdf$/);
 assert.match(rows[1].drawingUrl,/1700-700-mm-\d+\/BE2D_Starlet_1730\.pdf$/);
 assert(rows.every(x=>x.drawingType==='pdf'&&x.technicalSheetType==='pdf'&&/DS-BetteStarlet-BW_0054-FR\.pdf$/.test(x.technicalSheetUrl)));
 assert(rows.every(x=>!x.includeDrawing&&!x.includeTechnicalSheet));
 assert.equal(docs.hydrate(rows,index),false);
});
test('existing checked choices and custom files survive; unverified and bespoke codes do not get invented PDFs',()=>{
 const row={...snow,customTechnicalSheet:true,technicalSheetAsset:{file:'existing'},includeTechnicalSheet:true};
 docs.hydrate([row],index);
 assert.equal(row.technicalSheetUrl,undefined);
 assert.equal(row.includeTechnicalSheet,true);
 assert.deepEqual(docs.resolve({...snow,reference:'9999-440PLUS'},index),{});
 assert.deepEqual(docs.resolve({...snow,designation:'Baignoire sur mesure'},index),{});
 assert.deepEqual(docs.resolve({...snow,manufacturer:'Autre'},index),{});
});
