/* Isolated world. Keep the picker inside the original modal when possible, and
 * intercept genuine picker interactions at window capture before website handlers.
 * The closed shadow's controls are invoked directly; no synthetic page clicks. */
(() => {
  'use strict';
  let current=null,bypass=false,lastTrigger=null,siteDisabled=false;
  const api=globalThis.browser||chrome,origin=QFCore.siteOrigin(location.href);
  if(origin&&api.extension?.inIncognitoContext!==true){
    const apply=value=>{siteDisabled=QFCore.disabledSites(value).includes(origin);};
    api.storage.local.get('qfDisabledSites').then(x=>apply(x.qfDisabledSites)).catch(()=>{});
    api.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&changes.qfDisabledSites)apply(changes.qfDisabledSites.newValue);});
  }
  const nativeClick=HTMLElement.prototype.click,nativePicker=HTMLInputElement.prototype.showPicker;
  const dialogSelector='dialog,[role="dialog"],[aria-modal="true"]';
  const eligible=t=>t instanceof HTMLInputElement&&t.type==='file'&&t.isConnected&&!t.disabled&&
    !t.hasAttribute('webkitdirectory')&&!t.hasAttribute('directory')&&!t.hasAttribute('capture');
  const modalOf=t=>t instanceof Element?t.closest(dialogSelector):null;
  function close(s=current,restore=true){
    if(!s||s!==current)return;
    current=null;s.observer?.disconnect();s.ui?.dispose();s.host.remove();
    if(restore&&s.focus?.isConnected)try{s.focus.focus({preventScroll:true});}catch{}
  }
  function resolve(s){
    const valid=t=>eligible(t)&&(!s.scope||s.scope.isConnected&&s.scope.contains(t))&&
      t.accept===s.accept&&t.multiple===s.multiple;
    if(valid(s.original))return s.original;
    if(s.scope&&!s.scope.isConnected)return null;
    const match=t=>valid(t)&&(!s.id||t.id===s.id)&&(!s.name||t.name===s.name);
    const container=s.parent?.isConnected&&s.parent!==document.body&&s.parent!==document.documentElement?s.parent:s.scope;
    if(container){
      const matches=Array.from(container.querySelectorAll('input[type=file]')).filter(match);
      if(matches.length===1)return matches[0];
      if(matches.length>1)return null;
    }
    if(s.id){
      const matches=Array.from((s.scope||document).querySelectorAll('input[type=file]')).filter(match);
      if(matches.length===1)return matches[0];
    }
    return null;
  }
  function open(target){
    if(bypass||siteDisabled||!eligible(target)||!document.documentElement)return false;
    if(current?.host.isConnected)return current.original===target||resolve(current)===target;
    if(current)close(current,false);
    const trigger=lastTrigger&&Date.now()-lastTrigger.time<1500?lastTrigger.element:null;
    const modal=modalOf(target)||modalOf(trigger);
    const scope=modal?.contains(target)?modal:target.closest('form');
    const host=document.createElement('div');
    host.setAttribute('data-zen-quickfiles-picker','');
    host.style.cssText='all:initial!important;position:fixed!important;inset:0!important;z-index:2147483647!important;display:block!important;pointer-events:auto!important;';
    const shadow=host.attachShadow({mode:'closed'});
    const s={host,shadow,original:target,parent:target.parentElement,scope,id:target.id,name:target.name,
      accept:target.accept,multiple:target.multiple,focus:document.activeElement,ui:null};
    current=s;
    try{
      (modal||document.body||document.documentElement).append(host);
      // Keep the same shadow UI and selection if a framework rerenders the modal.
      s.observer=new MutationObserver(()=>{
        if(current===s&&!host.isConnected&&document.body)document.body.append(host);
      });
      s.observer.observe(document.documentElement,{childList:true,subtree:true});
      s.ui=QFPanel.mount(shadow,{
        target,onClose:()=>close(s),resolveTarget:()=>resolve(s),isolate:true,
        browse:()=>{
          const input=resolve(s);
          if(!input)throw Error('The original upload dialog is no longer available. Cancel and reopen it.');
          bypass=true;
          try{
            if(typeof nativePicker==='function'){
              try{Reflect.apply(nativePicker,input,[]);close(s,false);return;}catch{}
            }
            Reflect.apply(nativeClick,input,[]);close(s,false);
          }finally{bypass=false;}
        }
      });
      return true;
    }catch(e){close(s,false);console.warn('Zen QuickFiles could not open picker',e);return false;}
  }
  function inside(e,s){
    return s&&s.host.isConnected&&(e.composedPath().includes(s.host)||e.relatedTarget===s.host);
  }
  // Registered at document_start. Do not interfere with ordinary website events.
  // Prevent the website's capture and bubble outside-click handlers from receiving
  // events originating in the private picker. Native default focus/scroll remains.
  const shield=e=>{
    const s=current;
    // A removed/hidden control may return focus to the document. Keep the
    // picker's search shortcut and Escape available while its overlay is open.
    const lostFocus=s?.host.isConnected&&e.type==='keydown'&&e.isTrusted&&
      (e.target===document.body||e.target===document.documentElement)&&
      (e.key==='Escape'||s.ui?.searchShortcut(e));
    if(!inside(e,s)&&!lostFocus)return;
    e.stopImmediatePropagation();
    if(e.type==='click'&&e.isTrusted)s.ui?.activate(e);
    else if(e.type==='contextmenu'&&e.isTrusted)s.ui?.context(e);
    else if(e.type==='dblclick'&&e.isTrusted)s.ui?.doubleClick(e);
    else if(['dragenter','dragover','drop'].includes(e.type)&&e.isTrusted)s.ui?.drop(e);
    else if(e.type==='keydown'&&e.isTrusted){if(!s.ui?.keydown(e)&&e.key==='Escape'){e.preventDefault();close(s);}}
    else if(e.type==='paste'&&e.isTrusted)s.ui?.paste(e);
    else if(e.type==='input'&&e.isTrusted)s.ui?.input(e);
    else if(['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'].includes(e.type)&&e.isTrusted)s.ui?.cropPointer(e);
    else if(e.type==='wheel'&&e.isTrusted)s.ui?.cropWheel(e);
  };
  for(const type of ['pointerdown','pointerup','pointermove','pointercancel','lostpointercapture','pointerover','pointerout','mousedown','mouseup',
    'mousemove','click','dblclick','auxclick','contextmenu','touchstart','touchend','touchmove',
    'focus','blur','focusin','focusout','keydown','keyup','paste','input','wheel','dragenter','dragover','drop']){
    window.addEventListener(type,shield,{capture:true,passive:false});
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
  window.addEventListener('pagehide',()=>{if(current)close(current,false);});
})();
