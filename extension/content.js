(() => {
  'use strict';
  let host=null,bypass=false;
  function close(){host?.remove();host=null;}
  document.addEventListener('click',e=>{
    if(bypass||e.defaultPrevented||!e.isTrusted)return;
    const target=e.composedPath().find(x=>x instanceof HTMLInputElement&&x.type==='file');
    if(!target||target.disabled||target.hasAttribute('webkitdirectory')||target.hasAttribute('directory')||target.hasAttribute('capture'))return;
    e.preventDefault();e.stopImmediatePropagation();close();
    host=document.createElement('div');host.style.cssText='all:initial;position:fixed;inset:0;z-index:2147483647;display:block;';
    const shadow=host.attachShadow({mode:'closed'});document.documentElement.append(host);
    QFPanel.mount(shadow,{target,onClose:close,browse:()=>{
      close();if(!target.isConnected)return;bypass=true;
      try{if(typeof target.showPicker==='function'){try{target.showPicker();return;}catch{}}target.click();}finally{bypass=false;}
    }});
  },true);
})();
