'use strict';
if (!globalThis.QFCore) importScripts('core.js');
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
async function downloads() {
  const items=await api.downloads.search({state:'complete',limit:35,orderBy:['-startTime']});
  return Promise.all(items.filter(x=>x.exists!==false).map(async x=>{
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
async function readDownload(id) {
  if(!Number.isInteger(id))throw Error('Invalid download');
  const [d]=await api.downloads.search({id});
  if(!d||d.state!=='complete')throw Error('Download record is no longer available. Use Browse files.');
  if(d.fileSize>MAX_FILE)throw Error('Large file — use Browse files.');
  const allowed=await api.permissions.contains({origins:['file:///*']}).catch(()=>false);
  if(!allowed)throw Error('Local file access is not enabled. Enable access or use Browse files.');
  const url=C.fileURL(d.filename), info={name:C.name(d.filename),type:d.mime||C.mime(d.filename)};
  let r;
  try{r=await fetch(url);if(!r.ok||!r.body)throw Error('Local fetch unavailable');}
  catch{
    // Chromium service workers cannot always fetch file:// URLs. Try the extension
    // document after the same permission and download-history checks.
    try{const value=await offscreen('read-local',{url});return {...info,data:value.data};}
    catch{throw Error('Download file is missing or browser denied access. Enable file URL access, or use Browse files / Add to history.');}
  }
  const reader=r.body.getReader(), chunks=[];let total=0;
  try {while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>MAX_FILE){await reader.cancel();throw Error('Large file — use Browse files.');}chunks.push(value);}}
  finally{reader.releaseLock();}
  const b=new Uint8Array(total);let off=0;for(const c of chunks){b.set(c,off);off+=c.length;}
  return {name:C.name(d.filename),type:d.mime||C.mime(d.filename),data:C.base64(b)};
}
const sessionKey=(tab,frame)=>'qf-session:'+tab+':'+frame;
const pickerURL=api.runtime.getURL('picker.html');
function fromPicker(sender){return typeof sender.url==='string'&&sender.url.split('#')[0]===pickerURL;}
function isToken(t){return typeof t==='string'&&/^[0-9a-f]{48}$/.test(t);}
async function sessionRequest(m,sender){
  if(!isToken(m.token)||!Number.isInteger(sender.tab?.id)||!Number.isInteger(sender.frameId))throw Error('Invalid picker session.');
  const tab=sender.tab.id, frame=sender.frameId;
  if(m.op==='session-open'||m.op==='session-end'){
    if(fromPicker(sender)||!/^https?:/.test(sender.url||''))throw Error('Invalid website session.');
    const key=sessionKey(tab,frame);
    if(m.op==='session-open'){
      const record={token:m.token,tab,frame,accept:String(m.accept||'').slice(0,4096),multiple:m.multiple===true,created:Date.now()};
      await api.storage.session.set({[key]:record});
      return true;
    }
    const old=(await api.storage.session.get(key))[key];
    if(old?.token===m.token)await api.storage.session.remove(key);
    return true;
  }
  if(!fromPicker(sender))throw Error('Only the extension picker can confirm files.');
  const sessions=await api.storage.session.get(null);
  const record=Object.values(sessions).find(r=>r&&r.token===m.token&&r.tab===tab&&Date.now()-r.created<2*60*60*1000);
  if(!record||record.frame===frame)throw Error('Picker session expired. Reopen the website upload dialog.');
  const key=sessionKey(record.tab,record.frame);
  if(record.pickerFrame!==undefined&&record.pickerFrame!==frame)throw Error('Picker frame does not match.');
  if(m.op==='session-info'){
    await api.storage.session.set({[key]:{...record,pickerFrame:frame}});
    return {accept:record.accept,multiple:record.multiple};
  }
  if(record.pickerFrame!==frame)throw Error('Picker was not initialized.');
  const action=m.op==='session-ready'?'ready':m.op==='session-close'?'close':m.op==='session-browse'?'browse':m.op==='session-attach'?'attach':null;
  if(!action)throw Error('Unknown picker action.');
  const r=await api.tabs.sendMessage(record.tab,{destination:'qf-content',token:record.token,action,items:action==='attach'?m.items:undefined},{frameId:record.frame});
  if(!r?.ok)throw Error(r?.error||'Website upload field is unavailable.');
  return true;
}
api.tabs.onRemoved.addListener(tab=>{
  api.storage.session.get(null).then(records=>api.storage.session.remove(Object.keys(records).filter(k=>k.startsWith('qf-session:'+tab+':')))).catch(()=>{});
});
async function handle(m,sender) {
  if(typeof m?.op==='string'&&m.op.startsWith('session-'))return sessionRequest(m,sender);
  // The web-accessible picker cannot access local data until it has been bound
  // to a session opened by a real website file-input interaction.
  if(fromPicker(sender)){
    if(!isToken(m.session))throw Error('No authorized picker session.');
    const sessions=await api.storage.session.get(null);
    const valid=Object.values(sessions).some(r=>r&&r.token===m.session&&r.tab===sender.tab?.id&&r.pickerFrame===sender.frameId&&Date.now()-r.created<2*60*60*1000);
    if(!valid)throw Error('Picker session expired.');
  }
  switch(m?.op){
    case 'clipboard': return clipboard();
    case 'list': {const [files,ds,settings]=await Promise.all([query('readonly',s=>s.getAll()),downloads().catch(()=>[]),api.storage.local.get('auto')]);return {files:files.sort((a,b)=>b.time-a.time).map(meta),downloads:ds,auto:settings.auto!==false};}
    case 'cache': return cache(m);
    case 'cached': {if(typeof m.id!=='string')throw Error('Invalid item');const x=await query('readonly',s=>s.get(m.id));if(!x)throw Error('File was removed from history.');return x;}
    case 'clear': return serial(()=>query('readwrite',s=>s.clear()));
    case 'auto': await api.storage.local.set({auto:m.value===true});return true;
    case 'download': return readDownload(m.id);
    case 'show': if(!Number.isInteger(m.id))throw Error('Invalid download');await api.downloads.show(m.id);return true;
    default: throw Error('Unknown request');
  }
}
api.runtime.onMessage.addListener((m,sender,reply)=>{
  if(m?.destination==='qf-offscreen'||sender.id!==api.runtime.id||sender.tab?.incognito)return false;
  handle(m,sender).then(value=>reply({ok:true,value}),e=>reply({ok:false,error:e?.message||'Operation failed'}));
  return true;
});
