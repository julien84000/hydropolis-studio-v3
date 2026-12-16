'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const vm=require('node:vm');
test('one chooser routes all four families and returns to the same chooser and room',()=>{
 const screen=[],calls=[];
 const make=(key='')=>({key,dataset:{lfFamily:key},focus(){screen.push(key)},setAttribute(){},addEventListener(_,fn){this.cancel=fn},
  remove(){this.removed=true;this.open=false;},close(){this.open=false},showModal(){this.open=true}});
 const dialog=make('chooser'),exit=make('exit'),launcher={...make('launcher'),isConnected:true};
 const buttons=['taps','basin','wc','bidet'].map(make);
 dialog.querySelector=()=>exit;dialog.querySelectorAll=()=>buttons;
 const document={createElement:()=>dialog,body:{append:()=>{}}};
 const window={HydroLefroyGuided:{open(initial,room,opts){calls.push([opts.kind,room,opts]);return true;},model:{eligible:p=>p.ceramic}},
  HydroManufacturerGuide:{open(maker,rows,room,onAdd,opts){calls.push([opts.kind,room,opts,maker,rows,onAdd]);return {};}}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../public/lefroy-family-configurator.js'),'utf8'),{document,window});
 const callback=()=>{};
 window.HydroLefroyFamilies.open({rows:[{reference:'A'},{reference:'B',ceramic:true}],roomId:'room-1',onAdd:callback,launcher});
 assert.match(dialog.innerHTML,/Robinetterie[\s\S]*Lavabos[\s\S]*WC[\s\S]*Bidets/);
 for(let i=0;i<buttons.length;i++){
  assert.equal(dialog.open,true);buttons[i].onclick();assert.equal(dialog.open,false);
  assert.equal(calls[i][0],buttons[i].key);assert.equal(calls[i][1],'room-1');
  calls[i][2].onBack();assert.equal(screen.at(-1),buttons[i].key);
 }
 assert.equal(calls[0][3],'Lefroy Brooks');assert.equal(calls[0][4].length,1);assert.equal(calls[0][5],callback);
 buttons[2].onclick();calls.at(-1)[2].onClose();assert.equal(dialog.removed,true);assert.equal(screen.at(-1),'launcher');
});
