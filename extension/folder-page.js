(() => {
  'use strict';
  const $=id=>document.getElementById(id), choose=$('connect'), renew=$('renew'), remove=$('disconnect'), message=$('message'), snapshot=$('snapshot'), input=$('folder-input');
  let record=null,busy=false;
  const supported=typeof window.showDirectoryPicker==='function';
  async function refresh(){
    const status=await QFFolder.info();
    record=await QFFolder.get();
    $('connection').textContent=status.mode==='snapshot'?'Imported folder: '+status.name+' · reimport to update':
      status.status==='connected'?'Connected: '+status.name:
      status.status==='permission'?'Permission needed: '+status.name:
      supported?'No folder connected.':'Live folder access is disabled or unavailable. Use Import folder instead.';
    choose.textContent=record?'Change live folder':'Choose live folder';
    choose.hidden=!supported;choose.disabled=!supported||busy;
    snapshot.textContent=status.mode==='snapshot'?'Reimport folder':'Import folder';snapshot.disabled=busy;
    renew.hidden=!supported||status.status!=='permission'||!record?.handle;renew.disabled=busy;
    remove.hidden=!record;remove.disabled=busy;
  }
  async function run(fn){
    if(busy)return;busy=true;choose.disabled=renew.disabled=remove.disabled=snapshot.disabled=true;message.textContent='';
    try{await fn();}catch(e){message.textContent=e.name==='AbortError'?'Folder selection canceled. You can also use Import folder.':(e.message||'Folder access failed.')+' Try Import folder if live access is unavailable.';}
    finally{busy=false;try{await refresh();}catch(e){message.textContent=e.message;}}
  }
  choose.addEventListener('click',e=>{if(!e.isTrusted||!supported)return;run(async()=>{
    const handle=await window.showDirectoryPicker({id:'zen-quickfiles-downloads',startIn:'downloads',mode:'read'});
    await QFFolder.connect(handle);message.textContent='Folder connected. Return to your upload picker.';
  });});
  snapshot.addEventListener('click',e=>{if(e.isTrusted&&!busy)input.click();});
  input.addEventListener('change',e=>{
    if(!e.isTrusted||busy)return;
    const files=Array.from(input.files||[]);input.value='';
    if(!files.length)return;
    run(async()=>{message.textContent='Importing local files…';const result=await QFFolder.importSnapshot(files);message.textContent='Imported '+result.count+' file(s).'+(result.limited?' Some files were skipped due to size or count limits.':'')+' Return to your upload picker.';});
  });
  renew.addEventListener('click',e=>{if(!e.isTrusted||!record?.handle)return;run(async()=>{
    if(await record.handle.requestPermission({mode:'read'})!=='granted')throw Error('Read permission was not granted.');
    message.textContent='Folder access restored.';
  });});
  remove.addEventListener('click',e=>{if(!e.isTrusted)return;run(async()=>{await QFFolder.disconnect();message.textContent='Folder disconnected. Your original files are unchanged.';});});
  refresh().catch(e=>{message.textContent=e.message; snapshot.disabled=false;});
})();
