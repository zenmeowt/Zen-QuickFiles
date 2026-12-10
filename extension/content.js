/* ISOLATED world: keep all file data and browser APIs outside the page's JS world. */
(() => {
  'use strict';
  let host=null,bypass=false,active=null,previousFocus=null;
  const nativeClick=HTMLElement.prototype.click;
  const nativePicker=HTMLInputElement.prototype.showPicker;
  function close(restore=true){
    host?.remove();host=null;active=null;
    if(restore&&previousFocus?.isConnected)try{previousFocus.focus({preventScroll:true});}catch{}
    previousFocus=null;
  }
  function eligible(target){
    return target instanceof HTMLInputElement&&target.type==='file'&&target.isConnected&&
      !target.disabled&&!target.hasAttribute('webkitdirectory')&&!target.hasAttribute('directory')&&
      !target.hasAttribute('capture');
  }
  function open(target) {
    if(bypass||!eligible(target)||!document.documentElement)return false;
    if(host?.isConnected&&active===target)return true;
    close(false);previousFocus=document.activeElement;active=target;
    try{
      host=document.createElement('div');
      host.setAttribute('data-zen-quickfiles-picker','');
      host.style.cssText='all:initial!important;position:fixed!important;inset:0!important;z-index:2147483647!important;display:block!important;';
      const shadow=host.attachShadow({mode:'closed'});
      document.documentElement.append(host);
      QFPanel.mount(shadow,{target,onClose:close,browse:()=>{
        close(false);if(!eligible(target))return;
        bypass=true;
        try{
          if(typeof nativePicker==='function'){try{Reflect.apply(nativePicker,target,[]);return;}catch{}}
          Reflect.apply(nativeClick,target,[]);
        }finally{bypass=false;}
      }});
      return true;
    }catch(e){close(false);console.warn('Zen QuickFiles could not open picker',e);return false;}
  }
  function targetOf(e){return e.composedPath().find(eligible);}
  // Custom upload buttons (including React/dropzone) normally call input.click(),
  // which produces an untrusted click while the original user activation is active.
  window.addEventListener('click',e=>{
    if(bypass||e.defaultPrevented||(!e.isTrusted&&!navigator.userActivation?.isActive))return;
    const target=targetOf(e);
    if(!target||!open(target))return;
    e.preventDefault();e.stopImmediatePropagation();
  },true);
  // showPicker() does not dispatch click; the MAIN world sends only a cancelable signal.
  window.addEventListener('zen-quickfiles:picker-request',e=>{
    if(bypass||e.defaultPrevented||!navigator.userActivation?.isActive)return;
    const target=targetOf(e);
    if(target&&open(target)){e.preventDefault();e.stopImmediatePropagation();}
  },true);
})();
