(function(root){
'use strict';
const families=[
 ['taps','Robinetterie','Mélangeurs, mitigeurs et douches','<path d="M5 38h38M15 37V22a7 7 0 0 1 7-7h10v8M17 37h-4M23 15V9m-5 0h10m4 18v4"/>'],
 ['basin','Lavabos','Vasques, consoles et piètements','<path d="M5 20h38a12 12 0 0 1-12 12H17A12 12 0 0 1 5 20Zm8 12v7m22-7v7M24 20v-6a5 5 0 0 1 5-5h3v5"/>'],
 ['wc','WC','Cuvettes, réservoirs et abattants','<path d="M8 7h15v19H8V7Zm3 22v8h24m-12-11h19c0 6-7 11-14 11H11m-2-26h13"/>'],
 ['bidet','Bidets','Bidets et accessoires compatibles','<path d="M8 20h33c0 8-7 13-16 13h-2v5H12v-9m4-9v-9h9v4"/>']
];
let active=null;
function open({rows,roomId,onAdd,launcher}){
 if(active)return;
 const dialog=document.createElement('dialog');
 dialog.className='lf-family-dialog';
 dialog.setAttribute('aria-labelledby','lfFamilyTitle');
 dialog.innerHTML='<header><div><small>LEFROY BROOKS</small><h2 id="lfFamilyTitle">Que souhaitez-vous configurer ?</h2></div><button type="button" class="btn ghost lf-family-close" aria-label="Fermer">×</button></header>'+
 '<div class="lf-family-grid">'+families.map(([key,label,description,icon])=>'<button type="button" data-lf-family="'+key+'"><svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">'+icon+'</svg><strong>'+label+'</strong><span>'+description+'</span></button>').join('')+'</div>';
 document.body.append(dialog);
 active=dialog;
 let last=null;
 // Closing the native chooser while a child dialog is visible releases its modal
 // focus trap; the same chooser DOM is kept and becomes active again on Back.
 const finish=()=>{if(active!==dialog)return;active=null;dialog.remove();if(launcher?.isConnected)launcher.focus();};
 const back=()=>{if(active===dialog&&!dialog.open){dialog.showModal();last?.focus();}};
 dialog.addEventListener('cancel',e=>{e.preventDefault();finish();});
 dialog.querySelector('.lf-family-close').onclick=finish;
 dialog.querySelectorAll('[data-lf-family]').forEach(button=>{
  button.onclick=()=>{
   last=button;
   const kind=button.dataset.lfFamily;
   const options={kind,onBack:back,onClose:finish};
   dialog.close();
   if(kind==='taps'){
    const sanitary=root.HydroLefroyGuided?.model;
    const tapRows=rows.filter(p=>!sanitary?.eligible?.(p));
    if(!root.HydroManufacturerGuide?.openLefroyFamily?.(tapRows,roomId,onAdd,options))back();
   }else{
    if(!root.HydroLefroyGuided?.open(null,roomId,options))back();
   }
  };
 });
 dialog.showModal();
 return true;
}
root.HydroLefroyFamilies={open};
})(window);
