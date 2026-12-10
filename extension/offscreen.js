/* Only the extension background can request this fallback. */
(() => {
  'use strict';
  const api=globalThis.browser||chrome;
  let queue=Promise.resolve();
  api.runtime.onMessage.addListener((m,sender,reply)=>{
    if(m?.destination!=='qf-offscreen'||sender.id!==api.runtime.id||sender.tab||(sender.url&&sender.url!==api.runtime.getURL('background.js')))return false;
    const job=queue.then(async()=>{
      if(m.op==='clipboard')return QFClipboard.encode(await QFClipboard.readPrivileged());
      if(m.op==='read-local'){
        if(typeof m.url!=='string'||!m.url.startsWith('file:///'))throw Error('Invalid local URL.');
        const blob=await new Promise((resolve,reject)=>{
          const xhr=new XMLHttpRequest();xhr.open('GET',m.url);xhr.responseType='blob';xhr.timeout=12000;
          xhr.onprogress=e=>{if(e.loaded>32*1024*1024){xhr.abort();reject(Error('Large file — use Browse files.'));}};
          xhr.onload=()=>xhr.response&&xhr.response.size<=32*1024*1024&&(xhr.status===0||xhr.status===200)?resolve(xhr.response):reject(Error('Local file is unavailable.'));
          xhr.onerror=xhr.ontimeout=xhr.onabort=()=>reject(Error('Local file is unavailable or access is blocked.'));
          xhr.send();
        });
        return {data:QFCore.base64(new Uint8Array(await blob.arrayBuffer()))};
      }
      throw Error('Unknown offscreen operation.');
    });
    queue=job.catch(()=>{});
    job.then(value=>reply({ok:true,value}),error=>reply({ok:false,error:error.message}));
    return true;
  });
})();
