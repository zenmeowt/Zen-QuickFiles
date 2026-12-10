/* Website-side upload coordinator. The picker UI runs in an extension-origin frame,
 * so its mouse and keyboard events do not bubble into the website. */
(() => {
  'use strict';
  const api=globalThis.browser||chrome,C=QFCore;
  const nativeClick=HTMLElement.prototype.click;
  const nativePicker=HTMLInputElement.prototype.showPicker;
  const setFiles=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'files').set;
  let current=null,bypass=false,lastTrigger=null;
  const dialogSelector='dialog,[role="dialog"],[aria-modal="true"]';
  const isFile=t=>t instanceof HTMLInputElement&&t.type==='file'&&!t.disabled&&
    !t.hasAttribute('webkitdirectory')&&!t.hasAttribute('directory')&&!t.hasAttribute('capture');
  const eligible=t=>isFile(t)&&t.isConnected;
  const modalOf=t=>t instanceof Element?t.closest(dialogSelector):null;
  function send(op,args={}){
    return api.runtime.sendMessage({op,...args}).then(r=>{if(!r?.ok)throw Error(r?.error||'Extension unavailable. Reload this page.');return r.value;});
  }
  function token(){return Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join('');}
  function close(session=current,restore=true){
    if(!session||session!==current)return;
    current=null;clearTimeout(session.timer);session.observer?.disconnect();session.host?.remove();
    send('session-end',{token:session.token}).catch(()=>{});
    if(restore&&session.focus?.isConnected)try{session.focus.focus({preventScroll:true});}catch{}
  }
  function resolve(s){
    // Never redirect files into another form, dialog or arbitrary file input.
    const valid=t=>eligible(t)&&(!s.modal||s.modal.isConnected&&s.modal.contains(t))&&
      t.accept===s.accept&&t.multiple===s.multiple;
    if(valid(s.original))return s.original;
    if(s.modal&&!s.modal.isConnected)return null;
    const matching=t=>valid(t)&&(!s.id||t.id===s.id)&&(!s.name||t.name===s.name);
    const scope=s.parent?.isConnected&&s.parent!==document.body&&s.parent!==document.documentElement?s.parent:s.modal?.isConnected?s.modal:null;
    if(scope){
      const matches=Array.from(scope.querySelectorAll('input[type=file]')).filter(matching);
      if(matches.length===1)return matches[0];
    }
    // An explicit, unique original ID permits recovery when its parent was rerendered.
    if(s.id){
      const area=s.modal||document;
      const matches=Array.from(area.querySelectorAll('input[type=file]')).filter(t=>t.id===s.id&&matching(t));
      if(matches.length===1)return matches[0];
    }
    return null;
  }
  function browse(s){
    const target=resolve(s);
    if(!target)throw Error('The original upload dialog was closed. Cancel, reopen the website upload dialog, and try again.');
    bypass=true;
    try{
      if(typeof nativePicker==='function'){
        try{Reflect.apply(nativePicker,target,[]);}catch(e){
          if(e.name==='NotAllowedError')throw Error('Click the native Browse button on the page to continue.');
          Reflect.apply(nativeClick,target,[]);
        }
      }else Reflect.apply(nativeClick,target,[]);
      close(s,false);
    }finally{bypass=false;}
  }
  async function attach(s,items){
    if(s.attaching)throw Error('Already preparing files.');
    if(!Array.isArray(items)||!items.length||items.length>50)throw Error('Invalid selection.');
    let target=resolve(s);
    if(!target)throw Error('The website closed its upload dialog or replaced it ambiguously. Cancel and reopen the website upload dialog.');
    if(!target.multiple&&items.length>1)throw Error('This field accepts one file.');
    s.attaching=true;
    try{
      const transfer=new DataTransfer();let total=0;
      for(const item of items){
        if(current!==s||!s.host.isConnected)throw Error('Picker was closed.');
        if(!item||!['cached','download'].includes(item.source))throw Error('Invalid file selection.');
        const v=await send(item.source,{id:item.id});
        if(!v||typeof v.data!=='string')throw Error('File contents unavailable.');
        const file=new File([C.bytes(v.data)],v.name,{type:v.type||C.mime(v.name)});
        total+=file.size;
        if(total>64*1024*1024)throw Error('Selected files exceed 64 MB. Use Browse files.');
        if(!C.accept(file.name,file.type,s.accept))throw Error(file.name+': file type not accepted.');
        transfer.items.add(file);
      }
      if(current!==s||!s.host.isConnected)throw Error('Picker was closed.');
      target=resolve(s);
      if(!target)throw Error('The website changed its upload dialog during preparation. No files were attached.');
      // Keep one consistent file list. Notify the original/recovered control only.
      Reflect.apply(setFiles,target,[transfer.files]);
      target.dispatchEvent(new Event('input',{bubbles:true,composed:true}));
      target.dispatchEvent(new Event('change',{bubbles:true,composed:true}));
      close(s,false);
      return true;
    }finally{s.attaching=false;}
  }
  function fallback(s,message){
    if(current!==s||!s.host.isConnected)return;
    s.shadow.replaceChildren();
    const box=document.createElement('div');
    box.style.cssText='position:absolute;inset:0;display:grid;place-items:center;background:#08061055;';
    const card=document.createElement('div');
    card.style.cssText='font:14px system-ui;color:white;background:#211b2c;padding:20px;border:1px solid #514264;border-radius:12px;max-width:360px;';
    const label=document.createElement('p');label.textContent=message;
    const native=document.createElement('button');native.type='button';native.textContent='Browse files';
    const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Cancel';
    for(const el of [native,cancel])el.style.cssText='font:inherit;padding:9px 13px;margin:5px;border:0;border-radius:7px;background:#8254df;color:white;cursor:pointer;';
    native.addEventListener('click',e=>{if(e.isTrusted)try{browse(s);}catch(error){label.textContent=error.message;}});
    cancel.addEventListener('click',e=>{if(e.isTrusted)close(s);});
    card.append(label,native,cancel);box.append(card);s.shadow.append(box);
  }
  function open(target){
    if(bypass||!eligible(target)||!document.documentElement)return false;
    if(current?.host.isConnected){return current.original===target;}
    if(current)close(current,false);
    const trigger=lastTrigger&&Date.now()-lastTrigger.time<1500?lastTrigger.element:null;
    const modal=modalOf(target)||modalOf(trigger);
    // Keep focus within the website's existing dialog when possible.
    const mount=modal?.matches('dialog[open]')?modal:(document.body||document.documentElement);
    const host=document.createElement('div');
    host.setAttribute('data-zen-quickfiles-picker','');
    host.style.cssText='all:initial!important;position:fixed!important;left:0!important;top:0!important;width:100vw!important;height:100vh!important;z-index:2147483647!important;display:block!important;pointer-events:auto!important;';
    const shadow=host.attachShadow({mode:'closed'});
    const s={token:token(),host,shadow,original:target,parent:target.parentElement,modal:modal?.contains(target)?modal:null,
      id:target.id,name:target.name,accept:target.accept,multiple:target.multiple,focus:document.activeElement,attaching:false};
    current=s;
    try{mount.append(host);}catch{current=null;return false;}
    // If the upload dialog was removed, keep the picker visible rather than silently
    // losing selections. Resolution still refuses to attach outside its original scope.
    const observer=new MutationObserver(()=>{
      if(current!==s){observer.disconnect();return;}
      if(!host.isConnected&&document.body){document.body.append(host);}
    });
    observer.observe(document.documentElement,{childList:true,subtree:true});
    s.observer=observer;
    send('session-open',{token:s.token,accept:s.accept,multiple:s.multiple}).then(()=>{
      if(current!==s)return;
      const frame=document.createElement('iframe');
      frame.title='Zen QuickFiles';
      frame.setAttribute('allow','clipboard-read');
      frame.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:0;background:transparent;display:block;pointer-events:auto;';
      frame.src=api.runtime.getURL('picker.html')+'#'+s.token;
      shadow.append(frame);
      s.frame=frame;
      s.timer=setTimeout(()=>{if(current===s&&!s.ready)fallback(s,'This website blocked the isolated picker. Use the native file browser.');},10000);
    }).catch(e=>fallback(s,e.message));
    return true;
  }
  window.addEventListener('pointerdown',e=>{
    if(e.isTrusted&&!current){const t=e.composedPath().find(n=>n instanceof Element);if(t)lastTrigger={element:t,time:Date.now()};}
  },true);
  function targetOf(e){return e.composedPath().find(eligible);}
  window.addEventListener('click',e=>{
    if(bypass||e.defaultPrevented||(!e.isTrusted&&!navigator.userActivation?.isActive))return;
    const target=targetOf(e);
    if(target&&open(target)){e.preventDefault();e.stopImmediatePropagation();}
  },true);
  window.addEventListener('zen-quickfiles:picker-request',e=>{
    if(bypass||e.defaultPrevented||!navigator.userActivation?.isActive)return;
    const target=targetOf(e);
    if(target&&open(target)){e.preventDefault();e.stopImmediatePropagation();}
  },true);
  api.runtime.onMessage.addListener((m,sender,reply)=>{
    const s=current;
    if(sender.id!==api.runtime.id||!s||m?.destination!=='qf-content'||m.token!==s.token)return false;
    if(m.action==='ready'){s.ready=true;clearTimeout(s.timer);reply({ok:true});return false;}
    if(m.action==='close'){reply({ok:true});setTimeout(()=>close(s),0);return true;}
    if(m.action==='browse'){
      try{browse(s);reply({ok:true});}
      catch(e){
        if(resolve(s))fallback(s,e.message);
        reply({ok:false,error:e.message});
      }
      return false;
    }
    if(m.action==='attach'){attach(s,m.items).then(()=>reply({ok:true}),e=>reply({ok:false,error:e.message}));return true;}
    return false;
  });
  window.addEventListener('pagehide',()=>{if(current)close(current,false);});
})();
