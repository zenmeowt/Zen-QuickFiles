/* Read image/file representations only. Never save clipboard text or HTML. */
(() => {
  'use strict';
  const C=QFCore, MAX=16*1024*1024, TOTAL=24*1024*1024;
  const imageType=t=>/^image\/(png|jpeg|gif|webp|bmp|avif|tiff|x-ms-bmp)$/.test(t);
  function extensionFor(type){return ({'image/jpeg':'jpg','image/x-ms-bmp':'bmp','image/tiff':'tif'})[type]||type.split('/')[1]||'bin';}
  async function readAsync(){
    if(!navigator.clipboard?.read)throw Error('Async clipboard unavailable.');
    const items=await navigator.clipboard.read(), files=[];
    for(const item of items){
      const type=item.types.find(imageType);
      if(!type)continue;
      const blob=await item.getType(type);
      files.push(new File([blob],'Clipboard-'+Date.now()+'.'+extensionFor(type),{type}));
    }
    return files;
  }
  // Privileged extension document fallback. Never paste into a site's DOM.
  function readPaste(){
    const area=document.createElement('textarea');
    area.setAttribute('aria-hidden','true');
    area.style.cssText='position:fixed;left:0;top:0;width:1px;height:1px;opacity:0';
    document.body.append(area);
    let files=[], received=false;
    area.addEventListener('paste',event=>{
      event.preventDefault();event.stopImmediatePropagation();received=true;
      const data=event.clipboardData;
      files=Array.from(data?.files||[]);
      if(!files.length)files=Array.from(data?.items||[]).filter(x=>x.kind==='file').map(x=>x.getAsFile()).filter(Boolean);
    },{once:true});
    try{
      area.focus();area.select();
      const ok=document.execCommand('paste');
      if(!ok&&!received)throw Error('Browser blocked clipboard paste.');
      return files;
    }finally{area.value='';area.remove();}
  }
  async function readPrivileged(){
    try{const files=await readAsync();if(files.length)return files;}catch{}
    return readPaste();
  }
  async function encode(files){
    const result=[];let total=0,skipped=0;
    for(const file of files){
      if(!file.size||file.size>MAX||total+file.size>TOTAL||result.length>=12){skipped++;continue;}
      const type=file.type||C.mime(file.name);
      const name=file.name&&file.name!=='image.png'?file.name:'Clipboard-'+Date.now()+'.'+extensionFor(type);
      total+=file.size;
      result.push({name,type,data:C.base64(new Uint8Array(await file.arrayBuffer()))});
    }
    return {items:result,skipped};
  }
  globalThis.QFClipboard={readAsync,readPrivileged,encode};
})();
