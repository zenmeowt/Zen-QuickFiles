/* Only the extension background can request this fallback. */
(() => {
  'use strict';
  const api=globalThis.browser||chrome;
  let queue=Promise.resolve();
  api.runtime.onMessage.addListener((m,sender,reply)=>{
    if(m?.destination!=='qf-offscreen'||sender.id!==api.runtime.id||sender.tab||(sender.url&&sender.url!==api.runtime.getURL('background.js')))return false;
    const job=queue.then(async()=>{
      if(m.op==='clipboard')return QFClipboard.encode(await QFClipboard.readPrivileged());
      if(m.op==='folder-index')return QFFolderIndex.list(m.url,true);
      if(m.op==='read-local'){
        const max=Math.min(32*1024*1024,Number.isInteger(m.maxBytes)&&m.maxBytes>0?m.maxBytes:32*1024*1024);
        const blob=await QFFolderIndex.request(m.url,max,true);
        return {data:QFCore.base64(new Uint8Array(await blob.arrayBuffer()))};
      }
      throw Error('Unknown offscreen operation.');
    });
    queue=job.catch(()=>{});
    job.then(value=>reply({ok:true,value}),error=>reply({ok:false,error:error.message}));
    return true;
  });
})();
