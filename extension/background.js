'use strict';
if (!globalThis.QFCore) importScripts('core.js');
// Optional folder support must never prevent the core worker from starting.
try{if(typeof importScripts==='function'){if(!globalThis.QFFolderIndex)importScripts('folder-index.js');if(!globalThis.QFFolder)importScripts('folder.js');}}catch(e){console.warn('QuickFiles folder support unavailable',e);}
const api=globalThis.browser || chrome, C=QFCore;
const MAX_CACHE=16*1024*1024, MAX_TOTAL=64*1024*1024, MAX_FILE=32*1024*1024, MAX_FAVORITES=12;
let dbPromise, wasmPromise, offscreenPromise, writes=Promise.resolve();
function db() {
  if (!dbPromise) dbPromise=new Promise((resolve,reject)=>{
    const r=indexedDB.open('zen-quickfiles',2);
    r.onupgradeneeded=event=>{
      const d=r.result, tx=r.transaction;
      const files=event.oldVersion===0?d.createObjectStore('files',{keyPath:'id'}):tx.objectStore('files');
      const payloads=d.createObjectStore('payloads',{keyPath:'id'});
      if(event.oldVersion===1){
        // One atomic transaction: preserve IDs, metadata and exact file bytes.
        // On an unexpected error the whole upgrade rolls back to v1.
        const scan=files.openCursor();
        scan.onsuccess=()=>{
          const cursor=scan.result;
          if(!cursor)return;
          try{
            const {data,...metadata}=cursor.value;
            const bytes=C.bytes(data);
            if(bytes.length!==metadata.size)throw Error('Invalid legacy file size');
            payloads.put({id:metadata.id,bytes});
            cursor.update(metadata);
            cursor.continue();
          }catch{tx.abort();}
        };
      }
    };
    r.onsuccess=()=>{
      const d=r.result;
      d.onversionchange=()=>{d.close();dbPromise=null;};
      resolve(d);
    };
    r.onerror=()=>reject(r.error);
  }).catch(e=>{dbPromise=null;throw e;});
  return dbPromise;
}
async function query(mode,fn,stores=['files']) {
  const d=await db();
  return new Promise((resolve,reject)=>{
    const t=d.transaction(stores,mode); let result;
    try { const r=fn(t.objectStore('files'),t); if(r) r.onsuccess=()=>{result=r.result;}; }
    catch(e){t.abort();reject(e);return;}
    t.oncomplete=()=>resolve(result); t.onerror=()=>reject(t.error); t.onabort=()=>reject(t.error||Error('Storage transaction aborted'));
  });
}
async function cached(id){
  if(typeof id!=='string')throw Error('Invalid item');
  const d=await db();
  const [entry,payload]=await new Promise((resolve,reject)=>{
    const t=d.transaction(['files','payloads'],'readonly');
    const a=t.objectStore('files').get(id),b=t.objectStore('payloads').get(id);
    t.oncomplete=()=>resolve([a.result,b.result]);
    t.onabort=t.onerror=()=>reject(t.error||Error('Storage read failed'));
  });
  if(!entry||!payload)throw Error('File was removed from history.');
  return {...entry,data:C.base64(payload.bytes)};
}
const serial=fn=>{const p=writes.then(fn);writes=p.catch(()=>{});return p;};
async function classify(b) {
  try {
    wasmPromise ||= fetch(api.runtime.getURL('core.wasm')).then(r=>{if(!r.ok)throw Error('WASM unavailable');return r.arrayBuffer();}).then(b=>WebAssembly.instantiate(b)).then(x=>x.instance.exports);
    return (await wasmPromise).classify(...C.header(b));
  } catch { wasmPromise=null;return 0; }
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
  const entry={id,name:filename,type:resolved,size:b.length,time:Date.now(),thumb};
  return serial(async()=>{
    // Metadata-only enumeration and atomic metadata/payload eviction.
    const all=await query('readonly',s=>s.getAll());
    const previous=all.find(x=>x.id===id);
    // Reopening the picker with an unchanged clipboard must not replace the
    // existing tile under the user's pointer or rewrite identical bytes.
    if(previous&&m.clipboard===true&&m.automatic===true)return previous;
    entry.favorite=previous?.favorite===true;
    if(previous?.renamed){entry.name=previous.name;entry.renamed=true;}
    if(previous?.group)entry.group=previous.group;
    let sum=entry.favorite?0:entry.size,count=entry.favorite?0:1;const remove=[];
    for(const x of all.filter(x=>x.id!==id&&!x.favorite).sort((a,b)=>b.time-a.time)){
      if(count>=12||sum+x.size>MAX_TOTAL)remove.push(x.id);else{sum+=x.size;count++;}
    }
    await query('readwrite',(s,t)=>{
      const payloads=t.objectStore('payloads');
      for(const k of remove){s.delete(k);payloads.delete(k);}
      s.put(entry);payloads.put({id,bytes:b});
    },['files','payloads']);
    return entry;
  });
}
// Favorite files have a separate bounded budget; unpinning applies normal eviction.
async function manageHistory(id,action,name){
  if(typeof id!=='string'||id.length>512||!['pin','unpin','delete','rename','group'].includes(action))throw Error('Invalid history action');
  const renamed=action==='rename'?C.validRename(name):null;
  const group=action==='group'?C.validGroup(name):null;
  if(action==='group'&&group===null)throw Error('Collection names must be 48 characters or fewer.');
  if(action==='rename'&&!renamed)throw Error('Enter a valid filename.');
  return serial(async()=>{
    const all=await query('readonly',s=>s.getAll()),entry=all.find(x=>x.id===id);
    if(!entry)throw Error('File is no longer in history.');
    const remove=[];
    if(action==='delete')remove.push(id);
    else if(action==='rename'){entry.name=renamed;entry.renamed=true;}
    else if(action==='group'){if(!entry.favorite)throw Error('Pin a file before adding it to a collection.');entry.group=group;}
    else if(action==='pin'){
      const pinned=all.filter(x=>x.favorite&&x.id!==id);
      if(pinned.length>=MAX_FAVORITES||pinned.reduce((sum,x)=>sum+x.size,entry.size)>MAX_TOTAL)throw Error('Favorites limit: 12 files or 64 MB.');
      entry.favorite=true;
    }else{
      entry.favorite=false;delete entry.group;
      let count=0,total=0;
      for(const x of all.filter(x=>!x.favorite).sort((a,b)=>b.time-a.time)){
        if(count>=12||total+x.size>MAX_TOTAL)remove.push(x.id);else{count++;total+=x.size;}
      }
    }
    await query('readwrite',(s,t)=>{
      for(const key of remove){s.delete(key);t.objectStore('payloads').delete(key);}
      if(!remove.includes(id))s.put(entry);
    },['files','payloads']);
    if(action==='delete')await forgetRecent('cached',id);
    return true;
  });
}
// Bulk actions are atomic and never silently evict unrelated files.
async function bulkHistory(ids,action,name){
  if(!Array.isArray(ids)||!ids.length||ids.length>24||ids.some(id=>typeof id!=='string'||id.length>512)||!['pin','unpin','delete','group'].includes(action))throw Error('Invalid bulk history action.');
  const group=action==='group'?C.validGroup(name):null;
  if(action==='group'&&group===null)throw Error('Collection names must be 48 characters or fewer.');
  const keys=new Set(ids);
  return serial(async()=>{
    const all=await query('readonly',s=>s.getAll()),selected=all.filter(x=>keys.has(x.id));
    if(selected.length!==keys.size)throw Error('Some selected files are no longer in history.');
    if(action==='group'){
      if(selected.some(item=>!item.favorite))throw Error('Pin all selected files before assigning a collection.');
      for(const item of selected)item.group=group;
    }else if(action!=='delete'){
      for(const item of selected){item.favorite=action==='pin';if(!item.favorite)delete item.group;}
      for(const favorite of [true,false]){
        const group=all.filter(x=>!!x.favorite===favorite);
        if(group.length>12||group.reduce((n,x)=>n+x.size,0)>MAX_TOTAL)throw Error('Storage limit reached. Select fewer files or free space first.');
      }
    }
    await query('readwrite',(s,t)=>{
      for(const item of selected){
        if(action==='delete'){s.delete(item.id);t.objectStore('payloads').delete(item.id);}
        else s.put(item);
      }
    },['files','payloads']);
    if(action==='delete'){
      const recent=await recentReferences();
      await api.storage.local.set({qfRecent:recent.filter(x=>x.source!=='cached'||!keys.has(x.id))}).catch(()=>{});
    }
    return selected.length;
  });
}
async function recentReferences(){
  const {qfRecent}=await api.storage.local.get('qfRecent');
  return Array.isArray(qfRecent)?qfRecent.filter(x=>x&&['cached','folder-file','download'].includes(x.source)).slice(0,30):[];
}
async function forgetRecent(source,id){
  const recent=await recentReferences();
  await api.storage.local.set({qfRecent:recent.filter(x=>x.source!==source||x.id!==id)});
}
async function remember(items){
  if(!Array.isArray(items)||items.length>50)throw Error('Invalid recent files');
  const valid=items.filter(x=>x&&(['cached','folder-file'].includes(x.source)&&typeof x.id==='string'&&x.id.length<=16384||x.source==='download'&&Number.isInteger(x.id)));
  return serial(async()=>{
    const next=await recentReferences();
    for(const x of valid){
      const i=next.findIndex(y=>y.source===x.source&&y.id===x.id);
      const count=i>=0?Math.min(1000,(next[i].count||1)+1):1;
      if(i>=0)next.splice(i,1);
      next.unshift({source:x.source,id:x.id,time:Date.now(),count});
    }
    await api.storage.local.set({qfRecent:next.slice(0,30)});
    return true;
  });
}
// Bounded, per-mode in-memory cache. Never persist private download icons.
const iconCache=new Map(), ICON_TTL=60000;
async function downloadIcon(x,privateMode){
  const key=String(privateMode)+':'+x.id+':'+x.name+':'+x.time;
  const hit=iconCache.get(key);
  if(hit&&Date.now()-hit.time<ICON_TTL){iconCache.delete(key);iconCache.set(key,hit);return hit.promise;}
  const promise=(async()=>{
    try{
      const v=await api.downloads.getFileIcon(x.id,{size:32});
      return typeof v==='string'&&v.length<=65000&&/^data:image\/(png|jpeg|webp);base64,/.test(v)?v:null;
    }catch{return null;}
  })();
  iconCache.delete(key);iconCache.set(key,{time:Date.now(),promise});
  while(iconCache.size>128)iconCache.delete(iconCache.keys().next().value);
  return promise;
}
async function downloads(privateMode=false) {
  const items=await api.downloads.search({state:'complete',limit:0,orderBy:['-startTime']});
  return items.filter(x=>x.exists!==false&&(x.incognito===true)===privateMode).map(x=>({
    id:x.id,name:C.name(x.filename),type:x.mime||C.mime(x.filename),size:Math.max(0,x.fileSize||x.totalBytes||0),time:Date.parse(x.endTime||x.startTime)||0,thumb:null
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
  if(d.exists===false)throw Error('Download file is missing. Refresh downloads or use Browse files.');
  if(d.fileSize>MAX_FILE)throw Error('Large file — use Browse files.');
  // Download metadata can outlive a replaced file. Do not attach changed bytes
  // when the browser knows the original file size.
  const checkSize=size=>{if(Number.isSafeInteger(d.fileSize)&&d.fileSize>=0&&d.fileSize!==size)throw Error('Download file size changed. Use Browse files to select the current file.');};
  const allowed=await api.permissions.contains({origins:['file:///*']}).catch(()=>false);
  if(!allowed)throw Error('Local file access is not enabled. Enable access or use Browse files.');
  const url=C.fileURL(d.filename), info={name:C.name(d.filename),type:d.mime||C.mime(d.filename)};
  let r;
  try{r=await fetch(url);if(!r.ok||!r.body)throw Error('Local fetch unavailable');}
  catch{
    // Chromium service workers cannot always fetch file:// URLs. Try the extension
    // document after the same permission and download-history checks.
    let value;
    try{value=await authorizedLocal('read-local',{url});}
    catch{throw Error('Download file is missing or browser denied access. Enable file URL access, or use Browse files / Add to history.');}
    const data=value.data;
    if(typeof data!=='string')throw Error('Download contents unavailable.');
    const size=Math.floor(data.length*3/4)-(data.endsWith('==')?2:data.endsWith('=')?1:0);
    if(size>MAX_FILE)throw Error('Large file — use Browse files.');
    checkSize(size);return {...info,data};
  }
  const reader=r.body.getReader(), chunks=[];let total=0;
  try {while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>MAX_FILE){await reader.cancel();throw Error('Large file — use Browse files.');}chunks.push(value);}}
  finally{reader.releaseLock();}
  checkSize(total);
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
let autoFolderPromise;
async function tryAutoDownloads(){
  if(!api.offscreen?.createDocument||!globalThis.QFFolderIndex||!globalThis.QFFolder)return;
  if(!autoFolderPromise)autoFolderPromise=(async()=>{
    if((await QFFolder.connections()).length||await QFFolder.autoDisabled()||!await QFFolderIndex.allowed())return;
    const records=await api.downloads.search({state:'complete',limit:200,orderBy:['-startTime']});
    const path=C.downloadsFolder(records);
    if(path)await QFFolder.connectPath(path,{localIndex:folderServices.localIndex,automatic:true});
  })().catch(()=>{}).finally(()=>{autoFolderPromise=null;});
  await autoFolderPromise;
}
// Only thumbnail lookups may reuse directory metadata briefly. Explicit
// refresh and attachment always revalidate against the actual directory.
const previewIndexes=new Map();
async function previewIndex(url,privateMode){
  if(!globalThis.QFFolderIndex||!await QFFolderIndex.allowed())throw Error('File URL access is not enabled in extension settings.');
  const key=String(privateMode)+':'+url,hit=previewIndexes.get(key);
  if(hit&&Date.now()-hit.time<2000)return hit.promise;
  const promise=folderServices.localIndex(url);
  const entry={time:Date.now(),promise};
  previewIndexes.delete(key);previewIndexes.set(key,entry);
  while(previewIndexes.size>4)previewIndexes.delete(previewIndexes.keys().next().value);
  try{return await promise;}catch(e){if(previewIndexes.get(key)===entry)previewIndexes.delete(key);throw e;}
}
api.runtime.onInstalled.addListener(()=>{if(!api.extension?.inIncognitoContext)globalThis.QFFolder?.cleanup().catch(()=>{});});
// Metadata snapshots are scoped to a picker, tab/frame and private mode.
// Full metadata is needed for global sort/search; only requested pages cross IPC.
const listings=new Map(), LIST_TTL=180000, MAX_LISTINGS=12, MAX_INDEX_ROWS=100000;
// Session-scoped indexes are never persisted. The row budget evicts older
// snapshots, not files from the current library.
// A worker restart must never accidentally reuse a former snapshot identity.
function listingKey(m,scope,source){
  if(typeof m.session!=='string'||!/^[a-f0-9]{32}$/.test(m.session))throw Error('Invalid picker session');
  return scope+':'+m.session+':'+source;
}
function dropListing(key){
  const entry=listings.get(key);if(!entry)return;
  entry.cancelled=true;clearTimeout(entry.timer);listings.delete(key);
}
function enforceIndexBudget(key){
  let rows=0;for(const item of listings.values())rows+=item.rows||0;
  for(const [other,item] of listings){if(rows<=MAX_INDEX_ROWS)break;if(other===key||!item.rows)continue;rows-=item.rows;dropListing(other);}
}
function touchListing(key,entry){
  clearTimeout(entry.timer);
  entry.timer=setTimeout(()=>{if(listings.get(key)===entry)dropListing(key);},LIST_TTL);
  listings.delete(key);listings.set(key,entry);
}
async function filePage(m,privateMode,scope,source){
  const key=listingKey(m,scope,source);
  if(!Number.isSafeInteger(m.offset)||m.offset<0)throw Error('Invalid file page');
  if(m.reset===true){
    dropListing(key);
    if(source==='folder-file')previewIndexes.clear();
    else iconCache.clear();
  }
  let entry=listings.get(key);
  const mode=source==='folder-file'&&m.global===true;
  if(entry&&entry.global!==mode){dropListing(key);entry=null;}
  if(m.offset>0&&(!entry||m.snapshot!==entry.id))return {restart:true};
  if(!entry){
    while(listings.size>=MAX_LISTINGS)dropListing(listings.keys().next().value);
    entry={id:crypto.randomUUID(),cancelled:false,connection:m.connection,global:mode,index:C.metadataIndex(),views:new Map(),rows:0};
    const current=entry;
    entry.promise=(async()=>{
      if(source==='download')return {files:await downloads(privateMode)};
      if(!globalThis.QFFolder)return {status:'error',error:'Folder support unavailable.',files:[]};
      if(!privateMode)await tryAutoDownloads();
      if(current.cancelled)throw Error('Folder scan cancelled.');
      const services={...folderServices,cancelled:()=>current.cancelled};
      if(m.global!==true)return QFFolder.list(services,m.connection);
      // Global search is explicit and scans each authorized connection in turn.
      const connections=await QFFolder.connections(),files=[],choices=[],verified=[];
      let limited=false;
      for(const record of connections){
        if(current.cancelled)throw Error('Folder scan cancelled.');
        choices.push({id:record.id,name:record.name||record.handle?.name||'Folder'});
        try{
          const result=await QFFolder.list(services,record.id);
          if(result.status==='connected'){for(const file of result.files)files.push(file);verified.push(record.id);limited||=result.limited;}
          else limited=true;
        }catch(e){if(current.cancelled)throw e;limited=true;}
      }
      return {status:verified.length?'connected':'disconnected',name:'All connected folders',global:true,choices,verified,files,limited};
    })();
    entry.promise.catch(()=>{if(listings.get(key)===current)dropListing(key);});
  }
  touchListing(key,entry);
  const result=await entry.promise;
  if(entry.cancelled)throw Error('File listing cancelled.');
  entry.rows=result.files.length;enforceIndexBudget(key);
  if(source==='folder-file'&&result.status==='connected'&&globalThis.QFFolder){
    for(const connection of result.global?result.verified:[result.connection]){
    if(!connection)continue;
    const record=await QFFolder.get(connection);
    if(!record){dropListing(key);throw Error('Folder connection changed. Refresh the folder.');}
    if(record.kind==='path'&&!await QFFolderIndex.allowed()){dropListing(key);throw Error('File URL access is not enabled.');}
    if(record.kind!=='path'&&await record.handle.queryPermission({mode:'read'})!=='granted'){dropListing(key);throw Error('Folder access needs permission.');}
    }
  }
  if(entry.cancelled)throw Error('File listing cancelled.');
  const query=typeof m.query==='string'?m.query.slice(0,1024):'',accept=typeof m.accept==='string'?m.accept.slice(0,4096):'';
  const category=typeof m.category==='string'&&(['all','image','document','media','other','screenshots','archive','video','audio','pdf'].includes(m.category)||m.category.startsWith('group:')&&m.category.length<=54)?m.category:'all';
  const sort=C.normalizePrefs({sort:m.sort}).sort;
  const recent=(m.recentOnly===true||sort==='smart')&&!privateMode?await recentReferences():null;
  const recentMap=m.recentOnly===true&&recent&&new Map(recent.filter(x=>x.source===source).map(x=>[x.id,x.time]));
  const folderPath=source==='folder-file'&&typeof m.folderPath==='string'?m.folderPath.slice(0,4096):'';
  const filterKey=JSON.stringify([query,accept,category,sort,recent,m.recentOnly===true,folderPath]);
  if(entry.filterKey!==filterKey){
    // Cache one sorted/filter-only view per listing; typing changes the search
    // subset without repeatedly sorting the full library. Keep a tiny LRU of
    // query results, bounded by total rows rather than an unbounded query cache.
    const viewKey=JSON.stringify([accept,category,sort,recent,m.recentOnly===true,folderPath]);
    if(entry.viewKey!==viewKey){
      const browse=source==='folder-file'&&!result.global?C.folderBrowse(result.files,folderPath):{files:result.files,children:[]};
      entry.children=browse.children;
      const eligible=browse.files.filter(x=>C.collectionMatch(x,category)&&(!accept||C.accept(x.name,x.type,accept))&&(!recentMap||recentMap.has(x.id)));
      entry.view=C.smartSort(eligible,sort,recent,source);
      if(recentMap)entry.view.sort((a,b)=>recentMap.get(b.id)-recentMap.get(a.id));
      entry.viewKey=viewKey;entry.views.clear();
    }
    let found=entry.views.get(query);
    if(!found){
      found=query.trim()?C.searchItems(entry.view,query,entry.index):entry.view;
      if(query.trim()&&found.length<=20000){
        entry.views.set(query,found);
        while(entry.views.size>3||[...entry.views.values()].reduce((n,x)=>n+x.length,0)>20000)entry.views.delete(entry.views.keys().next().value);
      }
    }else{entry.views.delete(query);entry.views.set(query,found);}
    entry.filterKey=filterKey;entry.matches=found;
  }
  const matches=entry.matches,total=matches.length,rows=matches.slice(m.offset,m.offset+C.normalizePrefs({pageSize:m.pageSize}).pageSize);
  const files=source==='download'&&m.lazyIcons!==true?await Promise.all(rows.map(async x=>({...x,thumb:m.previews===false?null:await downloadIcon(x,privateMode)}))):rows;
  if(entry.cancelled)throw Error('File listing cancelled.');
  touchListing(key,entry);
  const {files:all,...status}=result;
  return {...status,files,total,snapshot:entry.id,children:entry.children};
}
// Only the public release version is fetched, not user filenames or browsing data.
let updateInFlight;
async function checkUpdate(force=false){
  if(!await api.permissions.contains({origins:['https://api.github.com/*']}))return {status:'permission'};
  if(updateInFlight)return updateInFlight;
  const current=api.runtime.getManifest().version;
  const {qfUpdate}=await api.storage.local.get('qfUpdate');
  if(!force&&qfUpdate&&Date.now()-qfUpdate.checked<6*3600000)return {status:C.newerVersion(qfUpdate.version,current)?'available':'current',version:qfUpdate.version,checked:qfUpdate.checked};
  updateInFlight=(async()=>{
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
    try{
      const response=await fetch('https://api.github.com/repos/zenmeowt/Zen-QuickFiles/releases/latest',{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
      if(!response.ok)throw Error('GitHub update check unavailable.');
      const release=await response.json(),version=String(release.tag_name||'').replace(/^v/,'');
      if(!/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(version)||release.draft||release.prerelease)throw Error('Invalid release version.');
      const checked=Date.now();await api.storage.local.set({qfUpdate:{version,checked}});
      return {status:C.newerVersion(version,current)?'available':'current',version,checked};
    }finally{clearTimeout(timer);}
  })().finally(()=>{updateInFlight=null;});
  return updateInFlight;
}
async function handle(m,privateMode=false,scope='',sender=null) {
  // Private clipboard files and preferences live only inside the current picker.
  // Never send private history operations to the persistent database.
  if(privateMode){
    if(m?.op==='list')return {files:[],downloads:m.historyOnly===true?[]:await downloads(true).catch(()=>[]),auto:false};
    if(['cache','cached','clear','auto','folder-config','history-manage','history-bulk','remember','recent-clear','site-disable','sites-reset','update-check','open-releases'].includes(m?.op))throw Error('This operation is unavailable in private browsing. Use the private picker or a regular window.');
  }
  switch(m?.op){
    case 'download-page': return filePage(m,privateMode,scope,'download');
    case 'download-icon': {
      const d=await findDownload(m.id,privateMode);
      if(d.exists===false)return null;
      return downloadIcon({id:d.id,name:C.name(d.filename),time:Date.parse(d.endTime||d.startTime)||0},privateMode);
    }
    case 'folder-page': return filePage(m,privateMode,scope,'folder-file');
    case 'listing-close':
      for(const source of ['download','folder-file'])dropListing(listingKey(m,scope,source));
      return true;
    case 'clipboard': return clipboard();
    case 'folder-list':
      previewIndexes.clear();
      if(!globalThis.QFFolder)return {status:'error',error:'Folder support unavailable. Clipboard and downloads still work.',files:[]};
      if(!privateMode)await tryAutoDownloads();
      return QFFolder.list(folderServices,m.connection);
    case 'folder-file': if(!globalThis.QFFolder)throw Error('Folder support unavailable.');return QFFolder.read(m.id,folderServices);
    case 'folder-preview': if(!globalThis.QFFolder)return null;return QFFolder.preview(m.id,{...folderServices,localIndex:url=>previewIndex(url,privateMode)});
    case 'folder-config': previewIndexes.clear();await api.tabs.create({url:api.runtime.getURL('folder.html')});return true;
    case 'list': {
      const [history,ds,settings,recent]=await Promise.allSettled([
        query('readonly',s=>s.getAll()),m.historyOnly===true?Promise.resolve([]):downloads(),
        api.storage.local.get('auto'),recentReferences()
      ]);
      const files=history.status==='fulfilled'?history.value:[],errors=[];
      if(history.status==='rejected')errors.push('Clipboard history is unavailable. Reopen the picker to retry.');
      if(settings.status==='rejected')errors.push('Preferences unavailable; automatic capture paused.');
      if(recent.status==='rejected')errors.push('Recently used history is unavailable.');
      if(ds.status==='rejected')errors.push('Downloads unavailable.');
      return {files:files.sort((a,b)=>b.time-a.time),downloads:ds.status==='fulfilled'?ds.value:[],
        auto:settings.status==='fulfilled'&&settings.value.auto!==false&&history.status==='fulfilled',
        recent:recent.status==='fulfilled'?recent.value:[],warning:errors.join(' ')};
    }
    case 'cache': return cache(m);
    case 'cached': return cached(m.id);
    case 'history-manage': return manageHistory(m.id,m.action,m.name);
    case 'history-bulk': return bulkHistory(m.ids,m.action,m.name);
    case 'site-disable': {
      const origin=C.siteOrigin(sender?.url);
      if(!origin||!sender?.tab)throw Error('Website preference requires a website picker.');
      return serial(async()=>{
        const sites=C.disabledSites((await api.storage.local.get('qfDisabledSites')).qfDisabledSites);
        if(!sites.includes(origin)&&sites.length>=100)throw Error('Website preference limit reached.');
        await api.storage.local.set({qfDisabledSites:[...new Set([...sites,origin])]});return true;
      });
    }
    case 'sites-reset':
      if(sender?.url!==api.runtime.getURL('popup.html'))throw Error('Use toolbar Settings.');
      await serial(()=>api.storage.local.set({qfDisabledSites:[]}));return true;
    case 'update-check': return checkUpdate(m.force===true);
    case 'open-releases': await api.tabs.create({url:'https://github.com/zenmeowt/Zen-QuickFiles/releases'});return true;
    case 'remember': return remember(m.items);
    case 'recent-clear': return serial(()=>api.storage.local.set({qfRecent:[]}));
    case 'clear': return serial(async()=>{
      await query('readwrite',(s,t)=>{
        const req=s.openCursor();
        req.onsuccess=()=>{const c=req.result;if(!c)return;if(!c.value.favorite){t.objectStore('payloads').delete(c.key);c.delete();}c.continue();};
      },['files','payloads']);
      const recent=await recentReferences();
      await api.storage.local.set({qfRecent:recent.filter(x=>x.source!=='cached')});
    });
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
  const scope=JSON.stringify([privateMode,sender.tab?.id??null,sender.frameId??null,sender.documentId??sender.url??null]);
  handle(m,privateMode,scope,sender).then(value=>reply({ok:true,value}),e=>reply({ok:false,error:e?.message||'Operation failed'}));
  return true;
});
