'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {createPdfRenderQueue}=require('../pdf-render-queue');
test('PDF renderer queues and caps concurrent work, and resumes after failure',async()=>{
 const q=createPdfRenderQueue({maxPending:2});
 let release;
 const first=q.run(()=>new Promise(r=>{release=r;}));
 let started=false;
 const second=q.run(()=>{started=true;throw new Error('test failure');});
 const third=q.run(async()=> 'third');
 assert.equal(started,false);
 await assert.rejects(q.run(()=>42),{code:'PDF_RENDER_QUEUE_FULL'});
 release('first');
 assert.equal(await first,'first');
 await assert.rejects(second,/test failure/);
 assert.equal(await third,'third');
});
test('disconnected clients do not start a queued render',async()=>{
 const q=createPdfRenderQueue();
 let release;
 const first=q.run(()=>new Promise(r=>{release=r;}));
 const stopped=new AbortController();
 const second=q.run(()=>assert.fail('cancelled render ran'),stopped.signal);
 stopped.abort();
 release();
 await first;
 await assert.rejects(second,{name:'AbortError'});
});
