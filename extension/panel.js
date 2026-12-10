/* Shared popup and in-page picker. All file selection requires a trusted user action. */
(() => {
  'use strict';
  const api=globalThis.browser||chrome,C=QFCore;
  const css=':host{all:initial;color-scheme:dark;font:13px system-ui,sans-serif;color:#eae5f3} *{box-sizing:border-box} .panel{font:13px system-ui,sans-serif;color:#eae5f3;background:#211b2c;border:1px solid #483955;border-radius:14px;padding:14px;max-height:min(78vh,620px);overflow:auto;width:min(450px,calc(100vw - 24px));box-shadow:0 16px 48px #0008;text-align:left} .top,.line,.actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap} .top{justify-content:space-between;margin-bottom:12px} .brand{font-size:16px;font-weight:750;letter-spacing:-.3px} .sub{color:#b7a9c9;font-size:11px;margin:6px 0} button,input{font:inherit} button{color:#eae5f3;background:#392d4c;border:1px solid #524363;border-radius:7px;padding:7px 10px;cursor:pointer} button:hover{background:#51406c} button:focus-visible,input:focus-visible{outline:2px solid #c19bff;outline-offset:2px} button:disabled{opacity:.42;cursor:not-allowed} input[type=search]{width:100%;background:#171320;color:#eee;border:1px solid #4c3c60;border-radius:8px;padding:9px;margin-bottom:9px} h2{font-size:11px;color:#c2a8e4;letter-spacing:1px;margin:15px 0 8px;text-transform:uppercase} .grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px} .tile{min-width:0;display:flex;flex-direction:column;align-items:stretch;gap:5px;padding:5px;text-align:center;background:transparent;border-color:transparent} .preview{height:63px;background:#30263f;border:1px solid #403352;border-radius:7px;display:grid;place-items:center;overflow:hidden;color:#c4a9f5;font-size:19px;font-weight:700} .preview img{width:100%;height:100%;object-fit:contain} .filename{font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis} .size{font-size:10px;color:#b4a5c7} .empty{color:#a99abf;font-size:12px;padding:8px 0} .status{min-height:17px;font-size:11px;color:#e8c5ff;margin:8px 0;overflow-wrap:anywhere} .footer{border-top:1px solid #423550;padding-top:11px;margin-top:12px} .primary{background:#6743a0;border-color:#956acb;font-weight:650;flex:1} .small{font-size:11px;padding:5px 7px} label{font-size:11px;color:#c6b7d7;display:flex;align-items:center;gap:5px} .overlay{position:fixed;inset:0;background:#09070f55;display:grid;place-items:center;z-index:2147483647} .popup .panel{width:390px;max-height:570px;border:0;border-radius:0;box-shadow:none} @media(max-width:350px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}}';
  const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;};
  async function send(op,args={}){const r=await api.runtime.sendMessage({op,...args});if(!r?.ok)throw Error(r?.error||'Extension is unavailable. Reload the page.');return r.value;}
  const trusted=(fn)=>e=>{if(e.isTrusted)fn(e);};
  function mount(root,{target=null,onClose=()=>{},browse=()=>{},popup=false}={}) {
    try{const sheet=new CSSStyleSheet();sheet.replaceSync(css);root.adoptedStyleSheets=[sheet];}catch{const style=el('style');style.textContent=css;root.append(style);}
    const shell=el('div',popup?'popup':'overlay'), panel=el('section','panel');shell.append(panel);root.append(shell);
    panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Zen QuickFiles');
    const top=el('div','top');top.append(el('div','brand','Zen QuickFiles'));
    function button(label,fn,cls){const b=el('button',cls,label);b.type='button';b.addEventListener('click',trusted(fn));return b;}
    if(!popup)top.append(button('Close',onClose,'small'));panel.append(top);
    const search=el('input');search.type='search';search.placeholder='Search files…';search.setAttribute('aria-label','Search files');panel.append(search);
    const line=el('div','line'), read=button('Read clipboard',()=>capture()), auto=el('input');auto.type='checkbox';
    const label=el('label');label.append(auto,document.createTextNode('Read on open'));line.append(read,label);panel.append(line);
    const clipTitle=el('h2','','Clipboard'), clip=el('div','grid'), downTitle=el('h2','','Recent downloads'), down=el('div','grid');
    panel.append(clipTitle,clip,downTitle,down);
    const status=el('div','status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');panel.append(status);
    const footer=el('div','footer'), actions=el('div','actions');footer.append(actions);panel.append(footer);
    const file=el('input');file.type='file';file.multiple=true;file.hidden=true;panel.append(file);
    if(target)actions.append(button('Browse files',browse,'primary'));
    actions.append(button('Add to history',()=>file.click(),'small'),button('Clear history',async()=>{try{await send('clear');await refresh();status.textContent='History cleared.';}catch(e){status.textContent=e.message;}},'small'));
    const access=button('Enable download file access',async()=>{try{const ok=await api.permissions.request({origins:['file:///*']});status.textContent=ok?'Permission granted. Chromium may also require Allow access to file URLs in extension settings.':'Permission not granted. Use Browse files.';}catch{status.textContent='This browser does not support local download reads. Use Browse files.';}},'small');
    footer.append(el('div','sub','Files stay local. Paste images here with Ctrl+V.'));if(popup)footer.append(access);else footer.append(el('div','sub','To enable local download reads, open the Zen QuickFiles toolbar popup.'));
    let state={files:[],downloads:[],auto:false},busy=false,refreshId=0;
    function tile(item,source){
      const compatible=!target||C.accept(item.name,item.type,target.accept);
      const b=button('',()=>choose(item,source),'tile');b.disabled=!compatible;b.title=item.name+(compatible?'':' — not accepted by this upload field');
      const p=el('div','preview');
      if(item.thumb&&/^data:image\/(png|jpeg|webp);base64,/.test(item.thumb)){const img=el('img');img.alt='';img.src=item.thumb;p.append(img);}
      else p.textContent=(item.name.includes('.')?item.name.split('.').pop():'FILE').toUpperCase().slice(0,5);
      b.append(p,el('span','filename',item.name),el('span','size',C.size(item.size)));return b;
    }
    function render(){
      const q=search.value.trim().toLowerCase();
      for(const [grid,items,source] of [[clip,state.files,'cached'],[down,state.downloads,'download']]){
        grid.replaceChildren();const found=items.filter(x=>x.name.toLowerCase().includes(q));
        if(!found.length){const empty=el('div','empty',q?'No matching files':source==='cached'?'No cached files yet':'No recent downloads');empty.style.gridColumn='1/-1';grid.append(empty);}
        else for(const item of found)grid.append(tile(item,source));
      }
    }
    async function refresh(){const id=++refreshId;const next=await send('list');if(id!==refreshId)return;state=next;auto.checked=state.auto;render();}
    async function thumb(blob) {
      if(!/^image\/(png|jpeg|gif|webp)$/.test(blob.type))return null;
      let img;
      try{img=await createImageBitmap(blob);const canvas=document.createElement('canvas');const scale=Math.min(1,160/Math.max(img.width,img.height));canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/jpeg',.75);}catch{return null;}finally{img?.close();}
    }
    async function store(blob,filename){
      if(!blob.size||blob.size>6*1024*1024)throw Error('Cache limit: 6 MB per file. Use Browse files for larger files.');
      const data=C.base64(new Uint8Array(await blob.arrayBuffer()));
      await send('cache',{name:filename,type:blob.type,data,thumb:await thumb(blob),clipboard:filename.startsWith('Clipboard-')});
    }
    async function run(fn){if(busy)return;busy=true;read.disabled=true;try{await fn();await refresh();}catch(e){status.textContent=e.message||'Operation failed.';}finally{busy=false;read.disabled=false;}}
    function capture(){return run(async()=>{
      if(!navigator.clipboard?.read)throw Error('Clipboard API unavailable. Paste an image into this panel with Ctrl+V.');
      let list;try{list=await navigator.clipboard.read();}catch{throw Error('Clipboard read blocked. Paste an image here with Ctrl+V.');}
      let count=0;
      for(const item of list){const type=item.types.find(t=>/^image\/(png|jpeg|gif|webp|bmp|avif)$/.test(t));if(!type)continue;const blob=await item.getType(type);await store(blob,'Clipboard-'+Date.now()+'.'+type.split('/')[1].replace('jpeg','jpg'));count++;}
      status.textContent=count?'Clipboard image captured.':'No supported image in clipboard. Paste a file if your browser exposes it.';
    });}
    file.addEventListener('change',trusted(()=>{const selected=Array.from(file.files||[]);file.value='';run(async()=>{let count=0;for(const f of selected){await store(f,f.name);count++;}status.textContent=count+' file(s) added.';});}));
    shell.addEventListener('paste',trusted(e=>{const files=Array.from(e.clipboardData?.files||[]);if(!files.length)return;e.preventDefault();e.stopPropagation();run(async()=>{for(const f of files)await store(f,f.name||'Clipboard.png');status.textContent='Clipboard files added.';});}));
    auto.addEventListener('change',trusted(async()=>{try{await send('auto',{value:auto.checked});state.auto=auto.checked;}catch(e){auto.checked=state.auto;status.textContent=e.message;}}));
    search.addEventListener('input',render);
    async function choose(item,source){
      if(busy)return;busy=true;status.textContent='Opening file…';
      try{
        if(!target&&source==='download'){await send('show',{id:item.id});status.textContent='Showing download.';return;}
        const value=await send(source,{id:item.id});const f=new File([C.bytes(value.data)],value.name,{type:value.type||C.mime(value.name)});
        if(target){
          if(!target.isConnected||target.disabled||target.type!=='file')throw Error('Upload field is no longer available.');
          if(!C.accept(f.name,f.type,target.accept))throw Error('This file type is not accepted.');
          const transfer=new DataTransfer();if(target.multiple)for(const old of target.files||[])transfer.items.add(old);
          transfer.items.add(f);target.files=transfer.files;
          target.dispatchEvent(new Event('input',{bubbles:true,composed:true}));target.dispatchEvent(new Event('change',{bubbles:true}));onClose();
        }else{
          const url=URL.createObjectURL(f),a=el('a');a.href=url;a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);status.textContent='Cached file saved.';
        }
      }catch(e){status.textContent=e.message||'Could not attach file. Use Browse files.';}finally{busy=false;}
    }
    if(!popup){shell.addEventListener('click',trusted(e=>{if(e.target===shell)onClose();}));shell.addEventListener('keydown',trusted(e=>{if(e.key==='Escape'){e.stopPropagation();onClose();}}));}
    search.focus();
    refresh().then(()=>{if(target&&state.auto)capture();}).catch(e=>status.textContent=e.message);
  }
  globalThis.QFPanel={mount};
})();
