/* Shared popup and in-page picker. All file selection requires a trusted user action. */
(() => {
  'use strict';
  const api=globalThis.browser||chrome,C=QFCore;
  const css=":host{all:initial;color-scheme:dark;font:14px system-ui,sans-serif;color:#f4f0ff}\n*{box-sizing:border-box}\n.panel{font:14px system-ui,-apple-system,sans-serif;color:#f4f0ff;background:#191622;border:1px solid #403651;border-radius:18px;width:min(690px,calc(100vw - 32px));max-height:min(82vh,760px);display:flex;flex-direction:column;overflow:hidden;box-shadow:0 24px 90px #000a;text-align:left}\n.top,.line,.actions,.brand-wrap{display:flex;align-items:center;gap:10px}\n.top{padding:18px 20px 14px;justify-content:space-between;border-bottom:1px solid #30283c}\n.brand-wrap{min-width:0}.brand{font-size:18px;font-weight:750;letter-spacing:-.6px;white-space:nowrap}\n.mark{display:grid;place-items:center;width:39px;height:39px;border-radius:12px;background:#7852c6;color:#fff;font-size:16px;font-weight:900;letter-spacing:-1px;flex:none;box-shadow:inset 0 1px 0 #ffffff35}\n.kicker{font-size:11px;color:#a99bbd;margin-top:2px}.top-buttons{display:flex;gap:7px;align-items:center}\nbutton,input{font:inherit}button{color:#eee8fa;background:#2b2338;border:1px solid #443651;border-radius:9px;padding:9px 12px;cursor:pointer;white-space:nowrap;transition:background .12s,border-color .12s}\nbutton:hover{background:#403052;border-color:#8d69c2}button:focus-visible,input:focus-visible{outline:2px solid #c19bff;outline-offset:2px}button:disabled{opacity:.4;cursor:not-allowed}\n.primary{background:#8254df;border-color:#a57af0;color:white;font-weight:700}.primary:hover{background:#9867ed}.ghost{background:transparent;border-color:transparent}.close{font-size:22px;line-height:1;padding:7px 10px}\n.tools{padding:14px 20px 10px}.search-wrap{position:relative}.search-icon{position:absolute;left:12px;top:10px;color:#ad9bc8;font-size:17px;pointer-events:none}\ninput[type=search]{width:100%;background:#120f1b;color:#f3effb;border:1px solid #3b304c;border-radius:10px;padding:10px 12px 10px 34px;outline-offset:1px}\n.line{justify-content:space-between;flex-wrap:wrap;margin-top:10px}.line label{margin-left:auto}label{font-size:12px;color:#c1b4d3;display:flex;align-items:center;gap:6px}input[type=checkbox]{accent-color:#9869e9}\n.body{overflow:auto;overscroll-behavior:contain;padding:0 20px 16px;scrollbar-width:thin;scrollbar-color:#514264 transparent;min-height:120px}\nh2{display:flex;align-items:center;gap:8px;font-size:11px;font-weight:750;letter-spacing:1.15px;color:#cdb9ea;text-transform:uppercase;margin:18px 0 10px}\n.count{color:#a69ab8;font-size:10px;background:#2d2638;padding:2px 6px;border-radius:5px;letter-spacing:0}\n.grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}\n.tile{min-width:0;display:flex;flex-direction:column;align-items:stretch;gap:5px;padding:6px;text-align:left;background:#211b2c;border:1px solid #322940;border-radius:11px;white-space:normal}\n.tile:hover{background:#332646;border-color:#9d73df}.preview{aspect-ratio:1;min-height:56px;background:#15111e;border:1px solid #342942;border-radius:7px;display:grid;place-items:center;overflow:hidden;color:#b79ae9;font-size:16px;font-weight:750}\n.preview img{width:100%;height:100%;object-fit:contain}.filename{font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:1px 2px 0}.size{font-size:10px;color:#a69ab8;padding:0 2px 2px}\n.empty{color:#b6a9c9;font-size:12px;padding:17px 12px;border:1px dashed #493a5a;border-radius:10px;line-height:1.5}\n.status{min-height:17px;font-size:12px;color:#e0c7ff;overflow-wrap:anywhere;margin-bottom:8px}\n.footer{padding:12px 20px 15px;border-top:1px solid #30283c;background:#1d1829}.actions{flex-wrap:wrap;justify-content:space-between}.small{font-size:12px;padding:7px 9px}.sub{color:#a99bbd;font-size:11px;margin-top:8px;line-height:1.4}\n.overlay{position:fixed;inset:0;background:#08061055;display:grid;place-items:center;z-index:2147483647}\n.popup .panel{width:460px;max-height:590px;border:0;border-radius:0;box-shadow:none}.popup .grid{grid-template-columns:repeat(4,minmax(0,1fr))}\n@media(max-width:520px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}.brand{font-size:15px}.top,.tools,.footer{padding-left:13px;padding-right:13px}.body{padding-left:13px;padding-right:13px}.top-buttons{gap:4px}.kicker{display:none}}\n@media(prefers-reduced-motion:reduce){button{transition:none}}";
  const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;};
  async function send(op,args={}){const r=await api.runtime.sendMessage({op,...args});if(!r?.ok)throw Error(r?.error||'Extension is unavailable. Reload the page.');return r.value;}
  const trusted=(fn)=>e=>{if(e.isTrusted)fn(e);};
  function mount(root,{target=null,onClose=()=>{},browse=()=>{},popup=false}={}) {
    try{const sheet=new CSSStyleSheet();sheet.replaceSync(css);root.adoptedStyleSheets=[sheet];}catch{const style=el('style');style.textContent=css;root.append(style);}
    const shell=el('div',popup?'popup':'overlay'), panel=el('section','panel');shell.append(panel);root.append(shell);
    panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Zen QuickFiles');
    const top=el('div','top'), brand=el('div','brand-wrap'), words=el('div'), topButtons=el('div','top-buttons');
    brand.append(el('div','mark','ZQ'),words);words.append(el('div','brand','Zen QuickFiles'),el('div','kicker',target?'Choose a file to attach':'Your recent files, in one place'));top.append(brand,topButtons);
    function button(label,fn,cls){const b=el('button',cls,label);b.type='button';b.addEventListener('click',trusted(fn));return b;}
    if(target)topButtons.append(button('Browse files',browse,'primary'));
    if(!popup){const x=button('×',onClose,'ghost close');x.setAttribute('aria-label','Close picker');topButtons.append(x);}panel.append(top);
    const tools=el('div','tools'), searchWrap=el('div','search-wrap');searchWrap.append(el('span','search-icon','⌕'));tools.append(searchWrap);panel.append(tools);
    const search=el('input');search.type='search';search.placeholder='Search files…';search.setAttribute('aria-label','Search files');searchWrap.append(search);
    const line=el('div','line'), read=button('Read clipboard',()=>capture()), auto=el('input');auto.type='checkbox';
    const label=el('label');label.append(auto,document.createTextNode('Read on open'));line.append(read,label);tools.append(line);
    const clipTitle=el('h2','','Clipboard'), clip=el('div','grid'), downTitle=el('h2','','Recent downloads'), down=el('div','grid');
    const body=el('div','body');body.append(clipTitle,clip,downTitle,down);panel.append(body);
    const status=el('div','status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    const footer=el('div','footer'), actions=el('div','actions');footer.append(status,actions);panel.append(footer);
    const file=el('input');file.type='file';file.multiple=true;file.hidden=true;panel.append(file);
    
    actions.append(button('Add to history',()=>file.click(),'small'),button('Clear history',async()=>{try{await send('clear');await refresh();status.textContent='History cleared.';}catch(e){status.textContent=e.message;}},'small'));
    const access=button('Enable download file access',async()=>{try{const ok=await api.permissions.request({origins:['file:///*']});status.textContent=ok?'Permission granted. Chromium may also require Allow access to file URLs in extension settings.':'Permission not granted. Use Browse files.';}catch{status.textContent='This browser does not support local download reads. Use Browse files.';}},'small');
    footer.append(el('div','sub','Files stay local. Paste images here with Ctrl+V.'));if(popup)footer.append(access);else footer.append(el('div','sub','To enable local download reads, open the Zen QuickFiles toolbar popup.'));
    let state={files:[],downloads:[],auto:false},busy=false,refreshId=0;
    function tile(item,source){
      const compatible=!target||C.accept(item.name,item.type,target.accept);
      const b=button('',()=>choose(item,source),'tile');b.setAttribute('aria-label',item.name);b.disabled=!compatible;b.title=item.name+(compatible?'':' — not accepted by this upload field');
      const p=el('div','preview');
      if(item.thumb&&/^data:image\/(png|jpeg|webp);base64,/.test(item.thumb)){const img=el('img');img.alt='';img.loading='lazy';img.src=item.thumb;p.append(img);}
      else p.textContent=(item.name.includes('.')?item.name.split('.').pop():'FILE').toUpperCase().slice(0,5);
      b.append(p,el('span','filename',item.name),el('span','size',C.size(item.size)));return b;
    }
    function render(){
      const q=search.value.trim().toLowerCase();
      for(const [grid,items,source,heading] of [[clip,state.files,'cached',clipTitle],[down,state.downloads,'download',downTitle]]){
        grid.replaceChildren();const found=items.filter(x=>x.name.toLowerCase().includes(q));heading.replaceChildren(document.createTextNode(source==='cached'?'Clipboard':'Recent downloads'),el('span','count',String(found.length)));
        if(!found.length){const empty=el('div','empty',q?'No matching files':source==='cached'?'No clipboard files yet. Copy an image, then select Read clipboard or press Ctrl+V.':'No recent downloads');empty.style.gridColumn='1/-1';grid.append(empty);}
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
    if(!popup){panel.setAttribute('aria-modal','true');shell.addEventListener('click',trusted(e=>{if(e.target===shell)onClose();}));shell.addEventListener('keydown',trusted(e=>{if(e.key==='Escape'){e.stopPropagation();onClose();}}));}
    search.focus({preventScroll:true});
    refresh().then(()=>{if(target&&state.auto)capture();}).catch(e=>status.textContent=e.message);
  }
  globalThis.QFPanel={mount};
})();
