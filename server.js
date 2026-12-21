const express = require("express");
const path = require("path");
const axios = require("axios");
const cheerio = require("cheerio");
const fs = require("fs");
const zlib = require("zlib");
const crypto = require("crypto");
const dns = require("dns").promises;
const net = require("net");
const { Pool } = require("pg");
const { createCanvas, loadImage } = require("@napi-rs/canvas");

function createApp({assets={}}={}){
const app = express();
const {MetadataCache}=require('./metadata-cache');
const legacyCaches={};
function metadataCache(name,max=120){const cache=new MetadataCache({max});legacyCaches[name]=cache;return cache;}
const cacheSweep=setInterval(()=>Object.values(legacyCaches).forEach(c=>c.prune()),60000);cacheSweep.unref();
app.locals.legacyCacheStats=()=>Object.fromEntries(Object.entries(legacyCaches).map(([key,c])=>[key,{entries:c.size,limit:c.max}]));

app.disable("x-powered-by");
app.use((req,res,next)=>{res.set("Referrer-Policy","no-referrer");res.set("X-Content-Type-Options","nosniff");res.set("X-Frame-Options","SAMEORIGIN");next();});
// Parse small unauthenticated requests with a strict limit. Large project writes
// and PDF uploads are allowed only after the Bearer has been authenticated.
const smallJsonParser=express.json({limit:"128kb"});
const largeJsonParser=express.json({limit:"20mb"});
app.use(async(req,res,next)=>{
  if(req.method==="PUT"&&["/api/lefroy-specs/manifest","/api/lefroy-specs/restore"].includes(req.path))return next(); // Route-specific authenticated parser.
  const needsLargeBody=(req.method==="POST"&&req.path==="/api/projects") ||
    (req.method==="PUT"&&/^\/api\/projects\/[^/]+$/.test(req.path)) ||
    (req.method==="POST"&&/^\/api\/projects\/[^/]+\/assets\/[^/]+\/(?:technical-sheet|installation-guide)$/.test(req.path));
  if(!needsLargeBody)return smallJsonParser(req,res,next);
  try{
    const user=await authUser(req);
    if(!user)return res.status(401).json({error:"Authentification requise"});
    req.user=user;
    return largeJsonParser(req,res,next);
  }catch(e){return next(e)}
});
// In-memory limits are suitable for one Render instance; centralize if scaled.
const requestBuckets=new Map();
function requestLimit(max,windowMs,scope=""){
  return (req,res,next)=>{
    // Express strips the mounted route from req.path inside middleware. Keep
    // image requests from consuming the simulation (or authentication) budget.
    const key=`${scope||((req.baseUrl||"")+req.path)}:${req.ip||req.socket.remoteAddress||"unknown"}`;
    const now=Date.now(),old=requestBuckets.get(key);
    if(requestBuckets.size>10000){
      for(const [k,b] of requestBuckets)if(b.until<=now)requestBuckets.delete(k);
      if(requestBuckets.size>10000)requestBuckets.clear();
    }
    const bucket=!old||old.until<=now?{count:0,until:now+windowMs}:old;
    bucket.count++;requestBuckets.set(key,bucket);
    if(bucket.count>max){
      res.set("Retry-After",String(Math.max(1,Math.ceil((bucket.until-now)/1000))));
      return res.status(429).json({error:"Trop de requêtes. Réessayez plus tard."});
    }
    next();
  };
}
app.use(["/api/auth/login","/api/auth/setup"],requestLimit(12,10*60*1000));
app.use("/api/pdf-page-image",requestLimit(60,60*1000));
app.use("/api/image-proxy",requestLimit(120,60*1000));
app.use("/api/gessi/technical-pdf",requestLimit(36,60*1000,"gessi-technical-pdf"));

const SBORDONI_MEDIA_ROOT=path.join(__dirname,"public","sbordoni");
let SBORDONI_MEDIA_INDEX=null;
const SBORDONI_SHEET_CACHE=new Map();
const SBORDONI_CROP_CACHE=new Map();
function sbordoniMediaIndex(){
  if(!SBORDONI_MEDIA_INDEX){
    SBORDONI_MEDIA_INDEX=JSON.parse(fs.readFileSync(path.join(SBORDONI_MEDIA_ROOT,"sbordoni-image-index.json"),"utf8"));
  }
  return SBORDONI_MEDIA_INDEX;
}
async function sbordoniSheet(sheetNo){
  const key=String(sheetNo);
  if(!SBORDONI_SHEET_CACHE.has(key)){
    const encoded=fs.readFileSync(path.join(SBORDONI_MEDIA_ROOT,`sbordoni-sheet-${key}.b64`),"utf8").replace(/\s+/g,"");
    SBORDONI_SHEET_CACHE.set(key,loadImage(Buffer.from(encoded,"base64")));
  }
  return await SBORDONI_SHEET_CACHE.get(key);
}
app.get("/api/sbordoni-image",async(req,res)=>{
  const ref=String(req.query.ref||"").trim();
  console.log("[sbordoni-image] request",ref);
  if(!ref||ref.length>100)return res.status(400).send("Référence Sbordoni invalide");
  try{
    const index=sbordoniMediaIndex();
    const item=index.items?.[ref];
    if(!item){
      console.warn("[sbordoni-image] missing",ref);
      return res.status(404).send("Visuel Sbordoni indisponible");
    }
    if(SBORDONI_CROP_CACHE.has(ref)){
      res.set("Cache-Control","public, max-age=300, must-revalidate");
      res.type("image/jpeg").send(SBORDONI_CROP_CACHE.get(ref));return;
    }
    const [sheetNo,x,y,w,h]=item.map(Number);
    const dims=index.sheets?.[String(sheetNo)]||[];
    const sheetW=Number(dims[0]||0),sheetH=Number(dims[1]||0);
    if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0||sheetW<=0||sheetH<=0||x<0||y<0||x+w>sheetW||y+h>sheetH){
      console.error("[sbordoni-image] invalid-crop",{ref,item,dims});
      return res.status(500).send("Découpe Sbordoni invalide");
    }
    const sheet=await sbordoniSheet(sheetNo);
    const canvas=createCanvas(w,h);
    const ctx=canvas.getContext("2d");
    ctx.fillStyle="#ffffff";
    ctx.fillRect(0,0,w,h);
    ctx.drawImage(sheet,x,y,w,h,0,0,w,h);
    const output=canvas.toBuffer("image/jpeg",92);
    SBORDONI_CROP_CACHE.set(ref,output);
    if(SBORDONI_CROP_CACHE.size>600)SBORDONI_CROP_CACHE.delete(SBORDONI_CROP_CACHE.keys().next().value);
    res.set("Cache-Control","public, max-age=300, must-revalidate");
    res.type("image/jpeg").send(output);
  }catch(error){
    console.error("[sbordoni-image] error",ref,error?.stack||error);
    res.status(500).send("Erreur visuel Sbordoni");
  }
});
require("./assets-server")(app);
require("./official-assets-server")(app,{...assets,assertPublic:assets.assertPublic||assertPublicHttpUrl,validateRemote:async url=>{assertAllowedHydropolisRemote(url);await assertPublicHttpUrl(url);},legacy:async input=>{
  if(!input.manufacturerUrl||!input.reference)throw new Error('manufacturerUrl et reference requis');
  const technicalReference=/hotbath/i.test(input.manufacturer||'')?normalizeHotbathReference(input.lookupReference||input.reference):input.reference;
  const data=await scrapeManufacturer({...input,reference:technicalReference,catalogBase:input.base||''});
  return {...data,displayReference:input.reference,lookupReference:technicalReference};
}});
require("./gessi-technical-server")(app);
require("./gessi-official-series-server")(app);
require("./galassia-technical-server")(app);
require("./hidrobox-configurator-server")(app);
require("./bette-official-media-server")(app);
require("./hotbath-live-media-server")(app);
require("./hotbath-italian-media-server")(app);
require("./catalano-product-media-server")(app);
require("./dornbracht-media-server")(app);
require("./amphora-media-server")(app);
require("./radaway-media-server")(app);
require("./recor-media-server")(app);
require("./naxani-plan-media-server")(app);
app.use(express.static(path.join(__dirname,"public")));
require("./tariff-server")(app);

/* =========================================================
   V9.4 — Comptes + projets persistants PostgreSQL / Supabase
   ========================================================= */
const HYDRO_DATA_DIR = process.env.HYDRO_DATA_DIR || path.join(__dirname,"data");
const HYDRO_DB_FILE = path.join(HYDRO_DATA_DIR,"hydropolis-db.json");
const NICOLAZZI_VISUAL_CACHE_FILE = path.join(HYDRO_DATA_DIR,"nicolazzi-visual-cache.json");
const DATABASE_URL = String(process.env.DATABASE_URL||"").trim();
const USE_POSTGRES = /^postgres(?:ql)?:\/\//i.test(DATABASE_URL);
const TOKEN_SECRET = process.env.HYDRO_TOKEN_SECRET || crypto
  .createHash("sha256")
  .update(DATABASE_URL || "hydropolis-local-fallback")
  .digest("hex");
if(process.env.NODE_ENV==="production" && !process.env.HYDRO_TOKEN_SECRET){
  console.warn("[Hydropolis security] Configure HYDRO_TOKEN_SECRET independently from DATABASE_URL; no automatic rotation has been performed.");
}
// Production should set a high-entropy HYDRO_TOKEN_SECRET independent from
// DATABASE_URL. Do not rotate it without planning a session invalidation.
const {signAssetReadTicket,verifyAssetReadTicket}=require("./asset-read-tickets");

const pgPool = USE_POSTGRES ? new Pool({
  connectionString:DATABASE_URL,
  ssl:{rejectUnauthorized:false},
  max:5,
  idleTimeoutMillis:30000,
  connectionTimeoutMillis:15000
}) : null;

function ensureDataDir(){
  fs.mkdirSync(HYDRO_DATA_DIR,{recursive:true});
}
function emptyDb(){
  return {users:[],projects:[]};
}
function readDb(){
  ensureDataDir();
  try{
    if(!fs.existsSync(HYDRO_DB_FILE))return emptyDb();
    const db=JSON.parse(fs.readFileSync(HYDRO_DB_FILE,"utf8"));
    if(!Array.isArray(db.users))db.users=[];
    if(!Array.isArray(db.projects))db.projects=[];
    return db;
  }catch(e){
    console.error("[db read]",e);
    return emptyDb();
  }
}
function writeDb(db){
  ensureDataDir();
  const tmp=HYDRO_DB_FILE+".tmp";
  fs.writeFileSync(tmp,JSON.stringify(db,null,2),"utf8");
  fs.renameSync(tmp,HYDRO_DB_FILE);
}
async function initPersistentStore(){
  if(!USE_POSTGRES){
    console.warn("[Hydropolis] DATABASE_URL absent — fallback fichier local non persistant.");
    return false;
  }
  await pgPool.query(`
    CREATE TABLE IF NOT EXISTS hydropolis_users(
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      username TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL DEFAULT 'user',
      title TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      disabled BOOLEAN NOT NULL DEFAULT FALSE,
      session_version INTEGER NOT NULL DEFAULT 1,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    ALTER TABLE hydropolis_users ADD COLUMN IF NOT EXISTS session_version INTEGER NOT NULL DEFAULT 1;
    CREATE TABLE IF NOT EXISTS hydropolis_projects(
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES hydropolis_users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      client TEXT NOT NULL DEFAULT '',
      data JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS hydropolis_projects_user_idx
      ON hydropolis_projects(user_id,updated_at DESC);
    CREATE TABLE IF NOT EXISTS hydropolis_assets(
      project_id TEXT NOT NULL REFERENCES hydropolis_projects(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES hydropolis_users(id) ON DELETE CASCADE,
      file TEXT NOT NULL,
      product_id TEXT NOT NULL DEFAULT '',
      name TEXT NOT NULL DEFAULT '',
      mime TEXT NOT NULL DEFAULT 'application/octet-stream',
      data BYTEA NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY(project_id,file)
    );
    CREATE TABLE IF NOT EXISTS hydropolis_nicolazzi_visuals(
      mapping_key TEXT PRIMARY KEY,
      catalog_base TEXT NOT NULL DEFAULT '',
      finish_code TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT '',
      data JSONB NOT NULL DEFAULT '{}'::jsonb,
      validated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  console.log("[Hydropolis] PostgreSQL/Supabase prêt.");
  return true;
}

function readNicolazziVisualFileCache(){
  ensureDataDir();
  try{
    if(!fs.existsSync(NICOLAZZI_VISUAL_CACHE_FILE))return {};
    const parsed=JSON.parse(fs.readFileSync(NICOLAZZI_VISUAL_CACHE_FILE,"utf8"));
    return parsed&&typeof parsed==="object"?parsed:{};
  }catch(e){console.warn("[nicolazzi-visual-cache-read]",e.message);return {}}
}
function writeNicolazziVisualFileCache(cache){
  ensureDataDir();
  const tmp=NICOLAZZI_VISUAL_CACHE_FILE+".tmp";
  fs.writeFileSync(tmp,JSON.stringify(cache,null,2),"utf8");
  fs.renameSync(tmp,NICOLAZZI_VISUAL_CACHE_FILE);
}
async function storeGetNicolazziVisual(mappingKey){
  try{
    if(USE_POSTGRES){
      const q=await pgPool.query("SELECT data FROM hydropolis_nicolazzi_visuals WHERE mapping_key=$1 LIMIT 1",[mappingKey]);
      return q.rows[0]?.data||null;
    }
    return readNicolazziVisualFileCache()[mappingKey]?.data||null;
  }catch(e){console.warn("[nicolazzi-visual-cache-get]",e.message);return null}
}
async function storePutNicolazziVisual(mappingKey,catalogBase,finishCode,source,data){
  try{
    if(USE_POSTGRES){
      await pgPool.query(`INSERT INTO hydropolis_nicolazzi_visuals(mapping_key,catalog_base,finish_code,source,data,validated_at,updated_at)
        VALUES($1,$2,$3,$4,$5::jsonb,NOW(),NOW())
        ON CONFLICT(mapping_key) DO UPDATE SET catalog_base=EXCLUDED.catalog_base,finish_code=EXCLUDED.finish_code,
          source=EXCLUDED.source,data=EXCLUDED.data,updated_at=NOW()`,
        [mappingKey,catalogBase||"",finishCode||"",source||"",JSON.stringify(data||{})]);
      return true;
    }
    const cache=readNicolazziVisualFileCache();
    cache[mappingKey]={catalogBase:catalogBase||"",finishCode:finishCode||"",source:source||"",validatedAt:new Date().toISOString(),data};
    writeNicolazziVisualFileCache(cache);return true;
  }catch(e){console.warn("[nicolazzi-visual-cache-put]",e.message);return false}
}
function normalizeUsername(v){
  return String(v||"").trim().toLowerCase().replace(/\s+/g,".");
}
function hashPassword(password,salt=crypto.randomBytes(16).toString("hex")){
  const hash=crypto.scryptSync(String(password||""),salt,64).toString("hex");
  return {salt,hash};
}
function verifyPassword(password,user){
  try{
    const test=crypto.scryptSync(String(password||""),user.salt,64);
    const saved=Buffer.from(user.passwordHash,"hex");
    return saved.length===test.length && crypto.timingSafeEqual(saved,test);
  }catch{return false}
}
function b64url(input){return Buffer.from(input).toString("base64url")}
function signToken(user){
  const payload={sub:user.id,role:user.role||"user",sv:Number(user.sessionVersion||1),exp:Date.now()+1000*60*60*24*30};
  const body=b64url(JSON.stringify(payload));
  const sig=crypto.createHmac("sha256",TOKEN_SECRET).update(body).digest("base64url");
  return body+"."+sig;
}
function parseToken(token){
  try{
    const [body,sig]=String(token||"").split(".");
    if(!body||!sig)return null;
    const expected=crypto.createHmac("sha256",TOKEN_SECRET).update(body).digest("base64url");
    if(sig.length!==expected.length || !crypto.timingSafeEqual(Buffer.from(sig),Buffer.from(expected)))return null;
    const payload=JSON.parse(Buffer.from(body,"base64url").toString("utf8"));
    if(!payload.exp || payload.exp<Date.now())return null;
    return payload;
  }catch{return null}
}
function mapPgUser(r){
  if(!r)return null;
  return {
    id:r.id,name:r.name,username:r.username,role:r.role||"user",
    title:r.title||"",email:r.email||"",phone:r.phone||"",
    salt:r.salt,passwordHash:r.password_hash,disabled:!!r.disabled,sessionVersion:Number(r.session_version||1),
    createdAt:r.created_at instanceof Date?r.created_at.toISOString():String(r.created_at||"")
  };
}
function mapPgProject(r){
  if(!r)return null;
  return {
    id:r.id,userId:r.user_id,name:r.name||"Projet sans nom",client:r.client||"",
    data:r.data||{},
    createdAt:r.created_at instanceof Date?r.created_at.toISOString():String(r.created_at||""),
    updatedAt:r.updated_at instanceof Date?r.updated_at.toISOString():String(r.updated_at||"")
  };
}

async function storeCountUsers(){
  if(USE_POSTGRES){
    const q=await pgPool.query("SELECT COUNT(*)::int AS n FROM hydropolis_users");
    return Number(q.rows[0]?.n||0);
  }
  return readDb().users.length;
}
async function storeFindUserById(id){
  if(USE_POSTGRES){
    const q=await pgPool.query("SELECT * FROM hydropolis_users WHERE id=$1 LIMIT 1",[id]);
    return mapPgUser(q.rows[0]);
  }
  return readDb().users.find(u=>u.id===id)||null;
}
async function storeFindUserByUsername(username){
  if(USE_POSTGRES){
    const q=await pgPool.query("SELECT * FROM hydropolis_users WHERE username=$1 LIMIT 1",[username]);
    return mapPgUser(q.rows[0]);
  }
  return readDb().users.find(u=>u.username===username)||null;
}
async function storeListUsers(){
  if(USE_POSTGRES){
    const q=await pgPool.query("SELECT * FROM hydropolis_users ORDER BY created_at ASC");
    return q.rows.map(mapPgUser);
  }
  return readDb().users;
}
async function storeCreateUser(user){
  if(USE_POSTGRES){
    await pgPool.query(
      `INSERT INTO hydropolis_users
       (id,name,username,role,title,email,phone,salt,password_hash,disabled,session_version,created_at)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [user.id,user.name,user.username,user.role||"user",user.title||"",user.email||"",user.phone||"",
       user.salt,user.passwordHash,!!user.disabled,Number(user.sessionVersion||1),user.createdAt||new Date().toISOString()]
    );
    return user;
  }
  const db=readDb();db.users.push(user);writeDb(db);return user;
}
// Prevent concurrent requests from provisioning two first administrators.
// PostgreSQL advisory locking serializes bootstrapping across Render instances.
// The local-file branch is synchronous and has no await between read and write.
async function storeCreateBootstrapAdmin(user){
  if(USE_POSTGRES){
    const client=await pgPool.connect();
    try{
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(116477, 20261109)");
      const existing=await client.query("SELECT 1 FROM hydropolis_users LIMIT 1");
      if(existing.rows.length){
        await client.query("ROLLBACK");
        return false;
      }
      await client.query(
        `INSERT INTO hydropolis_users
         (id,name,username,role,title,email,phone,salt,password_hash,disabled,session_version,created_at)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [user.id,user.name,user.username,"admin",user.title||"",user.email||"",user.phone||"",
         user.salt,user.passwordHash,!!user.disabled,Number(user.sessionVersion||1),user.createdAt||new Date().toISOString()]
      );
      await client.query("COMMIT");
      return true;
    }catch(e){
      await client.query("ROLLBACK").catch(()=>{});
      throw e;
    }finally{client.release()}
  }
  const db=readDb();
  if(db.users.length)return false;
  db.users.push(user);
  writeDb(db);
  return true;
}

async function storeUpdateUserProfile(id,patch){
  if(USE_POSTGRES){
    const q=await pgPool.query(
      `UPDATE hydropolis_users SET name=$2,title=$3,email=$4,phone=$5
       WHERE id=$1 RETURNING *`,
      [id,patch.name,patch.title||"",patch.email||"",patch.phone||""]
    );
    return mapPgUser(q.rows[0]);
  }
  const db=readDb(),u=db.users.find(x=>x.id===id);if(!u)return null;
  Object.assign(u,patch);writeDb(db);return u;
}
async function storeUpdatePassword(id,salt,passwordHash){
  if(USE_POSTGRES){
    const q=await pgPool.query(
      "UPDATE hydropolis_users SET salt=$2,password_hash=$3,session_version=session_version+1 WHERE id=$1 RETURNING id",
      [id,salt,passwordHash]
    );
    return !!q.rowCount;
  }
  const db=readDb(),u=db.users.find(x=>x.id===id);if(!u)return false;
  u.salt=salt;u.passwordHash=passwordHash;u.sessionVersion=Number(u.sessionVersion||1)+1;writeDb(db);return true;
}
async function storeDeleteUser(id){
  if(USE_POSTGRES){
    const q=await pgPool.query("DELETE FROM hydropolis_users WHERE id=$1",[id]);
    return q.rowCount>0;
  }
  const db=readDb(),before=db.users.length;
  db.users=db.users.filter(u=>u.id!==id);
  db.projects=db.projects.filter(p=>p.userId!==id);
  writeDb(db);return db.users.length<before;
}

async function storeListProjects(userId){
  if(USE_POSTGRES){
    const q=await pgPool.query(
      "SELECT id, user_id, name, client, created_at, updated_at FROM hydropolis_projects WHERE user_id=$1 ORDER BY updated_at DESC",[userId]
    );
    return q.rows.map(mapPgProject);
  }
  return readDb().projects.filter(p=>p.userId===userId)
    .sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)));
}
async function storeGetProject(userId,id){
  if(USE_POSTGRES){
    const q=await pgPool.query(
      "SELECT * FROM hydropolis_projects WHERE id=$1 AND user_id=$2 LIMIT 1",[id,userId]
    );
    return mapPgProject(q.rows[0]);
  }
  return readDb().projects.find(p=>p.id===id&&p.userId===userId)||null;
}
async function storeCreateProject(project){
  if(USE_POSTGRES){
    await pgPool.query(
      `INSERT INTO hydropolis_projects(id,user_id,name,client,data,created_at,updated_at)
       VALUES($1,$2,$3,$4,$5::jsonb,$6,$7)`,
      [project.id,project.userId,project.name,project.client||"",JSON.stringify(project.data||{}),
       project.createdAt,project.updatedAt]
    );
    return project;
  }
  const db=readDb();db.projects.push(project);writeDb(db);return project;
}
async function storeUpdateProject(userId,id,{name,client,data,expectedUpdatedAt}){
  if(!Number.isFinite(Date.parse(String(expectedUpdatedAt||""))))return null;
  if(USE_POSTGRES){
    // Node serializes PostgreSQL timestamptz to milliseconds. Compare at the
    // same precision, atomically in SQL, and always advance to a new millisecond.
    const q=await pgPool.query(
      `UPDATE hydropolis_projects
       SET name=COALESCE($3,name),client=COALESCE($4,client),
           data=COALESCE($5::jsonb,data),
           updated_at=GREATEST(NOW(),date_trunc('milliseconds',updated_at)+INTERVAL '1 millisecond')
       WHERE id=$1 AND user_id=$2
         AND date_trunc('milliseconds',updated_at)=$6::timestamptz
       RETURNING *`,
      [id,userId,name??null,client??null,data===undefined?null:JSON.stringify(data),expectedUpdatedAt]
    );
    return mapPgProject(q.rows[0]);
  }
  const db=readDb(),p=db.projects.find(x=>x.id===id&&x.userId===userId);if(!p)return null;
  if(Date.parse(p.updatedAt)!==Date.parse(expectedUpdatedAt))return null;
  if(name!==undefined)p.name=name;if(client!==undefined)p.client=client;if(data!==undefined)p.data=data;
  p.updatedAt=new Date(Math.max(Date.now(),Date.parse(p.updatedAt)+1)).toISOString();writeDb(db);return p;
}
async function storeDeleteProject(userId,id){
  if(USE_POSTGRES){
    const q=await pgPool.query("DELETE FROM hydropolis_projects WHERE id=$1 AND user_id=$2",[id,userId]);
    return q.rowCount>0;
  }
  const db=readDb(),before=db.projects.length;
  db.projects=db.projects.filter(p=>!(p.id===id&&p.userId===userId));writeDb(db);
  return db.projects.length<before;
}
async function storeAssetPut(userId,projectId,asset){
  if(USE_POSTGRES){
    await pgPool.query(
      `INSERT INTO hydropolis_assets(project_id,user_id,file,product_id,name,mime,data,created_at)
       VALUES($1,$2,$3,$4,$5,$6,$7,NOW())
       ON CONFLICT(project_id,file) DO UPDATE SET
       product_id=EXCLUDED.product_id,name=EXCLUDED.name,mime=EXCLUDED.mime,
       data=EXCLUDED.data,created_at=NOW()`,
      [projectId,userId,asset.file,asset.productId||"",asset.name||"",asset.mime||"application/pdf",asset.data]
    );
    return true;
  }
  const dir=path.join(HYDRO_DATA_DIR,"uploads",String(userId),String(projectId));
  fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,asset.file),asset.data);return true;
}
async function storeAssetDelete(userId,projectId,file){
  if(USE_POSTGRES){
    await pgPool.query(
      "DELETE FROM hydropolis_assets WHERE project_id=$1 AND user_id=$2 AND file=$3",
      [projectId,userId,file]
    );
    return true;
  }
  try{fs.unlinkSync(path.join(HYDRO_DATA_DIR,"uploads",String(userId),String(projectId),file))}catch{}
  return true;
}
async function storeAssetGet(userId,projectId,file){
  if(USE_POSTGRES){
    const q=await pgPool.query(
      `SELECT file,name,mime,data FROM hydropolis_assets
       WHERE project_id=$1 AND user_id=$2 AND file=$3 LIMIT 1`,
      [projectId,userId,file]
    );
    return q.rows[0]||null;
  }
  const full=path.join(HYDRO_DATA_DIR,"uploads",String(userId),String(projectId),file);
  if(!fs.existsSync(full))return null;
  return {file,name:file,mime:"application/pdf",data:fs.readFileSync(full)};
}


async function storeCopyAssets(userId,sourceProjectId,destProjectId){
  if(USE_POSTGRES){
    await pgPool.query(`INSERT INTO hydropolis_assets(project_id,user_id,file,product_id,name,mime,data,created_at)
      SELECT $3,user_id,file,product_id,name,mime,data,NOW() FROM hydropolis_assets
      WHERE project_id=$1 AND user_id=$2 ON CONFLICT(project_id,file) DO NOTHING`,[sourceProjectId,userId,destProjectId]);
    return true;
  }
  const src=path.join(HYDRO_DATA_DIR,"uploads",String(userId),String(sourceProjectId));
  const dst=path.join(HYDRO_DATA_DIR,"uploads",String(userId),String(destProjectId));
  if(!fs.existsSync(src))return true;
  fs.mkdirSync(dst,{recursive:true});
  for(const name of fs.readdirSync(src)){
    const safe=path.basename(name);const from=path.join(src,safe),to=path.join(dst,safe);
    if(fs.statSync(from).isFile())fs.copyFileSync(from,to);
  }
  return true;
}

async function authUser(req){
  const raw=String(req.headers.authorization||"");
  const token=raw.startsWith("Bearer ")?raw.slice(7):"";
  const payload=parseToken(token);
  if(!payload)return null;
  const user=await storeFindUserById(payload.sub);
  if(!user || user.disabled)return null;
  if(Number(payload.sv||1)!==Number(user.sessionVersion||1))return null;
  return {
    id:user.id,name:user.name,username:user.username,role:user.role||"user",
    title:user.title||"",email:user.email||"",phone:user.phone||""
  };
}
async function requireAuth(req,res,next){
  try{
    const user=await authUser(req);
    if(!user)return res.status(401).json({error:"Authentification requise"});
    req.user=user;next();
  }catch(e){
    console.error("[auth]",e);
    res.status(500).json({error:"Erreur d'authentification"});
  }
}
function requireAdmin(req,res,next){
  if(!req.user || req.user.role!=="admin")return res.status(403).json({error:"Administrateur requis"});
  next();
}
require("./catalog-interpret-server").install(app,{requireAuth});
require("./treemme-purchase-server").install(app,{requireAuth});
require("./41zero42-price-server").install(app,{requireAuth});
require("./41zero42-price-server").installPurchaseConditions(app,{requireAuth});
require("./florim-price-server").install(app,{requireAuth});
require("./marazzi-price-server").install(app,{requireAuth});
require("./clou-purchase-server").install(app,{requireAuth,requireAdmin});
require("./whitebirk-purchase-server").install(app,{requireAuth,requireAdmin});
require("./negotiated-supplier-server").install(app,{requireAuth,requireAdmin});
require("./bette-exact-purchase-server").install(app,{requireAuth,requireAdmin});
require("./geodis-client-freight").install(app,{requireAuth});
require("./samo-purchase-server").install(app,{requireAuth,requireAdmin});
require("./clou-media-server").install(app,{requireAuth,axios,limit:requestLimit(24,60*1000,"clou-media")});
require("./zucchetti-finish-server").install(app,{requireAuth,axios,limit:requestLimit(24,60*1000,"zucchetti-finish-media")});
require("./wowdesign-price-server").install(app,{requireAuth});
require("./tile-freight-server").install(app,{requireAuth});
require("./alpi-private-server").install(app,{requireAuth,requireAdmin,pgPool,dataDir:HYDRO_DATA_DIR,production:process.env.NODE_ENV==="production" || !!process.env.RENDER});
require("./irsap-catalogue-server").install(app,{requireAuth,requireAdmin,pgPool,dataDir:HYDRO_DATA_DIR,production:process.env.NODE_ENV==="production" || !!process.env.RENDER});
require("./lefroy-euro-specs-server").install(app,{requireAuth,requireAdmin,pgPool});
function publicUser(u){
  return {
    id:u.id,name:u.name,username:u.username,role:u.role||"user",
    title:u.title||"",email:u.email||"",phone:u.phone||"",createdAt:u.createdAt
  };
}
function publicProject(p){
  return {
    id:p.id,name:p.name||"Projet sans nom",client:p.client||"",
    updatedAt:p.updatedAt,createdAt:p.createdAt
  };
}

app.get("/api/auth/status",async(req,res)=>{
  try{
    const count=await storeCountUsers();
    const user=await authUser(req);
    res.json({
      setupRequired:count===0,
      user:user||null,
      persistentPath:USE_POSTGRES?"Supabase PostgreSQL":HYDRO_DATA_DIR,
      persistentConfigured:USE_POSTGRES,
      storage:USE_POSTGRES?"postgresql":"local-file"
    });
  }catch(e){
    console.error("[auth status]",e);
    res.status(500).json({error:"Connexion à la base impossible",detail:e.message});
  }
});

app.post("/api/auth/setup",async(req,res)=>{
  try{
    if(await storeCountUsers())return res.status(409).json({error:"Le compte administrateur existe déjà"});
    const name=String(req.body?.name||"").trim();
    const username=normalizeUsername(req.body?.username);
    const password=String(req.body?.password||"");
    if(!name || username.length<3 || password.length<12){
      return res.status(400).json({error:"Nom, identifiant (3 caractères) et mot de passe (12 caractères minimum) requis"});
    }
    const h=hashPassword(password);
    const user={
      id:crypto.randomUUID(),name,username,role:"admin",
      title:String(req.body?.title||"").trim(),
      email:String(req.body?.email||"").trim(),
      phone:String(req.body?.phone||"").trim(),
      salt:h.salt,passwordHash:h.hash,disabled:false,sessionVersion:1,createdAt:new Date().toISOString()
    };
    if(!await storeCreateBootstrapAdmin(user))return res.status(409).json({error:"Le compte administrateur existe déjà"});
    res.json({token:signToken(user),user:publicUser(user)});
  }catch(e){
    console.error("[setup]",e);
    const duplicate=e?.code==="23505";
    res.status(duplicate?409:500).json({error:duplicate?"Cet identifiant existe déjà":"Impossible de créer le compte",detail:e.message});
  }
});

app.post("/api/auth/login",async(req,res)=>{
  try{
    const username=normalizeUsername(req.body?.username);
    const user=await storeFindUserByUsername(username);
    if(!user || user.disabled || !verifyPassword(req.body?.password,user)){
      return res.status(401).json({error:"Identifiant ou mot de passe incorrect"});
    }
    res.json({token:signToken(user),user:publicUser(user)});
  }catch(e){
    console.error("[login]",e);
    res.status(500).json({error:"Connexion impossible"});
  }
});

app.get("/api/me",requireAuth,(req,res)=>res.json({user:req.user}));

app.patch("/api/me/profile",requireAuth,async(req,res)=>{
  try{
    const current=await storeFindUserById(req.user.id);
    if(!current)return res.status(404).json({error:"Utilisateur introuvable"});
    const name=String(req.body?.name??current.name??"").trim();
    const title=String(req.body?.title??current.title??"").trim();
    const email=String(req.body?.email??current.email??"").trim();
    const phone=String(req.body?.phone??current.phone??"").trim();
    if(!name)return res.status(400).json({error:"Le nom du commercial est requis"});
    if(email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return res.status(400).json({error:"Adresse e-mail invalide"});
    const user=await storeUpdateUserProfile(req.user.id,{name,title,email,phone});
    res.json({user:publicUser(user)});
  }catch(e){res.status(500).json({error:"Enregistrement impossible",detail:e.message})}
});

app.get("/api/users",requireAuth,requireAdmin,async(req,res)=>{
  try{res.json({users:(await storeListUsers()).map(publicUser)})}
  catch(e){res.status(500).json({error:"Impossible de charger l'équipe"})}
});

app.post("/api/users",requireAuth,requireAdmin,async(req,res)=>{
  try{
    const name=String(req.body?.name||"").trim();
    const username=normalizeUsername(req.body?.username);
    const password=String(req.body?.password||"");
    if(!name || username.length<3 || password.length<12){
      return res.status(400).json({error:"Nom, identifiant et mot de passe de 12 caractères minimum requis"});
    }
    if(await storeFindUserByUsername(username))return res.status(409).json({error:"Cet identifiant existe déjà"});
    const h=hashPassword(password);
    const user={
      id:crypto.randomUUID(),name,username,role:"user",
      title:String(req.body?.title||"").trim(),
      email:String(req.body?.email||"").trim(),
      phone:String(req.body?.phone||"").trim(),
      salt:h.salt,passwordHash:h.hash,disabled:false,sessionVersion:1,createdAt:new Date().toISOString()
    };
    await storeCreateUser(user);
    res.json({user:publicUser(user)});
  }catch(e){
    const duplicate=e?.code==="23505";
    res.status(duplicate?409:500).json({error:duplicate?"Cet identifiant existe déjà":"Création impossible",detail:e.message});
  }
});

app.patch("/api/users/:id/password",requireAuth,requireAdmin,async(req,res)=>{
  try{
    const password=String(req.body?.password||"");
    if(password.length<12)return res.status(400).json({error:"12 caractères minimum"});
    const h=hashPassword(password);
    if(!await storeUpdatePassword(req.params.id,h.salt,h.hash))return res.status(404).json({error:"Utilisateur introuvable"});
    res.json({ok:true});
  }catch(e){res.status(500).json({error:"Modification impossible"})}
});

app.delete("/api/users/:id",requireAuth,requireAdmin,async(req,res)=>{
  try{
    if(req.params.id===req.user.id)return res.status(400).json({error:"Vous ne pouvez pas supprimer votre propre compte"});
    if(!await storeDeleteUser(req.params.id))return res.status(404).json({error:"Utilisateur introuvable"});
    res.json({ok:true});
  }catch(e){res.status(500).json({error:"Suppression impossible"})}
});

app.get("/api/projects",requireAuth,async(req,res)=>{
  try{res.json({projects:(await storeListProjects(req.user.id)).map(publicProject)})}
  catch(e){res.status(500).json({error:"Impossible de charger les projets",detail:e.message})}
});

app.post("/api/projects",requireAuth,async(req,res)=>{
  try{
    const now=new Date().toISOString();
    const data=(req.body?.data && typeof req.body.data==="object")?req.body.data:{};
    const name=String(req.body?.name||data?.project?.name||"Nouveau projet").trim()||"Nouveau projet";
    const project={
      id:crypto.randomUUID(),userId:req.user.id,name,
      client:String(data?.project?.client||""),data,createdAt:now,updatedAt:now
    };
    await storeCreateProject(project);
    res.json({project:publicProject(project)});
  }catch(e){res.status(500).json({error:"Création du projet impossible",detail:e.message})}
});

app.get("/api/projects/:id",requireAuth,async(req,res)=>{
  try{
    const project=await storeGetProject(req.user.id,req.params.id);
    if(!project)return res.status(404).json({error:"Projet introuvable"});
    res.json({project:{...publicProject(project),data:project.data}});
  }catch(e){res.status(500).json({error:"Lecture du projet impossible"})}
});

app.put("/api/projects/:id",requireAuth,async(req,res)=>{
  try{
    const current=await storeGetProject(req.user.id,req.params.id);
    if(!current)return res.status(404).json({error:"Projet introuvable"});
    const data=(req.body?.data && typeof req.body.data==="object")?req.body.data:undefined;
    const name=data
      ? String(req.body?.name||data?.project?.name||current.name||"Projet").trim()||"Projet"
      : (req.body?.name?String(req.body.name).trim():undefined);
    const client=data?String(data?.project?.client||""):undefined;
    const expectedUpdatedAt=String(req.body?.updatedAt||"");
    if(!Number.isFinite(Date.parse(expectedUpdatedAt)))return res.status(428).json({error:"Version du projet requise"});
    const project=await storeUpdateProject(req.user.id,req.params.id,{name,client,data,expectedUpdatedAt});
    if(!project)return res.status(409).json({code:"PROJECT_CONFLICT",error:"Le projet a été modifié depuis son chargement. Rechargez la version récente avant d’enregistrer."});
    res.json({project:publicProject(project)});
  }catch(e){res.status(500).json({error:"Enregistrement du projet impossible",detail:e.message})}
});

app.post("/api/projects/:id/duplicate",requireAuth,async(req,res)=>{
  try{
    const source=await storeGetProject(req.user.id,req.params.id);
    if(!source)return res.status(404).json({error:"Projet introuvable"});
    const now=new Date().toISOString();
    const copy={
      id:crypto.randomUUID(),userId:req.user.id,
      name:String(req.body?.name||`${source.name} — copie`),
      client:source.client||"",data:JSON.parse(JSON.stringify(source.data||{})),
      createdAt:now,updatedAt:now
    };
    await storeCreateProject(copy);
    try{await storeCopyAssets(req.user.id,source.id,copy.id)}catch(assetError){
      await storeDeleteProject(req.user.id,copy.id).catch(()=>{});
      throw assetError;
    }
    res.json({project:publicProject(copy)});
  }catch(e){res.status(500).json({error:"Duplication impossible",detail:e.message})}
});

app.delete("/api/projects/:id",requireAuth,async(req,res)=>{
  try{
    if(!await storeDeleteProject(req.user.id,req.params.id))return res.status(404).json({error:"Projet introuvable"});
    res.json({ok:true});
  }catch(e){res.status(500).json({error:"Suppression impossible"})}
});



function controlledProductTranslationToFrench(text,context={}){
  const original=String(text||"").trim();
  if(!original)return {translation:"",confidence:"none",message:"Désignation vide."};

  const manufacturer=String(context.manufacturer||"").trim();
  let s=original;
  let hits=0;

  // Exact / near-exact sanitary phrases first. These are deliberately
  // conservative: Hydropolis prefers no proposal to an approximate proposal.
  const rules=[
    // Lefroy Brooks / English
    [/\bclassic black hand shower on sliding rail\b/gi,"douchette Classic noire sur barre coulissante"],
    [/\bclassic white hand shower on sliding rail\b/gi,"douchette Classic blanche sur barre coulissante"],
    [/\bclassic black hand shower on cradle\b/gi,"douchette Classic noire sur support"],
    [/\bclassic white hand shower on cradle\b/gi,"douchette Classic blanche sur support"],
    [/\bclassic black hand shower on wall bracket\b/gi,"douchette Classic noire sur support mural"],
    [/\bclassic white hand shower on wall bracket\b/gi,"douchette Classic blanche sur support mural"],
    [/\bsliding riser bracket for hand shower with classic black handle\b/gi,"support coulissant pour douchette avec poignée Classic noire"],
    [/\bsliding riser bracket for hand shower with classic white handle\b/gi,"support coulissant pour douchette avec poignée Classic blanche"],
    [/\bclassic black radiator stopcocks\b/gi,"robinets d’arrêt de radiateur Classic noirs"],
    [/\bclassic white radiator stopcocks\b/gi,"robinets d’arrêt de radiateur Classic blancs"],
    [/\bextended black ceramic cistern lever\b/gi,"levier rallongé de réservoir en céramique noire"],
    [/\bextended white ceramic cistern lever\b/gi,"levier rallongé de réservoir en céramique blanche"],
    [/\bblack ceramic cistern lever\b/gi,"levier de réservoir en céramique noire"],
    [/\bwhite ceramic cistern lever\b/gi,"levier de réservoir en céramique blanche"],
    [/\bblack ceramic cistern pull\s*&\s*chain\b/gi,"tirette et chaîne de réservoir en céramique noire"],
    [/\bwhite ceramic cistern pull\s*&\s*chain\b/gi,"tirette et chaîne de réservoir en céramique blanche"],
    [/\bwall mounted basin mixer\b/gi,"mitigeur de lavabo mural"],
    [/\bdeck mounted basin mixer\b/gi,"mitigeur de lavabo sur gorge"],
    [/\bthree hole basin mixer\b/gi,"mélangeur de lavabo 3 trous"],
    [/\b3 hole basin mixer\b/gi,"mélangeur de lavabo 3 trous"],
    [/\btwo hole basin mixer\b/gi,"mélangeur de lavabo 2 trous"],
    [/\b2 hole basin mixer\b/gi,"mélangeur de lavabo 2 trous"],
    [/\bsingle hole basin mixer\b/gi,"mitigeur de lavabo monotrou"],
    [/\bbasin bridge mixer\b/gi,"mélangeur de lavabo à pont"],
    [/\bbasin mixer\b/gi,"mitigeur de lavabo"],
    [/\bbasin taps?\b/gi,"robinets de lavabo"],
    [/\bbasin tap\b/gi,"robinet de lavabo"],
    [/\bbath\/shower mixer\b/gi,"mitigeur bain-douche"],
    [/\bbath shower mixer\b/gi,"mitigeur bain-douche"],
    [/\bbath filler\b/gi,"mélangeur de baignoire"],
    [/\bbath mixer\b/gi,"mitigeur de baignoire"],
    [/\bshower mixer\b/gi,"mitigeur de douche"],
    [/\bthermostatic shower valve\b/gi,"mitigeur thermostatique de douche"],
    [/\bthermostatic valve\b/gi,"mitigeur thermostatique"],
    [/\bhand shower\b/gi,"douchette"],
    [/\bshower head\b/gi,"douche de tête"],
    [/\bsliding rail\b/gi,"barre coulissante"],
    [/\bwall bracket\b/gi,"support mural"],
    [/\bdiverter\b/gi,"inverseur"],
    [/\bbottle trap\b/gi,"siphon bouteille"],
    [/\bclick clack waste\b/gi,"bonde clic-clac"],
    [/\bpop[- ]?up waste\b/gi,"bonde à tirette"],
    [/\bunslotted waste\b/gi,"bonde sans trop-plein"],
    [/\bslotted waste\b/gi,"bonde avec trop-plein"],
    [/\bbasin waste\b/gi,"bonde de lavabo"],
    [/\bwaste kit\b/gi,"ensemble de vidage"],
    [/\bwall mounted\b/gi,"mural"],
    [/\bdeck mounted\b/gi,"sur gorge"],
    [/\bconcealed\b/gi,"encastré"],
    [/\bexposed\b/gi,"apparent"],
    [/\bfreestanding\b/gi,"îlot"],
    [/\bwith\b/gi,"avec"],
    [/\bwithout\b/gi,"sans"],

    // Zucchetti / Italian
    [/\bmiscelatore lavabo\b/gi,"mitigeur de lavabo"],
    [/\bmiscelatore bidet\b/gi,"mitigeur de bidet"],
    [/\bmiscelatore vasca\b/gi,"mitigeur de baignoire"],
    [/\bmiscelatore doccia\b/gi,"mitigeur de douche"],
    [/\bdeviatore incasso\b/gi,"inverseur encastré"],
    [/\bdeviatore\b/gi,"inverseur"],
    [/\bporta doccetta\b/gi,"support de douchette"],
    [/\bdoccetta\b/gi,"douchette"],
    [/\bsoffione\b/gi,"douche de tête"],
    [/\bbocca erogazione\b/gi,"bec verseur"],
    [/\bbocca\b/gi,"bec"],
    [/\bincasso\b/gi,"encastré"],
    [/\bparete\b/gi,"mural"],
    [/\bal piano\b/gi,"sur plan"],
    [/\bda piano\b/gi,"sur plan"],
    [/\bpiletta\b/gi,"bonde"],
    [/\bscarico\b/gi,"vidage"],
    [/\bper\b/gi,"pour"],

    // Hotbath / Dutch
    [/\bwastafelmengkraan\b/gi,"mitigeur de lavabo"],
    [/\bwastafelkraan\b/gi,"robinet de lavabo"],
    [/\bbadmengkraan\b/gi,"mitigeur de baignoire"],
    [/\bdouchemengkraan\b/gi,"mitigeur de douche"],
    [/\bhoofddouche\b/gi,"douche de tête"],
    [/\bhanddouche\b/gi,"douchette"],
    [/\binbouw\b/gi,"encastré"],
    [/\bopbouw\b/gi,"apparent"],
    [/\buitloop\b/gi,"bec"],
    [/\bafvoer\b/gi,"vidage"]
  ];

  for(const [rx,repl] of rules){
    const before=s;
    s=s.replace(rx,repl);
    if(s!==before)hits++;
  }

  s=s
    .replace(/\s+/g," ")
    .replace(/\s+([,;:])/g,"$1")
    .replace(/\s*-\s*/g," – ")
    .trim();

  // Any recognised foreign technical vocabulary left behind means the result
  // is not safe enough to inject into the customer-facing designation.
  const residualForeign=/\b(basin|mixer|mounted|deck|concealed|exposed|thermostatic|valve|lever|handle|waste|bottle|trap|shower|bath|filler|freestanding|washbasin|tap|spout|flush|white|black|brushed|polished|diverter|outlet|rail|cradle|bracket|cistern|stopcocks?|miscelatore|vasca|doccia|doccetta|soffione|incasso|parete|piano|bocca|piletta|scarico|deviatore|wastafel|mengkraan|inbouw|opbouw|hoofddouche|handdouche|uitloop|afvoer)\b/i;

  const changed=s.toLowerCase()!==original.toLowerCase();
  const safe=changed && hits>0 && !residualForeign.test(s);

  if(safe){
    return {
      translation:s,
      confidence:"high",
      source:"hydropolis-controlled-glossary",
      message:`Traduction contrôlée${manufacturer?` · ${manufacturer}`:""}`
    };
  }

  return {
    translation:"",
    confidence:"low",
    source:"hydropolis-controlled-glossary",
    message:"Pas de traduction automatique suffisamment fiable pour cette désignation. Conservez l’original ou reformulez-la manuellement."
  };
}

app.post("/api/translate-product",requireAuth,async(req,res)=>{
  const text=String(req.body?.text||"").trim();
  if(!text)return res.status(400).json({error:"Désignation vide"});
  if(text.length>350)return res.status(400).json({error:"Désignation trop longue"});

  const french=/\b(mélangeur|mitigeur|robinet|lavabo|baignoire|douche|encastré|mural|bonde|siphon|thermostatique|vasque|cuvette|abattant)\b/i;
  const foreign=/\b(basin|mixer|mounted|concealed|shower|bath|waste|miscelatore|vasca|doccia|incasso|wastafel|mengkraan|inbouw|hoofddouche|handdouche)\b/i;

  if(french.test(text) && !foreign.test(text)){
    return res.json({
      original:text,
      translation:text,
      alreadyFrench:true,
      confidence:"high",
      source:"hydropolis-controlled-glossary"
    });
  }

  const result=controlledProductTranslationToFrench(text,{
    manufacturer:req.body?.manufacturer,
    collection:req.body?.collection,
    category:req.body?.category,
    reference:req.body?.reference
  });

  res.json({
    original:text,
    alreadyFrench:false,
    ...result
  });
});


function absoluteUrl(base,value){
  try{return new URL(value,base).href}catch{return null}
}
function productBase(reference){
  return String(reference||"")
    .toUpperCase()
    .replace(/\.(EXT|INT).*$/,"")
    .split(".")[0];
}
function isImageUrl(url){
  return /\.(jpe?g|png|webp)(?:\?|$)/i.test(String(url||""));
}
function uniqueBest(arr,key="url"){
  const m=new Map();
  for(const x of arr){
    if(!x || !x[key]) continue;
    const prev=m.get(x[key]);
    if(!prev || Number(x.score||0)>Number(prev.score||0)) m.set(x[key],x);
  }
  return [...m.values()];
}
async function imageExists(url,referer){return (await validateRemoteImage(url,referer)).ok;}
function decodeHtmlEntities(s){
  return String(s||"")
    .replace(/&quot;/g,'"')
    .replace(/&#039;/g,"'")
    .replace(/&amp;/g,"&")
    .replace(/&lt;/g,"<")
    .replace(/&gt;/g,">");
}
function normalizeToken(s){
  return String(s||"")
    .normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .toLowerCase()
    .replace(/&nbsp;/g," ")
    .replace(/[^a-z0-9]+/g," ")
    .trim();
}
function finishProfiles(){
  return {
    BS:["bs","brushed steel","acier brosse","acciaio spazzolato","stainless steel brushed"],
    BB:["bb","brushed black","black pvd","noir brosse","nero spazzolato","nero spazzolato pvd"],
    BC:["bc","brushed copper","copper pvd","cuivre brosse","rame spazzolato","rame spazzolato pvd"]
  };
}
function detectFinishCode(text){
  const n=" "+normalizeToken(text)+" ";
  const profiles=finishProfiles();
  for(const [code,terms] of Object.entries(profiles)){
    if(n.includes(" "+code.toLowerCase()+" ")) return code;
    for(const t of terms){
      const nt=normalizeToken(t);
      if(nt && n.includes(" "+nt+" ")) return code;
    }
  }
  return "";
}
function buildFinishOptionMap($){
  const valueToCode=new Map();
  const keyToCode=new Map();

  $("select").each((_,sel)=>{
    const name=$(sel).attr("name")||"";
    const id=$(sel).attr("id")||"";
    $(sel).find("option").each((__,opt)=>{
      const value=String($(opt).attr("value")||"").trim();
      const text=String($(opt).text()||"").trim();
      const code=detectFinishCode(text+" "+value);
      if(!code || !value) return;
      valueToCode.set(normalizeToken(value),code);
      if(name) keyToCode.set(normalizeToken(name)+"|"+normalizeToken(value),code);
      if(id) keyToCode.set(normalizeToken(id)+"|"+normalizeToken(value),code);
    });
  });
  return {valueToCode,keyToCode};
}
function variationFinishCode(v,finishOptionMap){
  const attrs=v?.attributes||{};
  for(const [key,value] of Object.entries(attrs)){
    const nk=normalizeToken(key);
    const nv=normalizeToken(value);
    if(!nv) continue;

    // Strongest signal: WooCommerce option value maps to visible option label BS/BB/BC.
    const mapped=finishOptionMap.keyToCode.get(nk+"|"+nv) || finishOptionMap.valueToCode.get(nv);
    if(mapped) return mapped;

    // Direct code / translated finish text in variation attributes.
    const direct=detectFinishCode(key+" "+value);
    if(direct) return direct;
  }
  return "";
}
function variationImageUrl(v){
  return v?.image?.full_src || v?.image?.src || v?.image?.url || "";
}
function productBase(reference){
  return String(reference||"")
    .toUpperCase()
    .replace(/\.(EXT|INT).*$/,"")
    .split(".")[0];
}
function isImageUrl(url){
  return /\.(jpe?g|png|webp)(?:\?|$)/i.test(String(url||""));
}
function isPdfUrl(url){
  return /\.pdf(?:\?|$)/i.test(String(url||""));
}



function productWords(s){
  const stop=new Set(["coalbrook","chrome","brushed","nickel","brass","gunmetal","bathroom","uk","with","and","the","for","fixed"]);
  return normalizeToken(s).split(/[^a-z0-9]+/).filter(x=>x.length>2&&!stop.has(x));
}
function similarityScore(a,b){
  const A=new Set(productWords(a)), B=new Set(productWords(b));
  if(!A.size||!B.size) return 0;
  let hit=0; for(const x of A) if(B.has(x)) hit++;
  return hit/Math.max(1,Math.min(A.size,B.size));
}
function coalbrookRangeSlug(collection){
  const map={
    bank:"bank",domo:"domo",decca:"decca",zurich:"zurich",
    "shower and bath":"shower-and-bath",accessories:"accessories",
    bay:"bay",mainstream:"mainstream"
  };
  return map[normalizeToken(collection||"")]||"";
}
async function fetchCoalbrookPage(url){
  const r=await axios.get(url,{
    timeout:22000,maxRedirects:5,validateStatus:x=>x>=200&&x<400,
    headers:{
      "User-Agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/150 Safari/537.36",
      "Accept-Language":"en-GB,en;q=0.9"
    }
  });
  return String(r.data||"");
}
function coalbrookProductLinks(html,baseUrl){
  const $=cheerio.load(html), seen=new Set(), out=[];
  $("a[href*='/product/']").each((_,el)=>{
    const href=absoluteUrl(baseUrl,$(el).attr("href"));
    if(!href||seen.has(href))return;
    seen.add(href);
    const card=$(el).closest("article,li,.product,.card,.product-item,div");
    out.push({
      href,
      text:(($(el).attr("aria-label")||"")+" "+($(el).attr("title")||"")+" "+$(el).text()+" "+card.text()).trim()
    });
  });
  return out;
}
function ritmonioReferenceBase(reference=""){
  return String(reference||"").toUpperCase().trim().replace(/(CRL|CRB|BLX|DOR|GOX|CHX|BRX|C03|C04|F31|F32|F33|F34|F36|F37|F45|F46|F47|INOX|IBX|ICX|F44|OTL|SPZ|LUC|ICM|SIX|DIX|F40|F38|EIX|PIX|CEM|LIX|TIX|CIX|NIX|FIX|BIX|IX)$/,'');
}
function ritmonioArticleCodeFromUrl(href=""){
  try{
    const u=new URL(href);
    let code=String(u.searchParams.get("code")||"").toUpperCase().trim();
    code=code.replace(/^\d+_/,"").replace(/\s+/g,"+");
    return code;
  }catch{return ""}
}
function ritmonioProductLinks(html,baseUrl){
  const $=cheerio.load(html), seen=new Set(), out=[];
  $("a").each((_,el)=>{
    const href=absoluteUrl(baseUrl,$(el).attr("href"));
    if(!href||seen.has(href))return;
    let u;try{u=new URL(href)}catch{return}
    if(!/(^|\.)ritmonio\.it$/i.test(u.hostname))return;
    if(!/\/(?:prodotto|product)\//i.test(u.pathname))return;
    seen.add(href);
    const card=$(el).closest("article,li,.product,.card,.product-item");
    out.push({
      href,
      articleCode:ritmonioArticleCodeFromUrl(href),
      text:([$(el).attr("aria-label"),$(el).attr("title"),$(el).text(),card.text()].filter(Boolean).join(" ")).replace(/\s+/g," ").trim()
    });
  });
  return out;
}
function ritmonioOfficialDownloads($,baseUrl=""){
  const out={technicalSheet:null,installationGuide:null,spares:null};
  $(".bottonieraScheda a[href*='/download/'],a[href*='/download/?code=']").each((_,el)=>{
    const href=absoluteUrl(baseUrl,$(el).attr("href"));
    if(!href)return;
    let u;try{u=new URL(href)}catch{return}
    if(!/(^|\.)ritmonio\.it$/i.test(u.hostname))return;
    // Ritmonio writes the tab labels as e.g. <h5>Scheda<br>tecnica</h5>.
    // Cheerio .text() concatenates text around <br> ("Schedatecnica"), so relying
    // on text() alone makes the PDF look absent even though the link is present.
    const htmlLabel=String($(el).html()||"")
      .replace(/<br\s*\/?>/gi," ")
      .replace(/<[^>]+>/g," ");
    const labelRaw=[($(el).text()||""),htmlLabel,$(el).attr("title")||"",$(el).attr("aria-label")||""]
      .join(" ").replace(/\s+/g," ").trim();
    const label=normalizeToken(labelRaw);
    if(!out.technicalSheet && (/\bscheda tecnica\b/.test(label) || /\bschedatecnica\b/.test(label))){
      out.technicalSheet={url:href,label:"Scheda tecnica Ritmonio",type:"pdf",source:"ritmonio-scheda-tecnica"};
    }else if(!out.installationGuide && (/\bistruzioni di montaggio\b/.test(label) || /\bistruzionidi montaggio\b/.test(label))){
      out.installationGuide={url:href,label:"Istruzioni di montaggio Ritmonio",type:"pdf",source:"ritmonio-istruzioni-montaggio"};
    }else if(!out.spares && /\bricambi\b/.test(label)){
      out.spares={url:href,label:"Ricambi Ritmonio",type:"pdf",source:"ritmonio-ricambi"};
    }
  });
  return out;
}
async function resolveRitmonioProductUrl(reference,designation="",collection=""){
  const ref=String(reference||"").toUpperCase().trim();
  if(!ref)return "https://www.ritmonio.it/it/ricerca/";
  const base=ritmonioReferenceBase(ref)||ref;

  // V11.36 — Ritmonio's own search page is the authoritative resolver for every
  // category, including accessories such as 78G001 / 78Q007. Query the exact base
  // article first; the returned product URL contains the internal family id needed
  // to open the real product page and its "Scheda tecnica" downloads.
  const directSearch=`https://www.ritmonio.it/it/ricerca/?code=${encodeURIComponent(base)}`;
  try{
    const html=await fetchBrandPage(directSearch,"it-IT,it;q=0.9,en;q=0.7");
    const links=ritmonioProductLinks(html,directSearch);
    const wanted=String(base||"").toUpperCase();
    const exact=links.find(x=>String(x.articleCode||"").toUpperCase()===wanted);
    if(exact)return exact.href;
  }catch(e){
    console.warn("[ritmonio-direct-search]",base,e.message);
  }

  // Collection-page fallback for ranges whose search page is temporarily
  // unavailable. Keep exact URL-code matching: never accept neighbouring products.
  const collectionSlug=String(collection||"")
    .normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");

  if(collectionSlug){
    const seriesPages=[
      `https://www.ritmonio.it/it/bath-shower/bath/${collectionSlug}/`,
      `https://www.ritmonio.it/it/bath-shower/shower/${collectionSlug}/`,
      `https://www.ritmonio.it/it/bath-shower/kitchen/${collectionSlug}/`,
      `https://www.ritmonio.it/it/${collectionSlug}/`
    ];
    for(const pageUrl of seriesPages){
      try{
        const html=await fetchBrandPage(pageUrl,"it-IT,it;q=0.9,en;q=0.7");
        const links=ritmonioProductLinks(html,pageUrl);
        const exact=links.find(x=>String(x.articleCode||"").toUpperCase()===String(base).toUpperCase());
        if(exact)return exact.href;
      }catch{}
    }
  }

  // Last official fallback: search page retained for the user, but do not fabricate
  // a product URL because the document codes are opaque and reference-specific.
  return directSearch;
}

async function resolveRitmonioDocuments(reference,collection=""){
  const base=ritmonioReferenceBase(reference)||String(reference||"").toUpperCase().trim();
  if(!base)throw new Error("Référence Ritmonio manquante");
  const productUrl=await resolveRitmonioProductUrl(reference,"",collection);
  if(!/\/(?:prodotto|product)\//i.test(productUrl)){
    throw new Error(`Fiche Ritmonio exacte introuvable pour ${base}`);
  }
  const html=await fetchBrandPage(productUrl,"it-IT,it;q=0.9,en;q=0.7");
  const $=cheerio.load(html);
  const shown=normalizeToken(
    $("h1,h2,.schedaTitolo,.schedaCodice,.testoBold").map((_,el)=>$(el).text()).get().join(" ")
    +" "+html.slice(0,12000)
  );
  if(!shown.includes(normalizeToken(base))){
    throw new Error(`La fiche Ritmonio résolue ne correspond pas à ${base}`);
  }
  const docs=ritmonioOfficialDownloads($,productUrl);
  if(!docs.technicalSheet){
    throw new Error(`Scheda tecnica absente de la fiche Ritmonio ${base}`);
  }
  return {
    reference:String(reference||""),
    base,
    productUrl,
    technicalSheet:docs.technicalSheet,
    installationGuide:docs.installationGuide,
    spares:docs.spares
  };
}

async function fetchCatalanoPage(url){
  const r=await axios.get(url,{timeout:22000,maxRedirects:5,validateStatus:x=>x>=200&&x<400,headers:{"User-Agent":"Mozilla/5.0","Accept-Language":"en-GB,en;q=0.9"}});
  return String(r.data||"");
}
function catalanoProductLinks(html,baseUrl){
  const $=cheerio.load(html),seen=new Set(),out=[];
  $("a[href*='/products/']").each((_,el)=>{
    const href=absoluteUrl(baseUrl,$(el).attr("href"));
    if(!href||seen.has(href))return; seen.add(href);
    out.push({href,text:(($(el).attr("title")||"")+" "+$(el).text()).trim()});
  });
  return out;
}
async function resolveCatalanoProductUrl(manufacturerUrl,reference,originalDescription,designation,collection){
  const ref=String(reference||"").replace(/\D/g,"");
  const base=ref.slice(0,6);
  const coll=normalizeToken(collection||"");
  const slug=coll.replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  const starts=[];
  if(slug && !/accessori vari|vasca/.test(coll)) starts.push(`https://www.catalano.it/en/all-collections/${slug}/`);
  const text=normalizeToken((originalDescription||"")+" "+(designation||""));
  if(/shower tray|receveur|doccia/.test(text)) starts.push("https://www.catalano.it/en/shower-trays/");
  else if(/bathtub|baignoire|vasca/.test(text)) starts.push("https://www.catalano.it/en/bathtubs/");
  else if(/wc|bidet|toilet/.test(text)) starts.push("https://www.catalano.it/en/wc-and-bidet/");
  else if(/washbasin|lavabo|vasque/.test(text)) starts.push("https://www.catalano.it/en/washbasins/");
  starts.push(manufacturerUrl||"https://www.catalano.it/en/");
  const tried=new Set();
  for(const start of starts){
    if(!start||tried.has(start))continue; tried.add(start);
    try{
      const html=await fetchCatalanoPage(start);
      const links=catalanoProductLinks(html,start).map(x=>({...x,score:similarityScore(originalDescription||designation,x.text)})).sort((a,b)=>b.score-a.score);
      for(const item of links.slice(0,18)){
        try{
          const ph=await fetchCatalanoPage(item.href);
          const body=normalizeToken(cheerio.load(ph)("body").text());
          const digits=body.replace(/\D/g,"");
          if((ref&&digits.includes(ref)) || (base&&digits.includes(base))) return item.href;
        }catch{}
      }
    }catch{}
  }
  return manufacturerUrl;
}


const sitemapCache=metadataCache("sitemaps",2);

const brandPageInflight=new Map();

function boundedMapSet(map,key,value,limit=240){
  if(map.size>=limit && !map.has(key))map.delete(map.keys().next().value);
  map.set(key,value);
}
async function fetchBrandPage(url,lang="en-GB,en;q=0.9",force=false){
  const cacheKey=String(url||"");
  if(!force && brandPageInflight.has(cacheKey))return brandPageInflight.get(cacheKey);
  const job=(async()=>{
    const r=await axios.get(url,{timeout:18000,maxRedirects:5,validateStatus:x=>x>=200&&x<400,headers:{"User-Agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/150 Safari/537.36","Accept-Language":lang}});
    const html=String(r.data||"");
    return html;
  })();
  brandPageInflight.set(cacheKey,job);
  try{return await job;}finally{brandPageInflight.delete(cacheKey);}
}
function normalizeHotbathReference(reference){
  // Keep the commercial reference untouched elsewhere, but remove trailing
  // country/language suffixes before any technical lookup or finish matching.
  // Example: AC003.BBP.IT -> AC003.BBP.
  let s=String(reference||"").toUpperCase().trim().replace(/^HB\./,"");
  s=s.replace(/\.(?:IT|FR|EN|UK|GB|DE|ES|NL)$/i,"");
  return s.replace(/\.+$/,"" ).trim();
}
function hotbathReferenceParts(reference,explicitFinishCode=""){
  const normalized=normalizeHotbathReference(reference);
  const parts=normalized.split(".").filter(Boolean);
  const base=String(parts[0]||"").replace(/EXT$/i,"").trim();
  const finishCode=String(explicitFinishCode||parts[1]||"").toUpperCase().trim();
  return {
    display:String(reference||"").trim(),
    normalized,
    base,
    finishCode,
    lookup:finishCode?`${base}.${finishCode}`:base
  };
}
function hotbathBase(reference){
  return hotbathReferenceParts(reference).base;
}
function normalizeHotbathAssetUrl(raw,baseUrl){
  const href=absoluteUrl(baseUrl,raw);
  if(!href)return null;
  try{
    const u=new URL(href);
    // Keep the exact path emitted by Hotbath. Some valid official assets currently
    // use /documents//ProdCateg/ and return 404 when the double slash is collapsed.
    return u.href;
  }catch{return href}
}
async function resolveHotbathProductUrl(reference){
  const {base}=hotbathReferenceParts(reference);
  if(!base)return "https://www.hotbath.it/fr/home";

  const safeBase=base.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const exactRxFr=new RegExp(`/fr/produits/\\d+/${safeBase}(?:[/?#]|$)`,"i");
  const exactRxEn=new RegExp(`/en/products/\\d+/${safeBase}(?:[/?#]|$)`,"i");
  const token=normalizeToken(base);

  try{
    const locs=await sitemapCache.resolve('hotbath',async()=>{
      const xml=await fetchBrandPage("https://www.hotbath.it/sitemap.xml","fr-FR,fr;q=0.9,en;q=0.7");
      return [...String(xml||"").matchAll(/<loc>([^<]+)<\/loc>/gi)].map(x=>String(x[1]||"").replace(/&amp;/g,"&"));
    });
    const frExact=locs.find(u=>exactRxFr.test(u));
    if(frExact)return frExact;
    const enExact=locs.find(u=>exactRxEn.test(u));
    if(enExact)return enExact;

    const frLoose=locs.find(u=>/\/fr\/produits\//i.test(u) && normalizeToken(u).includes(token));
    if(frLoose)return frLoose;
    const enLoose=locs.find(u=>/\/en\/products\//i.test(u) && normalizeToken(u).includes(token));
    if(enLoose)return enLoose;
  }catch(e){
    console.error("[hotbath-sitemap]",e.message);
  }

  try{
    const searchUrl="https://www.hotbath.it/fr/searchproducts";
    const html=await fetchBrandPage(searchUrl,"fr-FR,fr;q=0.9,en;q=0.7");
    const $=cheerio.load(html);
    let exact="",fallback="";
    $("a[href]").each((_,el)=>{
      const href=absoluteUrl(searchUrl,$(el).attr("href"));
      if(!href)return;
      const txt=normalizeToken([$(el).text()||"",$(el).attr("title")||"",href].join(" "));
      if(exactRxFr.test(href) || exactRxEn.test(href)) exact=exact||href;
      else if(txt.includes(token) && /\/((fr\/produits)|(en\/products))\//i.test(href)) fallback=fallback||href;
    });
    return exact||fallback||searchUrl;
  }catch(e){
    console.error("[hotbath-resolve]",e.message);
    return "https://www.hotbath.it/fr/searchproducts";
  }
}
function lefroyBase(reference){
  let s=String(reference||"").toUpperCase().trim();
  s=s.split("-")[0];
  s=s.replace(/(AG|CP|NK|PB|BN|BB|AB|TA|GN|MR|WH|MW)$/i,"");
  return s;
}
async function resolveLefroyProductUrl(reference,designation){
  const base=lefroyBase(reference);
  const m=base.match(/^([A-Z]+)(\d+[A-Z]?)$/);
  const slug=m?`${m[1].toLowerCase()}-${m[2].toLowerCase()}`:base.toLowerCase().replace(/[^a-z0-9]+/g,"-");
  try{
    const locs=await sitemapCache.resolve('lefroy',async()=>{
      const xml=await fetchBrandPage("https://uk.lefroybrooks.com/sitemap.xml");
      return [...xml.matchAll(/<loc>([^<]+)<\/loc>/gi)].map(x=>x[1].replace(/&amp;/g,"&"));
    });
    const exact=locs.find(u=>new RegExp("/"+slug.replace(/[.*+?^${}()|[\\]\\]/g,"\\$&")+"/?$","i").test(u));
    if(exact)return exact;
    const loose=locs.find(u=>normalizeToken(u).includes(normalizeToken(base)));
    if(loose)return loose;
  }catch(e){console.error("[lefroy-sitemap]",e.message)}
  try{
    const index="https://uk.lefroybrooks.com/by-product";
    const html=await fetchBrandPage(index);
    const $=cheerio.load(html);let best=null;
    $("a[href]").each((_,el)=>{
      const href=absoluteUrl(index,$(el).attr("href")); if(!href||!/lefroybrooks\.com/i.test(href))return;
      const text=(($(el).text()||"")+" "+($(el).attr("title")||"")).trim();
      const score=(normalizeToken(text).includes(normalizeToken(base))?2:0)+similarityScore(designation||"",text);
      if(!best||score>best.score)best={href,score};
    });
    if(best&&best.score>=1)return best.href;
  }catch(e){console.error("[lefroy-index]",e.message)}
  return "https://uk.lefroybrooks.com/";
}


function recorModelFromData(reference,designation){
  let s=String(reference||"").replace(/^RECOR-/i,"").split("-").slice(0,3).join(" ");
  const known=["Grand Epoque","Roll Top","Carlton","Dual","Antique","Primrose","Slipper","Hudson","Lyra","Crosby","Gibson","Allen","Morgan","Epoque","Iris","Dakota","Eiffel","Siena","Canova","Chateau","Collins","Bali","Bavaria","Classic","Moritz","Fleming"];
  const hay=normalizeToken((designation||"")+" "+s);
  return known.find(x=>hay.includes(normalizeToken(x)))||"";
}
const recorResolvedUrlMemo=metadataCache("recorResolvedUrlMemo");
async function resolveRecorProductUrl(reference,designation){
  const model=recorModelFromData(reference,designation);
  if(!model)return null;
  const memoKey=normalizeToken(model);
  if(recorResolvedUrlMemo.has(memoKey))return recorResolvedUrlMemo.get(memoKey);

  const slug=model.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  const candidates=[
    `https://recor.pt/product/${slug}-en/`,
    `https://recor.pt/product/${slug}/`,
    `https://recor.pt/product/${slug}-pt/`
  ];

  for(const candidate of candidates){
    try{
      const html=await fetchBrandPage(candidate);
      const $r=cheerio.load(html);
      const title=($r("h1.product_title").first().text()||$r("h1.entry-title").first().text()||$r("title").first().text()||"").trim();
      const bodyHint=($r(".woocommerce-product-details__short-description").first().text()||"").trim();
      const pageToken=normalizeToken(`${title} ${bodyHint}`);
      if(pageToken.includes(normalizeToken(model))){
        recorResolvedUrlMemo.set(memoKey,candidate);
        return candidate;
      }
    }catch(e){}
  }

  // Do not fall back to the Recor home page. A generic/home-page image is worse than
  // no image because it can silently attach the wrong product and often a thumbnail.
  recorResolvedUrlMemo.set(memoKey,null);
  return null;
}


const NICOLAZZI_PDF_ASSET_FILE=path.join(__dirname,"public","nicolazzi_pdf_assets.json.gz");
const nicolazziPdfIndex=require('./public/nicolazzi_pdf_index.json');
const nicolazziShower379Index=require('./public/nicolazzi_shower_379_index.json');
Object.assign(nicolazziPdfIndex.models,nicolazziShower379Index);
function loadNicolazziPdfAssets(){return nicolazziPdfIndex;}
function nicolazziPdfAssetKey(reference="",catalogBase=""){
  const base=String(catalogBase||nicolazziRefBase(reference)||"").trim();
  const models=loadNicolazziPdfAssets().models||{};
  if(base&&models[base])return base;
  const upper=base.toUpperCase();
  return Object.keys(models).find(k=>k.toUpperCase()===upper)||"";
}
function nicolazziPdfAsset(reference="",catalogBase=""){
  const key=nicolazziPdfAssetKey(reference,catalogBase);
  if(!key)return null;
  const model=loadNicolazziPdfAssets().models[key];
  return model?{key,...model}:null;
}
function nicolazziPdfAssetUrl(key){
  return `/api/nicolazzi-pdf-asset?base=${encodeURIComponent(String(key||""))}`;
}
function nicolazziSelectedHandle(asset){
  if(!asset)return null;
  if(asset.externalHandleSelection){
    return {
      required:true,code:"",label:"Poignée Festival à choisir séparément",
      image:"",source:"Catalogue PDF Nicolazzi 2024",catalogBase:asset.key,page:Number(asset.page||0)
    };
  }
  if(!asset.handleCode)return null;
  return {
    required:false,code:String(asset.handleCode),
    label:`Poignée ${asset.handleCode} · ${asset.collection||"Nicolazzi"}`,
    image:nicolazziPdfAssetUrl(asset.key),source:"Catalogue PDF Nicolazzi 2024",
    catalogBase:asset.key,page:Number(asset.page||0)
  };
}

async function resolveOfficialNicolazziVisual({reference="",catalogBase="",collection="",designation=""}){
  const productUrl=await resolveNicolazziProductUrl(reference,designation,collection,catalogBase);
  if(!productUrl)return null;
  try{
    const html=await fetchBrandPage(productUrl,"en-GB,en;q=0.9,it;q=0.7");
    const $=cheerio.load(html);
    const models=nicolazziDesignerModelCandidates(reference,catalogBase);
    const identity=[$("h1").first().text(),$(".product_meta").text(),$("body").text()].join(" ");
    if(models.length&&!nicolazziDesignerModelMatches({title:identity,description:"",handle:productUrl},models))return null;
    const images=[];const add=raw=>{const url=absoluteUrl(productUrl,raw);if(url&&isImageUrl(url)&&!/logo|icon|placeholder/i.test(url)&&!images.includes(url))images.push(url)};
    $(".woocommerce-product-gallery__image a[href],.woocommerce-product-gallery__image img[data-large_image],.woocommerce-product-gallery__image img[data-src]").each((_,el)=>add($(el).attr("href")||$(el).attr("data-large_image")||$(el).attr("data-src")));
    add($('meta[property="og:image"]').attr("content")||"");
    if(!images.length)return null;
    return {productUrl,images,bestImage:images[0],matchedModel:models[0]||"",source:"Site officiel Nicolazzi"};
  }catch(e){console.warn("[nicolazzi-official-visual]",e.message);return null}
}


// V11.32 — Designer Tapware visual bridge for Nicolazzi.
// The official Nicolazzi PDF remains authoritative for references, prices and
// technical drawings. Designer Tapware Co is used only for commercial product
// photography, finish galleries and handle-option previews when a model can be
// matched unambiguously.
const NICOLAZZI_DESIGNER_BASE="https://designertapwareco.com.au";
const NICOLAZZI_DESIGNER_TTL=12*60*60*1000;
const nicolazziDesignerProductMemo=metadataCache("nicolazziDesignerProductMemo");
const nicolazziDesignerResolveMemo=metadataCache("nicolazziDesignerResolveMemo");
const nicolazziDesignerResolveInflight=new Map();
function nicolazziDesignerSlug(value=""){
  return String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
}
function nicolazziDesignerModelCandidates(reference="",catalogBase=""){
  const values=[catalogBase,reference,nicolazziRefBase(reference)].filter(Boolean).map(v=>String(v).toUpperCase());
  const out=[];const add=v=>{v=String(v||"").replace(/^Z/i,"");if(/^\d{3,6}$/.test(v)&&!out.includes(v))out.push(v)};
  for(const raw of values){
    const stem=raw.split("..")[0].replace(/(?:CR|NL|OG|OS|OL|GO|COP|RG|SG|CB|NS|BN|NKN|TB|RA|FV|DB|DBM|BZ|AG|GB|GF|SE|RED|BLU|YE|HE|NEM|BIM|VP|PNK|ND|TY|RP|GRF)$/i,"");
    for(const m of stem.match(/\d{3,6}/g)||[])add(m);
  }
  return out;
}
function nicolazziDesignerCollectionSlugs(collection=""){
  const slug=nicolazziDesignerSlug(collection);const out=[];const add=v=>{if(v&&!out.includes(v))out.push(v)};
  const map={
    "agora":"agora","arena":"arena","monte-croce":"monte-croce","mac-kinley":"mac-kinley","mac-kinley-05":"mac-kinley",
    "classico":"classico","classic":"classico","dames-anglaises":"classic-provincial","el-capitan":"classic-provincial"
  };
  add(map[slug]||slug);
  // Designer Tapware groups several traditional Nicolazzi handle families under
  // the "Classic Provincial" and "Classico" labels.
  add("classico");add("classic-provincial");
  return out;
}
function nicolazziDesignerCandidateUrls(reference="",catalogBase="",collection=""){
  const models=nicolazziDesignerModelCandidates(reference,catalogBase);const slugs=nicolazziDesignerCollectionSlugs(collection);const out=[];
  const add=u=>{if(u&&!out.includes(u))out.push(u)};
  for(const model of models){
    for(const slug of slugs){add(`${NICOLAZZI_DESIGNER_BASE}/products/${slug}-z${model}`);add(`${NICOLAZZI_DESIGNER_BASE}/products/${slug}-${model}`)}
    add(`${NICOLAZZI_DESIGNER_BASE}/products/classico-${model}`);
    add(`${NICOLAZZI_DESIGNER_BASE}/products/classic-provincial-z${model}`);
  }
  return out;
}
function normalizeDesignerImageUrl(value=""){
  let u=String(value||"").trim();if(!u)return "";if(u.startsWith("//"))u="https:"+u;
  return u.replace(/\{width\}/g,"1600").replace(/_(?:1200x|2100x)(?=\.)/i,"_1600x");
}
function designerFinishCode(value=""){
  const m=String(value||"").toUpperCase().match(/\(([A-Z0-9]{2,5})\)/);return m?m[1]:"";
}
function nicolazziDesignerModelMatches(product,models=[]){
  if(!product||!models.length)return false;
  const $d=cheerio.load(String(product.description||""));
  const text=normalizeToken(`${product.title||""} ${$d.text()} ${product.handle||""}`);
  return models.some(m=>new RegExp(`(?:^|[^0-9])z?${m}(?:[^0-9]|$)`,`i`).test(text));
}
function parseDesignerTapwareProductPayload(product,productUrl,requestedFinish=""){
  if(!product||!/^Nicolazzi$/i.test(String(product.vendor||"")))return null;
  const images=(Array.isArray(product.images)?product.images:[]).map(normalizeDesignerImageUrl).filter(Boolean);
  if(!images.length&&product.featured_image)images.push(normalizeDesignerImageUrl(product.featured_image));
  const requested=String(requestedFinish||"").toUpperCase().trim();
  const exactImage=images.find(u=>new RegExp(`[_-]${requested}(?:[_-]|\\.|\\?|$)`,`i`).test(decodeURIComponent(u)))||null;
  const bestImage=exactImage||images[0]||"";
  const options=Array.isArray(product.options)?product.options:[];
  const variants=Array.isArray(product.variants)?product.variants:[];
  const optionDefs=options.map((o,i)=>typeof o==="string"?{name:o,position:i+1,values:[]}:{name:o?.name||`Option ${i+1}`,position:Number(o?.position||i+1),values:Array.isArray(o?.values)?o.values:[]});
  const finishDef=optionDefs.find(o=>/colour|color|finish/i.test(o.name));
  const handleDef=optionDefs.find(o=>/handle|manette/i.test(o.name));
  const variantOption=(v,pos)=>v?.[`option${pos}`]??(Array.isArray(v?.options)?v.options[pos-1]:"");
  const variantImage=v=>normalizeDesignerImageUrl(v?.featured_image?.src||v?.featured_image||v?.featured_media?.preview_image?.src||"");
  const uniqueByLabel=(items)=>{const seen=new Set();return items.filter(x=>{const k=String(x.label||"").trim().toLowerCase();if(!k||seen.has(k))return false;seen.add(k);return true})};
  let finishOptions=[];
  if(finishDef){
    const values=finishDef.values.length?finishDef.values:variants.map(v=>variantOption(v,finishDef.position));
    finishOptions=uniqueByLabel(values.filter(Boolean).map(label=>{
      const code=designerFinishCode(label);const v=variants.find(x=>String(variantOption(x,finishDef.position))===String(label));
      const byCode=code?images.find(u=>new RegExp(`[_-]${code}(?:[_-]|\\.|\\?|$)`,`i`).test(decodeURIComponent(u))):"";
      return {label:String(label),code,image:variantImage(v)||byCode||""};
    }));
  }
  let handleOptions=[];
  if(handleDef){
    const values=handleDef.values.length?handleDef.values:variants.map(v=>variantOption(v,handleDef.position));
    handleOptions=uniqueByLabel(values.filter(Boolean).map(label=>{
      const v=variants.find(x=>String(variantOption(x,handleDef.position))===String(label));
      return {label:String(label).replace(/^\\\*/,'').trim(),code:String(label).match(/\\\*?([A-Z0-9]+)\b/i)?.[1]||"",image:variantImage(v)||bestImage};
    }));
  }
  const $d=cheerio.load(String(product.description||""));
  let datasheet="";
  $d("a[href]").each((_,a)=>{if(datasheet)return;const href=absoluteUrl(productUrl,$d(a).attr("href"));const label=$d(a).text().trim();if(href&&(/download datasheet/i.test(label)||/\.pdf(?:\?|$)/i.test(href)))datasheet=href});
  return {
    productUrl,title:String(product.title||""),identityText:$d.text().replace(/\s+/g," ").trim(),
    images,bestImage,exactFinishImage:!!exactImage,finishOptions,handleOptions,datasheet,
    handle:String(product.handle||""),vendor:String(product.vendor||"")
  };
}
async function fetchDesignerTapwareProduct(productUrl,requestedFinish=""){
  const key=`${productUrl}|${String(requestedFinish||"").toUpperCase()}`;const hit=nicolazziDesignerProductMemo.get(key);
  if(hit&&Date.now()-hit.at<NICOLAZZI_DESIGNER_TTL)return hit.data;
  const jsUrl=productUrl.replace(/\/?$/,'')+".js";
  const r=await safeRemoteGet(jsUrl,{timeout:12000,responseType:"text",headers:{"User-Agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/150 Safari/537.36","Accept":"application/json,text/plain,*/*"}});
  let product=r.data;if(typeof product==="string")product=JSON.parse(product);
  const parsed=parseDesignerTapwareProductPayload(product,productUrl,requestedFinish);
  boundedMapSet(nicolazziDesignerProductMemo,key,{at:Date.now(),data:parsed},500);
  return parsed;
}
async function resolveDesignerTapwareNicolazzi({reference="",catalogBase="",collection="",designation="",finishCode=""}){
  const models=nicolazziDesignerModelCandidates(reference,catalogBase);if(!models.length)return null;
  const memoKey=`${models.join(',')}|${nicolazziDesignerSlug(collection)}|${String(finishCode||"").toUpperCase()}`;
  const memo=nicolazziDesignerResolveMemo.get(memoKey);if(memo&&Date.now()-memo.at<NICOLAZZI_DESIGNER_TTL)return memo.data;
  // V11.38: a model/finish association that has already been validated is
  // persistent. It survives server restarts and prevents repeated web searches.
  const persisted=await storeGetNicolazziVisual(memoKey);
  if(persisted?.bestImage){
    const data={...persisted,persistentCacheHit:true};
    boundedMapSet(nicolazziDesignerResolveMemo,memoKey,{at:Date.now(),data},1000);
    return data;
  }
  if(nicolazziDesignerResolveInflight.has(memoKey))return nicolazziDesignerResolveInflight.get(memoKey);
  const lookup=(async()=>{
  const candidates=nicolazziDesignerCandidateUrls(reference,catalogBase,collection);
  for(const url of candidates){
    try{
      const product=await fetchDesignerTapwareProduct(url,finishCode);
      if(product&&nicolazziDesignerModelMatches({title:product.title,description:product.identityText,handle:product.handle},models)){
        const out={...product,matchedModel:models.find(m=>new RegExp(`(?:^|[^0-9])z?${m}(?:[^0-9]|$)`,`i`).test(`${product.title} ${product.identityText} ${product.handle}`))||models[0]};
        await storePutNicolazziVisual(memoKey,catalogBase,finishCode,"Designer Tapware Co",out);
        boundedMapSet(nicolazziDesignerResolveMemo,memoKey,{at:Date.now(),data:out},1000);return out;
      }
    }catch(e){if(Number(e.response?.status||0)!==404)console.warn("[nicolazzi-designer-candidate]",url,e.message)}
  }
  // Last resort: use Shopify search to discover a model URL, then validate the
  // model number before accepting the product. This is only used once per model.
  for(const model of models.slice(0,2)){
    try{
      const searchUrl=`${NICOLAZZI_DESIGNER_BASE}/search?q=${encodeURIComponent(model)}&type=product`;
      const html=await fetchBrandPage(searchUrl,"en-AU,en;q=0.9");const $=cheerio.load(html);const links=[];
      $("a[href*='/products/']").each((_,a)=>{const href=absoluteUrl(searchUrl,$(a).attr("href"));if(href&&/designertapwareco\.com\.au\/products\//i.test(href)&&!links.includes(href))links.push(href.split('?')[0])});
      const cslug=nicolazziDesignerSlug(collection);
      links.sort((a,b)=>Number(b.includes(cslug))-Number(a.includes(cslug)));
      for(const url of links.slice(0,8)){
        try{const product=await fetchDesignerTapwareProduct(url,finishCode);if(product&&nicolazziDesignerModelMatches({title:product.title,description:product.identityText,handle:product.handle},[model])){const out={...product,matchedModel:model};await storePutNicolazziVisual(memoKey,catalogBase,finishCode,"Designer Tapware Co",out);boundedMapSet(nicolazziDesignerResolveMemo,memoKey,{at:Date.now(),data:out},1000);return out}}catch{}
      }
    }catch(e){console.warn("[nicolazzi-designer-search]",model,e.message)}
  }
  boundedMapSet(nicolazziDesignerResolveMemo,memoKey,{at:Date.now(),data:null},1000);return null;
  })();
  nicolazziDesignerResolveInflight.set(memoKey,lookup);
  try{return await lookup}finally{nicolazziDesignerResolveInflight.delete(memoKey)}
}

function nicolazziRefBase(reference=""){
  return String(reference||"").toUpperCase().trim()
    .replace(/(CR|NL|OG|OS|OL|GO|COP|RG|SG|CB|NS|BN|NKN|TB|RA|FV|DB|DBM|BZ|AG|GB|GF|SE|RED|BLU|YE|HE|NEM|BIM|VP|PNK|ND|TY|RP|GRF|BICOLORE)(?=[A-Z0-9]*$)/,'..');
}
function officialSiteLinks(html,baseUrl,hostPattern){
  const $=cheerio.load(html), seen=new Set(), out=[];
  $("a[href]").each((_,a)=>{
    const href=absoluteUrl(baseUrl,$(a).attr("href")); if(!href||seen.has(href))return;
    let u;try{u=new URL(href)}catch{return}
    if(!hostPattern.test(u.hostname))return;
    seen.add(href);
    const card=$(a).closest("article,li,.product,.product-small,.card,.woocommerce-LoopProduct-link,div");
    const txt=[$(a).attr("title"),$(a).attr("aria-label"),$(a).text(),card.text()].filter(Boolean).join(" ").replace(/\s+/g," ").trim();
    out.push({href,text:txt});
  });
  return out;
}
const nicolazziResolvedUrlMemo=metadataCache("nicolazziResolvedUrlMemo");
function nicolazziProductLinks(html,baseUrl){
  const $=cheerio.load(html),seen=new Set(),out=[];
  $("li.product,.product.type-product,article.product").each((_,card)=>{
    const a=$(card).find("a[href*='/prodotto/']").first();
    const href=absoluteUrl(baseUrl,a.attr("href"));if(!href||seen.has(href))return;
    seen.add(href);out.push({href,text:$(card).text().replace(/\s+/g," ").trim()});
  });
  if(out.length)return out;
  return officialSiteLinks(html,baseUrl,/(^|\.)nicolazzi\.it$/i)
    .filter(x=>/\/prodotto\//i.test(new URL(x.href).pathname)||/\/en\/prodotto\//i.test(new URL(x.href).pathname));
}
async function resolveNicolazziProductUrl(reference,designation="",collection="",catalogBase=""){
  const raw=String(reference||"").toUpperCase().trim();
  const base=String(catalogBase||nicolazziRefBase(raw)||raw).toUpperCase().trim();
  const memoKey=`${String(collection||"").toLowerCase()}|${base}`;
  if(nicolazziResolvedUrlMemo.has(memoKey))return nicolazziResolvedUrlMemo.get(memoKey);
  const series=String(collection||"").trim().toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  const core=(base.split("..")[0]||base).replace(/[^A-Z0-9-]/g,"");
  const targets=[];
  if(series)targets.push(`https://www.nicolazzi.it/en/categoria-prodotto/modern/${series}/`,`https://www.nicolazzi.it/en/categoria-prodotto/classic/${series}/`,`https://www.nicolazzi.it/en/categoria-prodotto/${series}/`);
  if(core)targets.push(`https://www.nicolazzi.it/en/?s=${encodeURIComponent(core)}&post_type=product`);
  let fallback="";
  const exactKey=normalizeToken(base.replace(/\.\./g,""));
  const coreKey=normalizeToken(core);
  for(const url of targets){
    try{
      const html=await fetchBrandPage(url,"en-GB,en;q=0.9,it;q=0.7");
      const links=nicolazziProductLinks(html,url);
      for(const l of links){
        if(!fallback)fallback=l.href;
        const nt=normalizeToken(l.text);
        if((exactKey&&nt.includes(exactKey)) || (coreKey&&nt.includes(coreKey)) || similarityScore(designation||collection||raw,l.text)>=0.82){
          boundedMapSet(nicolazziResolvedUrlMemo,memoKey,l.href,1200);
          return l.href;
        }
      }
    }catch(e){console.warn("[nicolazzi-resolve]",e.message)}
  }
  const resolved=fallback||null;
  boundedMapSet(nicolazziResolvedUrlMemo,memoKey,resolved,1200);
  return resolved;
}
function gessiReferenceParts(reference="",finishCode=""){
  const raw=String(reference||"").toUpperCase().trim();
  const parts=raw.split("#");
  const article=String(parts[0]||"").trim();
  const finish=String(finishCode||parts[1]||"").toUpperCase().trim();
  return {article,finish};
}
function gessiAreaProProductUrl(reference,finishCode=""){
  const p=gessiReferenceParts(reference,finishCode);
  if(!p.article)return "https://areapro.gessi.com/fr";
  const u=new URL(`https://areapro.gessi.com/fr/product/${encodeURIComponent(p.article)}`);
  if(p.finish)u.searchParams.set("finId",p.finish);
  return u.href;
}
function gessiOfficialImageUrl(reference,finishCode=""){
  const p=gessiReferenceParts(reference,finishCode);
  if(!p.article||!p.finish)return "";
  // This is the same finish-aware image endpoint used by Gessi's current
  // public collection pages and Area Pro product cards.
  return `https://gessistorage.blob.core.windows.net/zi4/thumb320/${encodeURIComponent(`${p.article}#${p.finish}`)}.webp`;
}
async function resolveGessiProductUrl(reference,designation="",collection=""){
  // Gessi's public collection pages link each article directly to Area Pro.
  // Do not search the corporate site: it contains branding/editorial images that
  // can be mistaken for product photography (including the Gessi logo).
  return gessiAreaProProductUrl(reference);
}

function dornbrachtReference(reference=""){
  return String(reference||"").toUpperCase().trim().replace(/\s+/g,"");
}
async function resolveDornbrachtProductUrl(reference){
  const ref=dornbrachtReference(reference);
  return ref?`https://www.dornbracht.com/fr-fr/produits/${encodeURIComponent(ref)}`:"https://www.dornbracht.com/fr-fr";
}

async function resolveManufacturerProductUrl(manufacturerUrl,reference,originalDescription,designation,collection,catalogBase=""){
  if(/zucchettidesign\.it/i.test(manufacturerUrl)){
    try{
      const fullRef=String(reference||"").trim().toUpperCase();
      const baseRef=fullRef.split(".")[0];
      let target=manufacturerUrl||`https://www.zucchettidesign.it/en/products/${baseRef.toLowerCase()}`;

      // Clinical/sanitary lever variants use a dedicated -h product page.
      // Example: ZPA552.HC51 -> /products/zpa552-h?sku=ZPA552.HC51
      const suffix=fullRef.includes(".")?fullRef.split(".").slice(1).join("."):"";
      if(/^H[A-Z0-9]*$/i.test(suffix)){
        const u0=new URL(target);
        const clean=u0.pathname.replace(/\/+$/,"");
        if(!/-h$/i.test(clean)){
          u0.pathname=clean+"-h";
          target=u0.href;
        }
      }

      const u=new URL(target);
      u.searchParams.set("sku",fullRef||baseRef);
      return u.href;
    }catch{
      return manufacturerUrl;
    }
  }
  if(/catalano\.it/i.test(manufacturerUrl)) return resolveCatalanoProductUrl(manufacturerUrl,reference,originalDescription,designation,collection);
  if(/hotbath\.it/i.test(manufacturerUrl)) return resolveHotbathProductUrl(reference);
  if(/ritmonio\.it/i.test(manufacturerUrl)) return resolveRitmonioProductUrl(reference,originalDescription||designation,collection);
  if(/nicolazzi\.it/i.test(manufacturerUrl)) return resolveNicolazziProductUrl(reference,originalDescription||designation,collection,catalogBase);
  if(/gessi\.com/i.test(manufacturerUrl)) return resolveGessiProductUrl(reference,originalDescription||designation,collection);
  if(/dornbracht\.com/i.test(manufacturerUrl)) return resolveDornbrachtProductUrl(reference);
  if(/lefroybrooks\.com/i.test(manufacturerUrl)) return resolveLefroyProductUrl(reference,originalDescription||designation);
  if(/recor\.pt/i.test(manufacturerUrl)) return resolveRecorProductUrl(reference,originalDescription||designation);
  if(!/coalbrookuk\.co\.uk/i.test(manufacturerUrl)) return manufacturerUrl;

  const base=String(reference||"").toUpperCase().replace(/(?:CP|GM|BB|BN)$/,"");
  const wantedCollection=normalizeToken(collection||"");

  try{
    // 1) Coalbrook's own keyword search. The product page itself contains the real SKU.
    const searchUrl=`https://coalbrookuk.co.uk/products?keywords=${encodeURIComponent(base)}`;
    const searchHtml=await fetchCoalbrookPage(searchUrl);
    const searchLinks=coalbrookProductLinks(searchHtml,searchUrl);

    for(const item of searchLinks.slice(0,12)){
      try{
        const html=await fetchCoalbrookPage(item.href);
        const text=normalizeToken(cheerio.load(html)("body").text());
        if(text.includes(normalizeToken(base))){
          if(wantedCollection && ["bank","domo","decca","zurich"].includes(wantedCollection)){
            if(!text.includes(wantedCollection)) continue;
          }
          return item.href;
        }
      }catch{}
    }

    // 2) Fallback: only search inside the requested official range and compare names.
    const slug=coalbrookRangeSlug(collection);
    const catalogue=slug
      ?`https://coalbrookuk.co.uk/range/${slug}`
      :"https://coalbrookuk.co.uk/products";
    const rangeHtml=await fetchCoalbrookPage(catalogue);
    let target=String(originalDescription||designation||"")
      .replace(/^Coalbrook\s+/i,"");
    if(collection){
      const safe=String(collection).replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
      target=target.replace(new RegExp("^"+safe+"\\s+","i"),"");
    }
    target=target.replace(/\s*-\s*(brushed brass|brushed nickel|chrome|gunmetal|matt white)\s*$/i,"");

    const options=coalbrookProductLinks(rangeHtml,catalogue).map(x=>({
      ...x,score:similarityScore(target,x.text)
    })).sort((a,b)=>b.score-a.score);

    for(const item of options.slice(0,10)){
      if(item.score<0.52) break;
      try{
        const html=await fetchCoalbrookPage(item.href);
        const text=normalizeToken(cheerio.load(html)("body").text());
        // Exact SKU always wins. Otherwise require a strong title match in the correct range.
        if(text.includes(normalizeToken(base)) || item.score>=0.82){
          if(wantedCollection && ["bank","domo","decca","zurich"].includes(wantedCollection) && !text.includes(wantedCollection)) continue;
          return item.href;
        }
      }catch{}
    }
    return "";
  }catch(e){
    console.error("[coalbrook-resolve]",e.message);
    return "";
  }
}
function finishExactInText(text,finishCode,finish,reference){
  const n=normalizeToken(text);
  const f=normalizeToken(finish);
  const ref=normalizeToken(reference);
  if(ref && n.includes(ref)) return true;
  if(f && f.length>3 && n.includes(f)) return true;
  const code=String(finishCode||"").toUpperCase();
  const rawUpper=String(text||"").toUpperCase();
  if(code && (rawUpper.includes("_"+code+".") || rawUpper.includes("-"+code+".") || rawUpper.includes("/"+code+".") || rawUpper.includes(" "+code+" "))) return true;
  const aliases={
    CP:["chrome","chromed"],
    BN:["brushed nickel"],
    BB:["brushed brass"],
    GM:["gunmetal"],
    AG:["antique gold"],
    NK:["silver nickel"],
    PB:["polished brass"],
    BN:["brushed silver nickel","brushed nickel"],
    AB:["aged brass"],
    TA:["taunton"],
    MR:["xo mirror"],
    BBP:["brushed brass pvd","laiton brosse pvd"],
    BCP:["brushed copper pvd","cuivre brosse pvd"],
    MBP:["matt black pvd","noir mat pvd"],
    BGP:["brushed gunmetal pvd","gunmetal brosse pvd"],
    IX:["brushed steel","acier brosse"],
    CR:["chrome"],
    C3:["brushed nickel"],
    C50:["metal black"],
    C51:["brushed metal black"],
    N6:["matt black","matte black"],
    N1:["embossed matt black"],
    P21:["brushed pvd chocolate","pvd brushed chocolate"],
    P31:["brushed pvd british gold"],
    P41:["pvd brushed gold","brushed pvd gold"],
    P81:["brushed total black pvd","pvd brushed total black"],
    P91:["brushed pvd copper"]
  };
  return (aliases[String(finishCode||"").toUpperCase()]||[]).some(x=>n.includes(normalizeToken(x)));
}


async function validateRemoteImage(url,referer=""){
  if(!url||!/^https?:\/\//i.test(url))return {ok:false,status:0};
  let r;
  try{
    r=await safeRemoteGet(url,{responseType:"stream",timeout:12000,headers:{"User-Agent":"HydropolisStudio/"+require('./package.json').version,"Accept":"image/*"}});
    const ct=String(r.headers["content-type"]||"").toLowerCase();
    return {ok:r.status>=200&&r.status<300&&ct.startsWith("image/"),status:r.status,contentType:ct,size:Number(r.headers['content-length']||0)};
  }catch(e){return {ok:false,status:Number(e.response?.status||0),error:e.message};}
  finally{r?.data?.destroy();}
}

const hotbathResultCache=metadataCache("hotbathResultCache");
const hotbathResultInflight=new Map();
async function scrapeManufacturer(options){
  if(!/hotbath\.it/i.test(options.manufacturerUrl||""))return scrapeManufacturerUncached(options);
  const key=JSON.stringify([options.manufacturerUrl,normalizeHotbathReference(options.reference),options.finishCode||"",options.finish||"",options.imageOnly===true]);
  const hit=hotbathResultCache.get(key);
  if(hit && Date.now()-hit.at<10*60*1000)return {...hit.result};
  if(hotbathResultInflight.has(key))return {...await hotbathResultInflight.get(key)};
  const job=scrapeManufacturerUncached(options).then(result=>{
    if(result.best && Buffer.byteLength(JSON.stringify(result))<4*1024*1024)boundedMapSet(hotbathResultCache,key,{at:Date.now(),result},8);
    return result;
  });
  hotbathResultInflight.set(key,job);
  try{return {...await job};}finally{hotbathResultInflight.delete(key);}
}
async function scrapeManufacturerUncached({manufacturerUrl,reference,catalogBase="",finishCode,finish,designation,originalDescription,collection,manufacturer,imageOnly=false}){
  const base=productBase(reference);
  const requested=String(finishCode||"").toUpperCase();

  // V11.38 — Nicolazzi composite visual mode. The official PDF remains the
  // authority for the exact reference and handle. Designer Tapware Co may provide
  // the base model in the requested finish, but never certifies the selected handle;
  // that handle is shown separately from the exact catalogue variant.
  if(/^Nicolazzi$/i.test(String(manufacturer||"")) || /nicolazzi\.it/i.test(String(manufacturerUrl||""))){
    const asset=nicolazziPdfAsset(reference,catalogBase);
    const local=asset?nicolazziPdfAssetUrl(asset.key):"";
    const selectedHandle=nicolazziSelectedHandle(asset);
    const commercial=await resolveDesignerTapwareNicolazzi({reference,catalogBase:asset?.key||catalogBase,collection,designation,finishCode:requested});
    if(commercial?.bestImage){
      // Keep only the validated model/finish hero. Other Shopify gallery images may
      // represent alternative handles and must not leak into the client dossier.
      const imageItems=[commercial.bestImage].map((url,i)=>({
        url,source:"designer-tapware-nicolazzi",score:70000-i*10,
        finishMatch:(i===0&&commercial.exactFinishImage)?"exact":"generic",
        detectedFinishCode:(i===0&&commercial.exactFinishImage)?requested:null,
        attributes:{commercialVisual:true,modelVerified:true,productUrl:commercial.productUrl}
      }));
      const best=imageItems.find(x=>x.url===commercial.bestImage)||imageItems[0];
      if(best){best.finishMatch=commercial.exactFinishImage?"exact":"generic";best.detectedFinishCode=commercial.exactFinishImage?requested:null;}
      const handleNote=selectedHandle?.required
        ?" Collection Festival : la poignée reste à choisir séparément avant commande."
        :(selectedHandle?` La poignée exacte ${selectedHandle.code} est présentée dans une vignette catalogue séparée.`:"");
      return {
        manufacturerUrl:commercial.productUrl,
        commercialSourceUrl:commercial.productUrl,
        commercialSource:"Designer Tapware Co",
        reference,finishCode:requested,finish,base:asset?.key||catalogBase||base,
        best,images:imageItems,exactFound:commercial.exactFinishImage,
        drawing:local?{url:local,type:"image",label:`Drawing technique · catalogue Nicolazzi 2024 · p.${asset.page}`,page:1}:null,
        cadDrawing:null,
        technicalSheet:commercial.datasheet?{url:commercial.datasheet,type:"pdf",label:"Fiche technique Nicolazzi · Designer Tapware Co",page:1}:null,
        installationGuide:null,candidates:imageItems,
        selectedHandle,handleOptions:selectedHandle&&!selectedHandle.required?[selectedHandle]:[],finishOptions:commercial.finishOptions||[],
        galleryComplete:true,gallerySource:"Designer Tapware Co",
        note:`Photo du modèle Nicolazzi issue de Designer Tapware Co et validée par le modèle ${commercial.matchedModel||"catalogue"}. ${commercial.exactFinishImage?`La finition ${requested} est illustrée par une photo correspondante.`:`La finition ${finish||requested||"sélectionnée"} reste représentée par la pastille Hydropolis.`} La photo principale ne certifie pas la poignée.${local?` Drawing technique conservé depuis le catalogue officiel Nicolazzi 2024 (p.${asset.page}).`:""}${handleNote}`
      };
    }
    const official=await resolveOfficialNicolazziVisual({reference,catalogBase:asset?.key||catalogBase,collection,designation});
    if(official?.bestImage){
      const imageItems=[official.bestImage].map((url,i)=>({
        url,source:"nicolazzi-official-product-gallery",score:60000-i*10,
        finishMatch:"generic",detectedFinishCode:null,variationId:null,
        attributes:{official:true,modelVerified:true,productUrl:official.productUrl}
      }));
      const item=imageItems[0];
      const handleNote=selectedHandle?.required
        ?" Collection Festival : la poignée reste à choisir séparément avant commande."
        :(selectedHandle?` La poignée exacte ${selectedHandle.code} est présentée dans une vignette catalogue séparée.`:"");
      return {
        manufacturerUrl:official.productUrl,commercialSourceUrl:"",commercialSource:"Site officiel Nicolazzi",
        reference,finishCode:requested,finish,base:asset?.key||catalogBase||base,
        best:item,images:imageItems,exactFound:false,
        drawing:local?{url:local,type:"image",label:`Drawing technique · catalogue Nicolazzi 2024 · p.${asset.page}`,page:1}:null,
        cadDrawing:null,technicalSheet:null,installationGuide:null,candidates:imageItems,
        selectedHandle,handleOptions:selectedHandle&&!selectedHandle.required?[selectedHandle]:[],finishOptions:[],
        galleryComplete:true,gallerySource:"Site officiel Nicolazzi",
        note:`Photo officielle du modèle Nicolazzi. La finition ${finish||requested||"sélectionnée"} est représentée par la pastille Hydropolis et la photo principale ne certifie pas la poignée.${handleNote}`
      };
    }
    if(asset){
      const handleNote=selectedHandle?.required
        ?" Collection Festival : les codes de poignées sont à préciser séparément à la commande (ex. FEFF05 / FEFF06)."
        :(selectedHandle?` Poignée exacte ${selectedHandle.code} conservée depuis la codification du catalogue.`:"");
      const item={
        url:local,source:"nicolazzi-pdf-catalog",score:50000,finishMatch:"generic",detectedFinishCode:null,variationId:null,
        attributes:{officialCatalogue:true,catalogBase:asset.key,page:asset.page,handleCode:asset.handleCode||"",externalHandleSelection:!!asset.externalHandleSelection}
      };
      return {
        manufacturerUrl:manufacturerUrl||"https://www.nicolazzi.it/en/",reference,finishCode:requested,finish,base:asset.key,
        best:item,images:[item],exactFound:false,
        drawing:{url:local,type:"image",label:`Drawing technique · catalogue Nicolazzi 2024 · p.${asset.page}`,page:1},
        cadDrawing:null,technicalSheet:null,installationGuide:null,candidates:[item],selectedHandle,handleOptions:selectedHandle&&!selectedHandle.required?[selectedHandle]:[],finishOptions:[],
        galleryComplete:true,gallerySource:"Catalogue PDF Nicolazzi 2024",
        note:`Aucune photo commerciale Designer Tapware Co n'a été trouvée avec une correspondance de modèle sûre. Visuel/drawing de secours issu du catalogue PDF officiel Nicolazzi 2024 (page ${asset.page}). La finition ${finish||requested||"sélectionnée"} est représentée par la pastille Hydropolis.${handleNote}`
      };
    }
    return {
      manufacturerUrl:manufacturerUrl||"https://www.nicolazzi.it/en/",reference,finishCode:requested,finish,base:catalogBase||base,
      best:null,images:[],exactFound:false,drawing:null,cadDrawing:null,technicalSheet:null,installationGuide:null,candidates:[],selectedHandle:null,handleOptions:[],finishOptions:[],
      note:"Référence Nicolazzi absente de l'index PDF et aucune photo Designer Tapware Co n'a pu être validée sans ambiguïté."
    };
  }

  manufacturerUrl=await resolveManufacturerProductUrl(manufacturerUrl,reference,originalDescription,designation,collection,catalogBase);
  if(!manufacturerUrl){
    return {
      image:null, exact:false, drawing:null, technicalSheet:null, installationGuide:null,
      note:`Aucune photo ${manufacturer||"fabricant"} certifiée : la fiche produit exacte n’a pas pu être identifiée sans ambiguïté.`
    };
  }

  // V11.30 — Zucchetti catalogue hydration fast path: validate the official
  // reference-bearing CDN asset before performing a full product page scrape.
  if(imageOnly && /zucchettidesign\.it/i.test(manufacturerUrl) && /^Z[A-Z0-9]+$/i.test(base)){
    const directBase=`https://assets.zucchettidesign.it/uploads/${encodeURIComponent(base.toUpperCase())}`;
    const verify=async ext=>{
      const url=`${directBase}.${ext}`;
      const check=await validateRemoteImage(url,"https://www.zucchettidesign.it/");
      if(!check.ok)throw new Error(`${ext}:${check.status||check.error||"invalid"}`);
      return {url,check};
    };
    let verified=null;
    try{verified=await Promise.any([verify("jpeg"),verify("jpg")]);}catch{}
    if(!verified){try{verified=await verify("png");}catch{}}
    if(verified){
      const {url:direct,check}=verified;
      const item={url:direct,source:"zucchetti-reference-asset",score:30000,finishMatch:"generic",detectedFinishCode:null,variationId:null,attributes:{official:true,baseMatch:true,reference:base.toUpperCase()}};
      return {manufacturerUrl,reference,finishCode:requested,finish,base,best:item,images:[item],exactFound:false,drawing:null,cadDrawing:null,technicalSheet:null,installationGuide:null,candidates:[item],note:`Photo officielle Zucchetti vérifiée par la référence ${base.toUpperCase()}.`};
    }
  }

  const isGessi=/gessi\.com/i.test(manufacturerUrl);
  const isDornbracht=/dornbracht\.com/i.test(manufacturerUrl);
  let page={data:""};
  try{
    page.data=await fetchBrandPage(manufacturerUrl,"en-US,en;q=0.9,it;q=0.8,fr;q=0.7");
  }catch(e){
    if(!isGessi)throw e;
    // Area Pro can reject automated HTML requests. Gessi images remain available
    // through its official finish-aware Azure storage endpoint below.
    console.warn("[gessi-area-pro-page]",e.message);
  }

  const html=String(page.data||"");
  const $=cheerio.load(html);

  // La collection Coalbrook a déjà été imposée par la page de gamme officielle.


  const candidates=[];
  const variationDebug=[];

  // Ritmonio product photography follows a stable manufacturer path keyed by the
  // base article code. It is intentionally generic with respect to finish: the
  // client UI overlays the requested official finish swatch beside the product.
  if(/ritmonio\.it/i.test(manufacturerUrl)){
    const ritBase=ritmonioReferenceBase(reference);
    if(ritBase){
      candidates.push({
        url:`https://www.ritmonio.it/wp-content/uploads/products/attachments/images/${encodeURIComponent(ritBase)}.jpg`,
        source:"ritmonio-official-product-image",
        score:19000,
        finishMatch:"generic",
        detectedFinishCode:null,
        variationId:null,
        attributes:{base:ritBase,finishPresentation:"official-swatch-overlay"}
      });
    }
  }

  if(isGessi){
    const gp=gessiReferenceParts(reference,requested);
    const officialImage=gessiOfficialImageUrl(reference,requested);
    if(officialImage){
      candidates.push({
        url:officialImage,
        page:gessiAreaProProductUrl(reference,requested),
        source:"gessi-area-pro-finish-image",
        score:30000,
        finishMatch:"exact",
        detectedFinishCode:gp.finish||requested||null,
        variationId:null,
        attributes:{official:true,article:gp.article,finish:gp.finish,provider:"gessi-area-pro"}
      });
    }
  }

  if(isDornbracht){
    const wanted=dornbrachtReference(reference);
    const wantedCompact=normalizeToken(wanted).replace(/\s+/g,"");
    const bodyCompact=normalizeToken($("body").text()).replace(/\s+/g,"");
    const pageMatches=!!wantedCompact && bodyCompact.includes(wantedCompact);
    const seenDornbracht=new Set();
    function addDornbrachtImage(raw,context="",bonus=0){
      const href=absoluteUrl(manufacturerUrl,raw);
      if(!href||seenDornbracht.has(href))return;
      let host="";try{host=new URL(href).hostname.toLowerCase()}catch{return}
      const officialHost=host==="dornbracht.com"||host.endsWith(".dornbracht.com");
      if(!officialHost)return;
      if(!isImageUrl(href) && !/media\.cdn\.dornbracht\.com$/i.test(host))return;
      const text=[href,context].filter(Boolean).join(" ");
      if(/logo|favicon|icon|sprite|placeholder|loading|flag|social/i.test(text))return;
      const exact=pageMatches && (!!requested ? finishExactInText(text+" "+$("body").text(),requested,finish,reference) : true);
      seenDornbracht.add(href);
      candidates.push({
        url:href,
        page:manufacturerUrl,
        source:"dornbracht-official-product-image",
        score:40000+bonus+(exact?5000:0),
        finishMatch:exact?"exact":"generic",
        detectedFinishCode:exact?(requested||null):null,
        variationId:null,
        attributes:{official:true,reference:wanted,pageMatch:pageMatches,provider:"dornbracht.com"}
      });
    }
    $("meta[property='og:image'],meta[property='og:image:secure_url'],meta[name='twitter:image'],link[rel='image_src']").each((_,el)=>{
      addDornbrachtImage($(el).attr("content")||$(el).attr("href"),"metadata",3000);
    });
    $("img").each((_,el)=>{
      const im=$(el),ctx=[im.attr("alt"),im.attr("title"),im.attr("aria-label")].filter(Boolean).join(" ");
      for(const attr of ["data-large_image","data-original","data-lazy-src","data-src","src"]){
        addDornbrachtImage(im.attr(attr),ctx,1200);
      }
      const srcset=String(im.attr("srcset")||"");
      if(srcset){
        const parts=srcset.split(",").map(x=>x.trim()).filter(Boolean);
        if(parts.length)addDornbrachtImage(parts[parts.length-1].split(/\s+/)[0],ctx,1600);
      }
    });
    const urlRx=/https?:\\?\/\\?\/[a-z0-9.-]*dornbracht\.com\\?\/[^"'\s<>]+/gi;
    for(const m of html.match(urlRx)||[])addDornbrachtImage(String(m).replace(/\\\//g,"/"),"inline official asset",800);
  }

  if(/nicolazzi\.it/i.test(manufacturerUrl)){
    // Nicolazzi product pages expose the real full-size SKU image in the WooCommerce
    // gallery. It is finish-neutral; Hydropolis adds the exact official finish swatch.
    $(".woocommerce-product-gallery__image a[href],.woocommerce-product-gallery__image img[data-large_image],.woocommerce-product-gallery__image img[data-src]").each((_,el)=>{
      const raw=$(el).attr("href")||$(el).attr("data-large_image")||$(el).attr("data-src")||"";
      const url=absoluteUrl(manufacturerUrl,raw);
      if(url&&isImageUrl(url)&&!/logo/i.test(url))candidates.push({url,source:"nicolazzi-official-product-gallery",score:18000,finishMatch:"generic",detectedFinishCode:null,variationId:null,attributes:{official:true,catalogBase:catalogBase||null}});
    });
    const og=absoluteUrl(manufacturerUrl,$('meta[property="og:image"]').attr('content')||'');
    if(og&&isImageUrl(og)&&!/logo/i.test(og))candidates.push({url:og,source:"nicolazzi-official-og",score:800,finishMatch:"generic",detectedFinishCode:null,variationId:null,attributes:{official:true}});
  }
  const finishOptionMap=buildFinishOptionMap($);

  function pushVariation(v,source="woocommerce-variation"){
    const url=variationImageUrl(v);
    if(!url || !isImageUrl(url)) return;

    const detected=variationFinishCode(v,finishOptionMap);
    const exact=!!requested && detected===requested;

    const item={
      url:absoluteUrl(manufacturerUrl,url),
      source,
      score:exact?1000:120,
      finishMatch:exact?"exact":"generic",
      detectedFinishCode:detected||null,
      variationId:v.variation_id||null,
      attributes:v.attributes||{}
    };
    candidates.push(item);

    variationDebug.push({
      variationId:v.variation_id||null,
      detectedFinishCode:detected||null,
      attributes:v.attributes||{},
      image:url
    });
  }

  function parseVariations(raw,source){
    if(!raw) return 0;
    const attempts=[raw,decodeHtmlEntities(raw),decodeHtmlEntities(decodeHtmlEntities(raw))];
    for(const value of attempts){
      try{
        const arr=JSON.parse(value);
        if(Array.isArray(arr)){
          for(const v of arr) pushVariation(v,source);
          return arr.length;
        }
      }catch{}
    }
    return 0;
  }

  $(".variations_form, form.variations_form").each((_,el)=>{
    parseVariations($(el).attr("data-product_variations"),"woocommerce-variation-attribute");
  });

  const rawPatterns=[
    /data-product_variations\s*=\s*"([^"]+)"/gi,
    /data-product_variations\s*=\s*'([^']+)'/gi
  ];
  for(const rx of rawPatterns){
    let m;
    while((m=rx.exec(html))) parseVariations(m[1],"woocommerce-variation-raw");
  }

  $("script").each((_,el)=>{
    const text=$(el).html()||"";
    if(!/variation_id/i.test(text) || !/"image"\s*:/i.test(text)) return;
    const chunks=text.match(/\[\s*\{[\s\S]{0,250000}?"variation_id"[\s\S]{0,250000}?\}\s*\]/g)||[];
    for(const chunk of chunks) parseVariations(chunk,"woocommerce-inline-script");
  });

  // Official product image/download are fallback only. They can never certify a finish.
  $("a").each((_,el)=>{
    const text=normalizeToken($(el).text());
    const href=absoluteUrl(manufacturerUrl,$(el).attr("href"));
    if(!href) return;
    if(text==="image" && isImageUrl(href)){
      candidates.push({
        url:href,
        source:"official-download",
        score:80,
        finishMatch:"generic",
        detectedFinishCode:null,
        variationId:null,
        attributes:{}
      });
    }
  });

  $("img").each((_,el)=>{
    // Hotbath has a dedicated extractor below. Do not let generic parsing
    // classify finish swatches as exact product photography.
    if(/hotbath\.it/i.test(manufacturerUrl))return;
    const $img=$(el);
    const alt=($img.attr("alt")||"").toLowerCase();
    const title=($img.attr("title")||"").toLowerCase();
    for(const attr of ["data-large_image","data-zoom-image","data-original","data-src","src"]){
      const href=absoluteUrl(manufacturerUrl,$img.attr(attr));
      if(!href || !isImageUrl(href)) continue;
      const text=(href+" "+alt+" "+title).toLowerCase();
      if(/logo|og-image|icon|sprite|avatar|flag|placeholder|loading|strapi-uploads\/static|acciaio\.jpg|nero\.jpg|rame\.jpg|swatch/.test(text)) continue;
      let score=10;
      if(text.includes(base.toLowerCase())) score+=35;
      const imageExact=finishExactInText(text,requested,finish,reference);
      if(imageExact) score+=700;
      candidates.push({
        url:href,
        source:"official-page",
        score,
        finishMatch:imageExact?"exact":"generic",
        detectedFinishCode:null,
        variationId:null,
        attributes:{}
      });
    }
  });

  // Lefroy Brooks: Squarespace exposes the finish-specific image in the
  // product variant JSON and in #productGallery. Generic <img> parsing alone is
  // insufficient because the imagery lives on images.squarespace-cdn.com and
  // the selected finish must be matched to the SKU suffix (AG/CP/NK/PB/etc.).
  if(/lefroybrooks\.com/i.test(manufacturerUrl)){
    const lefroyRequested=String(requested||finishCode||"").toUpperCase().trim();
    const lefroyBaseRef=lefroyBase(reference);
    const lefroyBaseToken=normalizeToken(lefroyBaseRef);

    function addLefroyImage(raw,context="",source="lefroy-squarespace-gallery",bonus=0,explicitCode=""){
      const href=absoluteUrl(manufacturerUrl,raw);
      if(!href || !isImageUrl(href))return;
      const low=(href+" "+context).toLowerCase();
      if(/logo|favicon|icon|sprite|placeholder|loading|cookie|social|transparent\+lion/.test(low))return;
      const norm=normalizeToken(href+" "+context);
      const baseMatch=!!lefroyBaseToken && norm.includes(lefroyBaseToken);
      const suffix=(explicitCode || ((href.match(/(?:_|-|\s)(AG|CP|NK|PB|GN|MR|WH|MW)(?:\.|_|-|\?|$)/i)||[])[1]) || "").toUpperCase();
      const exact=!!lefroyRequested && suffix===lefroyRequested;
      const score=900+bonus+(baseMatch?1800:0)+(exact?9000:0);
      candidates.push({
        url:href,
        source,
        score,
        finishMatch:exact?"exact":"generic",
        detectedFinishCode:suffix||null,
        variationId:null,
        attributes:{baseMatch,context}
      });
    }

    $("[data-variants]").each((_,el)=>{
      const raw=$(el).attr("data-variants")||"";
      if(!raw)return;
      let variants=[];
      try{variants=JSON.parse(raw)}catch{
        try{variants=JSON.parse(decodeHtmlEntities(raw))}catch{}
      }
      if(!Array.isArray(variants))return;
      for(const v of variants){
        const sku=String(v?.sku||"").toUpperCase().replace(/\s+/g,"");
        let code="";
        const m=sku.match(/(AG|CP|NK|PB|GN|MR|WH|MW)$/i);
        if(m)code=m[1].toUpperCase();
        const asset=v?.mainImage?.assetUrl || v?.mainImage?.url || "";
        if(asset)addLefroyImage(asset,sku,"lefroy-squarespace-variant",6000,code);
      }
    });

    $("#productGallery img, .product-gallery img, .main-image img").each((_,el)=>{
      const im=$(el);
      const ctx=[im.attr("alt"),im.attr("title"),im.attr("data-image")].filter(Boolean).join(" ");
      for(const attr of ["data-image","data-src","src"]){
        addLefroyImage(im.attr(attr),ctx,"lefroy-squarespace-gallery",2500);
      }
    });

    $("meta[property='og:image'],meta[name='twitter:image'],link[rel='image_src']").each((_,el)=>{
      addLefroyImage($(el).attr("content")||$(el).attr("href"),"metadata","lefroy-squarespace-meta",1200);
    });
  }

  // Recor uses a WordPress gallery where the useful bathtub photo may live in
  // srcset, <source>, og:image, data-lazy attributes or CSS background-image.
  // Collect those official assets explicitly and rank the current model highest.
  const recorGallery=[];
  if(/recor\.pt/i.test(manufacturerUrl)){
    const recorByCanonical=new Map();
    const model=recorModelFromData(reference,designation||originalDescription||"");
    const modelToken=normalizeToken(model||"");
    const pageSlug=(()=>{try{return new URL(manufacturerUrl).pathname.toLowerCase()}catch{return ""}})();

    function recorCanonical(raw){
      const href=absoluteUrl(manufacturerUrl,raw);
      if(!href)return "";
      let s=href;
      try{
        const u=new URL(s);
        u.hash="";
        ["w","h","width","height","resize","fit","crop","quality","q"].forEach(k=>u.searchParams.delete(k));
        s=u.href;
      }catch{}
      return s
        .replace(/-\d{2,5}x\d{2,5}(?=\.(?:jpe?g|png|webp)(?:$|\?))/i,"")
        .toLowerCase();
    }

    function recorAssetQuality(href){
      const clean=String(href||"").split("?")[0];
      const matches=[...clean.matchAll(/(\d{2,5})[xX](\d{2,5})/g)];
      let area=0;
      if(matches.length){
        const m=matches[matches.length-1];
        area=Number(m[1]||0)*Number(m[2]||0);
      }
      // WordPress thumbnails such as -100x100 are never preferable to the full asset.
      if(/-\d{2,5}x\d{2,5}\.(?:jpe?g|png|webp)$/i.test(clean))return area;
      return Math.max(area,1_000_000);
    }

    function addRecor(raw,context="",bonus=0){
      const href=absoluteUrl(manufacturerUrl,raw);
      if(!href || !isImageUrl(href))return;
      const low=(href+" "+context).toLowerCase();
      if(/logo|favicon|icon|sprite|avatar|flag|placeholder|loading|cookie|social|payment|recor-logo/.test(low))return;
      if(/wp-content\/uploads\/.*(?:logo|marca|brand)/i.test(low))return;

      const key=recorCanonical(href);
      if(!key)return;

      let score=300+bonus;
      const norm=normalizeToken(low);
      if(modelToken && norm.includes(modelToken))score+=1000;
      if(model && pageSlug.includes(model.toLowerCase().replace(/[^a-z0-9]+/g,"-")))score+=500;
      if(/product|produto|banheira|bathtub|bathub/.test(low))score+=120;
      if(/gallery|woocommerce-product-gallery|elementor-gallery/.test(context.toLowerCase()))score+=180;

      const quality=recorAssetQuality(href);
      const existing=recorByCanonical.get(key);
      if(existing){
        // Same official image can appear first as a 100/150/300 px thumbnail and
        // later as the 900 px source. Keep the highest-resolution occurrence.
        if(quality>existing._quality || (quality===existing._quality && score>existing.score)){
          existing.url=href;
          existing.score=score;
          existing._quality=quality;
          existing.attributes={model};
        }
        return;
      }

      const item={
        url:href,
        source:"recor-product-gallery",
        score,
        _quality:quality,
        finishMatch:"generic",
        detectedFinishCode:null,
        variationId:null,
        attributes:{model}
      };
      recorByCanonical.set(key,item);
      recorGallery.push(item);
      candidates.push(item);
    }

    // V11.19 — Recor official WooCommerce gallery is authoritative. Its anchor href
    // and data-large_image attributes point to the real high-resolution source (often
    // 900×900 or larger), whereas data-thumb/src frequently expose 100–300 px derivatives.
    $(".woocommerce-product-gallery__wrapper .woocommerce-product-gallery__image").each((_,el)=>{
      const cell=$(el);
      const anchor=cell.find("a[href]").first().attr("href");
      if(anchor)addRecor(anchor,"woocommerce-product-gallery official full image",6000);
      const im=cell.find("img").first();
      if(im.length){
        addRecor(im.attr("data-large_image"),"woocommerce-product-gallery data-large_image",5800);
        addRecor(im.attr("data-src"),"woocommerce-product-gallery data-src",2400);
        const ss=im.attr("srcset")||im.attr("data-srcset")||"";
        const parts=ss.split(",").map(x=>x.trim()).filter(Boolean);
        if(parts.length)addRecor(parts[parts.length-1].split(/\s+/)[0],"woocommerce-product-gallery srcset largest",2200);
      }
    });

    // Metadata often points to the main product photo.
    $("meta[property='og:image'],meta[property='og:image:secure_url'],meta[name='twitter:image']").each((_,el)=>{
      addRecor($(el).attr("content"),"meta product image",350);
    });

    // Normal and lazy-loaded image nodes, including srcset.
    $("img").each((_,el)=>{
      const im=$(el);
      const context=[
        im.attr("alt")||"", im.attr("title")||"",
        im.attr("class")||"", im.parent().attr("class")||""
      ].join(" ");
      for(const attr of ["data-large_image","data-original","data-lazy-src","data-src","src"]){
        const bonus=attr==="data-large_image"?720:(attr==="data-original"?520:(attr==="src"?120:240));
        addRecor(im.attr(attr),context,bonus);
      }
      for(const attr of ["srcset","data-srcset"]){
        const ss=im.attr(attr)||"";
        const parts=ss.split(",").map(x=>x.trim()).filter(Boolean);
        if(parts.length){
          // Prefer largest candidate in srcset.
          addRecor(parts[parts.length-1].split(/\s+/)[0],context,140);
        }
      }
    });

    $("picture source").each((_,el)=>{
      const ss=$(el).attr("srcset")||"";
      const parts=ss.split(",").map(x=>x.trim()).filter(Boolean);
      if(parts.length)addRecor(parts[parts.length-1].split(/\s+/)[0],$(el).parent().attr("class")||"",140);
    });

    // Elementor / WordPress background images.
    $("[style]").each((_,el)=>{
      const style=$(el).attr("style")||"";
      const rx=/url\((['"]?)([^'")]+)\1\)/gi;
      let m;
      while((m=rx.exec(style)))addRecor(m[2],($(el).attr("class")||"")+" "+style,80);
    });

    // Raw HTML fallback for image URLs embedded in JSON or CSS.
    const rawRecor=html.match(/https?:\\?\/\\?\/[^"'<>\\\s]+?\.(?:jpe?g|png|webp)(?:\\?[^"'<>\\\s]*)?/gi)||[];
    for(const raw of rawRecor){
      addRecor(raw.replace(/\\\//g,"/").replace(/&amp;/g,"&"),"raw html",20);
    }
  }





  function catalanoFinishTerms(finishCode,finish,reference){
    const code=String(finishCode||"").replace(/\D/g,"");
    const ref=String(reference||"").replace(/\D/g,"");
    const suffix=(code||ref.slice(-4)).slice(-2);
    const map={
      "01":["glossy white","bianco lucido","white","bianco"],
      "21":["satin bianco","bianco satinato","satin white","white satin"],
      "22":["satin nero","nero satinato","nero","black","noir"],
      "23":["satin cemento","cemento satinato","cemento","cement","ciment"],
      "28":["satin acqua","acqua satinato","acqua","aqua"],
      "29":["satin sabbia","sabbia satinato","sabbia","sand","sable"],
      "30":["satin lino","lino satinato","lino","linen","lin"],
      "31":["satin seta","seta satinato","seta","silk","soie"],
      "32":["satin tortora","tortora satinato","tortora","taupe"]
    };
    const out=new Set();
    const f=normalizeToken(finish||"");
    if(f)out.add(f);
    for(const x of (map[suffix]||[]))out.add(normalizeToken(x));
    if(code){
      out.add(code);
      out.add(code.replace(/^0+/,""));
    }
    if(ref)out.add(ref);
    return [...out].filter(Boolean);
  }

  function catalanoFinishMatchText(text,finishCode,finish,reference){
    const n=normalizeToken(text||"");
    const ref=String(reference||"").replace(/\D/g,"");
    const code=String(finishCode||"").replace(/\D/g,"");
    if(ref && n.replace(/\D/g,"").includes(ref))return true;
    if(code && n.replace(/\D/g,"").includes(code))return true;
    return catalanoFinishTerms(finishCode,finish,reference)
      .some(t=>t.length>2 && n.includes(t));
  }

  // Catalano V11.19: official site first, exact product page only.
  // The current Catalano template exposes:
  //   - #product-gallery: the official lifestyle/product gallery for this product page
  //   - .product-finishes a[data-interaction]: an exact previewSrc per catalogue code/finish
  //   - #product-preview: the current preview fallback.
  // We deliberately ignore fittings, related products and collection grids.
  const catalanoGallery=[];
  let catalanoExactPreview=null;
  if(/catalano\.it/i.test(manufacturerUrl)){
    const gallerySeen=new Set();
    const referenceDigits=String(reference||"").replace(/\D/g,"");

    function catalanoCanonical(url){
      if(!url) return "";
      let out=absoluteUrl(manufacturerUrl,url);
      if(!out) return "";
      try{
        const u=new URL(out);
        ["w","h","width","height","resize","fit","crop","quality","q"].forEach(k=>u.searchParams.delete(k));
        u.hash="";
        out=u.href;
      }catch{}
      out=out.replace(/-\d{2,5}x\d{2,5}(?=\.(?:jpe?g|png|webp)(?:$|\?))/i,"");
      return out.toLowerCase();
    }

    function addCatalanoGallery(raw,alt="",title="",opts={}){
      const href=absoluteUrl(manufacturerUrl,raw);
      if(!href || !isImageUrl(href)) return null;
      const context=(href+" "+alt+" "+title+" "+(opts.context||""));
      const low=context.toLowerCase();
      if(/logo|icon|sprite|avatar|flag|placeholder|loading|swatch|favicon|cookie|social|plus-feature|fitting|accessor/.test(low)) return null;
      if(/[?&](?:w|width|h|height)=([1-9]\d?|1\d\d)(?:&|$)/i.test(href)) return null;
      const key=catalanoCanonical(href);
      if(!key || gallerySeen.has(key)) return null;
      gallerySeen.add(key);

      const explicitExact=opts.exact===true;
      const exactFinish=explicitExact || catalanoFinishMatchText(context,requested,finish,reference);
      const item={
        url:href,
        source:opts.source||"catalano-official-product-gallery",
        score:Number(opts.score||(exactFinish?15000:10000))-catalanoGallery.length,
        finishMatch:exactFinish?"exact":"generic",
        detectedFinishCode:exactFinish?requested:null,
        variationId:null,
        attributes:{alt,title,context,officialPage:true}
      };
      catalanoGallery.push(item);
      if(opts.exact===true)catalanoExactPreview=item;
      return item;
    }

    // 1) Exact reference/finish preview from Catalano's own product code row.
    $(".product-finishes").each((_,section)=>{
      $(section).find(".product-code").each((__,codeEl)=>{
        const codeDigits=String($(codeEl).text()||"").replace(/\D/g,"");
        if(!codeDigits || !referenceDigits || codeDigits!==referenceDigits)return;
        const row=$(codeEl).closest("div");
        const interaction=row.find("a[data-interaction]").attr("data-interaction")||"";
        if(!interaction)return;
        let parsed=null;
        try{parsed=JSON.parse(interaction)}catch{
          try{parsed=JSON.parse(decodeHtmlEntities(interaction))}catch{}
        }
        const preview=parsed?.previewSrc||parsed?.previewURL||parsed?.image||"";
        if(preview)addCatalanoGallery(preview,$(codeEl).text(),finish||"",{
          exact:true,source:"catalano-official-exact-preview",score:22000,context:codeDigits
        });
      });
    });

    // 2) Every image in the official product gallery, in DOM order.
    $("#product-gallery img").each((_,el)=>{
      const im=$(el), alt=im.attr("alt")||"", title=im.attr("title")||"";
      for(const attr of ["data-large_image","data-original","data-lazy-src","data-src","src"]){
        addCatalanoGallery(im.attr(attr),alt,title,{source:"catalano-official-product-gallery",score:14000});
      }
      for(const attr of ["srcset","data-srcset"]){
        const ss=im.attr(attr)||"";
        const parts=ss.split(",").map(x=>x.trim()).filter(Boolean);
        if(parts.length)addCatalanoGallery(parts[parts.length-1].split(/\s+/)[0],alt,title,{source:"catalano-official-product-gallery",score:14000});
      }
    });
    $("#product-gallery picture source").each((_,el)=>{
      const ss=$(el).attr("srcset")||"";
      const parts=ss.split(",").map(x=>x.trim()).filter(Boolean);
      if(parts.length)addCatalanoGallery(parts[parts.length-1].split(/\s+/)[0],"","",{source:"catalano-official-product-gallery",score:14000});
    });

    // 3) Product preview fallback. It may be the default finish, so do not mark exact
    // unless the exact finish row above explicitly supplied it.
    if(!catalanoExactPreview){
      const im=$("#product-preview img").first();
      if(im.length){
        addCatalanoGallery(im.attr("src")||im.attr("data-src"),im.attr("alt")||"",im.attr("title")||"",{
          source:"catalano-official-product-preview",score:13000
        });
      }
    }

    // Older Catalano templates: stay inside the product table/hero rather than scanning
    // the whole page, so fittings and related products never enter the client dossier.
    if(!catalanoGallery.length){
      $("#product-table img, article > section:first-of-type img").each((_,el)=>{
        const im=$(el), alt=im.attr("alt")||"", title=im.attr("title")||"";
        for(const attr of ["data-large_image","data-original","data-lazy-src","data-src","src"]){
          addCatalanoGallery(im.attr(attr),alt,title,{source:"catalano-official-product-fallback",score:10000});
        }
      });
    }

    catalanoGallery.forEach(x=>candidates.push(x));
  }

  // Modern manufacturer sites (notably Zucchetti) keep product images in JSON/script payloads.
  // Extract official asset URLs even when there is no rendered <img> in the server-side HTML.
  const rawUrlRx=/https?:\\?\/\\?\/[^"'<>\\\s]+?\.(?:jpe?g|png|webp)(?:\\?[^"'<>\\\s]*)?/gi;
  const rawMatches=html.match(rawUrlRx)||[];
  for(const raw of rawMatches){
    let href=raw.replace(/\\\//g,"/").replace(/&amp;/g,"&");
    try{href=decodeURIComponent(href)}catch{}
    if(!isImageUrl(href)) continue;
    const low=href.toLowerCase();
    if(/logo|icon|sprite|avatar|flag|placeholder|loading|swatch|favicon|chrome2|brushed-gunmetal|brushed-brass|brushed-nickel3/.test(low)) continue;
    if(/[?&](?:w|h)=50(?:&|$)/i.test(href)) continue;
    let score=25;
    if(/assets\.zucchettidesign\.it/i.test(href)) score+=70;
    if(low.includes(base.toLowerCase())) score+=120;
    if(low.includes(String(reference||"").toLowerCase())) score+=500;
    const exact=finishExactInText(href,requested,finish,reference);
    if(exact) score+=700;
    candidates.push({
      url:href,source:"official-script-asset",score,
      finishMatch:exact?"exact":"generic",
      detectedFinishCode:exact?requested:null,variationId:null,attributes:{}
    });
  }


  // V11.13 — Zucchetti: current site is Nuxt/3D and the selected SKU is carried
  // in ?sku=. Keep the SKU as the authoritative product/finish signal, while
  // aggressively excluding finish swatches, suggested products and collection imagery.
  if(/zucchettidesign\.it/i.test(manufacturerUrl)){
    const zFullRef=String(reference||"").trim().toUpperCase();
    const zBase=String(zFullRef.split(".")[0]||"").toUpperCase();
    const zRequested=String(finishCode||zFullRef.split(".").slice(1).join(".")||"").toUpperCase();
    const zPageText=normalizeToken($("body").text());
    const zFinishText=normalizeToken(finish||"");
    let zSkuFromUrl="";
    try{zSkuFromUrl=String(new URL(manufacturerUrl).searchParams.get("sku")||"").toUpperCase()}catch{}

    const zSkuInPage=(()=>{
      const body=$("body").text()||"";
      const m=body.match(/Unique\s+code\s*([A-Z0-9.]+)/i);
      return String(m?.[1]||"").toUpperCase();
    })();
    const zCanonicalUrls=[
      $("link[rel='canonical']").attr("href")||"",
      $("meta[property='og:url']").attr("content")||""
    ].filter(Boolean);
    const zCanonicalMatchesBase=zCanonicalUrls.some(raw=>{
      try{
        const path=new URL(raw,manufacturerUrl).pathname.replace(/\/+$/g,"");
        return path.split("/").pop()?.toUpperCase()===zBase;
      }catch{return false}
    });
    const pageMatchesSku=(
      (!!zSkuInPage && (zSkuInPage===zFullRef || zSkuInPage.split(".")[0]===zBase)) ||
      (!!zFullRef && zPageText.includes(normalizeToken(zFullRef))) ||
      (!!zBase && zPageText.includes(normalizeToken(zBase))) ||
      zCanonicalMatchesBase
    );
    const pageMatchesFinish=(
      !zRequested ||
      (!!zSkuInPage && zSkuInPage===zFullRef) ||
      (!!zRequested && zPageText.includes(normalizeToken(zRequested))) ||
      (!!zFinishText && zPageText.includes(zFinishText))
    );

    function zFilename(href){
      try{return decodeURIComponent(new URL(href).pathname.split("/").pop()||"").toUpperCase()}catch{return String(href||"").toUpperCase()}
    }
    function zForeignProductCode(href){
      const file=zFilename(href);
      // Real Zucchetti product references normally combine letters + 3–6 digits.
      // If the filename clearly names another product, reject it.
      const codes=[...file.matchAll(/(?:^|[^A-Z0-9])([A-Z]{1,4}\d{3,6})(?=[^A-Z0-9]|$)/g)].map(m=>m[1]);
      return codes.some(code=>code!==zBase);
    }
    function zLooksLikeSwatch(href,context=""){
      const file=zFilename(href);
      const low=(String(href||"")+" "+String(context||"")).toLowerCase();
      if(/swatch|finiture|finishing|finishings|material|texture|product-thumb-finishings/.test(low))return true;
      // Current Zucchetti finish chips are often simply XP91.jpg / C3.jpg / X.jpg.
      const bare=file.replace(/\.(?:JPE?G|PNG|WEBP).*$/i,"");
      if(zRequested && bare===zRequested)return true;
      if(/^(?:X|XP\d+|C\d+|N\d+|P\d+|W\d+|HC\d+)$/.test(bare))return true;
      return false;
    }
    function zHasBase(href,context=""){
      const hay=(String(href||"")+" "+String(context||"")).toUpperCase();
      return !!zBase && hay.includes(zBase);
    }
    function zHasExactFinish(href,context=""){
      if(!zRequested)return false;
      const hay=(String(href||"")+" "+String(context||"")).toUpperCase();
      if(hay.includes(zFullRef))return true;
      const escaped=zRequested.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
      return new RegExp(`(?:[._/-]|^)${escaped}(?:[._/-]|$)`,"i").test(hay);
    }

    function addZucchettiImage(raw,context="",source="zucchetti-product-image",bonus=0){
      const href=absoluteUrl(manufacturerUrl,raw);
      if(!href || !isImageUrl(href))return;
      const text=(href+" "+context).toLowerCase();
      if(/logo|favicon|icon|sprite|placeholder|loading|cookie|social|flag/.test(text))return;
      if(zLooksLikeSwatch(href,context))return;
      if(zForeignProductCode(href))return;
      if(/[?&](?:w|width|h|height)=([1-9]\d?|1\d\d)(?:&|$)/i.test(href))return;

      const baseMatch=zHasBase(href,context);
      const finishAssetMatch=zHasExactFinish(href,context);
      if(!pageMatchesSku || !baseMatch)return;
      let score=600+bonus;
      if(/assets\.zucchettidesign\.it/i.test(href))score+=500;
      if(baseMatch)score+=6500;
      if(finishAssetMatch)score+=5000;
      if(source==="zucchetti-metadata-image")score+=1800;
      if(/product|prodotto|gallery|image|immagini/i.test(text))score+=300;

      // The ?sku= page guarantees the requested SKU, but an asset is certified
      // for that finish only when the asset itself names the full SKU/finish.
      // Generic product imagery remains a valid fallback, not a false exact match.
      const exact=pageMatchesSku && pageMatchesFinish && baseMatch && finishAssetMatch && !!zRequested;
      candidates.push({
        url:href,
        source,
        score:score+(exact?4000:0),
        finishMatch:exact?"exact":"generic",
        detectedFinishCode:exact?zRequested:null,
        variationId:null,
        attributes:{context,sku:zSkuFromUrl||zSkuInPage||zFullRef,baseMatch,finishAssetMatch}
      });
    }

    // Metadata is the safest generic product fallback on the current 3D pages.
    $("meta[property='og:image'],meta[name='twitter:image'],meta[property='twitter:image']").each((_,el)=>{
      addZucchettiImage($(el).attr("content")||"","metadata","zucchetti-metadata-image",2500);
    });

    // Do not harvest the finishing selector or suggested-product / collection cards.
    $("picture,source").each((_,el)=>{
      const node=$(el);
      if(node.closest(".swatches,.swatch,.product-thumb-finishings,.suggested,.archive--container").length)return;
      const ctx=[node.attr("alt"),node.attr("title"),node.attr("class"),node.parent().attr("class")].filter(Boolean).join(" ");
      for(const attr of ["src","data-src","srcset","data-srcset"]){
        const raw=node.attr(attr)||"";
        for(const part of raw.split(",")){
          const candidate=part.trim().split(/\s+/)[0];
          if(candidate)addZucchettiImage(candidate,ctx,"zucchetti-picture-image",700);
        }
      }
    });

    $("img").each((_,el)=>{
      const im=$(el);
      if(im.closest(".swatches,.swatch,.product-thumb-finishings,.suggested,.archive--container").length)return;
      const ctx=[im.attr("alt"),im.attr("title"),im.attr("class"),im.parent().attr("class")].filter(Boolean).join(" ");
      for(const attr of ["data-large_image","data-original","data-lazy-src","data-src","src"]){
        addZucchettiImage(im.attr(attr),ctx,"zucchetti-img",500);
      }
      for(const attr of ["srcset","data-srcset"]){
        const raw=im.attr(attr)||"";
        for(const part of raw.split(",")){
          addZucchettiImage(part.trim().split(/\s+/)[0],ctx,"zucchetti-img-srcset",500);
        }
      }
    });

    // Nuxt payload / inline JSON can contain product downloads that are not rendered
    // as normal <img> nodes. Keep only assets belonging to this product base.
    const zuRaw=html.match(/https?:\\?\/\\?\/(?:assets\.)?zucchettidesign\.it\/[^"'<>\\\s)]+?\.(?:jpe?g|png|webp)(?:\\?[^"'<>\\\s)]*)?/gi)||[];
    for(const raw of zuRaw){
      const href=raw.replace(/\\\//g,"/").replace(/&amp;/g,"&");
      if(!zHasBase(href,""))continue;
      addZucchettiImage(href,"inline json","zucchetti-json-image",1200);
    }

    console.log("[zucchetti-image]",JSON.stringify({
      reference:zFullRef,
      sku:zSkuFromUrl||zSkuInPage||"",
      finishCode:zRequested,
      pageMatchesSku,
      canonicalMatchesBase:zCanonicalMatchesBase,
      pageMatchesFinish,
      candidates:candidates
        .filter(x=>String(x.source||"").startsWith("zucchetti-"))
        .sort((a,b)=>b.score-a.score)
        .slice(0,8)
        .map(x=>({url:x.url,source:x.source,score:x.score,finishMatch:x.finishMatch,baseMatch:x.attributes?.baseMatch,finishAssetMatch:x.attributes?.finishAssetMatch}))
    }));
  }

  // Hotbath: dedicated extraction only.
  // Important: the public product page can expose broken legacy images and finish
  // swatches. We therefore isolate the real hero asset, verify it later, and never
  // allow a swatch to certify a finish.
  if(/hotbath\.it/i.test(manufacturerUrl)){
    const hp=hotbathReferenceParts(reference,finishCode);
    const hBase=hp.base.toLowerCase();
    const hLookup=normalizeToken(hp.lookup);
    const displayedHotbathRef=normalizeHotbathReference($("#descrbar").first().text()||"");
    const displayedNorm=normalizeToken(displayedHotbathRef);
    const pageTitleBase=normalizeToken($("h1").first().text()||"");
    const pageMatchesSku=!!hBase && (
      pageTitleBase===normalizeToken(hp.base) ||
      displayedNorm.startsWith(normalizeToken(hp.base))
    );
    const pageMatchesFinish=!!hp.finishCode && displayedNorm===hLookup;

    // Remove any candidates that might have been collected by generic/variation logic
    // before we reached this brand-specific block.
    candidates.splice(0,candidates.length);

    function addHotbathProductImage(raw,context="",source="hotbath-main-product-image",priority=0){
      const href=normalizeHotbathAssetUrl(raw,manufacturerUrl);
      if(!href || !isImageUrl(href))return;
      const low=(href+" "+context).toLowerCase();
      if(/logo|favicon|icon|sprite|placeholder|loading|cookie|social|flag|pinterest|instagram|jsp\/template2\/images/.test(low))return;
      if(/\/prodcateg\/\d+\/(?:cr|gn|ab|bb|wh|ai|bbp|bcp|mbp)\.jpe?g(?:\?|$)/i.test(href))return;

      let score=1000+priority;
      if(source==="hotbath-main-product-image")score+=10000;
      if(hBase && low.includes(hBase))score+=2200;

      const exact=pageMatchesSku && pageMatchesFinish && source==="hotbath-main-product-image";
      candidates.push({
        url:href,
        source,
        score:score+(exact?6000:0),
        finishMatch:exact?"exact":"generic",
        detectedFinishCode:exact?hp.finishCode:null,
        variationId:null,
        attributes:{
          context,
          normalizedReference:hp.normalized,
          displayedReference:displayedHotbathRef,
          pageMatchesFinish
        }
      });
    }

    // Only the image inside #imgprod is the official product photo.
    $("#imgprod img[src]").each((_,el)=>{
      const im=$(el);
      addHotbathProductImage(
        im.attr("src")||"",
        im.attr("alt")||"",
        "hotbath-main-product-image",
        4000
      );
    });
  }

  // Coalbrook: first look for the exact full SKU anywhere in the official page HTML.
  // This is stricter and more reliable than guessing from image order.
  if(/coalbrookuk\.co\.uk/i.test(manufacturerUrl)){
    const fullRef=String(reference||"").toUpperCase();
    const escaped=fullRef.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
    const rx=new RegExp(`https?:\\\\?\\/\\\\?\\/[^"'<>\\\\s]*${escaped}[^"'<>\\\\s]*\\.(?:jpe?g|png|webp)(?:\\\\?[^"'<>\\\\s]*)?`,"gi");
    for(const raw of (html.match(rx)||[])){
      let href=raw.replace(/\\\//g,"/").replace(/&amp;/g,"&");
      try{href=decodeURIComponent(href)}catch{}
      const low=href.toLowerCase();
      if(/swatch|colour|color|chrome2|brushed-gunmetal|brushed-brass|brushed-nickel3/.test(low)) continue;
      candidates.push({
        url:href,
        source:"coalbrook-exact-sku-image",
        score:10000,
        finishMatch:"exact",
        detectedFinishCode:requested||null,
        variationId:null,
        attributes:{reference:fullRef}
      });
    }
  }

  // Coalbrook: product pages expose the four real product images first, then four
  // circular finish swatches. The Excel reference can differ from the current web SKU,
  // so map the requested finish by the SKU suffix in the official image URL (CP/GM/BB/BN),
  // not by requiring the full Excel reference to appear in the filename.
  if(/coalbrookuk\.co\.uk/i.test(manufacturerUrl)){
    const coalFinish=String(requested||"").toUpperCase();
    $("img").each((_,el)=>{
      const $img=$(el);
      const alt=normalizeToken($img.attr("alt")||"");
      const title=normalizeToken($img.attr("title")||"");
      const attrs=["src","data-src","srcset","data-srcset"];
      for(const attr of attrs){
        const raw=$img.attr(attr)||"";
        for(const part of raw.split(",")){
          const candidate=part.trim().split(/\s+/)[0];
          const href=absoluteUrl(manufacturerUrl,candidate);
          if(!href || !/\.(?:jpe?g|png|webp)(?:\?|$)/i.test(href)) continue;

          const low=href.toLowerCase();
          // Never use Coalbrook's circular colour chips as product photography.
          if(
            /(?:chrome2|brushed-gunmetal|brushed-brass|brushed-nickel3|colour|color|swatch)/i.test(low) ||
            /\b(?:chrome|gunmetal|brushed brass|brushed nickel)\s+colour\b/i.test(alt+" "+title) ||
            /[?&](?:w|h)=50(?:&|$)/i.test(href)
          ) continue;

          // Real Coalbrook product images use filenames such as DC1009BB-2000.png.
          const pathname=(()=>{try{return new URL(href).pathname}catch{return href}})();
          const filename=pathname.split("/").pop()||"";
          const m=filename.toUpperCase().match(/([A-Z0-9]+)(CP|GM|BB|BN)(?:[-_].*)?\.(?:JPE?G|PNG|WEBP)$/i);
          if(!m) continue;

          const detected=m[2].toUpperCase();
          const exact=coalFinish && detected===coalFinish;
          candidates.push({
            url:href,
            source:"coalbrook-product-image",
            score: exact ? 5000 : 500,
            finishMatch: exact ? "exact" : "generic",
            detectedFinishCode:detected,
            variationId:null,
            attributes:{}
          });
        }
      }
    });
  }

  // FICHES TECHNIQUES / SPEC SHEETS + NOTICE D'INSTALLATION.
  // Hotbath often exposes the useful technical sheet as a JPG inside the
  // “Drawing” area, with icon-only links instead of textual anchors.
  function linkSemanticText(el){
    const $el=$(el);
    const bits=[
      $el.text(),
      $el.attr("title"),
      $el.attr("aria-label"),
      $el.attr("download"),
      $el.attr("class"),
      $el.parent().text(),
      $el.parent().prev().text(),
      $el.parent().parent().prev().text(),
      $el.closest("section,article,div,li,p").children("h1,h2,h3,h4,strong").first().text()
    ];
    $el.find("img").each((_,img)=>{
      bits.push($(img).attr("alt")||"");
      bits.push($(img).attr("title")||"");
      bits.push($(img).attr("aria-label")||"");
      bits.push($(img).attr("class")||"");
      bits.push(path.basename($(img).attr("src")||""));
    });
    return bits.filter(Boolean).join(" ");
  }
  function inferredDownloadType(href,hintRaw=""){
    const hint=normalizeToken(hintRaw);
    if(isPdfUrl(href) || /\bpdf\b/.test(hint)) return "pdf";
    if(isImageUrl(href) || /\b(jpg|jpeg|png|image)\b/.test(hint)) return "image";
    if(/\.(dwg|dxf|igs|stp|3ds|bim)(?:\?|$)/i.test(href) || /\b(dwg|dxf|igs|stp|3ds|bim|cad)\b/.test(hint)) return "cad";
    return "link";
  }

  let technicalSheet=null;
  let installationGuide=null;
  let drawing=null;
  let cadDrawing=null;
  const isHotbath=/hotbath\.it/i.test(manufacturerUrl);

  // Hotbath documentation is structured into labelled .attach blocks.
  // Use the DOM structure directly instead of inferring from icon filenames.
  if(isHotbath){
    $("#data .attach").each((_,box)=>{
      const b=$(box);
      const heading=normalizeToken(b.find(".titatt").first().text()||"");

      if(heading==="drawing" || heading.includes("drawing")){
        const link=b.find("a[href]").filter((__,a)=>{
          const h=normalizeHotbathAssetUrl($(a).attr("href"),manufacturerUrl);
          return !!h && isImageUrl(h);
        }).first();
        const href=normalizeHotbathAssetUrl(link.attr("href"),manufacturerUrl);
        if(href){
          drawing={
            url:href,
            label:"Drawing 2D · JPG",
            type:"image",
            source:"hotbath-drawing-jpg"
          };
          // User requirement: for Hotbath, the technical sheet used in Hydropolis
          // is precisely the JPG exposed in the Drawing section.
          technicalSheet={
            url:href,
            label:"Fiche technique · Drawing JPG",
            type:"image",
            source:"hotbath-drawing-jpg"
          };
        }
      }

      if(heading.includes("instructions")){
        const link=b.find("a[href]").filter((__,a)=>{
          const h=normalizeHotbathAssetUrl($(a).attr("href"),manufacturerUrl);
          return !!h && isPdfUrl(h);
        }).first();
        const href=normalizeHotbathAssetUrl(link.attr("href"),manufacturerUrl);
        if(href){
          installationGuide={
            url:href,
            label:"Notice d'installation",
            type:"pdf",
            source:"hotbath-instructions"
          };
        }
      }

      if(heading==="cad" || heading.includes("cad")){
        let chosen=null;
        b.find("a[href]").each((__,a)=>{
          const href=normalizeHotbathAssetUrl($(a).attr("href"),manufacturerUrl);
          if(!href)return;
          const title=String($(a).attr("title")||"").toLowerCase();
          if(!chosen || title==="dwg"){
            if(/\.(?:dwg|dxf|igs|stp|3ds)(?:\?|$)/i.test(href)){
              chosen={href,title};
            }
          }
        });
        if(chosen){
          cadDrawing={
            url:chosen.href,
            label:chosen.title==="dwg"?"Fichier DWG":"Fichier CAD",
            type:"cad",
            source:"hotbath-cad"
          };
        }
      }
    });
  }

  $("a[href]").each((_,el)=>{
    const href=absoluteUrl(manufacturerUrl,$(el).attr("href"));
    if(!href) return;

    const rawText=($(el).text()||"").trim();
    const hintRaw=linkSemanticText(el);
    const hint=normalizeToken(rawText+" "+hintRaw+" "+href);
    const type=inferredDownloadType(href,hintRaw);

    const looksTechnical=/\b(spec sheet|specification sheet|technical specification sheet|technical specifications?|technical sheet|technical data sheet|technical info|fiche technique|scheda tecnica)\b/.test(hint);
    const looksInstall=/\b(installation guide|installation servicing guide|installation and servicing guide|installation service guide|installation manual|installation manual warnings|servicing guide|instructions|notice d installation|istruzioni di montaggio)\b/.test(hint);
    const looksDrawing=/\b(2d drawing|dwg file|drawing|disegno|dessin|technical drawing|plan technique)\b/.test(hint);
    const looksCad=/\b(cad|dwg|dxf|igs|stp|3ds|bim)\b/.test(hint) || /\.(dwg|dxf|igs|stp|3ds|bim)(?:\?|$)/i.test(href);

    if(!technicalSheet && looksTechnical){
      technicalSheet={
        url:href,
        label:rawText||(/\btechnical info\b/.test(hint)?"Technical info":"Fiche technique"),
        type,
        source:/lefroybrooks\.com/i.test(manufacturerUrl)?"lefroy-official-download":"official-download"
      };
    }

    if(!installationGuide && looksInstall){
      installationGuide={
        url:href,
        label:rawText||"Notice d'installation",
        type,
        source:/lefroybrooks\.com/i.test(manufacturerUrl)?"lefroy-official-download":"official-download"
      };
    }

    if(!drawing && looksDrawing && (type==="pdf" || type==="image" || type==="cad" || type==="link")){
      drawing={
        url:href,
        label:rawText||(/\bdrawing\b/.test(hint)?"Drawing 2D":"Dessin technique"),
        type,
        source:"official-download"
      };
    }

    if(!cadDrawing && looksCad && !looksInstall && !looksTechnical && (!drawing || type==="cad")){
      cadDrawing={
        url:href,
        label:rawText||"Fichier 2D CAD",
        type:type==="cad"?"cad":"link",
        source:"official-download"
      };
    }
  });

  // V11.34 — Ritmonio product pages expose their actual PDFs in the top
  // "Scheda tecnica" / "Istruzioni di montaggio" tabs. The URLs are
  // /download/?code=... endpoints without a .pdf extension, so generic extension
  // detection cannot classify them reliably. Treat the official labelled tabs as
  // authoritative, reference-specific PDF downloads.
  if(/ritmonio\.it/i.test(manufacturerUrl)){
    const ritDocs=ritmonioOfficialDownloads($,manufacturerUrl);
    if(ritDocs.technicalSheet)technicalSheet=ritDocs.technicalSheet;
    if(ritDocs.installationGuide)installationGuide=ritDocs.installationGuide;
  }


  // Lefroy Brooks (Squarespace): product downloads are commonly served from /s/
  // and labels use "Technical Specification Sheet" / "Installation & Servicing Guide".
  if(/lefroybrooks\.com/i.test(manufacturerUrl)){
    $("a[href]").each((_,el)=>{
      const href=absoluteUrl(manufacturerUrl,$(el).attr("href"));
      if(!href)return;
      const raw=($(el).text()||"").trim();
      const label=normalizeToken(raw+" "+linkSemanticText(el));
      const lowHref=href.toLowerCase();

      if(!technicalSheet &&
         (/\btechnical specification sheet\b/.test(label) ||
          /\btechnical specifications?\b/.test(label) ||
          /_technical_(?:specification_)?sheet/i.test(lowHref))){
        technicalSheet={
          url:href,
          label:raw||"Technical Specification Sheet",
          type:isPdfUrl(href)?"pdf":"link",
          source:"lefroy-official-download"
        };
      }

      if(!installationGuide &&
         (/\binstallation servicing guide\b/.test(label) ||
          /\binstallation and servicing guide\b/.test(label) ||
          /\bservicing guide\b/.test(label) ||
          /installation.*servic/i.test(lowHref))){
        installationGuide={
          url:href,
          label:raw||"Installation & Servicing Guide",
          type:isPdfUrl(href)?"pdf":"link",
          source:"lefroy-official-download"
        };
      }
    });

    // Raw HTML fallback for Squarespace download URLs which may be injected in JSON.
    if(!technicalSheet){
      const base=lefroyBase(reference);
      const esc=base.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
      const patterns=[
        new RegExp(`https?:\\?/\\?/[^"'<>\\s]+/s/${esc}[^"'<>\\s]*Technical[^"'<>\\s]*Specification[^"'<>\\s]*\.pdf`,"i"),
        new RegExp(`https?:\\?/\\?/[^"'<>\\s]+/s/${esc}[^"'<>\\s]*Technical[^"'<>\\s]*\.pdf`,"i")
      ];
      for(const rx of patterns){
        const x=html.match(rx);
        if(x){
          const u=x[0].replace(/\\//g,"/").replace(/&amp;/g,"&");
          technicalSheet={url:u,label:"Technical Specification Sheet",type:"pdf",source:"lefroy-html-download"};
          break;
        }
      }
    }
  }

  // Zucchetti fallback: official technical sheets use the base reference as PDF filename.
  if(!technicalSheet && /zucchettidesign\.it/i.test(manufacturerUrl)){
    const zfull=String(reference||"").toUpperCase();
    const zbase=String(zfull.split(".")[0]||"");
    // Some current products expose their sheet as e.g. ZP8087.X.pdf while the
    // sellable SKU is ZP8087.XP91. Try the structural base first, then bare base.
    const zCandidates=[];
    if(/^Z[A-Z0-9]+$/.test(zbase)){
      if(/\.X[A-Z0-9]*$/i.test(zfull))zCandidates.push(`${zbase}.X`);
      zCandidates.push(zbase);
    }
    for(const zpdf of [...new Set(zCandidates)]){
      const candidate=`https://assets.zucchettidesign.it/uploads/downloads/pdf/${zpdf}.pdf`;
      try{
        const head=await axios.get(candidate,{
          responseType:"arraybuffer",timeout:12000,maxRedirects:3,
          validateStatus:x=>x>=200&&x<300,
          headers:{"User-Agent":"Mozilla/5.0","Referer":"https://www.zucchettidesign.it/"}
        });
        const ct=String(head.headers["content-type"]||"");
        if(ct.includes("pdf") && head.data?.length>1000){
          technicalSheet={url:candidate,label:"Technical sheet",type:"pdf",source:"official-derived"};
          break;
        }
      }catch{}
    }
  }

  // Hotbath: keep the explicit Drawing JPG as both drawing and technical sheet.
  // If the current Hotbath page does not expose it, generic parsing may still
  // provide a secondary document, but it must never replace an identified Drawing JPG.
  if(isHotbath && drawing?.source==="hotbath-drawing-jpg"){
    technicalSheet={
      url:drawing.url,
      label:"Fiche technique · Drawing JPG",
      type:"image",
      source:"hotbath-drawing-jpg"
    };
  }


  // Zucchetti technical PDFs are multi-page. For Hydropolis the technical
  // drawing to present is page 3 of that official PDF. Preserve the separate
  // CAD/DXF download as an auxiliary link, but use PDF page 3 in the dossier.
  if(/zucchettidesign\.it/i.test(manufacturerUrl) && technicalSheet?.type==="pdf"){
    technicalSheet={...technicalSheet,page:3,previewPage:3};

    if(drawing && ["cad","link"].includes(drawing.type)){
      cadDrawing={...drawing};
    }

    drawing={
      url:technicalSheet.url,
      label:"Dessin technique · page 3",
      type:"pdf",
      page:3,
      source:"zucchetti-technical-sheet-page-3"
    };
  }

  // Hotbath pages currently contain legacy asset links that can return 404.
  // Validate the hero image before it can ever reach the browser.
  if(isHotbath){
    const official=[...candidates].sort((a,b)=>b.score-a.score);
    candidates.splice(0,candidates.length);

    for(const item of official){
      const check=await validateRemoteImage(item.url,manufacturerUrl);
      if(check.ok){
        candidates.push({
          ...item,
          validated:true,
          validatedContentType:check.contentType
        });
        // One live official hero is enough.
        break;
      }
      console.warn("[hotbath-official-image]",JSON.stringify({
        reference,
        url:item.url,
        status:check.status||0,
        error:check.error||""
      }));
    }

    const hp=hotbathReferenceParts(reference,requested);
    const hasOfficialExact=candidates.some(x=>x.finishMatch==="exact");
    if(!hasOfficialExact && hp.base && !(imageOnly && candidates.length)){
      try{
        const webCandidates=await findHotbathWebImageCandidates(reference,requested,finish);
        const compact=v=>normalizeToken(v).replace(/\s+/g,"");
        const fullCompact=compact(hp.lookup);
        const baseCompact=compact(hp.base);

        for(const item of webCandidates){
          const hay=compact([item.image,item.page,item.title].join(" "));
          const exactReferenceMatch=!!item.exactReferenceMatch || (!!fullCompact && hay.includes(fullCompact));
          const baseMatch=!!baseCompact && hay.includes(baseCompact);
          if(!baseMatch)continue;
          const isSanitair=/sanitairkamer/.test(item.source||item.page||item.image||"");
          const resolvedSource=isSanitair
            ?(exactReferenceMatch?"sanitairkamer-exact":"sanitairkamer-generic")
            :(exactReferenceMatch?"hotbath-web-exact":"hotbath-web-generic");
          const resolvedFinishMatch=exactReferenceMatch?"exact":"generic";

          candidates.push({
            url:item.image,
            page:item.page||"",
            title:item.title||"",
            source:resolvedSource,
            score:exactReferenceMatch?(isSanitair?17000:15000):(isSanitair?6000:4500),
            finishMatch:resolvedFinishMatch,
            detectedFinishCode:(exactReferenceMatch || isSanitair)?hp.finishCode:null,
            variationId:null,
            attributes:{
              sourcePage:item.page||"",
              title:item.title||"",
              exactReferenceMatch,
              provider:isSanitair?"sanitairkamer":"web"
            }
          });
        }
      }catch(e){
        console.warn("[hotbath-auto-web]",e.message);
      }
    }
  }

  const sorted=uniqueBest(candidates).filter(x=>x.url).sort((a,b)=>{
    if(a.finishMatch!==b.finishMatch) return a.finishMatch==="exact"?-1:1;
    return b.score-a.score;
  });

  const isAmphora=/amphoradesign\.it/i.test(manufacturerUrl);
  if(isAmphora){
    // The generic parser can mistake the page's “skip to content” link for a drawing.
    const amphora=require('./public/amphora-technical-documents');
    const docs=amphora.lookup(reference);
    drawing=docs.drawing;
    installationGuide=docs.installationGuide;
    // The labelled drawing is already the technical sheet; don't append it twice.
    technicalSheet=null;
  }
  const isCoalbrook=/coalbrookuk\.co\.uk/i.test(manufacturerUrl);
  const isZucchetti=/zucchettidesign\.it/i.test(manufacturerUrl);
  let exact=sorted.find(x=>x.finishMatch==="exact" &&
    (!isAmphora || x.source.startsWith("woocommerce-variation")) &&
    (!isCoalbrook || x.source==="coalbrook-product-image" || x.source==="coalbrook-exact-sku-image")
  )||null;
  let fallback=sorted.find(x=>x.finishMatch!=="exact")||null;
  let best=exact||fallback;

  if(isZucchetti){
    const verified=sorted.find(x=>String(x.source||"").startsWith("zucchetti-") && x.attributes?.baseMatch===true)||null;
    exact=verified?.finishMatch==="exact"?verified:null;
    fallback=verified?.finishMatch!=="exact"?verified:null;
    best=verified;
  }

  if(isGessi){
    const gessiExact=sorted.find(x=>x.source==="gessi-area-pro-finish-image" && x.finishMatch==="exact")||null;
    if(gessiExact){exact=gessiExact;fallback=null;best=gessiExact;}
  }

  const isRitmonio=/ritmonio\.it/i.test(manufacturerUrl);
  if(isRitmonio){
    const ritmonioOfficial=sorted.find(x=>x.source==="ritmonio-official-product-image")||null;
    if(ritmonioOfficial){exact=null;fallback=ritmonioOfficial;best=ritmonioOfficial;}
  }
  const isNicolazzi=/nicolazzi\.it/i.test(manufacturerUrl);
  if(isNicolazzi){
    const nicolazziOfficial=sorted.find(x=>x.source==="nicolazzi-official-product-gallery")||null;
    if(nicolazziOfficial){exact=null;fallback=nicolazziOfficial;best=nicolazziOfficial;}
  }
  if(isDornbracht){
    const official=sorted.filter(x=>x.source==="dornbracht-official-product-image");
    const exactOfficial=official.find(x=>x.finishMatch==="exact")||null;
    exact=exactOfficial;
    fallback=official.find(x=>x.finishMatch!=="exact")||null;
    best=exactOfficial||fallback||null;
  }

  if(isHotbath){
    const officialExact=sorted.find(x=>x.source==="hotbath-main-product-image" && x.finishMatch==="exact")||null;
    const sanitairExact=sorted.find(x=>/sanitairkamer/.test(x.source||x.page||x.url||"") && x.finishMatch==="exact")||null;
    const webExact=sorted.find(x=>x.source==="hotbath-web-exact" && x.finishMatch==="exact")||null;
    const sanitairGeneric=sorted.find(x=>/sanitairkamer/.test(x.source||x.page||x.url||""))||null;
    const officialGeneric=sorted.find(x=>x.source==="hotbath-main-product-image")||null;
    const webGeneric=sorted.find(x=>x.source==="hotbath-web-generic")||null;

    exact=sanitairExact||officialExact||webExact||null;
    fallback=officialGeneric||sanitairGeneric||webGeneric||null;
    best=sanitairExact||officialExact||webExact||officialGeneric||sanitairGeneric||webGeneric||null;
  }

  // Catalano: the selected finish is authoritative.
  // Never mix images from other finishes or generic collection/lifestyle galleries.
  const isCatalano=/catalano\.it/i.test(manufacturerUrl);
  const isRecor=/recor\.pt/i.test(manufacturerUrl);
  let productImages=best?[best]:[];

  if(isRecor && recorGallery.length){
    const recorSorted=uniqueBest(recorGallery)
      .sort((x,y)=>(y.score-x.score)||((y._quality||0)-(x._quality||0)));
    const officialGallery=recorSorted.filter(x=>/woocommerce-product-gallery/.test(String(x.source||"")+" "+String(x.attributes?.context||"")) || x.score>=2500);
    const pool=officialGallery.length?officialGallery:recorSorted;
    // Keep several full-resolution official views for the client dossier, but never
    // deliberately choose a tiny WordPress thumbnail when a real product image exists.
    const acceptable=pool.filter(x=>(x._quality||0)>=250000 || !/-\d{2,4}x\d{2,4}\.(?:jpe?g|png|webp)(?:$|\?)/i.test(String(x.url||"")));
    productImages=(acceptable.length?acceptable:pool).slice(0,4);
    best=productImages[0]||best;
  }

  if(isDornbracht){
    productImages=sorted.filter(x=>x.source==="dornbracht-official-product-image").slice(0,4);
    if(productImages.length)best=productImages[0];
  }

  if(isCatalano){
    // V11.19: Catalano's official product page is authoritative. Keep every distinct
    // image from that product page for the client dossier. The exact code/finish preview,
    // when Catalano exposes one, was inserted first and remains the principal image.
    productImages=catalanoGallery.slice();
    if(catalanoExactPreview){
      best=catalanoExactPreview;
      exact=catalanoExactPreview;
    }else if(productImages.length){
      best=productImages[0];
    }
  }

  // Keep remote URLs only; image bytes are streamed separately to the browser.
  if((isRitmonio||isNicolazzi) && best){
    const check=await validateRemoteImage(best.url,manufacturerUrl);
    if(!check.ok){
      console.warn("[manufacturer-best-image-dead]",JSON.stringify({manufacturer:isRitmonio?"Ritmonio":"Nicolazzi",reference,url:best.url,status:check.status||0}));
      const alternative=sorted.find(x=>x.url!==best.url && x.source!=="ritmonio-official-product-image" && !/logo/i.test(x.url||""))||null;
      best=alternative;
    }
  }

  if(isDornbracht && best){
    const check=await validateRemoteImage(best.url,manufacturerUrl);
    if(!check.ok){
      console.warn("[dornbracht-image-dead]",JSON.stringify({reference,url:best.url,status:check.status||0}));
      const alternative=sorted.find(x=>x.source==="dornbracht-official-product-image"&&x.url!==best.url)||null;
      best=alternative;
      productImages=alternative?[alternative]:[];
    }
  }

  if(isHotbath && best && /hotbath\.it/i.test(best.url||"")){
    // Validate the official URL: the page may still reference a 404 legacy file.
    const check=await validateRemoteImage(best.url,manufacturerUrl);
    if(!check.ok){
      console.warn("[hotbath-best-image-dead]",JSON.stringify({reference,url:best.url,status:check.status||0}));
      const webAlternative=sorted.find(x=>x.source==="hotbath-web-exact" || x.source==="hotbath-web-generic")||null;
      best=webAlternative;
    }
  }

  if(isCatalano || isRecor){
    if(isRecor){
      const measured=productImages.filter(x=>Number(x.pixelWidth||0)>0 && Number(x.pixelHeight||0)>0);
      const hd=productImages.filter(x=>{
        const w=Number(x.pixelWidth||0), h=Number(x.pixelHeight||0);
        if(!w||!h)return true; // keep unmeasured only if decoding metadata is unavailable
        return Math.max(w,h)>=800 && Math.min(w,h)>=500;
      });
      // If dimensions were measurable, never knowingly return a thumbnail. Prefer an
      // empty result to a fuzzy 100–300 px image in a premium client dossier.
      if(measured.length && !hd.length){
        productImages=[];
        best=null;
      }else{
        productImages=hd.sort((a,b)=>((b.pixelWidth||0)*(b.pixelHeight||0))-((a.pixelWidth||0)*(a.pixelHeight||0)));
        if(productImages.length)best=productImages[0];
      }
    }else if(productImages.length) best=productImages[0];
  }else productImages=best?[best]:[];

  console.log("[manufacturer-image]",JSON.stringify({
    reference,
    finishCode:requested,
    exact:!!exact,
    source:best?.source||null,
    variationId:best?.variationId||null,
    detectedFinishCode:best?.detectedFinishCode||null,
    drawing:!!drawing,
    candidates:sorted.length,
    catalanoGallery:isCatalano?productImages.length:undefined,
    catalanoExactFinish:isCatalano?catalanoGallery.filter(x=>x.finishMatch==="exact").length:undefined,
    recorGallery:isRecor?productImages.length:undefined
  }));

  if(!exact){
    console.log("[manufacturer-variation-debug]",JSON.stringify({
      reference,
      finishCode:requested,
      optionValues:[...finishOptionMap.valueToCode.entries()].slice(0,20),
      variations:variationDebug.slice(0,12)
    }));
  }

  return {
    manufacturerUrl,reference,finishCode:requested,finish,base,
    best,
    images:productImages,
    galleryComplete:(isCatalano||isDornbracht)?true:undefined,
    gallerySource:isCatalano?"catalano-official-product-page":(isDornbracht?"dornbracht-official-product-page":undefined),
    exactFound:!!exact,
    drawing,
    cadDrawing,
    technicalSheet,
    installationGuide,
    candidates:sorted.slice(0,20),
    note:isHotbath
      ?(best?.source==="hotbath-main-product-image" && best.finishMatch==="exact"
        ?`Photo officielle Hotbath certifiée pour ${hotbathReferenceParts(reference,requested).lookup}.`
        :(/sanitairkamer/.test((best?.source||"")+" "+(best?.url||"")) && (/sanitairkamer/.test((best?.source||"")+" "+(best?.url||"")+" "+(best?.page||"")) ? best?.finishMatch==="exact" || best?.finishMatch==="web" : best?.finishMatch==="web"))
          ?`L'image Hotbath officielle n'était pas exploitable. Un visuel Sanitairkamer correspondant à la référence ${hotbathReferenceParts(reference,requested).lookup} a été retenu.`
          :best?.source==="hotbath-web-exact"
            ?`L'image officielle Hotbath n'était pas exploitable ou ne correspondait pas à la finition. Un visuel web correspondant à la référence exacte ${hotbathReferenceParts(reference,requested).lookup} a été retenu.`
            :best?.source==="hotbath-main-product-image"
              ?`Photo officielle Hotbath du bon produit utilisée en dernier recours. La finition ${requested||finish||"sélectionnée"} n'est pas certifiée.`
              :best
                ?`Visuel web du bon produit utilisé en dernier recours ; finition à vérifier.`
              :`Aucune image Hotbath exploitable trouvée : les liens image de la fiche officielle peuvent être obsolètes (404).`)
      :isDornbracht
        ?(best
          ?`Photo officielle Dornbracht récupérée directement sur la fiche produit exacte ${reference}. ${exact?"La finition demandée est confirmée par la fiche fabricant.":"La fiche produit est exacte ; la finition du visuel reste à contrôler si le média ne l'explicite pas."}`
          :`Aucune photo exploitable n'a été trouvée sur la fiche produit officielle Dornbracht ${reference}.`)
      :isCatalano
        ?(best
          ?`Galerie récupérée en priorité sur la fiche produit officielle Catalano : ${productImages.length} image(s) distincte(s) disponible(s) pour ce produit. L'image de la référence/finition exacte est placée en premier lorsqu'elle est fournie par Catalano.`
          :"Aucune image exploitable n'a été trouvée sur la fiche produit officielle Catalano.")
      :isRecor
        ?(best
          ?`Galerie haute définition récupérée sur la fiche produit officielle Recor : ${productImages.length} vue(s). Les miniatures WordPress sont écartées lorsqu'une image pleine résolution est disponible.`
          :"Aucune image haute définition exploitable n'a été trouvée sur une fiche produit Recor exacte.")
      :(exact
        ?`Photo officielle fabricant correspondant à la finition ${requested}, associée à la variation fabricant.`
        :(best
          ?"Visuel officiel trouvé, mais aucune donnée fabricant ne permet de certifier cette finition."
          :"Aucune photo officielle exploitable trouvée."))
  };
}


const hotbathWebImageCache=metadataCache("hotbathWebImageCache");


function hotbathFinishTarget(code){
  const c=String(code||"").toUpperCase();
  const map={
    CR:{rgb:[205,207,207],strength:.74,label:"Chrome"},
    GN:{rgb:[166,163,153],strength:.72,label:"Nickel brossé"},
    IX:{rgb:[170,174,176],strength:.72,label:"Acier brossé"},
    TB:{rgb:[116,85,64],strength:.82,label:"Bronze toscan"},
    BGP:{rgb:[72,77,81],strength:.84,label:"Gunmetal brossé PVD"},
    AB:{rgb:[113,88,60],strength:.82,label:"Laiton vieilli"},
    BB:{rgb:[166,139,86],strength:.78,label:"Laiton brossé"},
    WH:{rgb:[232,229,220],strength:.84,label:"Blanc mat"},
    AI:{rgb:[83,78,72],strength:.82,label:"Fer vieilli"},
    BBP:{rgb:[181,146,69],strength:.82,label:"Laiton brossé PVD"},
    BCP:{rgb:[151,91,67],strength:.84,label:"Cuivre brossé PVD"},
    MBP:{rgb:[36,35,34],strength:.90,label:"Noir mat"}
  };
  return map[c]||null;
}


function normalizeCompact(v){
  return normalizeToken(v).replace(/\s+/g,"");
}
function hotbathFinishAliases(code,finish=""){
  const c=String(code||"").toUpperCase();
  const target=hotbathFinishTarget(c);
  const map={
    CR:["chrome","chromé","chrome polished","chroom"],
    GN:["nickel brosse","nickel brossé","nickel brushed","geborsteld nikkel","nikkel geborsteld"],
    AB:["laiton vieilli","aged brass","verouderd messing","messing verouderd"],
    BB:["laiton brosse","laiton brossé","brushed brass","geborsteld messing","messing geborsteld"],
    WH:["blanc mat","mat white","wit mat","mat wit"],
    AI:["fer vieilli","aged iron","verouderd ijzer"],
    BBP:["laiton brosse pvd","laiton brossé pvd","brushed brass pvd","geborsteld messing pvd","messing geborsteld pvd"],
    BCP:["cuivre brosse pvd","cuivre brossé pvd","brushed copper pvd","koper geborsteld pvd","geborsteld koper pvd","koper geborsteld","geborsteld koper"],
    MBP:["noir mat pvd","noir brosse pvd","mat black pvd","brushed black pvd","zwart mat pvd","geborsteld zwart pvd","mat zwart pvd"]
  };
  return [...new Set([finish,target?.label,...(map[c]||[])]
    .filter(Boolean)
    .map(x=>normalizeToken(x))
    .filter(x=>x && x.length>2))];
}
function hotbathFinishReferenceVariants(code=""){
  const c=String(code||"").toUpperCase().trim();
  const map={
    // Sanitairkamer sometimes uses BC for Hotbath's BCP copper finish.
    BCP:["BCP","BC"],
    BBP:["BBP"],
    MBP:["MBP"]
  };
  return map[c]||[c].filter(Boolean);
}
function sanitairkamerPageUrlScore(pageUrl,base,finishCode="",finish=""){
  const href=String(pageUrl||"").trim();
  const compact=normalizeCompact(href);
  const normalized=normalizeToken(href);
  const baseCompact=normalizeCompact(base);
  const variants=hotbathFinishReferenceVariants(finishCode);
  const finishTerms=hotbathFinishAliases(finishCode,finish);
  let score=0;
  if(baseCompact && compact.includes(baseCompact))score+=100;
  for(const code of variants){
    const sku=normalizeCompact(`${base}${code}`);
    if(sku && compact.includes(sku)){
      score+=9000;
      break;
    }
  }
  for(const term of finishTerms){
    if(term && normalized.includes(term)){
      score+=3500;
      break;
    }
  }
  if(/accessoire|toebehoren|onderdeel|spare|reserve|service|handleiding|instructie/i.test(href))score-=5000;
  return score;
}
async function sanitairkamerBasePageCandidates(reference,finishCode="",finish=""){
  const hp=hotbathReferenceParts(reference,finishCode);
  const base=String(hp.base||"").toUpperCase();
  if(!base)return [];

  const urls=[];
  const addUrl=(raw)=>{
    const href=String(raw||"").trim();
    if(!/^https?:\/\//i.test(href))return;
    try{
      const u=new URL(href);
      if(!/sanitairkamer\.nl$/i.test(u.hostname) && !/\.sanitairkamer\.nl$/i.test(u.hostname))return;
      const hay=normalizeCompact(u.href);
      if(!hay.includes(normalizeCompact(base)))return;
      if(!/\.html(?:$|[?#])/i.test(u.href))return;
      if(!urls.includes(u.href))urls.push(u.href);
    }catch{}
  };

  // 1) PRIORITY: Sanitairkamer's own search, using ONLY the Hotbath base reference.
  // No .IT suffix and no finish code are ever sent here.
  const internalSearchUrls=[
    `https://sanitairkamer.nl/catalogsearch/result/?q=${encodeURIComponent(base)}`,
    `https://sanitairkamer.nl/catalogsearch/result/index/?q=${encodeURIComponent(base)}`
  ];
  for(const searchUrl of internalSearchUrls){
    try{
      const html=await fetchBrandPage(searchUrl,'nl-NL,nl;q=0.9,en;q=0.7');
      const $=cheerio.load(html);
      $('a[href]').each((_,el)=>{
        const href=absoluteUrl(searchUrl,$(el).attr('href'));
        const text=normalizeCompact([$(el).text()||'',$(el).attr('title')||'',href||''].join(' '));
        if(text.includes(normalizeCompact(base)))addUrl(href);
      });
      if(urls.length>=12)break;
    }catch(e){
      console.warn('[hotbath-sanitair-internal-search]',JSON.stringify({base,url:searchUrl,error:e.message}));
    }
  }

  // 2) Fallback discovery through a public search engine, STILL using the base only.
  if(urls.length<4){
    const query=`site:sanitairkamer.nl "Hotbath" "${base}"`;
    try{
      const html=await fetchBrandPage(`https://www.bing.com/search?q=${encodeURIComponent(query)}&form=QBLH`,'nl-NL,nl;q=0.9,en;q=0.7');
      const $=cheerio.load(html);
      $('a[href]').each((_,el)=>{
        const raw=String($(el).attr('href')||'').trim();
        if(/^https?:\/\//i.test(raw))addUrl(raw);
      });
    }catch(e){
      console.warn('[hotbath-sanitair-base-bing]',JSON.stringify({base,error:e.message}));
    }
    console.log('[hotbath-sanitair-base-search]',JSON.stringify({reference:hp.display,base,query,candidates:urls.slice(0,16)}));
  }else{
    console.log('[hotbath-sanitair-base-search]',JSON.stringify({reference:hp.display,base,query:`Sanitairkamer internal search: ${base}`,candidates:urls.slice(0,16)}));
  }

  const ordered=[...urls].sort((a,b)=>
    sanitairkamerPageUrlScore(b,base,hp.finishCode,finish)-sanitairkamerPageUrlScore(a,base,hp.finishCode,finish)
  );
  // V10.13: do not crawl every colour variant. The internal search can return
  // 10–20 Hotbath pages for the same base; the target finish is now ranked first.
  return ordered.slice(0,6);
}

function extractSanitairkamerPageCandidate(html,pageUrl,reference,finishCode,finish){
  const $=cheerio.load(html);
  const hp=hotbathReferenceParts(reference,finishCode);
  const base=String(hp.base||"").toUpperCase();
  const baseCompact=normalizeCompact(base);
  const finishVariants=hotbathFinishReferenceVariants(hp.finishCode||finishCode);
  const finishTerms=hotbathFinishAliases(hp.finishCode||finishCode,finish);
  const pageTitle=String($('h1').first().text()||$('title').text()||'').trim();
  const breadcrumb=String($('.breadcrumbs,.breadcrumb').first().text()||'').trim();
  const metaDescription=String($('meta[name="description"]').attr('content')||'').trim();
  const rawHeader=[pageTitle,breadcrumb,metaDescription].join(' ');
  const rawBody=[$('body').text(),pageTitle,breadcrumb,metaDescription].join(' ');
  const bodyText=normalizeToken(rawHeader);
  const bodyCompact=normalizeCompact(rawHeader+' '+pageUrl);
  const pageSlug=normalizeCompact(decodeURIComponent(String(pageUrl||'').split('/').pop()||'').replace(/\.html(?:[?#].*)?$/i,''));

  // Sanitairkamer's article number is the most reliable way to map a colour variant.
  // Examples: B008GN, B008CR, B008BBP, and B008BC for Hotbath BCP.
  let articleNumber="";
  const articlePatterns=[
    /Artikelnummer\s*[:|]?\s*([A-Z0-9._-]+)/i,
    /\|\s*([A-Z0-9._-]{4,})\s*(?:\n|$)/i
  ];
  for(const rx of articlePatterns){
    const mm=rawBody.match(rx);
    if(mm?.[1]){articleNumber=String(mm[1]).toUpperCase().replace(/[^A-Z0-9]/g,'');break;}
  }
  if(!articleNumber){
    const urlCompact=String(pageUrl||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
    const possible=[base,...finishVariants.map(v=>base+v)].sort((a,b)=>b.length-a.length);
    articleNumber=possible.find(v=>urlCompact.includes(v))||"";
  }

  const exactBase=!!baseCompact && (bodyCompact.includes(baseCompact) || normalizeCompact(pageUrl).includes(baseCompact));
  const skuExact=finishVariants.some(code=>articleNumber===`${base}${code}` || bodyCompact.includes(normalizeCompact(`${base}${code}`)));
  const slugSkuExact=finishVariants.some(code=>pageSlug.includes(normalizeCompact(`${base}${code}`)));
  const headerHasBase=normalizeCompact(rawHeader).includes(baseCompact);
  const headerFinish=finishTerms.some(term=>term && bodyText.includes(term));
  const conflictingArticleNumber=!!articleNumber && !finishVariants.some(code=>articleNumber===`${base}${code}`);
  const exactFinish=!!(skuExact || slugSkuExact || (!conflictingArticleNumber && headerHasBase && headerFinish));
  const pageExact=exactBase && exactFinish;
  const gallery=[];

  function push(raw,ctx='',prio=0){
    const href=absoluteUrl(pageUrl,raw);
    if(!href || !isImageUrl(href))return;
    const hay=normalizeToken((href+' '+ctx));
    if(/logo|icon|sprite|placeholder|favicon|trustpilot|klarna|paypal|review|rating|banner|avatar/.test(hay))return;
    if(/tekening|drawing|schema|dimension|afmeting|maatvoering/.test(hay))return;
    if(/accessoire|toebehoren|aanbevolen|specialisten/.test(hay))prio-=5000;
    let score=2000+prio;
    if(exactBase)score+=2500;
    if(pageExact)score+=6000;
    if(skuExact)score+=2500;
    if(hay.includes('hotbath'))score+=500;
    if(baseCompact && normalizeCompact(hay).includes(baseCompact))score+=1200;
    if(/gallery|product|fotorama|media|image|main/.test(hay))score+=700;
    gallery.push({
      image:href,
      page:pageUrl,
      title:pageTitle,
      articleNumber,
      score,
      exactReferenceMatch:pageExact,
      exactFinish:pageExact,
      source:'sanitairkamer'
    });
  }

  $('meta[property="og:image"]').each((_,el)=>push($(el).attr('content')||'', 'og:image', 2200));
  $('meta[name="twitter:image"]').each((_,el)=>push($(el).attr('content')||'', 'twitter:image', 1600));
  $('[data-gallery-role], .gallery-placeholder, .fotorama, .product.media, .product-item-info').find('img[src],img[data-src],source[srcset]').each((_,el)=>{
    const raw=$(el).attr('src')||$(el).attr('data-src')||String($(el).attr('srcset')||'').split(',')[0].trim().split(' ')[0]||'';
    const ctx=[$(el).attr('alt')||'', $(el).attr('title')||'', $(el).closest('div,li,a').attr('class')||''].join(' ');
    push(raw,ctx,1200);
  });
  $('img[src], img[data-src]').each((_,el)=>{
    const raw=$(el).attr('src')||$(el).attr('data-src')||'';
    const ctx=[$(el).attr('alt')||'', $(el).attr('title')||'', $(el).closest('section,div,li').attr('class')||''].join(' ');
    push(raw,ctx,0);
  });

  const uniq=[]; const seen=new Set();
  for(const g of gallery.sort((a,b)=>b.score-a.score)){
    if(seen.has(g.image))continue;
    seen.add(g.image);
    uniq.push(g);
    if(uniq.length>=6)break;
  }
  uniq.pageInfo={pageUrl,pageTitle,articleNumber,exactBase,skuExact,headerFinish,exactFinish:pageExact};
  return uniq;
}

async function sanitairkamerHotbathImageCandidates(reference,finishCode,finish){
  const hp=hotbathReferenceParts(reference,finishCode);
  const urls=await sanitairkamerBasePageCandidates(reference,finishCode,finish);
  console.log('[hotbath-sanitair-fast]',JSON.stringify({reference:hp.display,base:hp.base,finishCode:hp.finishCode,pagesToCheck:urls.length,first:urls[0]||null}));
  const exact=[];
  const generic=[];
  const maxPages=Math.min(urls.length,3);

  // Process the best-ranked pages one by one. In normal Hotbath cases the exact
  // finish URL (e.g. B008GN / B008BC / B008BBP) is first, so only one page is fetched.
  for(let i=0;i<maxPages;i++){
    const pageUrl=urls[i];
    try{
      const html=await fetchBrandPage(pageUrl,'nl-NL,nl;q=0.9,en;q=0.7');
      const pageCandidates=extractSanitairkamerPageCandidate(html,pageUrl,reference,finishCode,finish);
      const info=pageCandidates.pageInfo||{};
      console.log('[hotbath-sanitair-page]',JSON.stringify({
        reference:hp.display,
        base:hp.base,
        finishCode:hp.finishCode,
        rank:i+1,
        pageUrl,
        articleNumber:info.articleNumber||"",
        exactFinish:!!info.exactFinish,
        candidates:pageCandidates.slice(0,2).map(x=>({image:x.image,score:x.score,exact:x.exactReferenceMatch}))
      }));

      // If this page is not the requested finish, do not spend time validating all
      // its images. Keep at most one generic candidate for last-resort display.
      if(!info.exactFinish){
        if(!generic.length && pageCandidates[0])generic.push({...pageCandidates[0],source:'sanitairkamer'});
        continue;
      }

      // Correct finish page: validate only the top two product images and stop as
      // soon as the first live image is found.
      for(const cand of pageCandidates.slice(0,2)){
        const check=await validateRemoteImage(cand.image,pageUrl);
        if(!check.ok)continue;
        exact.push({...cand,contentType:check.contentType,source:'sanitairkamer',exactReferenceMatch:true,exactFinish:true});
        break;
      }
      if(exact.length)break;
    }catch(e){
      console.warn('[sanitairkamer-hotbath-page]',JSON.stringify({pageUrl,error:e.message}));
    }
  }

  const result=exact.length?exact:generic.slice(0,1);
  console.log('[hotbath-sanitair-result]',JSON.stringify({
    reference:hp.display,
    base:hp.base,
    finishCode:hp.finishCode,
    pagesChecked:Math.min(maxPages, exact.length?1:maxPages),
    exactCount:exact.length,
    fallbackCount:exact.length?0:generic.length,
    best:result[0]?{image:result[0].image,exactReferenceMatch:result[0].exactReferenceMatch}:null
  }));
  return result;
}

async function findHotbathWebImageCandidates(reference,finishCode,finish){
  const combined=[];
  try{
    const sanit=await sanitairkamerHotbathImageCandidates(reference,finishCode,finish);
    for(const item of sanit){
      combined.push({...item,prioritySource:'sanitairkamer'});
    }
    if(combined.some(item=>item.exactReferenceMatch))return combined;
  }catch(e){
    console.warn('[sanitairkamer-hotbath]',e.message);
  }
  try{
    const generic=await bingHotbathImageCandidates(reference,finishCode,finish);
    for(const item of generic){
      combined.push({...item,prioritySource:item.prioritySource||'web'});
    }
  }catch(e){
    console.warn('[hotbath-web-generic]',e.message);
  }
  combined.sort((a,b)=>b.score-a.score);
  const uniq=[]; const seen=new Set();
  for(const c of combined){
    if(seen.has(c.image))continue;
    seen.add(c.image);
    uniq.push(c);
  }
  return uniq;
}

async function bingHotbathImageCandidates(reference,finishCode,finish){
  const hp=hotbathReferenceParts(reference,finishCode);
  const full=hp.lookup;
  const base=hp.base;
  const code=hp.finishCode;
  const query=[`"${full}"`,`"${base}"`,"Hotbath",code,finish||""].filter(Boolean).join(" ");
  const searchUrl="https://www.bing.com/images/search";
  const html=await fetchBrandPage(`${searchUrl}?q=${encodeURIComponent(query)}&form=HDRSC3`,"fr-FR,fr;q=0.9,en;q=0.7");
  const $=cheerio.load(html);
  const candidates=[];

  $("a.iusc").each((_,el)=>{
    const raw=$(el).attr("m")||"";
    if(!raw)return;
    try{
      const m=JSON.parse(raw);
      const image=String(m.murl||"");
      const page=String(m.purl||"");
      const title=String(m.t||m.desc||$(el).attr("aria-label")||"");
      if(!/^https?:\/\//i.test(image))return;
      const hay=normalizeToken([image,page,title].join(" "));
      const compact=(v)=>normalizeToken(v).replace(/\s+/g,"");
      let score=0;
      if(compact(hay).includes(compact(full)))score+=5000;
      if(compact(hay).includes(compact(base)))score+=1800;
      if(code && compact(hay).includes(compact(code)))score+=1400;
      if(finish && hay.includes(normalizeToken(finish)))score+=1000;
      if(hay.includes("hotbath"))score+=900;
      if(/hotbath\.it/i.test(page)||/hotbath\.it/i.test(image))score+=1500;
      if(/pinterest|facebook|instagram|logo|icon|swatch|colour|color/i.test(image+" "+page))score-=3000;
      const exactReferenceMatch=!!full && compact(hay).includes(compact(full));
      candidates.push({image,page,title,score,exactReferenceMatch});
    }catch{}
  });

  candidates.sort((a,b)=>b.score-a.score);
  const checked=[];
  for(const item of candidates.slice(0,3)){
    if(item.score<1800)continue;
    try{
      const check=await validateRemoteImage(item.image,item.page);
      if(!check.ok)continue;
      checked.push({...item,contentType:check.contentType});
      if(item.exactReferenceMatch || checked.length>=2)break;
    }catch{}
  }
  return checked;
}

app.post("/api/hotbath-web-image",async(req,res)=>{
  const reference=String(req.body?.reference||"").trim();
  const finishCode=String(req.body?.finishCode||"").trim();
  const finish=String(req.body?.finish||"").trim();
  if(!reference)return res.status(400).json({error:"Référence Hotbath requise"});
  const hp=hotbathReferenceParts(reference,finishCode);
  const key=[hp.lookup,finish].join("|").toLowerCase();

  try{
    let candidates=hotbathWebImageCache.get(key);
    if(!candidates){
      candidates=await findHotbathWebImageCandidates(reference,finishCode,finish);
      hotbathWebImageCache.set(key,candidates);
    }
    const exactCandidates=candidates.filter(x=>x.exactReferenceMatch===true && x.exactFinish!==false);
    const sanitairCandidates=candidates.filter(x=>/sanitairkamer/.test(x.source||x.page||x.image||""));
    res.json({
      reference,finishCode,finish,
      candidates,
      exactCandidates,
      bestExact:exactCandidates[0]||null,
      best:exactCandidates[0]||candidates[0]||null,
      exactFound:exactCandidates.length>0,
      note:exactCandidates.length
        ?(/sanitairkamer/.test((exactCandidates[0]?.source||"")+" "+(exactCandidates[0]?.page||""))
          ?"Image Sanitairkamer trouvée avec la référence Hotbath et la finition correspondante."
          :"Image web trouvée avec la référence Hotbath exacte.")
        :(sanitairCandidates.length
          ?"Visuel Sanitairkamer du bon produit trouvé, mais la finition exacte n'est pas certifiée."
          :(candidates.length
            ?"Visuel web du bon produit trouvé, mais la finition exacte n'est pas certifiée."
            :"Aucune image web suffisamment fiable trouvée pour cette référence et cette finition."))
    });
  }catch(e){
    console.error("[hotbath-web-image]",e.message);
    res.status(502).json({error:"Recherche web Hotbath impossible",detail:e.message});
  }
});

app.use("/api/alpi-finish-simulation",requestLimit(24,60*1000));
require("./alpi-finish-server")(app,{assertPublicHttpUrl});
require("./treemme-finish-server").install(app,{publicDir:path.join(__dirname,"public"),safeRemoteGet,requestLimit});

app.get("/api/finish-simulation",async(req,res)=>{
  const url=String(req.query.url||"");
  const finish=String(req.query.finish||"").toUpperCase();
  let parsed;
  try{parsed=new URL(url)}catch{return res.status(400).json({error:"URL image invalide"})}
  // Prevent a user-supplied URL from being passed to the tinting renderer:
  // only official Hotbath product assets and known same-model catalog images.
  if(parsed.protocol!=="https:"||!/(?:^|\.)hotbath\.(?:com|it)$|(?:^|\.)edilportale\.com$/i.test(parsed.hostname))
    return res.status(400).json({error:"Source Hotbath non autorisée"});
  const target=hotbathFinishTarget(finish);
  if(!target)return res.status(400).json({error:"Finition Hotbath non prise en charge"});
  try{
    const r=await safeRemoteGet(url,{
      responseType:"arraybuffer",timeout:18000,maxContentLength:15*1024*1024,maxBodyLength:15*1024*1024,
      headers:{"User-Agent":"Mozilla/5.0","Referer":parsed.origin+"/"}
    });
    const ct=String(r.headers["content-type"]||"");
    if(!/^image\/(?:png|jpeg|webp|avif)/i.test(ct))return res.status(415).json({error:"Ressource non image"});
    const {renderHotbathFinish}=require("./hotbath-finish-render");
    const out=await renderHotbathFinish(Buffer.from(r.data),target);
    if(!out.ok)return res.status(422).json({
      error:"Simulation indisponible pour cette photographie",
      detail:"Le produit ne peut pas être isolé avec certitude : la photographie d’origine est conservée.",
      reason:out.reason
    });
    res.set("Content-Type","image/png");
    res.set("Cache-Control","private, max-age=3600");
    res.set("X-Hydropolis-Simulation",target.label);
    res.set("X-Hydropolis-Simulation-Mask",out.mode);
    res.send(out.bytes);
  }catch(e){
    console.error("[finish-simulation]",e.message);
    res.status(502).json({error:"Simulation de finition impossible"});
  }
});

app.post("/api/ritmonio-docs",async(req,res)=>{
  const {reference,collection}=req.body||{};
  if(!reference)return res.status(400).json({error:"Référence Ritmonio requise"});
  try{
    const result=await resolveRitmonioDocuments(reference,collection||"");
    res.json(result);
  }catch(e){
    console.warn("[ritmonio-docs]",reference,e.message);
    res.status(502).json({error:"Scheda tecnica Ritmonio introuvable",detail:e.message});
  }
});

function safeAssetName(v){
  const name=path.basename(String(v||""));
  return /^[a-zA-Z0-9._-]+$/.test(name)?name:"";
}
// Asset-read tickets have a different HMAC namespace than session tokens:
// possessing one can never grant API access beyond a specific file.
async function requireAssetRead(req,res,next){
  try{
    let user=await authUser(req);
    if(!user && req.query.ticket){
      const file=safeAssetName(req.params.file);
      const ticket=verifyAssetReadTicket(req.query.ticket,TOKEN_SECRET,{
        projectId:req.params.projectId,file
      });
      if(ticket){
        const existing=await storeFindUserById(ticket.sub);
        if(existing&&!existing.disabled&&Number(existing.sessionVersion||1)===ticket.sv){
          user={id:existing.id};
        }
      }
    }
    if(!user)return res.status(401).send("Authentification requise");
    req.user=user;next();
  }catch(e){next(e)}
}
app.post("/api/project-assets/:projectId/:file/read-ticket",requireAuth,async(req,res)=>{
  try{
    const file=safeAssetName(req.params.file);
    if(!file)return res.status(400).json({error:"Fichier invalide"});
    const project=await storeGetProject(req.user.id,req.params.projectId);
    if(!project)return res.status(404).json({error:"Projet introuvable"});
    if(!await storeAssetGet(req.user.id,project.id,file))return res.status(404).json({error:"Fichier introuvable"});
    const storedUser=await storeFindUserById(req.user.id);
    const {ticket,expiresAt}=signAssetReadTicket({
      userId:req.user.id,projectId:project.id,file,
      sessionVersion:storedUser.sessionVersion,secret:TOKEN_SECRET
    });
    res.set("Cache-Control","no-store");
    res.json({url:`/api/project-assets/${encodeURIComponent(project.id)}/${encodeURIComponent(file)}?ticket=${encodeURIComponent(ticket)}`,expiresAt});
  }catch(e){console.error("[asset ticket]",e);res.status(500).json({error:"Accès au document impossible"})}
});

app.post(["/api/projects/:id/assets/:productId/technical-sheet","/api/projects/:id/assets/:productId/installation-guide"],requireAuth,async(req,res)=>{
  try{
    const project=await storeGetProject(req.user.id,req.params.id);
    if(!project)return res.status(404).json({error:"Projet introuvable"});

    const fileName=String(req.body?.fileName||"fiche-technique.pdf");
    const mime=String(req.body?.mime||"application/pdf").toLowerCase();
    const dataBase64=String(req.body?.dataBase64||"").replace(/^data:application\/pdf;base64,/i,"");
    if(!dataBase64)return res.status(400).json({error:"Fichier PDF manquant"});

    let buf;
    try{buf=Buffer.from(dataBase64,"base64")}catch{return res.status(400).json({error:"PDF invalide"})}
    if(!buf.length || buf.length>10*1024*1024)return res.status(413).json({error:"La fiche technique doit faire moins de 10 Mo"});
    if(buf.subarray(0,5).toString("ascii")!=="%PDF-" || mime!=="application/pdf"){
      return res.status(415).json({error:"Seuls les fichiers PDF sont acceptés"});
    }

    const previous=safeAssetName(req.body?.previousFile);


    const stored=`tech-${String(req.params.productId).replace(/[^a-zA-Z0-9_-]/g,"").slice(0,40)}-${crypto.randomUUID()}.pdf`;
    await storeAssetPut(req.user.id,project.id,{
      file:stored,productId:req.params.productId,
      name:path.basename(fileName)||"fiche-technique.pdf",
      mime:"application/pdf",data:buf
    });

    if(previous)await storeAssetDelete(req.user.id,project.id,previous);
    res.json({asset:{file:stored,name:path.basename(fileName)||"fiche-technique.pdf",mime:"application/pdf",size:buf.length}});
  }catch(e){
    console.error("[technical upload]",e);
    res.status(500).json({error:"Enregistrement de la fiche technique impossible",detail:e.message});
  }
});

app.delete("/api/projects/:id/assets/:file",requireAuth,async(req,res)=>{
  try{
    const project=await storeGetProject(req.user.id,req.params.id);
    if(!project)return res.status(404).json({error:"Projet introuvable"});
    const file=safeAssetName(req.params.file);
    if(!file)return res.status(400).json({error:"Fichier invalide"});
    await storeAssetDelete(req.user.id,project.id,file);
    res.json({ok:true});
  }catch(e){res.status(500).json({error:"Suppression du fichier impossible"})}
});

app.get("/api/project-assets/:projectId/:file/page-image",requireAssetRead,async(req,res)=>{
  let pdf;
  try{
    const project=await storeGetProject(req.user.id,req.params.projectId);
    if(!project)return res.status(404).send("Projet introuvable");
    const file=safeAssetName(req.params.file),asset=file?await storeAssetGet(req.user.id,project.id,file):null;
    if(!asset)return res.status(404).send("Fichier introuvable");
    const [{getDocument},{createCanvas}]=await Promise.all([import("pdfjs-dist/legacy/build/pdf.mjs"),import("@napi-rs/canvas")]);
    pdf=await getDocument({data:new Uint8Array(asset.data),disableWorker:true,useSystemFonts:true}).promise;
    const page=await pdf.getPage(Math.max(1,Math.min(pdf.numPages,parseInt(req.query.page,10)||1)));
    const base=page.getViewport({scale:1}),scale=Math.min(Math.max(1,Math.min(3.2,Number(req.query.scale)||1.8)),2200/Math.max(base.width,base.height));
    const viewport=page.getViewport({scale}),canvas=createCanvas(Math.ceil(viewport.width),Math.ceil(viewport.height)),ctx=canvas.getContext('2d');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);await page.render({canvasContext:ctx,viewport}).promise;
    res.set('Content-Type','image/png');res.set('Cache-Control','private, no-store');res.send(await canvas.encode('png'));
  }catch(e){console.error('[private PDF render]',e.message);res.status(500).send('PDF non lisible');}
  finally{if(pdf)await pdf.destroy().catch(()=>{});}
});

app.get("/api/project-assets/:projectId/:file",requireAssetRead,async(req,res)=>{
  try{
    const project=await storeGetProject(req.user.id,req.params.projectId);
    if(!project)return res.status(404).send("Projet introuvable");
    const file=safeAssetName(req.params.file);
    if(!file)return res.status(400).send("Fichier invalide");
    const asset=await storeAssetGet(req.user.id,project.id,file);
    if(!asset)return res.status(404).send("Fichier introuvable");
    res.set("Content-Type",asset.mime||"application/pdf");
    res.set("Content-Disposition",`inline; filename="${safeAssetName(asset.name)||file}"`);
    res.set("Cache-Control","private, no-store");
    res.send(asset.data);
  }catch(e){
    console.error("[asset read]",e);
    res.status(500).send("Lecture du fichier impossible");
  }
});


function isPrivateIp(ip){
  if(!ip)return true;
  if(net.isIP(ip)===4){const a=ip.split(".").map(Number);return a[0]===10||a[0]===127||a[0]===0||(a[0]===169&&a[1]===254)||(a[0]===172&&a[1]>=16&&a[1]<=31)||(a[0]===192&&a[1]===168)}
  const v=String(ip).toLowerCase();return v==="::1"||v.startsWith("fe80:")||v.startsWith("fc")||v.startsWith("fd")||v==="::";
}
const REMOTE_HOST_SUFFIXES=[
  "zucchettidesign.it","zucchettikos.it","lefroybrooks.com","hotbath.it",
  "coalbrookuk.co.uk",
  "www.rubinetterie3m.it","cdn.rubinetterie3m.it","www.41zero42.com","cdn.41zero42.com","florim-cdn.thron.com","www.marazzi.fr","www.marazzi.it","www.wowdesigneu.com",
  // Coalbrook serves product photography and technical files from dedicated
  // image/file CDN hosts, not from coalbrookuk.co.uk itself. Keep the allowlist
  // deliberately narrow to Coalbrook-owned hostnames rather than all svdcdn.com.
  "coalbrook-bathrooms.transforms.svdcdn.com","coalbrook-bathrooms.files.svdcdn.com",
  "alpirubinetterie.com","catalano.it","ceramicagalassia.it","ceramicagalassia.com","catalogs.edilportale.com","dornbracht.com","recor.pt","fioranese.it","resigres.com","vismaravetro.it","tda.it","siraconcrete.com","hidrobox.com","my-bette.com","carrodrain.com","amphoradesign.it","sanitairkamer.nl","ritmonio.it","nicolazzi.it","designertapwareco.com.au","cdn.shopify.com","gessi.com","areapro.gessi.com","gwebassets.gessi.com","gessistorage.blob.core.windows.net",
  // Lefroy Brooks is hosted on Squarespace. Product imagery is served from
  // these dedicated CDN hosts while product pages/downloads stay on lefroybrooks.com.
  "images.squarespace-cdn.com","static1.squarespace.com","file.squarespace-cdn.com"
];
function isAllowedHydropolisRemoteHost(hostname){
  const h=String(hostname||"").toLowerCase().replace(/\.$/,"");
  return REMOTE_HOST_SUFFIXES.some(s=>h===s||h.endsWith("."+s));
}
function assertAllowedHydropolisRemote(raw){
  const u=new URL(raw);
  if(!isAllowedHydropolisRemoteHost(u.hostname))throw new Error("Domaine distant non autorisé");
  return u;
}

async function assertPublicHttpUrl(raw){
  const u=new URL(String(raw||""));if(!/^https?:$/.test(u.protocol))throw new Error("Protocole refusé");
  const host=u.hostname.toLowerCase();if(host==="localhost"||host.endsWith(".localhost")||host.endsWith(".local"))throw new Error("Destination locale refusée");
  if(net.isIP(host)){if(isPrivateIp(host))throw new Error("Adresse privée refusée")}
  else{const addrs=await dns.lookup(host,{all:true,verbatim:true});if(!addrs.length||addrs.some(x=>isPrivateIp(x.address)))throw new Error("Destination privée refusée")}
  return u;
}
async function safeRemoteGet(raw,options={}){
  let current=(await assertPublicHttpUrl(raw)).toString();
  for(let i=0;i<4;i++){
    let r;
    try{r=await axios.get(current,{...options,maxRedirects:0,validateStatus:s=>s>=200&&s<400});}
    catch(e){e.response?.data?.destroy?.();throw e;}
    if(r.status>=300&&r.status<400&&r.headers.location){r.data?.destroy?.();current=(await assertPublicHttpUrl(new URL(r.headers.location,current).toString())).toString();continue}
    return r;
  }
  throw new Error("Trop de redirections");
}

const RECOR_BROWSER_UA="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36";
function bufferStartsWithPdf(data){
  try{
    const b=Buffer.isBuffer(data)?data:Buffer.from(data||[]);
    return b.subarray(0,5).toString("ascii")==="%PDF-";
  }catch{return false}
}
function recorProductPageUrl(raw){
  try{
    const u=new URL(String(raw||""));
    return /(^|\.)recor\.pt$/i.test(u.hostname) && /^\/product\//i.test(u.pathname) ? u.toString() : "";
  }catch{return ""}
}
async function fetchRecorProtectedPdf(pdfUrl,productUrl){
  let livePdf=String(pdfUrl||"");
  let cookie="";
  const pageUrl=recorProductPageUrl(productUrl);

  // Recor's product pages are normally reachable from Render while direct wp-content
  // PDF requests can be challenged. Open the official product page first, collect the
  // session cookies and refresh the Technical drawing URL from the live DOM.
  if(pageUrl){
    try{
      assertAllowedHydropolisRemote(pageUrl);
      const page=await safeRemoteGet(pageUrl,{
        timeout:18000,maxContentLength:4*1024*1024,maxBodyLength:4*1024*1024,
        headers:{
          "User-Agent":RECOR_BROWSER_UA,
          "Accept":"text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
          "Accept-Language":"en-GB,en;q=0.9,fr;q=0.7",
          "Cache-Control":"no-cache",
          "Pragma":"no-cache"
        }
      });
      cookie=(page.headers?.["set-cookie"]||[]).map(c=>String(c).split(";")[0]).filter(Boolean).join("; ");
      const $r=cheerio.load(String(page.data||""));
      let found="";
      $r("a[href]").each((_,a)=>{
        if(found)return;
        const href=absoluteUrl(pageUrl,$r(a).attr("href"));
        if(!href || !/^https?:\/\/(?:www\.)?recor\.pt\//i.test(href) || !isPdfUrl(href))return;
        const semantic=normalizeToken(($r(a).text()||"")+" "+($r(a).parent().text()||"")+" "+href);
        if(/technical drawing|technical.*drawing|drawing.*pdf|plan technique|dessin technique/.test(semantic))found=href;
      });
      if(found)livePdf=found;
    }catch(e){
      console.warn("[recor-pdf-session]",e.message);
    }
  }

  const candidates=[...new Set([livePdf,String(pdfUrl||"")].filter(Boolean))];
  let lastError="PDF Recor inaccessible";
  for(const candidate of candidates){
    try{
      const u=assertAllowedHydropolisRemote(candidate);
      if(!/(^|\.)recor\.pt$/i.test(u.hostname))throw new Error("Hôte PDF Recor invalide");
      const r=await safeRemoteGet(candidate,{
        responseType:"arraybuffer",timeout:26000,maxContentLength:24*1024*1024,maxBodyLength:24*1024*1024,
        headers:{
          "User-Agent":RECOR_BROWSER_UA,
          "Accept":"application/pdf,application/octet-stream;q=0.9,*/*;q=0.7",
          "Accept-Language":"en-GB,en;q=0.9,fr;q=0.7",
          "Referer":pageUrl||"https://recor.pt/",
          "Cache-Control":"no-cache",
          "Pragma":"no-cache",
          "Sec-Fetch-Dest":"document",
          "Sec-Fetch-Mode":"navigate",
          "Sec-Fetch-Site":"same-origin",
          ...(cookie?{"Cookie":cookie}:{})
        }
      });
      const ct=String(r.headers?.["content-type"]||"").toLowerCase();
      if(bufferStartsWithPdf(r.data))return {data:r.data,url:candidate,contentType:ct};
      const preview=Buffer.from(r.data||[]).subarray(0,220).toString("utf8").replace(/\s+/g," ");
      lastError=/please wait|verified|challenge|cloudflare/i.test(preview)
        ?"Recor a renvoyé sa page de vérification anti-bot à la place du PDF"
        :`Réponse Recor non PDF (${ct||"type inconnu"})`;
    }catch(e){lastError=e.message||lastError}
  }
  throw new Error(lastError);
}

require('./technical-export-source').install(app,{requireAuth,requestLimit,hostAllowed:isAllowedHydropolisRemoteHost,assertPublic:assertPublicHttpUrl,request:axios.get.bind(axios)});
const pdfRenderQueue=require('./pdf-render-queue').createPdfRenderQueue();
app.get("/api/pdf-page-image",async(req,res)=>{
  const url=req.query.url;
  if(!url||!/^https?:\/\//i.test(url)) return res.status(400).send("URL invalide");
  const canceled=new AbortController();
  const onClose=()=>{if(!res.writableEnded)canceled.abort();};
  res.once('close',onClose);
  try{
    assertAllowedHydropolisRemote(url);
    const png=await pdfRenderQueue.run(async()=>{
    let loadingTask,canvas;
    try{
    const isRecorPdf=/(^|\.)recor\.pt$/i.test(new URL(url).hostname);
    const fetched=isRecorPdf
      ?await fetchRecorProtectedPdf(url,String(req.query.productUrl||""))
      :await safeRemoteGet(url,{
        signal:canceled.signal,
        responseType:"arraybuffer",
        timeout:22000,
        maxContentLength:20*1024*1024,
        maxBodyLength:20*1024*1024,
        headers:{
          "User-Agent":"Mozilla/5.0",
          "Referer":new URL(url).origin+"/"
        }
      });
    const data=fetched.data;
    if(!bufferStartsWithPdf(data)){const error=new Error("Ressource non PDF");error.code="INVALID_PDF";throw error;}

    const [{getDocument},{createCanvas}] = await Promise.all([
      import("pdfjs-dist/legacy/build/pdf.mjs"),
      import("@napi-rs/canvas")
    ]);

    loadingTask=getDocument({
      data:new Uint8Array(data),
      disableWorker:true,
      useSystemFonts:true,
      canvasMaxAreaInBytes:32*1024*1024
    });
    const pdf=await loadingTask.promise;
    const pageNumber=Math.max(1,Math.min(Number(pdf.numPages||1),Number.parseInt(String(req.query.page||"1"),10)||1));
    const page=await pdf.getPage(pageNumber);
    const baseViewport=page.getViewport({scale:1});
    const askedScale=Math.max(1,Math.min(3.2,Number(req.query.scale||2.4)||2.4));
    const scale=Math.min(askedScale, 2200/Math.max(baseViewport.width,baseViewport.height));
    const viewport=page.getViewport({scale});
    canvas=createCanvas(Math.ceil(viewport.width),Math.ceil(viewport.height));
    const ctx=canvas.getContext("2d");
    ctx.fillStyle="#fff";
    ctx.fillRect(0,0,canvas.width,canvas.height);
    await page.render({canvasContext:ctx,viewport}).promise;
    return await canvas.encode("png");
    }finally{
      if(canvas){canvas.width=1;canvas.height=1;}
      if(loadingTask)await loadingTask.destroy().catch(()=>{});
    }
    },canceled.signal);
    if(res.destroyed)return;
    res.set("Content-Type","image/png");
    res.set("Cache-Control","public, max-age=86400");
    res.send(png);
  }catch(e){
    if(canceled.signal.aborted||res.destroyed)return;
    if(e.code==="PDF_RENDER_QUEUE_FULL")return res.set('Retry-After','5').status(503).send("Conversions PDF en cours. Réessayez dans quelques secondes.");
    if(e.code==="INVALID_PDF")return res.status(415).send("Ressource non PDF");
    console.error("[drawing-render]",e.message);
    res.status(502).send("Impossible de convertir le drawing");
  }finally{res.off('close',onClose);}
});

app.get("/api/hotbath-drawing-image",async(req,res)=>{
  const drawingUrl=String(req.query.url||"").trim();
  const productUrl=String(req.query.productUrl||"").trim();
  function isHotbathUrl(v){
    try{const u=new URL(v);return /^https?:$/i.test(u.protocol) && /(^|\.)hotbath\.it$/i.test(u.hostname)}catch{return false}
  }
  if(!isHotbathUrl(drawingUrl)||!isHotbathUrl(productUrl))return res.status(400).send("URL Hotbath invalide");
  try{
    const baseHeaders={
      "User-Agent":"Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1",
      "Accept-Language":"fr-FR,fr;q=0.9,en;q=0.7","Cache-Control":"no-cache"
    };
    const page=await safeRemoteGet(productUrl,{
      timeout:18000,maxContentLength:4*1024*1024,maxBodyLength:4*1024*1024,
      headers:{...baseHeaders,"Accept":"text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"}
    });
    const cookies=(page.headers?.["set-cookie"]||[]).map(c=>String(c).split(";")[0]).filter(Boolean).join("; ");
    let liveDrawingUrl=drawingUrl;
    try{
      const $h=cheerio.load(String(page.data||""));let found="";
      $h(".attach").each((_,el)=>{
        if(found)return;const block=$h(el);const title=normalizeToken(block.find(".titatt").first().text()||"");
        if(title!=="drawing"&&!/\bdrawing\b/.test(title))return;
        block.find(".listatt a[href]").each((__,a)=>{if(found)return;const href=absoluteUrl(productUrl,$h(a).attr("href"));if(href&&isHotbathUrl(href)&&/\.(?:jpe?g|png)(?:\?|$)/i.test(href))found=href});
      });
      if(found)liveDrawingUrl=found;
    }catch{}
    const attempts=[
      {"User-Agent":baseHeaders["User-Agent"],"Accept":"image/avif,image/webp,image/apng,image/*,*/*;q=0.8","Accept-Language":baseHeaders["Accept-Language"],"Referer":productUrl,...(cookies?{"Cookie":cookies}:{})},
      {"User-Agent":baseHeaders["User-Agent"],"Accept":"image/*,*/*;q=0.8","Referer":productUrl}
    ];
    const controller=new AbortController();
    const abort=()=>controller.abort();req.once('aborted',abort);res.once('close',abort);
    try{for(const headers of attempts){
      let img;
      try{
        img=await safeRemoteGet(liveDrawingUrl,{responseType:"stream",signal:controller.signal,timeout:18000,headers});
        const type=String(img.headers?.["content-type"]||"");
        if(img.status>=200&&img.status<300&&type.startsWith("image/")){
          res.set("Content-Type",type.split(";")[0]);res.set("Cache-Control","public, max-age=86400");
          await require('stream/promises').pipeline(img.data,res);return;
        }
      }catch(e){if(res.headersSent||res.destroyed)return;console.warn("[hotbath-drawing-image-attempt]",e.message);}
      finally{img?.data?.destroy();}
    }}finally{req.off('aborted',abort);res.off('close',abort);}
    return res.status(502).send("Drawing Hotbath inaccessible");
  }catch(e){console.warn("[hotbath-drawing-image-page]",e.message);return res.status(502).send("Drawing Hotbath inaccessible")}
});

app.get("/api/nicolazzi-pdf-asset",async(req,res)=>{
  const base=String(req.query?.base||"").trim(),model=nicolazziPdfIndex.models?.[base];
  if(!model)return res.status(404).send("Visuel Nicolazzi introuvable");
  res.set("Cache-Control","public, max-age=31536000, immutable").type(model.mime||"image/webp");
  if(model.staticAsset)return res.sendFile(model.staticAsset,{root:path.join(__dirname,"public","nicolazzi","listino379")});
  try{await require('stream/promises').pipeline(require('./packed-assets').packedStream(NICOLAZZI_PDF_ASSET_FILE,['models',base],'image'),res);}
  catch(e){if(!res.headersSent&&!res.destroyed)res.status(500).end();}
});

const RESIGRES_RESOLVER_VERSION=require('./package.json').version;
const RESIGRES_ASSET_CACHE=metadataCache("RESIGRES_ASSET_CACHE");
const RESIGRES_CATEGORY_INDEX_CACHE=metadataCache("RESIGRES_CATEGORY_INDEX_CACHE");
const RESIGRES_CATEGORY_URLS={
  "shower-tray":"https://resigres.com/productos-platos-ducha.php",
  "basin-top":"https://resigres.com/productos-encimeras-suspendidas.php",
  "furniture-basin-top":"https://resigres.com/productos-encimeras-mueble.php",
  "basin":"https://resigres.com/productos-lavabos.php",
  "bath":"https://resigres.com/productos-banyeras.php",
  "furniture":"https://resigres.com/productos-mobiliario.php",
  "mirror":"https://resigres.com/productos-espejos.php",
  "accessory":"https://resigres.com/productos-complementos.php"
};
const RESIGRES_KNOWN_PRODUCT_URLS={
  "bath|delia":"https://resigres.com/producto.php?id=53&origen=productos-banyeras.php",
  "basin-top|atenea":"https://resigres.com/producto.php?id=6&origen=productos-encimeras-suspendidas.php",
  "basin-top|cosmo cf":"https://resigres.com/producto.php?id=9&origen=productos-encimeras-suspendidas.php",
  "shower-tray|nix nix contract":"https://resigres.com/producto.php?id=52&origen=productos-platos-ducha.php"
};
const RESIGRES_MODEL_ALIASES={
  "extraplano lateral":["plato extraplano lateral"],
  "extraplano central 1 4 rond":["plato extraplano central","plato extraplano semicircular"],
  "vento vento contract":["plato de ducha vento","plato vento"],
  "cosmo cosmo contract":["plato cosmo","plato de ducha cosmo"],
  "nix nix contract":["plato nix","plato de ducha nix"],
  "atenea":["encimera atenea","encimera atena"],
  "vento cf":["encimera vento cf","encimera cf vento"],
  "cosmo cf":["encimera cosmo cf","encimera cf cosmo"],
  "urban cf":["encimera urban cf","encimera cf urban"],
  "gea cf":["encimera gea cf","encimera cf gea"],
  "selene":["encimera selene"],
  "vento sf":["encimera vento sf","encimera sf vento"],
  "cosmo sf":["encimera cosmo sf","encimera sf cosmo"],
  "urban sf":["encimera urban sf","encimera sf urban"],
  "gea sf":["encimera gea sf","encimera sf gea"],
  "axis":["lavabo axis"],
  "ares":["lavabo ares"],
  "crono":["lavabo crono"],
  "kos neo":["lavabo kos","lavabo neo"],
  "gesto frame":["lavabo gesto","lavabo frame"],
  "urban":["lavabo urban","plato urban","plato de ducha urban"],
  "nalu":["banera nalu"],
  "delia":["banera delia"],
  "nesta":["banera nesta"],
  "vento":["banera vento"],
  "tiroirs sur mesure":["cajones a medida"],
  "portes vides et colonnes":["puertas a medida","huecos a medida","columnas a medida"],
  "rd sq":["espejo rd","espejo sq","espejos a medida"],
  "fs fl":["espejo fs","espejo fl","espejos a medida"],
  "frame gesto":["espejo frame","espejo gesto"],
  "porte serviettes":["toallero","porta toallas"],
  "panneaux etageres":["paneles","estantes"]
};
function rgNorm(v){return String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/&amp;/g," ").replace(/[^a-z0-9]+/g," ").trim()}
function rgCore(v){
  const stop=new Set(["resigres","receveur","plato","ducha","extraplano","plan","vasque","encimera","bano","suspendida","suspendidas","mueble","lavabo","banera","baignoire","mobiliario","meuble","espejo","miroir","complemento","contract","cf","sf","standard","estandar","sur","mesure","de","pour","et"]);
  return rgNorm(v).split(/\s+/).filter(x=>x&&!stop.has(x));
}
function rgTerms(model){const n=rgNorm(model);return [model,...(RESIGRES_MODEL_ALIASES[n]||[])].filter(Boolean)}
function rgScoreOne(title,model){
  const hay=rgNorm(title),tokens=rgCore(model);if(!tokens.length)return 0;
  let score=0;for(const t of tokens){if(new RegExp(`(^|\\s)${t}(\\s|$)`).test(hay))score+=38;else if(hay.includes(t))score+=24;else score-=14}
  const full=rgNorm(model).replace(/\b(contract|cf|sf)\b/g,"").replace(/\s+/g," ").trim();if(full&&hay.includes(full))score+=80;
  return score;
}
function rgScore(title,model){return Math.max(...rgTerms(model).map(term=>rgScoreOne(title,term)),0)}
function rgAbs(base,href){try{return new URL(String(href||"").replace(/&amp;/g,"&"),base).href}catch{return ""}}
function rgAllowed(url){try{const u=new URL(url);return /^https?:$/.test(u.protocol)&&/(^|\.)resigres\.com$/i.test(u.hostname)}catch{return false}}
function rgProductUrl(url){return rgAllowed(url)&&/\/producto\.php\?[^#]*\bid=\d+/i.test(url)}
function rgExtractProductCandidates(html,base){
  const $=cheerio.load(String(html||""));const map=new Map();
  function add(raw,label=""){
    const abs=rgAbs(base,raw);if(!abs||!rgProductUrl(abs))return;
    const prev=map.get(abs);const clean=String(label||"").replace(/\s+/g," ").trim().slice(0,500);
    if(!prev||clean.length>prev.label.length)map.set(abs,{url:abs,label:clean});
  }
  $("*").each((_,el)=>{
    const e=$(el);let label=[e.text(),e.attr("title"),e.attr("aria-label"),e.find("img").attr("alt")].filter(Boolean).join(" ");
    const parent=e.closest("article,li,.producto,.product,.item,.card,div");if(parent?.length)label+=" "+parent.first().text();
    for(const attr of ["href","data-href","data-url","data-link","data-target","onclick"]){
      const raw=String(e.attr(attr)||"");if(!raw)continue;
      for(const m of raw.matchAll(/producto\.php\?[^'\"<>\s)]*\bid=\d+[^'\"<>\s)]*/gi))add(m[0],label);
      const m2=raw.match(/producto\.php\?id=\d+(?:[^'\"<>\s)]*)?/i);if(m2)add(m2[0],label);
    }
  });
  const raw=String(html||"");
  for(const m of raw.matchAll(/producto\.php\?id=\d+(?:(?:&amp;|&)[^'\"<>\s)]*)?/gi))add(m[0],"");
  return [...map.values()];
}
async function rgGet(url,timeout=16000){return safeRemoteGet(url,{timeout,maxContentLength:6*1024*1024,maxBodyLength:6*1024*1024,headers:{"User-Agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/150 Safari/537.36","Accept-Language":"es-ES,es;q=0.9,fr;q=0.8,en;q=0.6","Accept":"text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8","Cache-Control":"no-cache"}})}
function rgExtractCategoryImages(html,base){
  const $=cheerio.load(String(html||""));const out=[];
  $("img").each((_,el)=>{const e=$(el),raw=e.attr("src")||e.attr("data-src")||e.attr("data-lazy-src")||e.attr("data-original");if(!raw)return;const url=rgAbs(base,raw);if(!rgAllowed(url)||!/\.(?:jpe?g|png|webp|avif)(?:\?|$)/i.test(url))return;let label=[e.attr("alt"),e.attr("title")].filter(Boolean).join(" ");const block=e.closest("a,article,li,.producto,.product,.item,.card,div").first();if(block?.length)label+=" "+block.text();out.push({url,label:String(label||"").replace(/\s+/g," ").trim()})});
  return out;
}
async function rgCategoryIndex(kind){
  const category=RESIGRES_CATEGORY_URLS[kind]||RESIGRES_CATEGORY_URLS.accessory;
  const cached=RESIGRES_CATEGORY_INDEX_CACHE.get(category);if(cached&&Date.now()-cached.at<6*60*60*1000)return cached.data;
  const page=await rgGet(category),html=String(page.data||""),candidates=rgExtractProductCandidates(html,category),categoryImages=rgExtractCategoryImages(html,category),rows=[];
  for(let i=0;i<candidates.length;i+=6){
    const batch=candidates.slice(i,i+6);
    const found=await Promise.all(batch.map(async c=>{try{const p=await rgGet(c.url,14000),$p=cheerio.load(String(p.data||"")),title=$p("h1").first().text().trim()||$p("title").text().trim();return {...c,title}}catch(e){return {...c,title:"",error:e.message}}}));
    rows.push(...found);
  }
  const data={category,rows,categoryImages};RESIGRES_CATEGORY_INDEX_CACHE.set(category,{at:Date.now(),data});return data;
}
async function rgResolveProductUrl(model,kind,directUrl=""){
  const direct=rgAbs("https://resigres.com/",directUrl);if(rgProductUrl(direct))return {url:direct,match:"catalog-direct",category:RESIGRES_CATEGORY_URLS[kind]||""};
  const known=RESIGRES_KNOWN_PRODUCT_URLS[`${kind}|${rgNorm(model)}`];if(known)return {url:known,match:"verified-map",category:RESIGRES_CATEGORY_URLS[kind]||""};
  const index=await rgCategoryIndex(kind);let best=null;
  for(const row of index.rows){const combined=[row.title,row.label].filter(Boolean).join(" "),score=rgScore(combined,model);if(!best||score>best.score)best={...row,score}}
  if(best?.score>=20)return {url:best.url,match:"category-index",category:index.category,title:best.title,score:best.score};
  let bestImage=null;for(const row of index.categoryImages||[]){const score=rgScore(row.label+" "+row.url,model);if(!bestImage||score>bestImage.score)bestImage={...row,score}}
  if(bestImage?.score>=20)return {url:"",assetImage:bestImage.url,match:"category-image",category:index.category,title:model,score:bestImage.score};
  throw new Error(`Produit Resigres introuvable pour ${model} (${index.rows.length} pages produit, ${(index.categoryImages||[]).length} images catégorie)`);
}
function rgImageScore(url,label,model){
  const n=rgNorm(url+" "+label),tokens=rgCore(model);let s=0;
  for(const t of tokens)if(n.includes(t))s+=24;
  if(/producto|product|galeria|gallery|foto|imagen|uploads/i.test(n))s+=15;
  if(/logo|icon|bandera|flag|social|cookie|spinner|arrow|flecha|menu/i.test(n))s-=150;
  return s;
}
function rgExtractImages($,html,pageUrl,model){
  const map=new Map();
  function add(raw,label=""){
    if(!raw)return;const first=String(raw).split(/\s*,\s*/)[0].trim().split(/\s+/)[0];const u=rgAbs(pageUrl,first);if(!rgAllowed(u)||!(/\.(?:jpe?g|png|webp|avif)(?:\?|$)/i.test(u)))return;
    const score=rgImageScore(u,label,model);const prev=map.get(u);if(!prev||score>prev.score)map.set(u,{url:u,label,score});
  }
  const og=$("meta[property='og:image']").attr("content");if(og)add(og,"og image");
  $("img").each((_,el)=>{const e=$(el),label=[e.attr("alt"),e.attr("title"),e.closest("figure,.gallery,.producto,.product,.item,div").first().text()].filter(Boolean).join(" ");for(const a of ["src","data-src","data-lazy-src","data-original","srcset","data-srcset"])add(e.attr(a),label)});
  $("source").each((_,el)=>{const e=$(el);add(e.attr("srcset")||e.attr("data-srcset"),"")});
  const raw=String(html||"");for(const m of raw.matchAll(/(?:https?:\/\/[^'\"<>\s]+|(?:\.\.\/|\.\/|\/)?[^'\"<>\s]+)\.(?:jpe?g|png|webp|avif)(?:\?[^'\"<>\s]*)?/gi))add(m[0],"");
  return [...map.values()].sort((a,b)=>b.score-a.score).map(x=>x.url);
}
async function rgAssets(model,kind,directUrl=""){
  const cacheKey=rgNorm(kind+"|"+model+"|"+directUrl);const hit=RESIGRES_ASSET_CACHE.get(cacheKey);if(hit&&Date.now()-hit.at<12*60*60*1000)return hit.data;
  const resolved=await rgResolveProductUrl(model,kind,directUrl);
  if(!resolved.url){
    const data={resolverVersion:RESIGRES_RESOLVER_VERSION,title:resolved.title||model,productUrl:"",categoryUrl:resolved.category,match:resolved.match,image:resolved.assetImage||"",images:resolved.assetImage?[resolved.assetImage]:[],technicalSheetUrl:"",technicalSheetLabel:"",installationGuideUrl:"",installationGuideLabel:"",model3dUrl:"",model3dLabel:""};
    if(!data.image)throw new Error(`Image Resigres introuvable pour ${model}`);RESIGRES_ASSET_CACHE.set(cacheKey,{at:Date.now(),data});return data;
  }
  const page=await rgGet(resolved.url),html=String(page.data||""),$=cheerio.load(html);
  const title=$("h1").first().text().trim()||String(model||"");const images=rgExtractImages($,html,resolved.url,model),pdfs=[],models=[],guides=[];
  $("a[href]").each((_,el)=>{const a=$(el),u=rgAbs(resolved.url,a.attr("href")),label=a.text().replace(/\s+/g," ").trim();if(!rgAllowed(u))return;if(/\.pdf(?:\?|$)/i.test(u)){const row={url:u,label:label||decodeURIComponent(u.split("/").pop()||"Fiche technique")};(/guia|guide|manual|instal|mantenimiento/i.test(row.label+" "+u)?guides:pdfs).push(row)}else if(/\.(?:zip|dwg|dxf|stp|step|skp|3ds)(?:\?|$)/i.test(u))models.push({url:u,label:label||decodeURIComponent(u.split("/").pop()||"Fichier 3D")})});
  const technical=pdfs[0]||guides[0]||null,guide=guides[0]||null,model3d=models[0]||null;
  if(!images.length){const idx=await rgCategoryIndex(kind);let bestImage=null;for(const row of idx.categoryImages||[]){const score=rgScore(row.label+" "+row.url,model);if(!bestImage||score>bestImage.score)bestImage={...row,score}}if(bestImage?.score>=20)images.push(bestImage.url)}
  const data={resolverVersion:RESIGRES_RESOLVER_VERSION,title,productUrl:resolved.url,categoryUrl:resolved.category,match:resolved.match,image:images[0]||"",images:images.slice(0,12),technicalSheetUrl:technical?.url||"",technicalSheetLabel:technical?.label||"",installationGuideUrl:guide?.url||"",installationGuideLabel:guide?.label||"",model3dUrl:model3d?.url||"",model3dLabel:model3d?.label||""};
  if(!data.image&&!data.technicalSheetUrl&&!data.model3dUrl)throw new Error(`Page Resigres trouvée mais aucun asset exploitable pour ${model}`);
  RESIGRES_ASSET_CACHE.set(cacheKey,{at:Date.now(),data});return data;
}
app.get("/api/resigres-assets",async(req,res)=>{
  const model=String(req.query.model||"").trim(),kind=String(req.query.kind||"").trim(),productUrl=String(req.query.productUrl||"").trim();if(!model)return res.status(400).json({error:"Modèle Resigres requis"});
  try{const data=await rgAssets(model,kind,productUrl);res.set("Cache-Control","no-store");res.json(data)}catch(e){console.warn("[resigres-assets-v11.49]",model,kind,e.message);res.status(404).json({error:"Assets Resigres introuvables",detail:e.message})}
});
/* V11.52_SHOWER_SCREEN_OFFICIAL_ASSETS */
const HYDRO_SHOWER_ASSET_VERSION=require('./package.json').version;
const HYDRO_SHOWER_ASSET_CACHE=metadataCache("HYDRO_SHOWER_ASSET_CACHE");
function hsNorm(v){return String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim()}
function hsBrand(v){const n=hsNorm(v);if(n==="vismaravetro"||n==="vismara")return "Vismaravetro";if(n==="tda")return "TDA";return ""}
function hsAllowed(brand,url){try{const u=new URL(url);if(!/^https?:$/.test(u.protocol))return false;const h=u.hostname.toLowerCase();return brand==="Vismaravetro"?/(^|\.)vismaravetro\.it$/.test(h):brand==="TDA"?/(^|\.)tda\.it$/.test(h):false}catch{return false}}
function hsAbs(base,raw){try{return new URL(String(raw||"").replace(/&amp;/g,"&"),base).href}catch{return ""}}
function hsImageScore(url,label,collection){const n=hsNorm(url+" "+label),tokens=hsNorm(collection).split(/\s+/).filter(Boolean);let s=0;for(const t of tokens)if(n.includes(t))s+=32;if(/og image|hero|banner|gallery|collezione|collection|post thumb|prodotto|product/i.test(n))s+=28;if(/logo|icon|social|flag|bandier|cookie|spinner|arrow|menu|avatar/i.test(n))s-=220;return s}
function hsExtractImages($,html,pageUrl,collection,brand){const map=new Map();function add(raw,label=""){if(!raw)return;const first=String(raw).split(/\s*,\s*/)[0].trim().split(/\s+/)[0];const u=hsAbs(pageUrl,first);if(!hsAllowed(brand,u)||!(/\.(?:jpe?g|png|webp|avif)(?:\?|$)/i.test(u)))return;const score=hsImageScore(u,label,collection);const prev=map.get(u);if(!prev||score>prev.score)map.set(u,{url:u,score,label})}add($("meta[property='og:image']").attr("content"),"og image");add($("meta[name='twitter:image']").attr("content"),"twitter image");$("img").each((_,el)=>{const e=$(el),label=[e.attr("alt"),e.attr("title"),e.closest("figure,.gallery,.swiper,.slider,.collection,.collezione,.product,.prodotto,article,div").first().text()].filter(Boolean).join(" ");for(const a of ["src","data-src","data-lazy-src","data-original","srcset","data-srcset"])add(e.attr(a),label)});const raw=String(html||"");for(const m of raw.matchAll(/(?:https?:\/\/[^'\"<>\s]+|(?:\.\.\/|\.\/|\/)?[^'\"<>\s]+)\.(?:jpe?g|png|webp|avif)(?:\?[^'\"<>\s]*)?/gi))add(m[0],"");return [...map.values()].sort((a,b)=>b.score-a.score).map(x=>x.url)}
function hsExtractDocs($,pageUrl,brand){const pdfs=[],guides=[],models=[];$("a[href]").each((_,el)=>{const a=$(el),u=hsAbs(pageUrl,a.attr("href")),label=a.text().replace(/\s+/g," ").trim();if(!hsAllowed(brand,u))return;if(/\.pdf(?:\?|$)/i.test(u)){const row={url:u,label:label||decodeURIComponent(u.split("/").pop()||"Fiche technique")};(/manual|assembly|montage|install|istruz|notice|guide/i.test(row.label+" "+u)?guides:pdfs).push(row)}else if(/\.(?:zip|dwg|dxf|stp|step|skp|3ds)(?:\?|$)/i.test(u))models.push({url:u,label:label||"Fichier technique"})});return {technical:pdfs[0]||null,guide:guides[0]||null,model3d:models[0]||null}}
async function hsAssets(manufacturer,collection,pageUrl){const brand=hsBrand(manufacturer);if(!brand)throw new Error("Fabricant paroi non pris en charge");if(!hsAllowed(brand,pageUrl))throw new Error(`URL officielle ${brand} invalide`);const key=hsNorm(brand+"|"+collection+"|"+pageUrl),hit=HYDRO_SHOWER_ASSET_CACHE.get(key);if(hit&&Date.now()-hit.at<6*60*60*1000)return hit.data;const page=await safeRemoteGet(pageUrl,{timeout:16000,maxContentLength:8*1024*1024,maxBodyLength:8*1024*1024,headers:{"User-Agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/150 Safari/537.36","Accept-Language":"fr-FR,fr;q=0.9,it;q=0.8,en;q=0.7","Accept":"text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8","Cache-Control":"no-cache"}});const html=String(page.data||""),$=cheerio.load(html),images=hsExtractImages($,html,pageUrl,collection,brand),docs=hsExtractDocs($,pageUrl,brand);if(!images.length&&!docs.technical)throw new Error(`Aucun visuel officiel exploitable trouvé pour ${brand} ${collection}`);const data={resolverVersion:HYDRO_SHOWER_ASSET_VERSION,manufacturer:brand,collection,productUrl:pageUrl,image:images[0]||"",images:images.slice(0,16),technicalSheetUrl:docs.technical?.url||"",technicalSheetLabel:docs.technical?.label||"",installationGuideUrl:docs.guide?.url||"",installationGuideLabel:docs.guide?.label||"",model3dUrl:docs.model3d?.url||"",model3dLabel:docs.model3d?.label||""};HYDRO_SHOWER_ASSET_CACHE.set(key,{at:Date.now(),data});return data}
app.get("/api/shower-screen-assets",async(req,res)=>{const manufacturer=String(req.query.manufacturer||"").trim(),collection=String(req.query.collection||"").trim(),url=String(req.query.url||"").trim();if(!manufacturer||!collection||!url)return res.status(400).json({error:"Fabricant, collection et URL requis"});try{const data=await hsAssets(manufacturer,collection,url);res.set("Cache-Control","no-store");res.json(data)}catch(e){console.warn("[shower-screen-assets-v11.52]",manufacturer,collection,e.message);res.status(404).json({error:"Assets officiels introuvables",detail:e.message})}});
/* V11.53_CONFIGURATORS_SIRA */
const V1153_CONFIG_CACHE=metadataCache("V1153_CONFIG_CACHE");
function v53Norm(v){return String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\s+/g," ").trim()}
function v53Abs(base,href){try{return new URL(String(href||"").replace(/&amp;/g,"&"),base).href}catch{return ""}}
function v53Allowed(url,brand=""){
  try{
    const h=new URL(url).hostname.toLowerCase();
    if(/^TDA$/i.test(brand))return /(^|\.)tda\.it$/.test(h);
    if(/^Vismaravetro$/i.test(brand))return /(^|\.)vismaravetro\.it$/.test(h);
    if(/^Sira Concrete$/i.test(brand)||/^Sira$/i.test(brand))return /(^|\.)siraconcrete\.com$/.test(h);
    return /(^|\.)(tda\.it|vismaravetro\.it|siraconcrete\.com)$/.test(h);
  }catch{return false}
}
async function v53Get(url){
  return safeRemoteGet(url,{timeout:18000,maxContentLength:8*1024*1024,maxBodyLength:8*1024*1024,headers:{"User-Agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/150 Safari/537.36","Accept-Language":"fr-FR,fr;q=0.9,en;q=0.8,it;q=0.7,es;q=0.6","Accept":"text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8","Cache-Control":"no-cache"}})
}
function v53Images($,base,brand){
  const out=[],seen=new Set();
  function add(raw,label=""){
    if(!raw)return;const first=String(raw).split(",")[0].trim().split(/\s+/)[0];const u=v53Abs(base,first);if(!u||!v53Allowed(u,brand)||!/\.(?:jpe?g|png|webp|avif)(?:\?|$)/i.test(u)||seen.has(u))return;
    const txt=(u+" "+label).toLowerCase();if(/logo|icon|flag|bandera|social|cookie|spinner|arrow|flecha|placeholder/.test(txt))return;seen.add(u);out.push(u);
  }
  add($("meta[property='og:image']").attr("content"),"og");
  $("img").each((_,el)=>{const e=$(el),label=[e.attr("alt"),e.attr("title"),e.closest("figure,.gallery,.product,.item,.card,div").first().text()].filter(Boolean).join(" ");for(const a of ["src","data-src","data-lazy-src","data-original","srcset","data-srcset"])add(e.attr(a),label)});
  return out.slice(0,24);
}
function v53Docs($,base,brand){
  const pdf=[],other=[];const seen=new Set();
  $("a[href]").each((_,el)=>{const a=$(el),u=v53Abs(base,a.attr("href"));if(!u||!v53Allowed(u,brand)||seen.has(u))return;const label=v53Norm([a.text(),a.attr("title"),a.attr("aria-label")].filter(Boolean).join(" "));if(/\.pdf(?:\?|$)/i.test(u)){seen.add(u);pdf.push({url:u,label:label||decodeURIComponent(u.split("/").pop()||"PDF")})}else if(/\.(?:zip|dwg|dxf|stp|step|skp|3ds|rfa|ifc)(?:\?|$)/i.test(u)){seen.add(u);other.push({url:u,label:label||decodeURIComponent(u.split("/").pop()||"Fichier")})}});
  return {pdf,other};
}
function v53SectionList($,needles){
  const wanted=(needles||[]).map(x=>v53Norm(x).toLowerCase()),out=[];let start=null;
  $("h1,h2,h3,h4,h5,h6,strong,.title,.heading").each((_,el)=>{if(start)return;const t=v53Norm($(el).text()).toLowerCase();if(wanted.some(n=>t===n||t.includes(n)))start=$(el)});
  if(!start)return out;
  let n=start.next();let hops=0;
  while(n?.length&&hops++<16){if(/^H[1-6]$/i.test(n[0]?.tagName||"")&&v53Norm(n.text()))break;n.find("li,h5,h6,p,span").addBack("li,h5,h6,p").each((_,el)=>{const t=v53Norm($(el).text());if(t&&t.length<180&&!out.includes(t))out.push(t)});n=n.next()}
  return out.slice(0,30);
}
function v53TdaModels($,base){
  const rows=[],seen=new Set(),basePath=new URL(base).pathname.replace(/\/$/,"")+"/";
  $("a[href]").each((_,el)=>{const a=$(el),u=v53Abs(base,a.attr("href"));if(!u||!v53Allowed(u,"TDA"))return;let p;try{p=new URL(u).pathname}catch{return}if(!p.startsWith(basePath)||p===basePath)return;const rest=p.slice(basePath.length).replace(/^\/|\/$/g,"");if(!rest||rest.includes("/"))return;const label=v53Norm(a.text()||a.closest("article,.item,.card,li,div").first().text());if(seen.has(u))return;seen.add(u);rows.push({url:u,label:label||rest.replace(/-/g," "),code:(label.match(/\b[A-Z]{1,4}[-+][A-Z0-9+\-]+\b/)||[])[0]||""})});
  return rows;
}
function v53VismaraModels($,base){
  const rows=[],seen=new Set();
  $("a[href]").each((_,el)=>{const a=$(el),u=v53Abs(base,a.attr("href"));if(!u||!v53Allowed(u,"Vismaravetro")||!/\/model\//i.test(new URL(u).pathname)||seen.has(u))return;seen.add(u);let label=v53Norm([a.text(),a.attr("title"),a.find("img").attr("alt"),a.closest("article,.item,.card,li,div").first().text()].filter(Boolean).join(" "));const slug=decodeURIComponent(new URL(u).pathname.split("/").filter(Boolean).pop()||"");rows.push({url:u,label:label||slug.replace(/-/g," "),code:""})});
  return rows;
}
function v53SiraProducts($,base){
  const rows=[],seen=new Set();
  $("a[href]").each((_,el)=>{const a=$(el),u=v53Abs(base,a.attr("href"));if(!u||!v53Allowed(u,"Sira Concrete")||!/\/producto\//i.test(new URL(u).pathname)||seen.has(u))return;const path=new URL(u).pathname;if(/\/producto\/?$/i.test(path))return;let label=v53Norm(a.text()||a.closest("article,.product,.type-product,li,div").first().find("h2,h3,h4").first().text());if(!label||/seleccionar|select|choisir|ver mas|voir/i.test(label)){label=v53Norm(a.closest("article,.product,.type-product,li,div").first().find("h2,h3,h4").first().text())}if(!label)return;seen.add(u);rows.push({url:u,label})});
  return rows;
}
app.get("/api/shower-configurator-collection",async(req,res)=>{
  const manufacturer=String(req.query.manufacturer||"").trim(),url=String(req.query.url||"").trim();if(!/^(TDA|Vismaravetro)$/i.test(manufacturer)||!v53Allowed(url,manufacturer))return res.status(400).json({error:"Collection paroi invalide"});
  const key=`collection|${manufacturer}|${url}`,hit=V1153_CONFIG_CACHE.get(key);if(hit&&Date.now()-hit.at<6*60*60*1000)return res.json(hit.data);
  try{const page=await v53Get(url),html=String(page.data||""),$=cheerio.load(html),models=/^TDA$/i.test(manufacturer)?v53TdaModels($,url):v53VismaraModels($,url),images=v53Images($,url,manufacturer);const data={manufacturer,collection:v53Norm($("h1,h2").first().text())||"",url,models,images};V1153_CONFIG_CACHE.set(key,{at:Date.now(),data});res.set("Cache-Control","no-store").json(data)}catch(e){res.status(502).json({error:"Impossible de lire la collection fabricant",detail:e.message})}
});
app.get("/api/shower-configurator-model",async(req,res)=>{
  const manufacturer=String(req.query.manufacturer||"").trim(),url=String(req.query.url||"").trim();if(!/^(TDA|Vismaravetro)$/i.test(manufacturer)||!v53Allowed(url,manufacturer))return res.status(400).json({error:"Modèle paroi invalide"});
  const key=`model|${manufacturer}|${url}`,hit=V1153_CONFIG_CACHE.get(key);if(hit&&Date.now()-hit.at<6*60*60*1000)return res.json(hit.data);
  try{
    const page=await v53Get(url),html=String(page.data||""),$=cheerio.load(html),txt=v53Norm($.root().text()),images=v53Images($,url,manufacturer),docs=v53Docs($,url,manufacturer);
    const h1=v53Norm($("h1").first().text()),h2=v53Norm($("h2").first().text()),title=[h2,h1].filter(Boolean).join(" · ")||v53Norm($("title").text());
    let minWidth=null,maxWidth=null,minHeight=null,maxHeight=null,standardHeight=null,installations=[],profiles=[],glasses=[],extras=[],characteristics=[];
    if(/^Vismaravetro$/i.test(manufacturer)){
      let m=txt.match(/L\s*:\s*Min\s*([0-9.,]+)\s*-\s*Max\s*([0-9.,]+)\s*cm/i);if(m){minWidth=Number(m[1].replace(",","."));maxWidth=Number(m[2].replace(",","."))}
      m=txt.match(/H\s*:\s*Min\s*([0-9.,]+)\s*-\s*Max\s*([0-9.,]+)\s*cm/i);if(m){minHeight=Number(m[1].replace(",","."));maxHeight=Number(m[2].replace(",","."))}
      m=txt.match(/H\s*standard\s*:\s*([0-9.,]+)\s*cm/i);if(m)standardHeight=Number(m[1].replace(",","."));
      const profileCandidates=["09 Matt Black","21 Bright Silver","23 Bright Gold","31 Satin Silver","32 Satin Bronze","33 Satin Gold","38 Moka","39 Metal Gun","84 Bond Copper","White","Grey","Black","Dove grey","Mocha"];
      profiles=profileCandidates.filter(x=>txt.toLowerCase().includes(x.replace(/^\d+\s*/,"").toLowerCase()));
      const glassCandidates=["Timeless 05","Clear 04","Reflecting 06","Clear grey 07","Satin 08","Extra-light 12","Bronze 03","Kathedral","Nuvola","Personal Glass"];
      glasses=glassCandidates.filter(x=>txt.toLowerCase().includes(x.replace(/\s\d+$/,"").toLowerCase()));
      extras=[...new Set([...(txt.match(/TPA Treatment[^.]{0,100}/ig)||[]),...(txt.match(/black rubber seals[^.]{0,100}/ig)||[]),...(txt.match(/Custom Made[^.]{0,80}/ig)||[])].map(v53Norm))].slice(0,12);
      characteristics=v53SectionList($,["CHARACTERISTICS","CARACTÉRISTIQUES","CARATTERISTICHE"]);
      const low=txt.toLowerCase();if(low.includes("recess"))installations.push("Niche");if(low.includes("corner"))installations.push("Angle");if(low.includes("wall"))installations.push("Mur");if(low.includes("small wall"))installations.push("Muret");
    }else{
      let m=txt.match(/(?:Height|Hauteur|Altezza)\s*:\s*([0-9.,]+)\s*cm/i);if(m){standardHeight=Number(m[1].replace(",","."));minHeight=standardHeight;maxHeight=standardHeight}
      const installCandidates=["NICHE","RECESS","ANGLE","CORNER","3 SIDES","3 CÔTÉS","SIDE","CENTRAL","CENTRE","WALK-IN"];
      installations=[...new Set(installCandidates.filter(x=>txt.toUpperCase().includes(x)).map(x=>x.replace("RECESS","NICHE").replace("CORNER","ANGLE").replace("3 SIDES","3 CÔTÉS").replace("SIDE","LATÉRAL").replace("CENTRAL","CENTRAL")))];
      const profileCandidates=["RAL9010","TCROM®","TCROM","TINOX®","TINOX","BIANCO","BLANC","NERO","NOIR","NCS S 9000-N","ORIGIN","INOX"];
      profiles=[...new Set(profileCandidates.filter(x=>txt.toUpperCase().includes(x.toUpperCase())))];
      const glassCandidates=["CLEAR","TRANSPARENT","SATINATO","SATINÉ","ACRYLIC SATIN","ACRYLIQUE SATIN","CINCILLA'","FLACK","FROZEN","BRONZE","GREY","GRIS"];
      glasses=[...new Set(glassCandidates.filter(x=>txt.toUpperCase().includes(x.toUpperCase())))];
      extras=v53SectionList($,["EXTRA AVAILABLE","EXTRA DISPONIBLES","EXTRA DISPONIBILI"]);
      characteristics=v53SectionList($,["CHARACTERISTICS","CARACTÉRISTIQUES","CARATTERISTICHE"]);
    }
    if(!profiles.length)profiles=["Standard fabricant"];
    if(!glasses.length)glasses=["Verre standard fabricant"];
    if(!installations.length)installations=["Configuration selon fiche fabricant"];
    const technical=docs.pdf.find(x=>/sheet|fiche|scheda|form|tech/i.test(x.label+x.url))||docs.pdf[0]||null;
    const installDoc=docs.pdf.find(x=>/install|montage|assembly/i.test(x.label+x.url))||null;
    const data={manufacturer,url,title,images,installations,profiles,glasses,extras,characteristics,minWidth,maxWidth,minHeight,maxHeight,standardHeight,technicalSheetUrl:technical?.url||"",technicalSheetLabel:technical?.label||"Fiche technique",installationGuideUrl:installDoc?.url||"",installationGuideLabel:installDoc?.label||"Notice installation",otherFiles:docs.other};
    V1153_CONFIG_CACHE.set(key,{at:Date.now(),data});res.set("Cache-Control","no-store").json(data)
  }catch(e){res.status(502).json({error:"Impossible de lire le modèle fabricant",detail:e.message})}
});
app.get("/api/sira-category",async(req,res)=>{
  const url=String(req.query.url||"").trim();if(!v53Allowed(url,"Sira Concrete"))return res.status(400).json({error:"Catégorie Sira invalide"});const key=`sira-cat|${url}`,hit=V1153_CONFIG_CACHE.get(key);if(hit&&Date.now()-hit.at<6*60*60*1000)return res.json(hit.data);
  try{const page=await v53Get(url),html=String(page.data||""),$=cheerio.load(html),products=v53SiraProducts($,url),images=v53Images($,url,"Sira Concrete"),data={url,title:v53Norm($("h1,h2").first().text()),products,images};V1153_CONFIG_CACHE.set(key,{at:Date.now(),data});res.set("Cache-Control","no-store").json(data)}catch(e){res.status(502).json({error:"Impossible de lire la catégorie Sira",detail:e.message})}
});
app.get("*",(req,res)=>res.type("html").send(app.locals.versionedIndexHtml()));
app.locals.initPersistentStore=initPersistentStore;
return app;
}
async function startServer(options){
  const app=createApp(options),port=process.env.PORT||10000;
  try{
    await app.locals.initPersistentStore();
    return app.listen(port,"0.0.0.0",()=>console.log(`Hydropolis V${require('./package.json').version} on ${port}`));
  }catch(e){
    console.error("[Hydropolis] Démarrage impossible :",e);
    throw e;
  }
}
module.exports={createApp,startServer};
if(require.main===module)startServer().catch(()=>{process.exitCode=1;});
