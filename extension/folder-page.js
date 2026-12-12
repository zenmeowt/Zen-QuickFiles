(() => {
  'use strict';
  const api=globalThis.browser||chrome,$=id=>document.getElementById(id),choose=$('connect'),renew=$('renew'),remove=$('disconnect'),message=$('message'),pathButton=$('connect-path'),pathInput=$('folder-path');
  if(api.extension?.inIncognitoContext===true){
    $('connection').textContent='Manage folder connections in a regular browser window.';
    choose.disabled=renew.disabled=remove.disabled=pathButton.disabled=pathInput.disabled=$('folder-choice').disabled=true;
    return;
  }
  let record=null,busy=false;const choice=$('folder-choice');
  const supported=typeof window.showDirectoryPicker==='function';
  const pathSupported=!!api.offscreen;
  $('path-mode').hidden=!pathSupported;
  async function refresh(){
    const all=await QFFolder.connections(),selected=choice.value;
    choice.replaceChildren();
    for(const x of all){const option=document.createElement('option');option.value=x.id;option.textContent=x.name||x.handle?.name||'Folder';choice.append(option);}
    if(all.some(x=>x.id===selected))choice.value=selected;
    choice.disabled=!all.length||busy;record=await QFFolder.get(choice.value||undefined);
    const status=await QFFolder.info(record?.id);
    $('connection').textContent=status.status==='connected'?'Connected: '+status.name+(status.mode==='path'?' · local path':''):
      status.status==='permission'?'Permission needed: '+status.name:'No folder connected.';
    $('live-note').textContent=supported?'Some sensitive folders, including the default Downloads folder, may be blocked by the browser.':
      'Live folder picker unavailable in this browser.'+(pathSupported?' Connect by local path below.':' Use normal Browse files.');
    choose.hidden=!supported;choose.disabled=!supported||busy;choose.textContent='Add folder';
    renew.hidden=!supported||status.status!=='permission'||!record?.handle;renew.disabled=busy;
    remove.hidden=!record;remove.disabled=busy;pathButton.disabled=busy;
  }
  async function run(fn){
    if(busy)return;busy=true;choice.disabled=choose.disabled=renew.disabled=remove.disabled=pathButton.disabled=true;message.textContent='';
    try{await fn();}catch(e){message.textContent=e.name==='AbortError'?'Folder selection canceled or blocked by the browser.':e.message||'Folder connection failed.';}
    finally{busy=false;try{await refresh();}catch(e){message.textContent=e.message;}}
  }
  choose.addEventListener('click',e=>{if(e.isTrusted&&supported)run(async()=>{
    const handle=await window.showDirectoryPicker({id:'zen-quickfiles-downloads',startIn:'downloads',mode:'read'});
    await QFFolder.connect(handle);message.textContent='Folder connected. Return to QuickFiles.';
  });});
  pathButton.addEventListener('click',e=>{if(e.isTrusted&&pathSupported)run(async()=>{
    const path=pathInput.value.trim();QFFolderIndex.directoryURL(path);
    if(!await api.permissions.request({origins:['file:///*']}))throw Error('File URL permission was not granted.');
    if(!await QFFolderIndex.allowed())throw Error('Enable Allow access to file URLs in the extension details, then retry.');
    await QFFolder.connectPath(path);message.textContent='Folder connected. No files were imported.';
  });});
  renew.addEventListener('click',e=>{if(e.isTrusted&&record?.handle)run(async()=>{
    if(await record.handle.requestPermission({mode:'read'})!=='granted')throw Error('Read permission was not granted.');
    message.textContent='Folder access restored.';
  });});
  remove.addEventListener('click',e=>{if(e.isTrusted)run(async()=>{await QFFolder.disconnect(record?.id);message.textContent='Folder disconnected. Original files unchanged.';});});
  choice.addEventListener('change',()=>refresh().catch(e=>message.textContent=e.message));
  refresh().catch(e=>message.textContent=e.message);
})();
