/* User-authorized directory access. Loaded only in extension-origin contexts.
 * No arbitrary local paths, no write permission, and no background polling. */
(() => {
  'use strict';
  const C=QFCore, MAX_FILE=32*1024*1024, MAX_DEPTH=4;
  let dbPromise;
  function db(){
    if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
      const req=indexedDB.open('zen-quickfiles-folder',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('connection');
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    }).catch(e=>{dbPromise=null;throw e;});
    return dbPromise;
  }
  async function transaction(mode,fn){
    const d=await db();
    return new Promise((resolve,reject)=>{
      const tx=d.transaction('connection',mode);
      let value;
      try{const req=fn(tx.objectStore('connection'));if(req)req.onsuccess=()=>{value=req.result;};}
      catch(e){tx.abort();reject(e);return;}
      tx.oncomplete=()=>resolve(value);tx.onabort=tx.onerror=()=>reject(tx.error||Error('Folder storage failed.'));
    });
  }
  // Remove obsolete extension-owned snapshots only, never touch original files.
  async function cleanup(){
    const d=await db();
    return new Promise((resolve,reject)=>{
      const tx=d.transaction('connection','readwrite'), store=tx.objectStore('connection'), req=store.get('active');
      req.onsuccess=()=>{if(req.result?.kind==='snapshot')store.delete('active');};
      tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error||Error('Folder cleanup failed.'));
    });
  }
  let cleanupPromise;
  async function connections(){
    await (cleanupPromise ||= cleanup().catch(e=>{cleanupPromise=null;throw e;}));
    const all=await transaction('readonly',s=>s.getAll());
    return all.filter(x=>x&&x.kind!=='snapshot'&&typeof x.id==='string'&&(x.kind==='path'||x.handle));
  }
  async function get(id){const all=await connections();return id===undefined?all[0]:all.find(x=>x.id===id);}
  async function autoDisabled(){return (await transaction('readonly',s=>s.get('auto-downloads-disabled')))===true;}
  async function add(record,automatic=false){
    const d=await db();
    return new Promise((resolve,reject)=>{
      const tx=d.transaction('connection','readwrite'),s=tx.objectStore('connection'),req=s.getAll();
      let error;
      req.onsuccess=()=>{
        const all=req.result.filter(x=>x&&x.kind!=='snapshot'&&(x.kind==='path'||x.handle));
        if(automatic&&(all.length||req.result.includes(true))){error=Error('Automatic connection no longer needed.');tx.abort();return;}
        if(all.length>=6){error=Error('Connect up to 6 folders. Disconnect one first.');tx.abort();return;}
        if(record.kind==='path'&&all.some(x=>x.url===record.url)){error=Error('This folder is already connected.');tx.abort();return;}
        s.put(record,'folder:'+record.id);
      };
      tx.oncomplete=()=>resolve(record);tx.onerror=tx.onabort=()=>reject(error||tx.error||Error('Folder connection failed.'));
    });
  }
  async function connectPath(path,{localIndex,automatic=false}={}){
    if(!globalThis.QFFolderIndex)throw Error('Local-path support unavailable.');
    const url=QFFolderIndex.directoryURL(path);
    // Extension pages can list directly; background workers use the authorized offscreen service.
    await (localIndex||QFFolderIndex.list)(url);
    const record={id:crypto.randomUUID(),kind:'path',url,name:C.name(path.replace(/[\\/]+$/,''))};
    return add(record,automatic);
  }
  async function connect(handle){
    if(handle?.kind!=='directory'||typeof handle.queryPermission!=='function')throw Error('This browser cannot retain a local folder connection.');
    if(await handle.queryPermission({mode:'read'})!=='granted')throw Error('Read permission was not granted.');
    const record={id:crypto.randomUUID(),handle};
    return add(record);
  }
  async function disconnect(id){
    const record=await get(id);if(!record)return;
    const d=await db();
    await new Promise((resolve,reject)=>{
      const tx=d.transaction('connection','readwrite'),s=tx.objectStore('connection'),req=s.openCursor();
      // Respect manual disconnection; never recreate an unwanted folder.
      s.put(true,'auto-downloads-disabled');
      req.onsuccess=()=>{const cursor=req.result;if(!cursor)return;if(cursor.value?.id===record.id)cursor.delete();cursor.continue();};
      tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error||Error('Disconnect failed.'));
    });
  }
  async function info(id){
    const record=await get(id);
    if(!record)return {status:'disconnected',name:''};
    if(record.kind==='path')return {status:'connected',name:record.name,mode:'path'};
    if(!record.handle||typeof record.handle.queryPermission!=='function')return {status:'permission',name:record.handle?.name||'Selected folder'};
    let granted=false;
    try{granted=await record.handle.queryPermission({mode:'read'})==='granted';}catch{}
    return {status:granted?'connected':'permission',name:record.handle.name||'Selected folder',mode:'live'};
  }
  async function thumbnail(file){
    if(!/^image\/(png|jpeg|gif|webp|bmp|avif)$/.test(file.type)||file.size>8*1024*1024||typeof OffscreenCanvas!=='function')return null;
    let img;
    try{
      img=await createImageBitmap(file);const scale=Math.min(1,128/Math.max(img.width,img.height));
      const canvas=new OffscreenCanvas(Math.max(1,Math.round(img.width*scale)),Math.max(1,Math.round(img.height*scale)));
      canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
      const blob=await canvas.convertToBlob({type:'image/jpeg',quality:.72});
      return 'data:image/jpeg;base64,'+C.base64(new Uint8Array(await blob.arrayBuffer()));
    }catch{return null;}finally{img?.close();}
  }
  async function list({localIndex,cancelled=()=>false}={},id){
    const all=await connections(), choices=all.map(x=>({id:x.id,name:x.name||x.handle?.name||'Folder'}));
    const record=all.find(x=>x.id===id)||all[0];
    const status={...(record?await info(record.id):{status:'disconnected',name:''}),connection:record?.id,choices};
    if(status.status!=='connected')return {...status,files:[],limited:false};
    if(record?.kind==='path'){
      if(typeof localIndex!=='function')throw Error('Local directory support unavailable.');
      const result=await localIndex(record.url);
      if(cancelled())throw Error('Folder scan cancelled.');
      if(!await get(record.id))return {status:'disconnected',name:'',files:[],limited:false,choices};
      return {...status,limited:result.limited,files:result.files.map(item=>({...item,folderName:status.name,id:JSON.stringify([record.id,[item.name],item.time,item.size])}))};
    }
    if(!record?.handle||await record.handle.queryPermission({mode:'read'})!=='granted')return {...status,status:'permission',files:[],limited:false};
    const files=[];let visited=0,limited=false;
    const pending=[];
    async function flush(){
      if(!pending.length)return;
      const batch=pending.splice(0);const results=await Promise.all(batch.map(async({handle,parts,name})=>{
        try{const file=await handle.getFile();return {id:JSON.stringify([record.id,parts,file.lastModified,file.size]),name,type:file.type||C.mime(name),size:file.size,time:file.lastModified,relative:parts.join('/'),folderName:status.name,thumb:null};}catch{return null;}
      }));
      if(cancelled())throw Error('Folder scan cancelled.');
      for(const item of results)if(item)files.push(item);
    }
    // Breadth-first traversal prioritizes the selected folder over nested folders.
    const queue=[{dir:record.handle,path:[],depth:0}];
    for(let index=0;index<queue.length;index++){
      if(cancelled())throw Error('Folder scan cancelled.');
      const {dir,path,depth}=queue[index];queue[index]=null;
      try{
        for await(const [name,handle] of dir.entries()){
          if(cancelled())throw Error('Folder scan cancelled.');
          if(++visited%128===0)await new Promise(resolve=>setTimeout(resolve,0));
          if(handle.kind==='directory'){
            if(depth<MAX_DEPTH)queue.push({dir:handle,path:[...path,name],depth:depth+1});
            else limited=true;
            continue;
          }
          if(handle.kind!=='file')continue;
          // Incomplete browser transfers and common temporary files are not upload candidates.
          if(/\.(crdownload|part|tmp)$/i.test(name))continue;
          pending.push({handle,parts:[...path,name],name});
          if(pending.length>=8)await flush();
        }
      }catch(e){
        if(cancelled())throw Error('Folder scan cancelled.');
        if(index===0)throw Error('The selected folder is unavailable. Reconnect it in folder settings.');
        limited=true;
      }
    }
    await flush();
    if(cancelled())throw Error('Folder scan cancelled.');
    files.sort((a,b)=>b.time-a.time||a.relative.localeCompare(b.relative));
    if(!await get(record.id))return {status:'disconnected',name:'',files:[],limited:false,choices};
    return {...status,files,limited};
  }
  async function resolve(id,{localIndex}={}){
    if(typeof id!=='string'||id.length>16384)throw Error('Invalid folder file.');
    let parsed;try{parsed=JSON.parse(id);}catch{throw Error('Invalid folder file.');}
    if(!Array.isArray(parsed)||parsed.length!==4)throw Error('Invalid folder file.');
    const [connection,parts,modified,size]=parsed;
    if(!Array.isArray(parts)||!parts.length||parts.length>MAX_DEPTH+1||
      parts.some(p=>typeof p!=='string'||!p||p==='.'||p==='..'||/[\\/\0]/.test(p))||
      !Number.isFinite(modified)||!Number.isInteger(size)||size<0)throw Error('Invalid folder file.');
    const record=typeof connection==='string'?await get(connection):null;
    if(!record||record.id!==connection)throw Error('Folder access expired. Reconnect the folder.');
    if(record.kind==='path'){
      if(parts.length!==1||!QFFolderIndex.safeName(parts[0])||typeof localIndex!=='function')throw Error('Invalid local folder file.');
      const result=await localIndex(record.url);
      const item=result.files.find(x=>x.name===parts[0]&&x.size===size&&x.time===modified);
      if(!item)throw Error('File changed or moved. Refresh the folder and select it again.');
      return {record,item,url:record.url+encodeURIComponent(item.name)};
    }
    if(!record.handle||await record.handle.queryPermission({mode:'read'})!=='granted')throw Error('Folder access expired. Reconnect the folder.');
    let dir=record.handle,file;
    try{
      for(const part of parts.slice(0,-1))dir=await dir.getDirectoryHandle(part);
      file=await (await dir.getFileHandle(parts.at(-1))).getFile();
    }catch{throw Error('File was moved or deleted. Refresh the folder.');}
    if(file.size!==size||file.lastModified!==modified)throw Error('File changed since listing. Refresh the folder and select it again.');
    return {record,file,item:{name:file.name,type:file.type||C.mime(file.name),size:file.size}};
  }
  async function read(id,services={}){
    const {record,file,item,url}=await resolve(id,services);
    if(item.size>MAX_FILE)throw Error('File exceeds 32 MB. Use Browse files.');
    const data=file?C.base64(new Uint8Array(await file.arrayBuffer())):(await services.localRead(url)).data;
    if(C.bytes(data).length!==item.size)throw Error('File size changed. Refresh and select again.');
    if(!await get(record.id))throw Error('Folder connection changed. Select the file again.');
    return {name:item.name,type:item.type,data};
  }
  async function preview(id,services={}){
    const {record,file,item,url}=await resolve(id,services);
    if(!item.type.startsWith('image/')||item.size>8*1024*1024)return null;
    const blob=file||new Blob([C.bytes((await services.localRead(url,8*1024*1024)).data)],{type:item.type});
    if(blob.size!==item.size)return null;
    const result=await thumbnail(blob);
    return await get(record.id)?result:null;
  }
  globalThis.QFFolder={get,connections,autoDisabled,connect,connectPath,disconnect,info,list,read,preview,cleanup};
})();
