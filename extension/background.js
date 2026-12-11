'use strict';
if (!globalThis.QFCore) importScripts('core.js');
// Optional folder support must never prevent the core worker from starting.
try{if(typeof importScripts==='function'){if(!globalThis.QFFolderIndex)importScripts('folder-index.js');if(!globalThis.QFFolder)importScripts('folder.js');}}catch(e){console.warn('QuickFiles folder support unavailable',e);}
const api=globalThis.browser || chrome, C=QFCore;
const MAX_CACHE=16*1024*1024, MAX_TOTAL=64*1024*1024, MAX_FILE=32*1024*1024;
let dbPromise, wasmPromise, offscreenPromise, writes=Promise.resolve();
function db() {
  if (!dbPromise) dbPromise=new Promise((resolve,reject)=>{
    const r=indexedDB.open('zen-quickfiles',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('files',{keyPath:'id'});
    r.onsuccess=()=>resolve(r.result); r.onerror=()=>reject(r.error);
  }).catch(e=>{dbPromise=null;throw e;});
  return dbPromise;
}
async function query(mode,fn) {
  const d=await db();
  return new Promise((resolve,reject)=>{
    const t=d.transaction('files',mode); let result;
    try { const r=fn(t.objectStore('files')); if(r) r.onsuccess=()=>{result=r.result;}; }
    catch(e){t.abort();reject(e);return;}
    t.oncomplete=()=>resolve(result); t.onerror=()=>reject(t.error); t.onabort=()=>reject(t.error||Error('Storage transaction aborted'));
  });
}
const serial=fn=>{const p=writes.then(fn);writes=p.catch(()=>{});return p;};
const meta=({data,...rest})=>rest;
async function classify(b) {
  try {
    wasmPromise ||= fetch(api.runtime.getURL('core.wasm')).then(r=>{if(!r.ok)throw Error('WASM unavailable');return r.arrayBuffer();}).then(b=>WebAssembly.instantiate(b)).then(x=>x.instance.exports);
    return (await wasmPromise).classify(...C.header(b));
  } catch { return 0; }
}
async function cache(m) {
  if(typeof m.data!=='string'||m.data.length>Math.ceil(MAX_CACHE/3)*4) throw Error('Cache limit: 16 MB per file.');
  const b=C.bytes(m.data);
  if(!b.length||b.length>MAX_CACHE) throw Error('Cache limit: 16 MB per file.');
  const kind=await classify(b);
  const type=String(m.type||'').slice(0,128);
  const types=['','image/png','image/jpeg','image/gif','image/webp','application/pdf','application/zip'];
  // Preserve the declared type for document formats such as DOCX that are ZIP containers.
  const resolved=kind>=1&&kind<=4?types[kind]:type||C.mime(m.name);
  const filename=C.name(m.name).slice(0,255);
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
  const id=hash+':'+(m.clipboard===true?'clipboard':filename);
  const thumb=kind>=1&&kind<=4&&typeof m.thumb==='string'&&m.thumb.length<65000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(m.thumb)?m.thumb:null;
  const entry={id,name:filename,type:resolved,size:b.length,time:Date.now(),thumb,data:m.data};
  return serial(async()=>{
    const all=(await query('readonly',s=>s.getAll())).filter(x=>x.id!==id).map(meta).sort((a,b)=>b.time-a.time);
    let sum=entry.size,count=1; const remove=[];
    for(const x of all){if(count>=12||sum+x.size>MAX_TOTAL)remove.push(x.id);else{sum+=x.size;count++;}}
    await query('readwrite',s=>{for(const k of remove)s.delete(k);s.put(entry);});
    return meta(entry);
  });
}
async function downloads(privateMode=false) {
  const items=await api.downloads.search({state:'complete',limit:200,orderBy:['-startTime']});
  return Promise.all(items.filter(x=>x.exists!==false&&(x.incognito===true)===privateMode).slice(0,35).map(async x=>{
    let icon=null;
    try {const v=await api.downloads.getFileIcon(x.id,{size:32});if(typeof v==='string'&&/^data:image\/(png|jpeg|webp);base64,/.test(v))icon=v;}catch{}
    return {id:x.id,name:C.name(x.filename),type:x.mime||C.mime(x.filename),size:Math.max(0,x.fileSize||x.totalBytes||0),time:Date.parse(x.endTime||x.startTime)||0,thumb:icon};
  }));
}
async function offscreen(op,args={}) {
  if(!api.offscreen?.createDocument)throw Error('Browser does not provide an offscreen extension document.');
  if(!offscreenPromise)offscreenPromise=(async()=>{
    const contexts=await api.runtime.getContexts({contextTypes:['OFFSCREEN_DOCUMENT'],documentUrls:[api.runtime.getURL('offscreen.html')]});
    if(!contexts.length)await api.offscreen.createDocument({url:'offscreen.html',reasons:['CLIPBOARD','BLOBS'],justification:'Read clipboard files when the user opens the picker and read user-selected local downloads.'});
  })().finally(()=>{offscreenPromise=null;});
  await offscreenPromise;
  const r=await api.runtime.sendMessage({destination:'qf-offscreen',op,...args});
  if(!r?.ok)throw Error(r?.error||'Extension document unavailable.');
  return r.value;
}
async function clipboard(){
  if(typeof document!=='undefined'&&globalThis.QFClipboard)return QFClipboard.encode(await QFClipboard.readPrivileged());
  return offscreen('clipboard');
}
async function findDownload(id,privateMode=false) {
  if(!Number.isInteger(id))throw Error('Invalid download');
  const [d]=await api.downloads.search({id});
  if(!d||d.state!=='complete'||(d.incognito===true)!==privateMode)throw Error('Download record is no longer available. Use Browse files.');
  return d;
}
async function readDownload(id,privateMode=false) {
  const d=await findDownload(id,privateMode);
  if(d.fileSize>MAX_FILE)throw Error('Large file — use Browse files.');
  const allowed=await api.permissions.contains({origins:['file:///*']}).catch(()=>false);
  if(!allowed)throw Error('Local file access is not enabled. Enable access or use Browse files.');
  const url=C.fileURL(d.filename), info={name:C.name(d.filename),type:d.mime||C.mime(d.filename)};
  let r;
  try{r=await fetch(url);if(!r.ok||!r.body)throw Error('Local fetch unavailable');}
  catch{
    // Chromium service workers cannot always fetch file:// URLs. Try the extension
    // document after the same permission and download-history checks.
    try{const value=await authorizedLocal('read-local',{url});return {...info,data:value.data};}
    catch{throw Error('Download file is missing or browser denied access. Enable file URL access, or use Browse files / Add to history.');}
  }
  const reader=r.body.getReader(), chunks=[];let total=0;
  try {while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>MAX_FILE){await reader.cancel();throw Error('Large file — use Browse files.');}chunks.push(value);}}
  finally{reader.releaseLock();}
  const b=new Uint8Array(total);let off=0;for(const c of chunks){b.set(c,off);off+=c.length;}
  return {name:C.name(d.filename),type:d.mime||C.mime(d.filename),data:C.base64(b)};
}
// Only the configured directory path is supplied by the folder module.
async function authorizedLocal(op,args){
  if(!globalThis.QFFolderIndex||!await QFFolderIndex.allowed())throw Error('File URL access is not enabled in extension settings.');
  return offscreen(op,args);
}
const folderServices={
  localIndex:url=>authorizedLocal('folder-index',{url}),
  localRead:(url,maxBytes=MAX_FILE)=>authorizedLocal('read-local',{url,maxBytes})
};
api.runtime.onInstalled.addListener(()=>{if(!api.extension?.inIncognitoContext)globalThis.QFFolder?.cleanup().catch(()=>{});});
async function handle(m,privateMode=false) {
  // Private clipboard files and preferences live only inside the current picker.
  // Never send private history operations to the persistent database.
  if(privateMode){
    if(m?.op==='list')return {files:[],downloads:await downloads(true).catch(()=>[]),auto:false};
    if(['cache','cached','clear','auto','folder-config'].includes(m?.op))throw Error('This operation is unavailable in private browsing. Use the private picker or a regular window.');
  }
  switch(m?.op){
    case 'clipboard': return clipboard();
    case 'folder-list': return globalThis.QFFolder?QFFolder.list(folderServices):{status:'error',error:'Folder support unavailable. Clipboard and downloads still work.',files:[]};
    case 'folder-file': if(!globalThis.QFFolder)throw Error('Folder support unavailable.');return QFFolder.read(m.id,folderServices);
    case 'folder-preview': if(!globalThis.QFFolder)return null;return QFFolder.preview(m.id,folderServices);
    case 'folder-config': await api.tabs.create({url:api.runtime.getURL('folder.html')});return true;
    case 'list': {const [files,ds,settings]=await Promise.all([query('readonly',s=>s.getAll()),downloads().catch(()=>[]),api.storage.local.get('auto')]);return {files:files.sort((a,b)=>b.time-a.time).map(meta),downloads:ds,auto:settings.auto!==false};}
    case 'cache': return cache(m);
    case 'cached': {if(typeof m.id!=='string')throw Error('Invalid item');const x=await query('readonly',s=>s.get(m.id));if(!x)throw Error('File was removed from history.');return x;}
    case 'clear': return serial(()=>query('readwrite',s=>s.clear()));
    case 'auto': await api.storage.local.set({auto:m.value===true});return true;
    case 'download': return readDownload(m.id,privateMode);
    case 'show': await findDownload(m.id,privateMode);await api.downloads.show(m.id);return true;
    default: throw Error('Unknown request');
  }
}
api.runtime.onMessage.addListener((m,sender,reply)=>{
  if(m?.destination==='qf-offscreen'||sender.id!==api.runtime.id)return false;
  // Browser-provided tab context is authoritative; a toolbar popup has no sender.tab.
  const privateMode=api.extension?.inIncognitoContext===true||sender.tab?.incognito===true||
    (!sender.tab&&sender.url===api.runtime.getURL('popup.html')&&m?.privateMode===true);
  handle(m,privateMode).then(value=>reply({ok:true,value}),e=>reply({ok:false,error:e?.message||'Operation failed'}));
  return true;
});
