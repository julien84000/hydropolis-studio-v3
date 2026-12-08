'use strict';
// PDF.js may decompress a small file into a much larger bitmap. Keep one
// conversion in flight per server to avoid multiplying peak memory use.
function createPdfRenderQueue({maxPending=24}={}){
 let busy=false;
 const pending=[];
 async function drain(){
  if(busy)return;
  const entry=pending.shift();
  if(!entry)return;
  if(entry.signal?.aborted){entry.reject(entry.signal.reason);void drain();return;}
  busy=true;
  try{entry.resolve(await entry.task());}catch(e){entry.reject(e);}
  finally{busy=false;void drain();}
 }
 function run(task,signal){
  if(signal?.aborted)return Promise.reject(signal.reason);
  if(pending.length>=maxPending){const e=new Error('PDF_RENDER_QUEUE_FULL');e.code='PDF_RENDER_QUEUE_FULL';return Promise.reject(e);}
  return new Promise((resolve,reject)=>{pending.push({task,signal,resolve,reject});void drain();});
 }
 return {run};
}
module.exports={createPdfRenderQueue};
