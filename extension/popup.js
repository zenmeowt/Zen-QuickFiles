(async()=>{
  const api=globalThis.browser||chrome;
  let privateWindow=api.extension?.inIncognitoContext===true;
  try{privateWindow=privateWindow||(await api.windows.getCurrent()).incognito===true;}catch{}
  const ui=QFPanel.mount(document.querySelector('#app').attachShadow({mode:'closed'}),{popup:true,privateWindow});
  window.addEventListener('pagehide',()=>ui.dispose(),{once:true});
})();
