/* User-authorized directory access. Loaded only in extension-origin contexts.
 * No arbitrary local paths, no write permission, and no background polling. */
(() => {
  'use strict';
  const C=QFCore, MAX_FILE=32*1024*1024, MAX_SCAN=3000, MAX_DEPTH=4, MAX_RESULTS=250;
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
  const get=()=>transaction('readonly',s=>s.get('active'));
  async function connect(handle){
    if(handle?.kind!=='directory'||typeof handle.queryPermission!=='function')throw Error('This browser cannot retain a local folder connection.');
    if(await handle.queryPermission({mode:'read'})!=='granted')throw Error('Read permission was not granted.');
    const record={id:crypto.randomUUID(),handle};
    await transaction('readwrite',s=>s.put(record,'active'));
    return record;
  }
  const disconnect=()=>transaction('readwrite',s=>s.delete('active'));
  // Standard directory input fallback: keep only explicitly authorized, bounded
  // file snapshots. This is not a persistent grant to the original OS directory.
  async function importSnapshot(inputFiles){
    const entries=Array.from(inputFiles||[]);
    if(!entries.length)throw Error('No files selected. The existing connection is unchanged.');
    const name=entries[0].webkitRelativePath?.split('/')[0]||'Selected folder';
    const candidates=entries.filter(file=>file.size<=MAX_FILE&&!/\.(crdownload|part|tmp)$/i.test(file.name))
      .sort((a,b)=>b.lastModified-a.lastModified||a.name.localeCompare(b.name));
    const id=crypto.randomUUID(), files=[];let total=0;
    for(const file of candidates){
      if(files.length>=MAX_RESULTS)break;
      if(total+file.size>64*1024*1024)continue;
      try{
        // Copy the bytes now so the snapshot survives browser restarts and source moves.
        const blob=new Blob([await file.arrayBuffer()],{type:file.type||C.mime(file.name)});
        const relative=file.webkitRelativePath||file.name;
        files.push({id:JSON.stringify([id,files.length]),name:file.name,type:blob.type,size:blob.size,time:file.lastModified,relative,blob});
        total+=blob.size;
      }catch{}
    }
    if(!files.length)throw Error('No files fit the snapshot limits. Use Browse files for large files.');
    const record={id,kind:'snapshot',name,files,limited:files.length<entries.length};
    await transaction('readwrite',s=>s.put(record,'active'));
    return {count:files.length,limited:record.limited};
  }
  async function info(){
    const record=await get();
    if(!record)return {status:'disconnected',name:''};
    if(record.kind==='snapshot')return {status:'connected',name:record.name,mode:'snapshot'};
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
  async function list({previews=true}={}){
    const status=await info();
    if(status.status!=='connected')return {...status,files:[],limited:false};
    const record=await get();
    if(record?.kind==='snapshot'){
      const files=record.files.map(({blob,...item})=>({...item,thumb:null}));
      if(previews){
        const images=record.files.map((item,index)=>({item,index})).filter(({item})=>item.type.startsWith('image/')&&item.size<=8*1024*1024).slice(0,16);
        for(let i=0;i<images.length;i+=4)await Promise.all(images.slice(i,i+4).map(async({item,index})=>{files[index].thumb=await thumbnail(item.blob);}));
      }
      const active=await get();
      if(active?.id!==record.id)return {status:'disconnected',name:'',files:[],limited:false};
      return {...status,files,limited:record.limited};
    }
    if(!record?.handle||await record.handle.queryPermission({mode:'read'})!=='granted')return {...status,status:'permission',files:[],limited:false};
    const files=[];let visited=0,limited=false;
    // Breadth-first traversal prioritizes the selected folder over nested folders.
    const queue=[{dir:record.handle,path:[],depth:0}];
    for(let index=0;index<queue.length&&visited<MAX_SCAN;index++){
      const {dir,path,depth}=queue[index];
      try{
        for await(const [name,handle] of dir.entries()){
          if(++visited>MAX_SCAN){limited=true;break;}
          if(handle.kind==='directory'){
            if(depth<MAX_DEPTH)queue.push({dir:handle,path:[...path,name],depth:depth+1});
            else limited=true;
            continue;
          }
          if(handle.kind!=='file')continue;
          // Incomplete browser transfers and common temporary files are not upload candidates.
          if(/\.(crdownload|part|tmp)$/i.test(name))continue;
          try{
            const file=await handle.getFile(), parts=[...path,name];
            files.push({id:JSON.stringify([record.id,parts,file.lastModified,file.size]),name,type:file.type||C.mime(name),size:file.size,time:file.lastModified,relative:parts.join('/'),thumb:null,handle});
          }catch{}
        }
      }catch(e){
        if(index===0)throw Error('The selected folder is unavailable. Reconnect it in folder settings.');
      }
    }
    if(visited>=MAX_SCAN||files.length>MAX_RESULTS)limited=true;
    files.sort((a,b)=>b.time-a.time||a.relative.localeCompare(b.relative));
    const selected=files.slice(0,MAX_RESULTS);
    // Limit decoding work and never read full file contents merely to list files.
    if(previews){
      const candidates=selected.filter(x=>/^image\/(png|jpeg|gif|webp|bmp|avif)$/.test(x.type)&&x.size<=8*1024*1024).slice(0,16);
      for(let i=0;i<candidates.length;i+=4)await Promise.all(candidates.slice(i,i+4).map(async x=>{try{x.thumb=await thumbnail(await x.handle.getFile());}catch{}}));
    }
    const active=await get();
    if(active?.id!==record.id)return {status:'disconnected',name:'',files:[],limited:false};
    return {...status,files:selected.map(({handle,...entry})=>entry),limited};
  }
  async function read(id){
    if(typeof id!=='string'||id.length>16384)throw Error('Invalid folder file.');
    let parsed;try{parsed=JSON.parse(id);}catch{throw Error('Invalid folder file.');}
    if(Array.isArray(parsed)&&parsed.length===2){
      const [connection,index]=parsed;
      const record=await get();
      const item=record?.kind==='snapshot'&&record.id===connection&&Number.isInteger(index)&&index>=0?record.files[index]:null;
      if(!item||item.id!==id||item.size>MAX_FILE)throw Error('Folder snapshot changed. Import the folder again.');
      const data=C.base64(new Uint8Array(await item.blob.arrayBuffer()));
      if((await get())?.id!==connection)throw Error('Folder connection changed. Select the file again.');
      return {name:item.name,type:item.type,data};
    }
    if(!Array.isArray(parsed)||parsed.length!==4)throw Error('Invalid folder file.');
    const [connection,parts,modified,size]=parsed;
    if(!Array.isArray(parts)||!parts.length||parts.length>MAX_DEPTH+1||
      parts.some(p=>typeof p!=='string'||!p||p==='.'||p==='..'||/[\\/\0]/.test(p))||
      !Number.isFinite(modified)||!Number.isInteger(size)||size<0)throw Error('Invalid folder file.');
    const record=await get();
    if(!record||record.id!==connection||await record.handle.queryPermission({mode:'read'})!=='granted')throw Error('Folder access expired. Reconnect the folder.');
    let dir=record.handle,file;
    try{
      for(const part of parts.slice(0,-1))dir=await dir.getDirectoryHandle(part);
      file=await (await dir.getFileHandle(parts.at(-1))).getFile();
    }catch{throw Error('File was moved or deleted. Refresh the folder.');}
    if(file.size!==size||file.lastModified!==modified)throw Error('File changed since listing. Refresh the folder and select it again.');
    if(file.size>MAX_FILE)throw Error('File exceeds 32 MB. Use Browse files.');
    const data=C.base64(new Uint8Array(await file.arrayBuffer()));
    const active=await get();
    if(active?.id!==connection)throw Error('Folder connection changed. Select the file again.');
    return {name:file.name,type:file.type||C.mime(file.name),data};
  }
  globalThis.QFFolder={get,connect,disconnect,info,list,read,importSnapshot};
})();
