'use strict';
// Dedicated, fail-closed entry point for the disposable Groq preview.
// Do not use this command for the production service.
const crypto=require('node:crypto'),os=require('node:os'),fs=require('node:fs'),path=require('node:path');
const express=require('express');
const hash=s=>crypto.createHash('sha256').update(s).digest();
const COOKIE='__Host-hydro-groq-preview';
const GATE='/__preview/access';
const html=message=>'<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Hydropolis Studio · Test Groq</title><main><h1>Hydropolis Studio · Test Groq</h1>'+message+'</main></html>';
const passwordForm=html('<p>Copie de test, sans dossiers de production.</p><form method="post" action="'+GATE+'"><label>Mot de passe du test <input type="password" name="password" required autofocus autocomplete="current-password"></label> <button>Ouvrir</button></form>');

function createPreview({hydro,password,cookieSecret,now=Date.now}){
 const app=express();
 app.disable('x-powered-by');
 const pwHash=typeof password==='string' && password.length>=16 && password.length<=128 && password.trim()===password ? hash(password):null;
 const signed=expiry=>crypto.createHmac('sha256',cookieSecret).update(expiry).digest('base64url');
 const validCookie=req=>{
  const token=String(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);
  const match=token?.match(/^(\d{10,15})\.([A-Za-z0-9_-]{43})$/);
  return !!match&&Number(match[1])>now()&&crypto.timingSafeEqual(Buffer.from(match[2]),Buffer.from(signed(match[1])));
 };
 let count=0,ends=0;
 app.use((req,res,next)=>{
  res.set({'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
  next();
 });
 app.get('/api/health',(_req,res)=>res.json({ok:true,preview:true}));
 const gateHeaders=(_req,res,next)=>{
  res.set('Content-Security-Policy',"default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
  if(!pwHash)return res.status(503).type('html').send(html('<p>Accès verrouillé. Configure le mot de passe du service de test dans Render.</p>'));
  next();
 };
 app.get(GATE,gateHeaders,(_req,res)=>res.type('html').send(passwordForm));
 app.post(GATE,gateHeaders,express.urlencoded({extended:false,limit:'1kb',parameterLimit:2}),(req,res)=>{
  const t=now();
  if(t>=ends){count=0;ends=t+60000;}
  if(++count>12)return res.status(429).send('Réessaie dans une minute.');
  const input=req.body?.password;
  if(typeof input!=='string'||input.length>128||!crypto.timingSafeEqual(hash(input),pwHash))return res.status(401).type('html').send(passwordForm);
  const expiry=String(t+8*60*60*1000);
  res.cookie(COOKIE,expiry+'.'+signed(expiry),{httpOnly:true,secure:true,sameSite:'strict',maxAge:8*60*60*1000,path:'/'});
  return res.redirect(303,'/');
 });
 app.use((req,res,next)=>{
  if(pwHash&&validCookie(req))return next();
  if(req.method==='GET'&&req.path==='/')return res.redirect(303,GATE);
  return res.sendStatus(401);
 });
 app.use(hydro);
 return app;
}
// Preview-only startup check: exercise the same interpreter handler as the app.
// Only fixed, synthetic product requests are sent; no secrets or payloads are logged.
async function checkProvider(){
 const {install}=require('../catalog-interpret-server');
 let run;
 install({post(_path,_auth,handler){run=handler;}},{requireAuth:()=>{}});
 for(const [label,query,expected] of [
  ['style','je veux un mitigeur style industriel en laiton',{type:'Mitigeur',style:'Industriel',tone:'Doré'}],
  ['technique','mitigeur mural 3 trous en laiton brossé',{type:'Mitigeur',holes:'3 trous',tone:'Doré',surface:'Brossé',installation:'Mural'}]
 ]){
  let answer;
  const req={is:()=>true,user:{id:'preview-smoke'},body:{query}};
  const res={set(){},json(value){answer=value;},status(){return this;}};
  await run(req,res);
  const fields=Object.entries(expected).map(([field,value])=>field+':'+(answer?.filters?.[field]?.includes?.(value)?'ok':'absent'));
  console.info('[groq-preview-smoke]',label,answer?.source==='groq'?'groq':'local',answer?.status??'fallback',fields.join(' '));
 }
}
async function start(){
 if(process.env.DATABASE_URL)throw Error('Le pilote refuse toute base de données externe.');
 process.env.HYDRO_DATA_DIR=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-groq-preview-'));
 process.env.HYDRO_TOKEN_SECRET=crypto.randomBytes(48).toString('base64url');
 const hydro=require('../server').createApp({groqPreview:true});
 await hydro.locals.initPersistentStore();
 const server=createPreview({hydro,password:process.env.GROQ_PREVIEW_PASSWORD,cookieSecret:crypto.randomBytes(48)});
 server.listen(process.env.PORT||10000,'0.0.0.0',()=>{console.log('Hydropolis Studio : service de test isolé démarré.');void checkProvider().catch(()=>console.info('[groq-preview-smoke] internal_error'));});
}
if(require.main===module)start().catch(e=>{console.error('Démarrage du pilote impossible :',e.message);process.exitCode=1;});
module.exports={createPreview};
