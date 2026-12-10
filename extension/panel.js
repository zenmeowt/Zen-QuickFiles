/* Shared popup and in-page picker. All file selection requires a trusted user action. */
(() => {
  'use strict';
  const api=globalThis.browser||chrome,C=QFCore;
  const css=":host{all:initial;color-scheme:dark;font:14px system-ui,sans-serif;color:#f4f0ff}\n*{box-sizing:border-box}\n.panel{font:14px system-ui,-apple-system,sans-serif;color:#f4f0ff;background:#191622;border:1px solid #403651;border-radius:18px;width:min(690px,calc(100vw - 32px));height:min(82vh,760px);max-height:min(82vh,760px);display:flex;flex-direction:column;overflow:hidden;box-shadow:0 24px 90px #000a;text-align:left}\n.top,.line,.actions,.brand-wrap{display:flex;align-items:center;gap:10px}\n.top{padding:18px 20px 14px;justify-content:space-between;border-bottom:1px solid #30283c}\n.brand-wrap{min-width:0}.brand{font-size:18px;font-weight:750;letter-spacing:-.6px;white-space:nowrap}\n.mark{display:grid;place-items:center;width:39px;height:39px;border-radius:12px;background:#7852c6;color:#fff;font-size:16px;font-weight:900;letter-spacing:-1px;flex:none;box-shadow:inset 0 1px 0 #ffffff35}\n.kicker{font-size:11px;color:#a99bbd;margin-top:2px}.top-buttons{display:flex;gap:7px;align-items:center}\nbutton,input{font:inherit}button{color:#eee8fa;background:#2b2338;border:1px solid #443651;border-radius:9px;padding:9px 12px;cursor:pointer;white-space:nowrap;transition:background .12s,border-color .12s}\nbutton:hover{background:#403052;border-color:#8d69c2}button:focus-visible,input:focus-visible{outline:2px solid #c19bff;outline-offset:2px}button:disabled{opacity:.4;cursor:not-allowed}\n.primary{background:#8254df;border-color:#a57af0;color:white;font-weight:700}.primary:hover{background:#9867ed}.ghost{background:transparent;border-color:transparent}.close{font-size:22px;line-height:1;padding:7px 10px}\n.tools{padding:14px 20px 10px}.search-wrap{position:relative}.search-icon{position:absolute;left:12px;top:10px;color:#ad9bc8;font-size:17px;pointer-events:none}\ninput[type=search]{width:100%;background:#120f1b;color:#f3effb;border:1px solid #3b304c;border-radius:10px;padding:10px 12px 10px 34px;outline-offset:1px}\n.line{justify-content:space-between;flex-wrap:wrap;margin-top:10px}.line label{margin-left:auto}label{font-size:12px;color:#c1b4d3;display:flex;align-items:center;gap:6px}input[type=checkbox]{accent-color:#9869e9}\n.body{overflow:auto;overscroll-behavior:contain;padding:0 20px 16px;scrollbar-width:thin;scrollbar-color:#514264 transparent;min-height:0;flex:1}\nh2{display:flex;align-items:center;gap:8px;font-size:11px;font-weight:750;letter-spacing:1.15px;color:#cdb9ea;text-transform:uppercase;margin:18px 0 10px}\n.count{color:#a69ab8;font-size:10px;background:#2d2638;padding:2px 6px;border-radius:5px;letter-spacing:0}\n.grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}\n.tile{min-width:0;display:flex;flex-direction:column;align-items:stretch;gap:5px;padding:6px;text-align:left;background:#211b2c;border:1px solid #322940;border-radius:11px;white-space:normal}\n.tile:hover{background:#332646;border-color:#9d73df}.preview{aspect-ratio:1;min-height:56px;background:#15111e;border:1px solid #342942;border-radius:7px;display:grid;place-items:center;overflow:hidden;color:#b79ae9;font-size:16px;font-weight:750}\n.preview img{width:100%;height:100%;object-fit:contain}.filename{font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:1px 2px 0}.size{font-size:10px;color:#a69ab8;padding:0 2px 2px}\n.empty{color:#b6a9c9;font-size:12px;padding:17px 12px;border:1px dashed #493a5a;border-radius:10px;line-height:1.5}\n.status{min-height:17px;font-size:12px;color:#e0c7ff;overflow-wrap:anywhere;margin-bottom:8px}\n.footer{padding:12px 20px 15px;border-top:1px solid #30283c;background:#1d1829}.actions{flex-wrap:wrap;justify-content:space-between}.small{font-size:12px;padding:7px 9px}.sub{color:#a99bbd;font-size:11px;margin-top:8px;line-height:1.4}\n.overlay{position:fixed;inset:0;background:#08061055;display:grid;place-items:center;z-index:2147483647}\n.popup .panel{width:460px;height:570px;max-height:590px;border:0;border-radius:0;box-shadow:none}.popup .grid{grid-template-columns:repeat(4,minmax(0,1fr))}\n@media(max-width:520px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}.brand{font-size:15px}.top,.tools,.footer{padding-left:13px;padding-right:13px}.body{padding-left:13px;padding-right:13px}.top-buttons{gap:4px}.kicker{display:none}}\n@media(prefers-reduced-motion:reduce){button{transition:none}}";
  const selectionCSS='.tile{position:relative}.tile[aria-pressed=true]{background:#3c2859;border-color:#b08aff;box-shadow:0 0 0 1px #b08aff}.tick{position:absolute;right:10px;top:10px;width:22px;height:22px;border-radius:7px;border:1px solid #827197;background:#181321;color:transparent;display:grid;place-items:center;font-weight:800;font-size:15px}.tile[aria-pressed=true] .tick{background:#a276f6;border-color:#c4a2ff;color:#fff}.selection-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px;padding-top:12px;border-top:1px solid #30283c}.selection-label{color:#d2c3e7;font-size:12px}.selection-buttons{display:flex;gap:8px}.confirm{min-width:96px}.status{min-height:28px;max-height:28px;overflow:auto}.status:empty{min-height:28px;margin-bottom:8px}.footer,.top,.tools{flex:none}';
  const displayCSS="\n/* Settings share the same renderer in the toolbar popup and website picker. */\n.panel .grid,.popup .panel .grid{grid-template-columns:repeat(auto-fill,minmax(min(100%,var(--tile-size,120px)),1fr))}\n.panel .preview{min-height:0;position:relative}\n.preview .type-label{font-size:15px;letter-spacing:.4px}\n.preview.has-thumb .type-label{display:none}\n.panel[data-previews=false] .preview img{display:none}\n.panel[data-previews=false] .preview .type-label{display:block}\n.panel[data-sizes=false] .size{display:none}\n.panel[data-layout=list] .grid{grid-template-columns:minmax(0,1fr);gap:6px}\n.panel[data-layout=list] .tile{display:grid;grid-template-columns:44px minmax(0,1fr) auto;align-items:center;gap:10px;padding:6px 37px 6px 7px;min-height:58px}\n.panel[data-layout=list] .preview{width:44px;height:44px;aspect-ratio:1;min-height:0}\n.panel[data-layout=list] .preview .type-label{font-size:11px}\n.panel[data-layout=list] .filename{font-size:12px;padding:0}\n.panel[data-layout=list] .size{font-size:11px;padding:0;white-space:nowrap}\n.panel[data-layout=list] .tick{top:50%;right:9px;transform:translateY(-50%)}\n.panel[data-layout=list][data-sizes=false] .tile{grid-template-columns:44px minmax(0,1fr)}\n.settings-trigger{font-size:20px;line-height:1;padding:8px 10px}\n.settings-trigger[aria-expanded=true]{background:#493564;border-color:#a276f6}\n.settings-box{padding:14px;margin:5px 0 12px;background:#211b2c;border:1px solid #453551;border-radius:12px}\n.settings-box[hidden]{display:none}\n.settings-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px}\n.settings-title{font-size:14px;font-weight:750}\n.settings-note{color:#a99bbd;font-size:11px;line-height:1.45;margin:6px 0 0}\n.settings-row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:10px 0}\n.settings-label{font-size:12px;color:#d9cee7;font-weight:600}\n.settings-options{display:flex;gap:4px;flex-wrap:wrap}\n.settings-options button,.setting-toggle{font-size:11px;padding:6px 8px}\n.settings-options button[aria-pressed=true],.setting-toggle[aria-pressed=true]{background:#4a336d;border-color:#ad82f7;color:#fff}\n.setting-toggle{min-width:50px}\n.settings-slider{display:grid;grid-template-columns:minmax(0,1fr) 58px;align-items:center;gap:10px;flex:1;min-width:160px}\n.settings-slider input{width:100%;margin:4px 0;accent-color:#a276f6;cursor:ew-resize;touch-action:pan-y}\n.settings-slider input:disabled{opacity:.35;cursor:not-allowed}\n.settings-value{font:600 12px system-ui;text-align:right;color:#cdb9ea;font-variant-numeric:tabular-nums}\n.settings-divider{border:0;border-top:1px solid #423550;margin:12px 0}\n.panel[data-theme=light]{color-scheme:light;color:#292238;background:#f9f7fc;border-color:#c8bcdb;box-shadow:0 24px 90px #0006}\n.panel[data-theme=light] .top,.panel[data-theme=light] .footer,.panel[data-theme=light] .selection-bar{border-color:#e0d8ec}\n.panel[data-theme=light] .footer{background:#f2edf8}\n.panel[data-theme=light] button{color:#30263e;background:#eee8f5;border-color:#d4c8e3}\n.panel[data-theme=light] button:hover{background:#e3d7f4;border-color:#966bce}\n.panel[data-theme=light] .primary{background:#7145c4;border-color:#7145c4;color:#fff}\n.panel[data-theme=light] .primary:hover{background:#6337ae}\n.panel[data-theme=light] .ghost{background:transparent;border-color:transparent}\n.panel[data-theme=light] .kicker,.panel[data-theme=light] .sub,.panel[data-theme=light] .size,.panel[data-theme=light] .settings-note{color:#6e5d83}\n.panel[data-theme=light] h2,.panel[data-theme=light] .settings-value{color:#664698}\n.panel[data-theme=light] .count{color:#664698;background:#eae1f4}\n.panel[data-theme=light] label,.panel[data-theme=light] .selection-label,.panel[data-theme=light] .settings-label{color:#504360}\n.panel[data-theme=light] input[type=search]{background:#fff;border-color:#cfc2e1;color:#292238}\n.panel[data-theme=light] .search-icon{color:#725a94}\n.panel[data-theme=light] .tile{background:#fff;border-color:#e0d7eb}\n.panel[data-theme=light] .tile:hover{background:#f1e9fc;border-color:#a276e4}\n.panel[data-theme=light] .tile[aria-pressed=true]{background:#ede2ff;border-color:#8655d2;box-shadow:0 0 0 1px #8655d2}\n.panel[data-theme=light] .preview{background:#f1ecf7;border-color:#e3daee;color:#7653ad}\n.panel[data-theme=light] .tick{background:#fff;border-color:#b9a8d1}\n.panel[data-theme=light] .tile[aria-pressed=true] .tick{background:#8655d2;border-color:#8655d2;color:white}\n.panel[data-theme=light] .empty{color:#6e5d83;border-color:#c8b7dc}\n.panel[data-theme=light] .status{color:#623d96}\n.panel[data-theme=light] .settings-box{background:#f4effa;border-color:#d9cce9}\n.panel[data-theme=light] .settings-divider{border-color:#ded3eb}\n.panel[data-theme=light] .settings-options button[aria-pressed=true],.panel[data-theme=light] .setting-toggle[aria-pressed=true],.panel[data-theme=light] .settings-trigger[aria-expanded=true]{background:#e2d3fa;border-color:#9d77d9;color:#492578}\n@media(max-width:440px){.settings-options button,.setting-toggle{padding:6px}.settings-box{padding:10px}.settings-trigger{padding:7px}.top-buttons{gap:3px}}\n";
  const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;};
  async function send(op,args={}){const r=await api.runtime.sendMessage({op,...args});if(!r?.ok)throw Error(r?.error||'Extension is unavailable. Reload the page.');return r.value;}
  const trusted=(fn)=>e=>{if(e.isTrusted)fn(e);};
  function mount(root,{target=null,onClose=()=>{},browse=()=>{},popup=false,resolveTarget=()=>target,isolate=false}={}) {
    try{const sheet=new CSSStyleSheet();sheet.replaceSync(css+selectionCSS+displayCSS);root.adoptedStyleSheets=[sheet];}catch{const style=el('style');style.textContent=css+selectionCSS+displayCSS;root.append(style);}
    const shell=el('div',popup?'popup':'overlay'), panel=el('section','panel');shell.append(panel);root.append(shell);
    panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Zen QuickFiles');
    const top=el('div','top'), brand=el('div','brand-wrap'), words=el('div'), topButtons=el('div','top-buttons');
    brand.append(el('div','mark','ZQ'),words);words.append(el('div','brand','Zen QuickFiles'),el('div','kicker',target?'Choose a file to attach':'Your recent files, in one place'));top.append(brand,topButtons);
    const handlers=new WeakMap();
    function button(label,fn,cls){const b=el('button',cls,label);b.type='button';handlers.set(b,fn);b.addEventListener('click',trusted(fn));return b;}
    const settingsButton=button('⚙',()=>toggleSettings(),'ghost settings-trigger');
    settingsButton.setAttribute('aria-label','Settings');
    settingsButton.setAttribute('title','Settings');
    settingsButton.setAttribute('aria-expanded','false');
    settingsButton.setAttribute('data-qf-settings','');
    settingsButton.disabled=true;
    topButtons.append(settingsButton);
    if(target)topButtons.append(button('Browse files',()=>{try{browse();}catch(e){status.textContent=e.message;}},'primary'));
    if(!popup){const x=button('×',onClose,'ghost close');x.setAttribute('aria-label','Close picker');topButtons.append(x);}panel.append(top);
    const tools=el('div','tools'), searchWrap=el('div','search-wrap');searchWrap.append(el('span','search-icon','⌕'));tools.append(searchWrap);panel.append(tools);
    const search=el('input');search.type='search';search.placeholder='Search files…';search.setAttribute('aria-label','Search files');searchWrap.append(search);
    const line=el('div','line'), read=button('Read clipboard',()=>capture()), auto=el('input');auto.type='checkbox';
    const label=el('label');auto.checked=true;label.append(auto,document.createTextNode('Auto-read clipboard'));line.append(read,label);tools.append(line);
    const clipTitle=el('h2','','Clipboard'), clip=el('div','grid'), downTitle=el('h2','','Recent downloads'), down=el('div','grid');
    const body=el('div','body');body.append(clipTitle,clip,downTitle,down);panel.append(body);
    const status=el('div','status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    const footer=el('div','footer'), actions=el('div','actions');footer.append(status,actions);panel.append(footer);
    const file=el('input');file.type='file';file.multiple=true;file.hidden=true;panel.append(file);
    
    actions.append(button('Add to history',()=>{if(!busy)file.click();},'small'),button('Clear history',async()=>{if(busy)return;try{await send('clear');liveFiles.clear();for(const [key,item] of selection)if(item.source==='cached')selection.delete(key);await refresh();status.textContent='History cleared.';}catch(e){status.textContent=e.message;}},'small'));
    const access=button('Enable download file access',async()=>{try{const ok=await api.permissions.request({origins:['file:///*']});status.textContent=ok?'Permission granted. Chromium may also require Allow access to file URLs in extension settings.':'Permission not granted. Use Browse files.';}catch{status.textContent='This browser does not support local download reads. Use Browse files.';}},'small');
    footer.append(el('div','sub','Files stay local. Paste images here with Ctrl+V.'));if(popup)footer.append(access);else footer.append(el('div','sub','To enable local download reads, open the Zen QuickFiles toolbar popup.'));
    let state={files:[],downloads:[],auto:true},busy=false,refreshId=0;
    let prefs=C.normalizePrefs(), saveQueue=Promise.resolve();
    const settingsBox=el('section','settings-box');
    settingsBox.hidden=true;settingsBox.setAttribute('aria-label','Picker settings');
    body.prepend(settingsBox);
    const settingsHead=el('div','settings-head');
    settingsHead.append(el('div','settings-title','Customize your picker'));
    const reset=button('Reset display',()=>changePrefs(C.normalizePrefs()),'small ghost');
    reset.setAttribute('data-qf-reset','');settingsHead.append(reset);settingsBox.append(settingsHead);
    const groups=new Map();
    function choices(key,label,values){
      const row=el('div','settings-row'), options=el('div','settings-options');
      row.append(el('span','settings-label',label),options);
      for(const [value,text] of values){
        const b=button(text,()=>changePrefs({[key]:value}),'small');
        b.setAttribute('data-qf-option',key+':'+value);
        b.setAttribute('aria-pressed','false');
        options.append(b);
      }
      groups.set(key,options);settingsBox.append(row);
    }
    choices('layout','View',[['grid','Grid'],['list','List']]);
    const sliderRow=el('div','settings-row'), sliderWrap=el('div','settings-slider'), slider=el('input'), sliderValue=el('span','settings-value');
    slider.type='range';slider.min='80';slider.max='200';slider.step='10';slider.value='120';
    slider.setAttribute('aria-label','Grid tile size');slider.setAttribute('data-qf-grid-size','');
    sliderValue.setAttribute('aria-live','polite');
    sliderWrap.append(slider,sliderValue);sliderRow.append(el('span','settings-label','Grid tile size'),sliderWrap);settingsBox.append(sliderRow);
    choices('theme','Theme',[['dark','Dark'],['light','Light'],['system','System']]);
    choices('sort','Sort by',[['recent','Newest'],['oldest','Oldest'],['name','A–Z'],['name-desc','Z–A'],['largest','Largest'],['smallest','Smallest']]);
    settingsBox.append(el('hr','settings-divider'));
    const toggles=new Map();
    function toggle(key,label,onClick){
      const row=el('div','settings-row'),b=button('On',onClick,'setting-toggle');
      b.setAttribute('aria-label',label);b.setAttribute('data-qf-toggle',key);
      row.append(el('span','settings-label',label),b);settingsBox.append(row);toggles.set(key,b);
    }
    toggle('previews','Image thumbnails',()=>changePrefs({previews:!prefs.previews}));
    toggle('sizes','File-size labels',()=>changePrefs({sizes:!prefs.sizes}));
    toggle('hideIncompatible','Hide incompatible files',()=>changePrefs({hideIncompatible:!prefs.hideIncompatible}));
    toggle('auto','Auto-read clipboard',()=>{auto.checked=!auto.checked;updateAuto();paintSettings();});
    settingsBox.append(el('p','settings-note','Display preferences are saved automatically. Clipboard always stays above Recent Downloads.'));
    function toggleSettings(){
      settingsBox.hidden=!settingsBox.hidden;
      settingsButton.setAttribute('aria-expanded',String(!settingsBox.hidden));
      body.scrollTop=0;
    }
    function paintSettings(){
      const theme=prefs.theme==='system'?(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):prefs.theme;
      panel.dataset.layout=prefs.layout;panel.dataset.theme=theme;
      panel.dataset.previews=String(prefs.previews);panel.dataset.sizes=String(prefs.sizes);
      panel.dataset.sort=prefs.sort;panel.dataset.gridSize=String(prefs.gridSize);
      panel.style.setProperty('--tile-size',prefs.gridSize+'px');
      slider.value=String(prefs.gridSize);sliderValue.textContent=prefs.gridSize+' px';
      slider.disabled=prefs.layout==='list';
      sliderRow.setAttribute('aria-disabled',String(slider.disabled));
      for(const [key,group] of groups)for(const b of group.children)b.setAttribute('aria-pressed',String(b.getAttribute('data-qf-option')===key+':'+prefs[key]));
      for(const [key,b] of toggles){const value=key==='auto'?auto.checked:prefs[key];b.textContent=value?'On':'Off';b.setAttribute('aria-pressed',String(value));}
    }
    function changePrefs(patch){
      const before=prefs;prefs=C.normalizePrefs({...prefs,...patch});paintSettings();
      if(before.sort!==prefs.sort||before.hideIncompatible!==prefs.hideIncompatible)render();
      const snapshot={...prefs};
      // Serialize preference writes; a rapid slider drag cannot overwrite newer values.
      saveQueue=saveQueue.catch(()=>{}).then(()=>api.storage.local.set({qfAppearance:snapshot})).catch(e=>{status.textContent='Could not save settings: '+e.message;});
    }
    function readSlider(){if(!slider.disabled&&Number(slider.value)!==prefs.gridSize)changePrefs({gridSize:Number(slider.value)});}
    slider.addEventListener('input',trusted(readSlider));
    slider.addEventListener('change',trusted(readSlider));
    paintSettings();
    const selection=new Map(), liveFiles=new Map();
    const keyOf=(item,source)=>source+':'+item.id;
    const selectionBar=el('div','selection-bar'), selectionLabel=el('span','selection-label'), selectionButtons=el('div','selection-buttons');
    const confirm=button('OK',()=>attach(),'primary confirm');confirm.setAttribute('data-qf-confirm','');
    const cancel=button('Cancel',()=>onClose(),'ghost');selectionButtons.append(cancel,confirm);selectionBar.append(selectionLabel,selectionButtons);
    if(target)footer.append(selectionBar);
    function syncSelection(){
      selectionLabel.textContent=selection.size?selection.size+' file'+(selection.size===1?'':'s')+' selected':target?.multiple?'Select one or more files':'Select one file';
      confirm.textContent=selection.size?'OK ('+selection.size+')':'OK';confirm.disabled=busy||!selection.size;
      for(const tile of panel.querySelectorAll('[data-qf-key]'))tile.setAttribute('aria-pressed',String(selection.has(tile.getAttribute('data-qf-key'))));
    }
    function setBusy(value){busy=value;read.disabled=value;syncSelection();}
    syncSelection();
    function tile(item,source){
      const compatible=!target||C.accept(item.name,item.type,target.accept);
      const b=button('',()=>choose(item,source),'tile');b.setAttribute('aria-label',item.name);
      if(target){const key=keyOf(item,source);b.setAttribute('data-qf-key',key);b.setAttribute('aria-pressed',String(selection.has(key)));const tick=el('span','tick','✓');tick.setAttribute('aria-hidden','true');b.append(tick);}b.disabled=!compatible;b.title=item.name+(compatible?'':' — not accepted by this upload field');
      const p=el('div','preview');
      p.append(el('span','type-label',(item.name.includes('.')?item.name.split('.').pop():'FILE').toUpperCase().slice(0,5)));
      if(item.thumb&&/^data:image\/(png|jpeg|webp);base64,/.test(item.thumb)){const img=el('img');img.alt='';img.loading='lazy';img.src=item.thumb;p.classList.add('has-thumb');p.append(img);}
      b.append(p,el('span','filename',item.name),el('span','size',C.size(item.size)));return b;
    }
    function render(){
      const q=search.value.trim().toLowerCase();
      for(const [grid,items,source,heading] of [[clip,state.files,'cached',clipTitle],[down,state.downloads,'download',downTitle]]){
        grid.replaceChildren();const found=C.sortItems(items.filter(x=>x.name.toLowerCase().includes(q)&&(!prefs.hideIncompatible||!target||C.accept(x.name,x.type,target.accept))),prefs.sort);heading.replaceChildren(document.createTextNode(source==='cached'?'Clipboard':'Recent downloads'),el('span','count',String(found.length)));
        if(!found.length){const empty=el('div','empty',q?'No matching files':source==='cached'?'No clipboard files yet. Copy an image, or paste it here with Ctrl+V.':'No recent downloads');empty.style.gridColumn='1/-1';grid.append(empty);}
        else for(const item of found)grid.append(tile(item,source));
      }
    }
    async function refresh(){const id=++refreshId;const next=await send('list');if(id!==refreshId)return;state=next;auto.checked=state.auto;paintSettings();render();syncSelection();}
    async function thumb(blob) {
      if(!/^image\/(png|jpeg|gif|webp)$/.test(blob.type))return null;
      let img;
      try{img=await createImageBitmap(blob);const canvas=document.createElement('canvas');const scale=Math.min(1,160/Math.max(img.width,img.height));canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/jpeg',.75);}catch{return null;}finally{img?.close();}
    }
    async function store(blob,filename){
      if(!blob.size||blob.size>16*1024*1024)throw Error('Cache limit: 16 MB per file. Use Browse files for larger files.');
      const data=C.base64(new Uint8Array(await blob.arrayBuffer()));
      const entry=await send('cache',{name:filename,type:blob.type,data,thumb:await thumb(blob),clipboard:filename.startsWith('Clipboard-')});
      // Retain the actual current-session bytes, even if history is evicted in another tab.
      liveFiles.set(entry.id,{name:entry.name,type:entry.type,data});
      while(liveFiles.size>12)liveFiles.delete(liveFiles.keys().next().value);
      return entry;
    }
    async function run(fn){if(busy)return;setBusy(true);try{await fn();await refresh();}catch(e){status.textContent=e.message||'Operation failed.';}finally{setBusy(false);}}
    function capture(automatic=false){return run(async()=>{
      let files=[],blocked=false,skipped=0;
      try{files=await QFClipboard.readAsync();}catch{blocked=true;}
      if(!files.length){
        try{
          const result=await send('clipboard');skipped=result.skipped||0;
          files=result.items.map(x=>new File([C.bytes(x.data)],x.name,{type:x.type}));
          blocked=false;
        }catch{ /* The focused page or extension clipboard context may be restricted. */ }
      }
      let count=0,errors=[];
      for(const blob of files){
        const filename=blob.name||'Clipboard-'+Date.now()+'.png';
        try{await store(blob,filename.startsWith('Clipboard-')?filename:filename==='image.png'?'Clipboard-'+Date.now()+'.png':filename);count++;}
        catch(e){errors.push(e.message);}
      }
      if(count)status.textContent=count+' clipboard file'+(count===1?'':'s')+' captured.'+(skipped||errors.length?' Some files exceeded the cache limit.':'');
      else if(errors.length)status.textContent=errors[0];
      else if(blocked)status.textContent='Clipboard read blocked. Press Ctrl+V in this picker to add an image.';
      else if(!automatic)status.textContent='No image or file exposed by the clipboard.';
    });}
    file.addEventListener('change',trusted(()=>{const selected=Array.from(file.files||[]);file.value='';run(async()=>{let count=0;for(const f of selected){await store(f,f.name);count++;}status.textContent=count+' file(s) added.';});}));
    function paste(e){const files=Array.from(e.clipboardData?.files||[]);if(!files.length)return;e.preventDefault();e.stopPropagation();run(async()=>{for(const f of files)await store(f,f.name||'Clipboard.png');status.textContent='Clipboard files added.';});}
    shell.addEventListener('paste',trusted(paste));
    async function updateAuto(){const wanted=auto.checked;try{await send('auto',{value:wanted});state.auto=wanted;}catch(e){auto.checked=state.auto;status.textContent=e.message;}finally{paintSettings();}}
    auto.addEventListener('change',trusted(updateAuto));
    search.addEventListener('input',render);
    async function resolveFile(item,source){
      const value=source==='cached'&&liveFiles.has(item.id)?liveFiles.get(item.id):await send(source,{id:item.id});
      if(!value||typeof value.data!=='string')throw Error('File contents are unavailable.');
      return new File([C.bytes(value.data)],value.name,{type:value.type||C.mime(value.name)});
    }
    async function choose(item,source){
      if(busy)return;
      if(target){
        const key=keyOf(item,source);
        if(selection.has(key))selection.delete(key);
        else{
          if(!target.multiple)selection.clear();
          if(selection.size>=50){status.textContent='Select up to 50 files per batch.';return;}
          selection.set(key,{item,source});
        }
        status.textContent='';syncSelection();return;
      }
      setBusy(true);
      try{
        if(source==='download'){await send('show',{id:item.id});status.textContent='Showing download.';return;}
        const f=await resolveFile(item,source);
        const url=URL.createObjectURL(f),a=el('a');a.href=url;a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);status.textContent='Cached file saved.';
      }catch(e){status.textContent=e.message||'Could not open file.';}finally{setBusy(false);}
    }
    async function attach(){
      if(busy||!target||!selection.size)return;
      let upload=resolveTarget();
      if(!upload){status.textContent='The website upload dialog is no longer available. Cancel and reopen it.';return;}
      if(!upload.multiple&&selection.size>1){status.textContent='This upload field accepts one file only.';return;}
      setBusy(true);status.textContent='Preparing selected files…';
      try{
        const transfer=new DataTransfer();let total=0;
        for(const {item,source} of selection.values()){
          let f;
          try{f=await resolveFile(item,source);}catch(e){throw Error(item.name+': '+e.message);}
          if(!C.accept(f.name,f.type,target.accept))throw Error(f.name+': file type is not accepted.');
          total+=f.size;
          if(total>64*1024*1024)throw Error('Selected files exceed 64 MB. Use Browse files for larger batches.');
          transfer.items.add(f);
        }
        if(!root.host.isConnected)throw Error('Picker was closed.');
        upload=resolveTarget();
        if(!upload)throw Error('The website changed its upload dialog. No files were attached.');
        if(!upload.multiple&&transfer.files.length>1)throw Error('This field now accepts only one file.');
        // Assign once, after every selected file has been resolved successfully.
        upload.files=transfer.files;
        upload.dispatchEvent(new Event('input',{bubbles:true,composed:true}));
        upload.dispatchEvent(new Event('change',{bubbles:true,composed:true}));
        onClose();
      }catch(e){status.textContent=e.message||'Could not attach selected files. Use Browse files.';}finally{setBusy(false);}
    }
    if(!popup){panel.setAttribute('aria-modal','true');if(!isolate)shell.addEventListener('click',trusted(e=>{if(e.target===shell)onClose();}));shell.addEventListener('keydown',trusted(e=>{if(e.key==='Escape'){e.stopPropagation();onClose();}}));}
    search.focus({preventScroll:true});
    // Read the setting independently of the slower downloads query. Default ON.
    api.storage.local.get(['auto','qfAppearance']).then(settings=>{prefs=C.normalizePrefs(settings.qfAppearance);auto.checked=settings.auto!==false;state.auto=auto.checked;paintSettings();settingsButton.disabled=false;if(auto.checked)return capture(true);return refresh();}).catch(e=>{settingsButton.disabled=false;status.textContent=e.message;});
    // Window capture shields the private shadow from the website; route only real
    // user clicks to our registered controls, never page-generated events.
    return {
      activate(e){
        if(!e.isTrusted)return;
        const hit=e.detail===0?root.activeElement:root.elementFromPoint(e.clientX,e.clientY);
        const b=hit?.closest?.('button');
        if(b&&handlers.has(b)){e.preventDefault();if(!b.disabled)handlers.get(b)(e);return;}
        if(hit===auto||hit?.closest?.('label')===label){
          // The checkbox has already received native pre-activation when directly clicked.
          e.preventDefault();const wanted=hit===auto?auto.checked:!auto.checked;
          queueMicrotask(()=>{auto.checked=wanted;updateAuto();});
          return;
        }
        if(hit===search)search.focus({preventScroll:true});
      },
      paste,
      input(){if(root.activeElement===search)render();else if(root.activeElement===slider)readSlider();}
    };
  }
  globalThis.QFPanel={mount};
})();
