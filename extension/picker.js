/* Extension-origin UI. No page-world messaging or data exposure. */
(async()=>{
  'use strict';
  const api=globalThis.browser||chrome,token=location.hash.slice(1);
  if(!/^[0-9a-f]{48}$/.test(token))return;
  async function request(op,args={}){
    const r=await api.runtime.sendMessage({op,token,...args});
    if(!r?.ok)throw Error(r?.error||'Picker session unavailable.');
    return r.value;
  }
  try{
    const target=await request('session-info');
    globalThis.QFSession=token;
    const root=document.querySelector('#app').attachShadow({mode:'open'});
    const close=()=>request('session-close').catch(e=>{const status=root.querySelector('[role=status]');if(status)status.textContent=e.message;console.warn('Zen QuickFiles close failed:',e.message);});
    await request('session-ready');
    QFPanel.mount(root,{target,isolated:true,onClose:close,browse:()=>request('session-browse'),onAttach:items=>request('session-attach',{items})});
  }catch(e){
    const error=document.createElement('p');error.id='error';error.textContent='Zen QuickFiles: '+e.message;console.warn(error.textContent);document.body.append(error);
  }
})();
