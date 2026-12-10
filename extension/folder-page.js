(() => {
  'use strict';
  const $=id=>document.getElementById(id), choose=$('connect'), renew=$('renew'), remove=$('disconnect'), message=$('message');
  let record=null, busy=false;
  const supported=typeof window.showDirectoryPicker==='function';
  async function refresh(){
    const status=await QFFolder.info();
    record=await QFFolder.get();
    $('connection').textContent=!supported?'Live local-folder access is not supported by this browser. Use Browse files or Add to history.':
      status.status==='connected'?'Connected: '+status.name:
      status.status==='permission'?'Permission needed: '+status.name:'No folder connected.';
    choose.textContent=record?'Change folder':'Choose folder';
    choose.disabled=!supported||busy;renew.hidden=!supported||status.status!=='permission';renew.disabled=busy;
    remove.hidden=!record;remove.disabled=busy;
  }
  async function run(fn){
    if(busy)return;busy=true;choose.disabled=renew.disabled=remove.disabled=true;message.textContent='';
    try{await fn();}catch(e){message.textContent=e.name==='AbortError'?'Folder selection canceled.':e.message||'Folder access failed.';}
    finally{busy=false;try{await refresh();}catch(e){message.textContent=e.message;}}
  }
  choose.addEventListener('click',e=>{if(!e.isTrusted||!supported)return;run(async()=>{
    const handle=await window.showDirectoryPicker({id:'zen-quickfiles-downloads',startIn:'downloads',mode:'read'});
    await QFFolder.connect(handle);message.textContent='Folder connected. Return to your upload picker.';
  });});
  renew.addEventListener('click',e=>{if(!e.isTrusted||!record)return;run(async()=>{
    if(await record.handle.requestPermission({mode:'read'})!=='granted')throw Error('Read permission was not granted.');
    message.textContent='Folder access restored.';
  });});
  remove.addEventListener('click',e=>{if(!e.isTrusted)return;run(async()=>{await QFFolder.disconnect();message.textContent='Folder disconnected. Your original files are unchanged.';});});
  refresh().catch(e=>message.textContent=e.message);
})();
