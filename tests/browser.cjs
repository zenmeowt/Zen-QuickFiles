// Browser-level regression for direct input, custom buttons, showPicker and native fallback.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {createServer}=require('node:http');
const {mkdtemp,rm}=require('node:fs/promises');
const {tmpdir}=require('node:os');
const path=require('node:path');
const html='<!doctype html><meta charset="utf-8"><input id="direct" type="file"><div id="modal" role="dialog"><input id="hidden" type="file" multiple hidden><button id="custom">Browse files</button><button id="picker">Show picker</button></div><input id="folder" type="file" webkitdirectory><script>custom.onclick=()=>document.querySelector("#hidden").click();picker.onclick=()=>document.querySelector("#hidden").showPicker();window.seen=0;window.autoClose=false;window.addEventListener("pointerdown",e=>{if(window.autoClose){window.seen++;if(!document.querySelector("#modal").contains(e.target))document.querySelector("#modal").remove();}},true);document.addEventListener("click",e=>{if(window.autoClose){window.seen++;if(!document.querySelector("#modal").contains(e.target))document.querySelector("#modal").remove();}},true);</script>';
(async()=>{
 const server=createServer((req,res)=>{res.setHeader('Content-Type','text/html');res.end(html);});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const profile=await mkdtemp(path.join(tmpdir(),'zen-qf-'));
 let context;
 try{
  const fsTest=require('node:fs/promises');
  const ext=path.join(profile,'extension');await fsTest.cp(path.resolve('dist/chromium'),ext,{recursive:true});
  // Test-only pre-grant, equivalent to explicitly authorized file URL access.
  const manifestPath=path.join(ext,'manifest.json');const manifest=JSON.parse(await fsTest.readFile(manifestPath,'utf8'));
  manifest.host_permissions=['file:///*'];manifest.optional_host_permissions=[];await fsTest.writeFile(manifestPath,JSON.stringify(manifest));
  context=await chromium.launchPersistentContext(profile,{channel:'chromium',headless:true,args:['--disable-extensions-except='+ext,'--load-extension='+ext]});
  const page=await context.newPage();page.setDefaultTimeout(8000);
  // Seed a real v1 database before the first picker opens.
  const seedWorker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');
  await seedWorker.evaluate(async()=>{
    const d=await new Promise((resolve,reject)=>{
      const req=indexedDB.open('zen-quickfiles',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('files',{keyPath:'id'});
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
    await new Promise((resolve,reject)=>{
      const tx=d.transaction('files','readwrite');
      tx.objectStore('files').put({id:'legacy-test',name:'legacy.txt',type:'text/plain',size:3,time:1,thumb:null,data:'YWJj'});
      tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error);
    });
    d.close();
  });
  await page.goto('http://127.0.0.1:'+server.address().port);
  const host=page.locator('[data-zen-quickfiles-picker]');
  await context.grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(page.url()).origin});
  const cdp=await context.newCDPSession(page);
  await cdp.send('DOM.enable');
  function attr(node,name){const a=node.attributes||[];for(let i=0;i<a.length;i+=2)if(a[i]===name)return a[i+1];return undefined;}
  function find(node,predicate){
    const matches=[];if(predicate(node))matches.push(node);
    for(const child of [...(node.children||[]),...(node.shadowRoots||[])])matches.push(...find(child,predicate));
    return matches;
  }
  async function pickerNodes(predicate){
    const {root}=await cdp.send('DOM.getDocument',{depth:-1,pierce:true});
    const hosts=find(root,n=>attr(n,'data-zen-quickfiles-picker')!==undefined);
    return hosts.flatMap(n=>find(n,predicate));
  }
  async function waitNodes(predicate,min=1){
    for(let i=0;i<80;i++){const nodes=await pickerNodes(predicate);if(nodes.length>=min)return nodes;await page.waitForTimeout(100);}
    throw Error('Picker control not found: '+predicate);
  }
  async function clickNode(node){
    const {model}=await cdp.send('DOM.getBoxModel',{nodeId:node.nodeId});
    const q=model.border;await page.mouse.click((q[0]+q[4])/2,(q[1]+q[5])/2);
  }
  async function control(attribute,value){
    const nodes=await waitNodes(n=>attr(n,attribute)!==undefined&&(value===undefined||attr(n,attribute)===value));
    await cdp.send('DOM.scrollIntoViewIfNeeded',{nodeId:nodes[0].nodeId});
    return nodes[0];
  }
  async function clickControl(attribute,value){await clickNode(await control(attribute,value));}
  const panelNode=()=>waitNodes(n=>attr(n,'role')==='dialog'&&attr(n,'data-layout')!==undefined).then(n=>n[0]);
  async function waitAppearance(key,value){
    for(let i=0;i<80;i++){if(attr(await panelNode(),key)===String(value))return;await page.waitForTimeout(100);}
    throw Error('Appearance did not update: '+key+'='+value);
  }
  async function geometry(node,fn){
    const {object}=await cdp.send('DOM.resolveNode',{nodeId:node.nodeId});
    try{
      const r=await cdp.send('Runtime.callFunctionOn',{objectId:object.objectId,functionDeclaration:fn,returnByValue:true});
      if(r.exceptionDetails)throw Error('Geometry evaluation failed');
      return r.result.value;
    }finally{await cdp.send('Runtime.releaseObject',{objectId:object.objectId});}
  }
  const expectedLogo='data:image/png;base64,'+require('node:fs').readFileSync(path.join(ext,'icons/icon-128.png')).toString('base64');
  async function verifyBrand(){
    const node=await panelNode();
    for(let i=0;i<80;i++){
      const info=await geometry(node,String(function(){
        const mark=this.querySelector('.mark'),img=mark.querySelector('img');
        const r=mark.getBoundingClientRect();
        return {src:img?.getAttribute('src'),loaded:img?.naturalWidth===128&&mark.dataset.loaded==='true',
          visible:img&&getComputedStyle(img).visibility==='visible',text:mark.textContent.trim(),w:r.width,h:r.height};
      }));
      assert.equal(info.text,'','Header must not contain a text logo');
      assert.equal(info.src,expectedLogo,'Header must use the actual packaged logo');
      if(info.loaded&&info.visible){assert.ok(info.w>=36&&info.w<=40&&info.w===info.h);return;}
      await page.waitForTimeout(100);
    }
    throw Error('Packaged header PNG did not load');
  }
  async function verifyLayout(){
    const node=await panelNode();
    const g=await geometry(node,String(function(){
      const box=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};
      const input=this.querySelector('input[type=search]'),svg=this.querySelector('[data-qf-icon=search]'),body=this.querySelector('.body'),top=this.querySelector('.top'),footer=this.querySelector('.footer'),scroll=this.querySelector('.main-scroll');
      scroll.scrollTop=0;
      return {panel:box(this),input:box(input),icon:box(svg),body:box(body),top:box(top),footer:box(footer),scroll:box(scroll),
        pad:parseFloat(getComputedStyle(input).paddingLeft),overflow:this.scrollWidth-this.clientWidth,bodyOverflow:body.scrollWidth-body.clientWidth,
        svgCount:this.querySelectorAll('svg[data-qf-icon]').length,viewBox:svg.getAttribute('viewBox')};
    }));
    assert.equal(g.viewBox,'0 0 24 24');assert.ok(g.svgCount>=4);
    assert.equal(g.icon.w,18);assert.equal(g.icon.h,18);assert.equal(g.input.h,44);
    assert.ok(Math.abs(g.icon.y+g.icon.h/2-g.input.y-g.input.h/2)<1,'Search icon not centered');
    assert.ok(g.input.x+g.pad-g.icon.x-g.icon.w>=8,'Search icon overlaps input text');
    assert.ok(g.overflow<=1&&g.bodyOverflow<=1,'Horizontal UI overflow '+JSON.stringify(g));
    assert.ok(g.body.h>40&&g.top.y+g.top.h<=g.input.y&&g.scroll.y+g.scroll.h<=g.footer.y+1,'Picker sections overlap');
    assert.ok(g.footer.h<125,'Footer consumes too much of the picker: '+g.footer.h);
    assert.ok((g.scroll.y+g.scroll.h-g.body.y)/g.panel.h>.50,'File content should occupy most of the picker: '+JSON.stringify(g));
  }
  const cached=n=>attr(n,'data-qf-key')?.startsWith('cached:');
  const ok=n=>attr(n,'data-qf-confirm')!==undefined;
  async function writeImage(color){
    await page.evaluate(async color=>{
      const canvas=document.createElement('canvas');canvas.width=canvas.height=8;
      const ctx=canvas.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,8,8);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
    },color);
  }

  let opened=0;page.on('filechooser',()=>opened++);
  for(const selector of ['#direct','#custom','#picker']){
   await page.locator(selector).click();
   await host.waitFor({state:'visible'});
   assert.equal(opened,0,selector+' opened native picker unexpectedly');
   await page.keyboard.press('Escape');
   await host.waitFor({state:'detached'});
  }
  // Native fallback: search has focus; Shift+Tab moves to Close, then Browse files.
  await page.locator('#custom').click();
  await host.waitFor({state:'visible'});
  await page.keyboard.press('Shift+Tab');await page.keyboard.press('Shift+Tab');
  const fallback=page.waitForEvent('filechooser');
  await page.keyboard.press('Enter');await fallback;
  await host.waitFor({state:'detached'});
  const folder=page.waitForEvent('filechooser');
  await page.locator('#folder').click();await folder;
  assert.equal(await host.count(),0,'Folder picker must remain native');
  console.log('PASS: direct input, custom click, showPicker, native fallback, folder exclusion');
  // Verify real v1 migration, metadata-only listing and byte integrity.
  const migrationPage=await context.newPage();
  try{
    await migrationPage.goto(seedWorker.url().replace(/background\.js$/,'popup.html'));
    const result=await migrationPage.evaluate(async()=>{
      const list=await chrome.runtime.sendMessage({op:'list'});
      const cached=await chrome.runtime.sendMessage({op:'cached',id:'legacy-test'});
      const d=await new Promise((resolve,reject)=>{
        const req=indexedDB.open('zen-quickfiles',2);
        req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
      });
      const payload=await new Promise((resolve,reject)=>{
        const req=d.transaction('payloads').objectStore('payloads').get('legacy-test');
        req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
      });
      d.close();
      return {list,cached,binary:payload.bytes instanceof Uint8Array,bytes:Array.from(payload.bytes)};
    });
    assert.ok(result.list.ok);
    assert.equal(result.list.value.files.find(x=>x.id==='legacy-test').data,undefined);
    assert.equal(result.cached.value.data,'YWJj');
    assert.equal(result.binary,true);assert.deepEqual(result.bytes,[97,98,99]);
    // Remove the synthetic legacy fixture before the existing upload tests.
    await migrationPage.close();
    await seedWorker.evaluate(async()=>{
      const d=await new Promise((resolve,reject)=>{
        const req=indexedDB.open('zen-quickfiles',2);
        req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
      });
      await new Promise((resolve,reject)=>{
        const tx=d.transaction(['files','payloads'],'readwrite');
        tx.objectStore('files').delete('legacy-test');tx.objectStore('payloads').delete('legacy-test');
        tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error);
      });
      d.close();
    });
    console.log('PASS: legacy history migrates with exact binary bytes and metadata-only listings');
  }finally{if(!migrationPage.isClosed())await migrationPage.close();}
  await page.bringToFront();
  // Open with two distinct clipboard images in succession. History must retain both.
  await writeImage('#ff0000');
  await page.locator('#custom').click();
  await waitNodes(cached);
  await page.keyboard.press('Escape');
  await host.waitFor({state:'detached'});
  await writeImage('#0000ff');
  await page.locator('#custom').click();
  await waitNodes(cached,2);
  await verifyLayout();await verifyBrand();
  const glass=await geometry(await panelNode(),String(function(){const s=getComputedStyle(this);return {blur:s.backdropFilter,background:s.backgroundImage,footer:this.querySelector('.footer').innerText};}));
  assert.ok(glass.blur.includes('blur('),'Glass blur missing');
  assert.ok(glass.background.includes('radial-gradient'),'Glass ambient gradients missing');
  assert.ok(!glass.footer.includes('Clear history'),'History actions should not occupy footer');
  await page.evaluate(()=>{document.body.style.background='radial-gradient(circle at 20% 20%,#5579b5,transparent 55%),radial-gradient(circle at 80% 80%,#b78ac9,transparent 50%),#202c4a';document.body.style.minHeight='100vh';});
  await fsTest.mkdir('dist/ui-preview',{recursive:true});
  await page.screenshot({path:'dist/ui-preview/picker-dark.png'});
  await page.keyboard.press('Control+f');await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Alt+p');
  const previewDialog=await waitNodes(n=>attr(n,'aria-label')==='File preview'&&attr(n,'hidden')===undefined);
  assert.equal(previewDialog.length,1);
  await waitNodes(n=>attr(n,'class')==='large-preview'&&attr(n,'hidden')===undefined);
  await page.keyboard.press('Escape');await host.waitFor({state:'visible'});
  await clickControl('data-qf-filter','document');
  assert.equal((await pickerNodes(cached)).length,0,'Document filter included image files');
  await clickControl('data-qf-filter','all');await waitNodes(cached,2);
  await clickControl('data-qf-collapse','history');
  assert.equal(attr(await control('data-qf-collapse','history'),'aria-expanded'),'false');
  await clickControl('data-qf-collapse','history');await waitNodes(cached,2);
  console.log('PASS: keyboard search and navigation, on-demand image preview, type filters and section collapsing');
  // Recreate the upload field while the picker is open; page capture listeners must not see picker clicks.
  await page.evaluate(()=>{const old=document.querySelector('#hidden');old.replaceWith(old.cloneNode());window.seen=0;window.autoClose=true;});
  // Select multiple files via real user clicks. Do not attach until OK.
  for(let i=0;i<2;i++){const nodes=await waitNodes(cached,2);await clickNode(nodes[i]);}
  assert.equal(await page.locator('#hidden').evaluate(n=>n.files.length),0,'Selection must not attach before OK');
  const selected=await waitNodes(n=>cached(n)&&attr(n,'aria-pressed')==='true',2);
  assert.equal(selected.length,2);
  // Customize the layout while the website's outside-click handlers are active.
  await clickControl('data-qf-settings');
  const settingsModal=await waitNodes(n=>attr(n,'id')==='qf-settings-dialog'&&attr(n,'aria-modal')==='true'&&attr(n,'hidden')===undefined);
  assert.equal(settingsModal.length,1,'Settings should be an independent modal');
  assert.equal((await waitNodes(n=>attr(n,'data-qf-version')===manifest.version)).length,1);
  await clickControl('data-qf-option','accent:teal');await waitAppearance('data-accent','teal');
  await clickControl('data-qf-option','pageSize:20');await waitAppearance('data-page-size','20');
  await clickControl('data-qf-option','pageSize:10');await waitAppearance('data-page-size','10');
  await clickControl('data-qf-option','accent:violet');
  await clickControl('data-qf-custom-theme');await waitAppearance('data-custom-theme','true');
  await clickControl('data-qf-custom-theme');await waitAppearance('data-custom-theme','false');
  await clickControl('data-qf-section-move','downloads:-1');
  const sectionOrder=await geometry(await panelNode(),String(function(){return [...this.querySelectorAll('.body > [id^="qf-section-"]')].map(n=>n.id); }));
  assert.deepEqual(sectionOrder,['qf-section-history','qf-section-favorites','qf-section-download','qf-section-folder-file']);
  await clickControl('data-qf-section-move','downloads:1');
  await clickControl('data-qf-shortcut','search:alt+f');
  await clickControl('data-qf-shortcut','search:mod+f');
  await page.screenshot({path:'dist/ui-preview/settings-dark.png'});
  await clickControl('data-qf-option','density:compact');await waitAppearance('data-density','compact');
  await clickControl('data-qf-toggle','glass');await waitAppearance('data-glass','false');
  await clickControl('data-qf-toggle','glass');await waitAppearance('data-glass','true');
  await page.keyboard.press('Escape');await host.waitFor({state:'visible'});
  assert.equal((await pickerNodes(n=>attr(n,'id')==='qf-settings-dialog'&&attr(n,'hidden')===undefined)).length,0,'Escape did not close settings only');
  await clickControl('data-qf-settings');
  await clickControl('data-qf-option','layout:list');
  await waitAppearance('data-layout','list');
  await clickControl('data-qf-option','layout:grid');
  const range=await control('data-qf-grid-size');
  const {model:rangeBox}=await cdp.send('DOM.getBoxModel',{nodeId:range.nodeId});
  const r=rangeBox.content,y=(r[1]+r[5])/2;
  // Actual mouse drag, not programmatic value assignment.
  await page.mouse.move(r[0]+(r[2]-r[0])*.34,y);
  await page.mouse.down();await page.mouse.move(r[0]+(r[2]-r[0])*.88,y,{steps:8});await page.mouse.up();
  const gridSize=Number(attr(await panelNode(),'data-grid-size'));
  assert.ok(gridSize>=160&&gridSize<=200,'Grid slider did not update: '+gridSize);
  await clickControl('data-qf-option','theme:light');
  await waitAppearance('data-theme','light');
  await page.screenshot({path:'dist/ui-preview/settings-light.png'});
  await clickControl('data-qf-toggle','sizes');
  await waitAppearance('data-sizes','false');
  await clickControl('data-qf-toggle','previews');
  await waitAppearance('data-previews','false');
  await clickControl('data-qf-option','sort:name');
  await waitAppearance('data-sort','name');
  await clickControl('data-qf-option','layout:list');
  await waitAppearance('data-layout','list');
  await clickControl('data-qf-settings-close');
  await verifyLayout();
  await page.screenshot({path:'dist/ui-preview/picker-light.png'});
  assert.equal((await waitNodes(n=>cached(n)&&attr(n,'aria-pressed')==='true',2)).length,2,'Settings lost file selection');
  const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');
  for(let i=0;i<80;i++){
    const stored=await worker.evaluate(async()=> (await chrome.storage.local.get('qfAppearance')).qfAppearance);
    if(stored?.layout==='list'&&stored.gridSize===gridSize&&stored.theme==='light'&&stored.sizes===false&&stored.previews===false&&stored.sort==='name')break;
    if(i===79)throw Error('Display preferences not persisted: '+JSON.stringify(stored));
    await page.waitForTimeout(100);
  }
  console.log('PASS: grid/list, real grid slider drag, theme, sorting, thumbnail and size toggles, selection preserved');
  assert.equal(await page.evaluate(()=>window.seen),0,'Picker events leaked into website capture listeners');
  assert.equal(await page.locator('#modal').count(),1,'Website upload dialog closed before OK');
  await clickNode((await waitNodes(ok))[0]);
  await host.waitFor({state:'detached'});
  const contents=await page.locator('#hidden').evaluate(async n=>Promise.all(Array.from(n.files,async f=>({name:f.name,type:f.type,bytes:Array.from(new Uint8Array(await f.arrayBuffer()))}))));
  assert.equal(contents.length,2);
  assert.ok(contents.every(f=>f.type==='image/png'&&f.bytes[0]===137&&f.bytes[1]===80));
  assert.notDeepEqual(contents[0].bytes,contents[1].bytes);
  assert.equal(await page.evaluate(()=>window.seen),0,'OK click leaked into website');
  assert.equal(await page.locator('#modal').count(),1);
  console.log('PASS: outside-click isolation and dynamically replaced upload input');
  await page.evaluate(()=>{window.autoClose=false;});
  // Single-file input allows only one selected item.
  await page.locator('#direct').click();await waitNodes(cached,2);
  await waitAppearance('data-layout','list');await waitAppearance('data-grid-size',gridSize);
  await waitAppearance('data-theme','light');await waitAppearance('data-sizes','false');
  await clickControl('data-qf-settings');await clickControl('data-qf-reset');
  await waitAppearance('data-layout','grid');await waitAppearance('data-grid-size',120);
  await waitAppearance('data-theme','dark');await waitAppearance('data-sizes','true');await waitAppearance('data-density','comfortable');await waitAppearance('data-glass','true');
  await clickControl('data-qf-settings-close');
  console.log('PASS: appearance persists across picker reopen, reset restores defaults');
  for(let i=0;i<2;i++){const nodes=await waitNodes(cached,2);await clickNode(nodes[i]);}
  assert.equal((await waitNodes(n=>cached(n)&&attr(n,'aria-pressed')==='true')).length,1);
  await clickNode((await waitNodes(ok))[0]);await host.waitFor({state:'detached'});
  assert.equal(await page.locator('#direct').evaluate(n=>n.files.length),1);
  console.log('PASS: automatic image clipboard capture, history, multiple selected images, OK confirmation, file bytes, single-file restriction');
  // Real canvas transformation + upload-copy rename, leaving original cache bytes unchanged.
  await page.locator('#custom').click();await waitNodes(cached,2);
  await clickControl('data-qf-filter','image');
  await clickControl('data-qf-file-tools');await clickControl('data-qf-select-all');
  await waitNodes(n=>attr(n,'data-qf-edit-selected')!==undefined,2);
  await clickControl('data-qf-compare');
  await waitNodes(n=>attr(n,'data-qf-compare-result')!==undefined);
  for(let i=0;i<80;i++){
    const text=await geometry(await panelNode(),String(function(){return this.querySelector('[data-qf-compare-result]')?.textContent;}));
    if(text?.includes('SHA-256')){assert.match(text,/Different file contents/);break;}
    if(i===79)throw Error('Comparison failed: '+text);await page.waitForTimeout(100);
  }
  await clickControl('data-qf-tools-close');
  await clickControl('data-qf-file-tools');
  await clickControl('data-qf-invert');
  const inverted=await geometry(await panelNode(),String(function(){return this.querySelector('[data-qf-confirm]').disabled;}));
  assert.equal(inverted,true,'Invert did not clear selected image entries');
  await clickControl('data-qf-select-all');
  await clickControl('data-qf-edit-selected');
  async function imageField(key,value){
    await clickControl('data-qf-image-field',key);await page.keyboard.press('Control+a');await page.keyboard.type(String(value));
  }
  // Drag the actual crop canvas rather than setting its coordinate fields.
  const cropCanvas=await control('data-qf-crop-canvas');
  async function cropState(){return geometry(await panelNode(),String(function(){const canvas=this.querySelector('[data-qf-crop-canvas]');return {crop:JSON.parse(canvas.dataset.qfCrop),rotation:Number(canvas.dataset.qfRotation)};}));}
  const bounds=await geometry(cropCanvas,String(function(){const r=this.getBoundingClientRect(),scale=(this.height-36)/8;return {x:r.left+(this.width-8*scale)/2*r.width/this.width,y:r.top+18*r.height/this.height,sx:scale*r.width/this.width,sy:scale*r.height/this.height};}));
  await page.mouse.move(bounds.x+8*bounds.sx,bounds.y+8*bounds.sy);
  await page.mouse.down();await page.mouse.move(bounds.x+6*bounds.sx,bounds.y+4*bounds.sy,{steps:8});await page.mouse.up();
  assert.deepEqual((await cropState()).crop,{x:0,y:0,w:6,h:4},'Drag handle did not resize crop');
  await page.mouse.move(bounds.x+3*bounds.sx,bounds.y+2*bounds.sy);
  await page.mouse.down();await page.mouse.move(bounds.x+4*bounds.sx,bounds.y+3*bounds.sy,{steps:8});await page.mouse.up();
  assert.deepEqual((await cropState()).crop,{x:1,y:1,w:6,h:4},'Drag did not move crop');
  await clickControl('data-qf-crop-rotate','right');
  assert.deepEqual(await cropState(),{crop:{x:1,y:1,w:6,h:4},rotation:90});
  await clickControl('data-qf-crop-reset');
  await clickControl('data-qf-crop-ratio','1');await clickControl('data-qf-crop-zoom-in');
  const zoomed=await cropState();assert.equal(zoomed.crop.w,zoomed.crop.h);assert.ok(zoomed.crop.w<8);
  await clickControl('data-qf-crop-reset');
  await clickControl('data-qf-crop-precise');
  await imageField('w',6);await imageField('h',4);await imageField('rotate',90);
  assert.deepEqual(await cropState(),{crop:{x:0,y:0,w:6,h:4},rotation:90});
  await clickControl('data-qf-crop-precise');
  await imageField('width',2);
  await page.screenshot({path:'dist/ui-preview/crop-editor.png'});
  await clickControl('data-qf-image-format','image/jpeg');
  await clickControl('data-qf-image-generate');
  await waitNodes(n=>attr(n,'data-qf-image-use')!==undefined&&attr(n,'disabled')===undefined);
  const generated=await geometry(await panelNode(),String(function(){return this.querySelector('[data-qf-image-result]').textContent;}));
  assert.match(generated,/2 × 3 px/);
  await clickControl('data-qf-image-use');
  await waitNodes(n=>attr(n,'data-qf-prepared')!==undefined);
  await clickControl('data-qf-file-tools');
  await clickControl('data-qf-batch-prefix');await page.keyboard.type('Prepared');
  await clickControl('data-qf-batch-rename');
  const preparedNames=await geometry(await panelNode(),String(function(){return [...this.querySelectorAll('[data-qf-prepared-list] .filename')].map(x=>x.textContent);}));
  assert.deepEqual(preparedNames,['Prepared-001.jpg','Prepared-002.png']);
  await clickControl('data-qf-tools-close');
  await clickNode((await waitNodes(ok))[0]);await host.waitFor({state:'detached'});
  const prepared=await page.locator('#hidden').evaluate(async n=>Promise.all([...n.files].map(async f=>{
    const bitmap=await createImageBitmap(f);
    try{return {name:f.name,type:f.type,width:bitmap.width,height:bitmap.height,bytes:[...new Uint8Array(await f.arrayBuffer())]};}finally{bitmap.close();}
  })));
  assert.equal(prepared.length,2);
  assert.equal(prepared[0].name,'Prepared-001.jpg');assert.equal(prepared[0].type,'image/jpeg');
  assert.equal(prepared[0].width,2);assert.equal(prepared[0].height,3);
  assert.deepEqual(prepared[0].bytes.slice(0,2),[255,216]);
  assert.equal(prepared[1].name,'Prepared-002.png');assert.equal(prepared[1].type,'image/png');
  assert.ok(contents.some(f=>JSON.stringify(f.bytes)===JSON.stringify(prepared[1].bytes)));
  await page.locator('#custom').click();await waitNodes(cached,2);
  assert.equal((await pickerNodes(n=>cached(n)&&String(attr(n,'aria-label')).startsWith('Prepared-'))).length,0,'Upload copy rename persisted to original history');
  await page.keyboard.press('Escape');await host.waitFor({state:'detached'});
  console.log('PASS: visual crop resize/move, zoom, live rotation, precise crop, JPEG conversion, exact attached bytes, comparison, bulk selection and non-destructive batch rename');
  // Missing original field: keep the picker open and refuse to redirect to #direct.
  await page.locator('#custom').click();await waitNodes(cached,2);
  await clickNode((await waitNodes(cached,2))[0]);
  await page.evaluate(()=>document.querySelector('#hidden').remove());
  await clickNode((await waitNodes(ok))[0]);await page.waitForTimeout(250);
  assert.equal(await host.count(),1,'Picker unexpectedly dismissed when target disappeared');
  assert.equal(await page.locator('#direct').evaluate(n=>n.files.length),1,'Unrelated upload field changed');
  await page.keyboard.press('Escape');await host.waitFor({state:'detached'});
  console.log('PASS: missing upload target fails without redirecting to unrelated field');
  // Responsive picker on a narrow browser viewport, including the settings header.
  await page.setViewportSize({width:390,height:720});
  await page.locator('#direct').click();await waitNodes(cached,2);await verifyLayout();
  await clickControl('data-qf-settings');await verifyLayout();
  await clickControl('data-qf-option','layout:list');await clickControl('data-qf-settings-close');await verifyLayout();
  await page.keyboard.press('Escape');await host.waitFor({state:'detached'});
  console.log('PASS: vector icon geometry, search spacing, no horizontal overflow, desktop and narrow viewport');
  // Open the actual toolbar document and inspect its closed shadow via CDP.
  const workerURL=(context.serviceWorkers()[0]||await context.waitForEvent('serviceworker')).url();
  const origin=workerURL.slice(0,workerURL.lastIndexOf('/'));
  const popupPage=await context.newPage();
  try{
    // Simulate the tiny viewport a browser can use before measuring its action popup.
    await popupPage.setViewportSize({width:35,height:100});
    await popupPage.goto(origin+'/popup.html');
    const popupCDP=await context.newCDPSession(popupPage);
    await popupCDP.send('DOM.enable');
    let imageNode;
    for(let i=0;i<80;i++){
      const {root}=await popupCDP.send('DOM.getDocument',{depth:-1,pierce:true});
      imageNode=find(root,n=>attr(n,'data-qf-brand')!==undefined)[0];
      if(imageNode)break;
      await popupPage.waitForTimeout(100);
    }
    assert.ok(imageNode,'Toolbar popup logo missing');
    assert.equal(attr(imageNode,'src'),expectedLogo);
    const {object}=await popupCDP.send('DOM.resolveNode',{nodeId:imageNode.nodeId});
    for(let i=0;i<80;i++){
      const r=await popupCDP.send('Runtime.callFunctionOn',{objectId:object.objectId,functionDeclaration:'function(){return this.naturalWidth===128&&getComputedStyle(this).visibility==="visible"&&this.parentElement.textContent.trim()==="";}',returnByValue:true});
      if(r.result.value)break;
      if(i===79)throw Error('Toolbar logo failed to load');
      await popupPage.waitForTimeout(100);
    }
    await popupCDP.send('Runtime.releaseObject',{objectId:object.objectId});
    const {root:popupRoot}=await popupCDP.send('DOM.getDocument',{depth:-1,pierce:true});
    const input=find(popupRoot,n=>attr(n,'aria-label')==='Search files')[0];
    assert.ok(input,'Toolbar search missing');
    const popupPanel=find(popupRoot,n=>attr(n,'role')==='dialog'&&attr(n,'aria-label')==='Zen QuickFiles')[0];
    assert.ok(popupPanel,'Toolbar panel missing');
    const {object:panelObject}=await popupCDP.send('DOM.resolveNode',{nodeId:popupPanel.nodeId});
    try{
      async function assertPopupSize(){
        const r=await popupCDP.send('Runtime.callFunctionOn',{
          objectId:panelObject.objectId,
          functionDeclaration:'function(){const p=this.getBoundingClientRect(),a=document.querySelector("#app").getBoundingClientRect(),h=document.documentElement.getBoundingClientRect();return [p.width,p.height,a.width,a.height,h.width,h.height];}',
          returnByValue:true
        });
        assert.deepEqual(r.result.value,[460,570,460,570,460,570],'Toolbar popup must keep its intrinsic size independent of the initial viewport');
      }
      await assertPopupSize();
      await popupPage.setViewportSize({width:460,height:570});
      await assertPopupSize();
    }finally{await popupCDP.send('Runtime.releaseObject',{objectId:panelObject.objectId});}
    console.log('PASS: toolbar popup intrinsic dimensions at tiny and normal viewports');
    const {object:searchObject}=await popupCDP.send('DOM.resolveNode',{nodeId:input.nodeId});
    async function popupTileCount(){
      const r=await popupCDP.send('Runtime.callFunctionOn',{objectId:searchObject.objectId,functionDeclaration:'function(){return this.getRootNode().querySelectorAll(".tile").length;}',returnByValue:true});
      return r.result.value;
    }
    for(let i=0;i<80&&!(await popupTileCount());i++)await popupPage.waitForTimeout(100);
    assert.ok(await popupTileCount()>0,'No toolbar files available for search test');
    await popupCDP.send('DOM.focus',{nodeId:input.nodeId});
    await popupPage.keyboard.type('no-such-file-qf-12345');
    assert.equal(await popupTileCount(),0,'Toolbar search did not filter all sections');
    await popupPage.keyboard.press('Control+A');await popupPage.keyboard.press('Backspace');
    assert.ok(await popupTileCount()>0,'Clearing search did not restore files');
    await popupCDP.send('Runtime.releaseObject',{objectId:searchObject.objectId});
    console.log('PASS: toolbar search filters and restores all file sections');
  }finally{await popupPage.close();}
  console.log('PASS: exact packaged PNG logo in picker and toolbar popup, no text badge');
  // Use a real directory handle in the extension's own origin-private filesystem.
  // This exercises the same stored-handle enumeration and read path without bypassing
  // or automating the OS folder consent dialog.
  await page.setViewportSize({width:1280,height:720});
  const folderWorker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');
  await folderWorker.evaluate(async()=>{
    const root=await navigator.storage.getDirectory(), dir=await root.getDirectoryHandle('Downloads',{create:true});
    const sub=await dir.getDirectoryHandle('OtherApp',{create:true});
    const handle=await sub.getFileHandle('external-file.txt',{create:true});
    const writer=await handle.createWritable();await writer.write('Created outside browser download history.');await writer.close();
    await QFFolder.connect(dir);
  });
  await page.locator('#direct').click();
  const folderItem=n=>attr(n,'data-qf-key')?.startsWith('folder-file:')&&attr(n,'aria-label')==='external-file.txt';
  await waitNodes(folderItem);
  // New local files become visible after refresh, without browser download entries.
  await folderWorker.evaluate(async()=>{
    const record=await QFFolder.get(), handle=await record.handle.getFileHandle('new-local.txt',{create:true});
    const writer=await handle.createWritable();await writer.write('New local file');await writer.close();
  });
  await clickControl('data-qf-folder-refresh');
  const fresh=n=>attr(n,'data-qf-key')?.startsWith('folder-file:')&&attr(n,'aria-label')==='new-local.txt';
  await waitNodes(fresh);
  const item=(await waitNodes(folderItem))[0];
  await cdp.send('DOM.scrollIntoViewIfNeeded',{nodeId:item.nodeId});await clickNode(item);
  await clickNode((await waitNodes(ok))[0]);await host.waitFor({state:'detached'});
  assert.deepEqual(await page.locator('#direct').evaluate(async n=>({name:n.files[0].name,text:await n.files[0].text()})),{name:'external-file.txt',text:'Created outside browser download history.'});
  await folderWorker.evaluate(async()=>QFFolder.disconnect());
  await page.locator('#direct').click();await waitNodes(cached,2);await page.waitForTimeout(200);
  assert.equal((await pickerNodes(folderItem)).length,0,'Disconnected folder still visible');
  await page.keyboard.press('Escape');await host.waitFor({state:'detached'});
  console.log('PASS: persisted folder handle, nested files, refresh, attachment bytes, disconnect');
  // Disabled native API must not produce any directory-upload prompt.
  const setup=await context.newPage();
  try{
    await setup.addInitScript(()=>{Object.defineProperty(window,'showDirectoryPicker',{value:undefined,configurable:true});});
    await setup.goto(origin+'/folder.html');
    await setup.getByText('Live folder picker unavailable in this browser.',{exact:false}).waitFor();
    assert.equal(await setup.locator('#connect').isVisible(),false);
    assert.equal(await setup.locator('input[type=file]').count(),0);
    assert.equal(await setup.locator('#folder-path').isVisible(),true);
  }finally{await setup.close();}
  await page.bringToFront();
  // Actual Chromium local directory response with the test profile's unpacked
  // file access permission enabled by the manifest fixture below.
  const localDir=path.join(profile,'ExternalDownloads');
  const fs=require('node:fs/promises');
  await fs.mkdir(localDir,{recursive:true});
  await fs.writeFile(path.join(localDir,'outside-history.txt'),'Direct local file, not imported.');
  const big=await fs.open(path.join(localDir,'large.bin'),'w');await big.truncate(40*1024*1024);await big.close();
  const localSetup=await context.newPage();
  try{
    await localSetup.goto(origin+'/folder.html');
    await localSetup.evaluate(async dir=>QFFolder.connectPath(dir),localDir);
    const state=await folderWorker.evaluate(async()=>{
      const r=await QFFolder.get();
      const list=await QFFolder.list(folderServices);
      return {keys:Object.keys(r).sort(),files:list.files};
    });
    assert.deepEqual(state.keys,['id','kind','name','url']);
    assert.ok(state.files.some(x=>x.name==='large.bin'&&x.size===40*1024*1024),'Large file metadata missing');
    assert.ok(state.files.every(x=>!x.data&&!x.blob&&!x.thumb),'Listing included file bytes');
    await page.bringToFront();await page.locator('#direct').click();
    const item=(await waitNodes(n=>attr(n,'data-qf-key')?.startsWith('folder-file:')&&attr(n,'aria-label')==='outside-history.txt'))[0];
    await cdp.send('DOM.scrollIntoViewIfNeeded',{nodeId:item.nodeId});await clickNode(item);
    await clickNode((await waitNodes(ok))[0]);await host.waitFor({state:'detached'});
    assert.deepEqual(await page.locator('#direct').evaluate(async n=>({name:n.files[0].name,text:await n.files[0].text()})),{name:'outside-history.txt',text:'Direct local file, not imported.'});
    await folderWorker.evaluate(async()=>QFFolder.disconnect());
  }finally{await localSetup.close();}
  console.log('PASS: real local path listing, large file metadata, selected bytes, no imported copies or folder upload control');
  await folderWorker.evaluate(async()=>{
    const root=await navigator.storage.getDirectory(),dirA=await root.getDirectoryHandle('FolderA',{create:true}),dirB=await root.getDirectoryHandle('FolderB',{create:true});
    for(const [dir,name] of [[dirA,'folder-a.txt'],[dirB,'folder-b.txt']]){
      const h=await dir.getFileHandle(name,{create:true}),w=await h.createWritable();await w.write(name);await w.close();
    }
    const a=await QFFolder.connect(dirA),b=await QFFolder.connect(dirB);
    const x=await QFFolder.list(folderServices,a.id),y=await QFFolder.list(folderServices,b.id);
    if(!x.files.some(f=>f.name==='folder-a.txt')||x.files.some(f=>f.name==='folder-b.txt')||!y.files.some(f=>f.name==='folder-b.txt')||x.choices.length!==2)throw Error('Folder switching failed');
    await QFFolder.disconnect(a.id);
    if(await QFFolder.get(a.id)||!await QFFolder.get(b.id))throw Error('Disconnect removed wrong folder');
    await QFFolder.disconnect(b.id);
    if(!await QFFolder.autoDisabled())throw Error('Manual disconnect did not prevent automatic reconnection');
  });
  console.log('PASS: multiple folder listings, independent removal and auto-connect opt-out');
  // Simulate optional folder backend failure; normal picker must still work.
  await folderWorker.evaluate(()=>{globalThis.originalFolderList=QFFolder.list;QFFolder.list=async()=>{throw Error('Simulated folder access failure');};});
  await page.locator('#direct').click();await waitNodes(cached,2);
  const folderError=await waitNodes(n=>n.nodeValue==='Simulated folder access failure');
  assert.ok(folderError.length);
  await clickNode((await waitNodes(cached,2))[0]);await clickNode((await waitNodes(ok))[0]);await host.waitFor({state:'detached'});
  assert.equal(await page.locator('#direct').evaluate(n=>n.files.length),1);
  console.log('PASS: disabled native directory API and folder failure isolation');
  const managementPage=await context.newPage();
  try{
    await folderWorker.evaluate(()=>chrome.storage.local.set({auto:false}));
    await managementPage.goto(origin+'/popup.html');
    const result=await managementPage.evaluate(async()=>{
      const send=async(op,args={})=>{const r=await chrome.runtime.sendMessage({op,...args});if(!r.ok)throw Error(r.error);return r.value;};
      const first=await send('cache',{name:'Clipboard-100.png',type:'image/png',data:'YWJj',clipboard:true});
      const duplicate=await send('cache',{name:'Clipboard-200.png',type:'image/png',data:'YWJj',clipboard:true,automatic:true});
      if(first.id!==duplicate.id||first.name!==duplicate.name||first.time!==duplicate.time)throw Error('Automatic duplicate capture replaced existing history metadata');
      await send('history-manage',{id:first.id,action:'delete'});
      const file=await send('cache',{name:'favorite-fixture.txt',type:'text/plain',data:'YWJj'});
      const other=await send('cache',{name:'bulk-fixture.txt',type:'text/plain',data:'ZGVm'});
      if(await send('history-bulk',{ids:[file.id,other.id],action:'pin'})!==2)throw Error('Bulk pin failed');
      await send('history-manage',{id:file.id,action:'group',name:'Design'});
      await send('remember',{items:[{source:'cached',id:file.id}]});
      await send('remember',{items:[{source:'cached',id:file.id}]});
      const check=await send('list');
      if(!check.files.some(x=>x.id===file.id&&x.group==='Design')||!check.recent.some(x=>x.id===file.id&&x.count===2))throw Error('Group or usage count missing');
      await send('history-bulk',{ids:[other.id],action:'unpin'});
      await send('history-bulk',{ids:[other.id],action:'delete'});
      const before=await send('list');
      await send('clear');
      const kept=await send('cached',{id:file.id});
      await send('history-manage',{id:file.id,action:'delete'});
      const after=await send('list');
      return {favorite:before.files.some(x=>x.id===file.id&&x.favorite),recent:before.recent.some(x=>x.id===file.id),bytes:kept.data,deleted:!after.files.some(x=>x.id===file.id)};
    });
    assert.deepEqual(result,{favorite:true,recent:true,bytes:'YWJj',deleted:true});
  }finally{await managementPage.close();}
  console.log('PASS: persistent favorites, recent references, clear preservation and individual deletion');

  // Exercise pagination with realistic bounded history and synthetic folder/download metadata.
  // The synthetic sources avoid creating dozens of actual OS downloads.
  await folderWorker.evaluate(async()=>{
    for(let i=0;i<24;i++){
      const x=await cache({name:'page-'+String(i).padStart(2,'0')+'.txt',type:'text/plain',data:QFCore.base64(new TextEncoder().encode('pagination fixture '+i))});
      if(i<12)await manageHistory(x.id,'pin');
    }
    await chrome.storage.local.set({auto:false,qfAppearance:{layout:'list',sort:'name'}});
    downloads=async()=>Array.from({length:65},(_,i)=>({id:i+1000,name:'download-'+String(i).padStart(2,'0')+'.txt',type:'text/plain',size:10,time:100+i,thumb:null}));
    QFFolder.list=globalThis.originalFolderList;
    const root=await navigator.storage.getDirectory(),dir=await root.getDirectoryHandle('Pagination',{create:true});
    for(let i=0;i<275;i++)await dir.getFileHandle('folder-'+String(i).padStart(3,'0')+'.txt',{create:true});
    await QFFolder.connect(dir);
  });
  // The earlier missing-target test intentionally removed #hidden.
  // Reload the website fixture to restore its original multiple-file input.
  await page.bringToFront();await page.reload();
  assert.equal(await page.locator('#hidden').count(),1);
  await page.locator('#custom').click();await host.waitFor({state:'visible'});
  async function pageState(section){
    return geometry(await panelNode(),String(function(){
      const grid=this.querySelector('#qf-section-'+SECTION);
      const more=this.querySelector('[data-qf-show-more="'+SECTION+'"]');
      return {count:grid.querySelectorAll('.tile').length,more:more.textContent,hidden:more.hidden,first:grid.querySelector('.tile')?.getAttribute('aria-label')};
    }).replaceAll('SECTION',JSON.stringify(section)));
  }
  async function waitCount(section,count){
    for(let i=0;i<120;i++){const value=await pageState(section);if(value.count===count&&value.more!=='Loading…')return value;await page.waitForTimeout(100);}
    throw Error('Pagination count did not settle: '+section+' expected '+count+' got '+JSON.stringify(await pageState(section)));
  }
  await waitCount('folder-file',10);await waitCount('download',10);
  for(const section of ['history','favorites','folder-file','download']){
    const initial=await pageState(section);
    assert.equal(initial.count,10,section+' initial count');
    await clickControl('data-qf-show-more',section);
    await waitCount(section,section==='history'||section==='favorites'?12:20);
    if(section==='folder-file'||section==='download'){
      await clickControl('data-qf-show-more',section);
      await waitCount(section,30);
    }
    await clickControl('data-qf-show-less',section);
    assert.equal((await pageState(section)).count,10);
  }
  // Select a file on the second page, collapse the list and expand again.
  await clickControl('data-qf-show-more','history');
  const later=(await waitNodes(n=>cached(n)&&attr(n,'aria-label')==='page-23.txt'))[0];
  await cdp.send('DOM.scrollIntoViewIfNeeded',{nodeId:later.nodeId});await clickNode(later);
  await clickControl('data-qf-show-less','history');
  await clickControl('data-qf-show-more','history');
  assert.equal(attr((await waitNodes(n=>cached(n)&&attr(n,'aria-label')==='page-23.txt'))[0],'aria-pressed'),'true','Pagination lost selection');
  await clickControl('data-qf-show-less','history');
  await clickControl('data-qf-show-more','download');await waitCount('download',20);
  await page.keyboard.press('Control+f');
  assert.equal(await geometry(await panelNode(),String(function(){return this.getRootNode().activeElement===this.querySelector('input[type=search]');})),true,'Search shortcut lost focus after pagination');
  await page.keyboard.type('download-64');
  assert.equal((await waitCount('download',1)).first,'download-64.txt');
  await page.keyboard.press('Control+a');await page.keyboard.type('downlaod-64');
  assert.equal((await waitCount('download',1)).first,'download-64.txt','Typo tolerant search failed');
  await page.keyboard.press('Control+a');await page.keyboard.type('folder-274');
  assert.equal((await waitCount('folder-file',1)).first,'folder-274.txt');
  await page.keyboard.press('Control+a');await page.keyboard.press('Backspace');
  await waitCount('download',10);await waitCount('folder-file',10);
  await page.keyboard.press('Control+f');await page.keyboard.type('page-12.txt');
  await page.keyboard.press('ArrowDown');await page.keyboard.press('Alt+p');
  await waitNodes(n=>attr(n,'class')==='preview-text'&&attr(n,'hidden')===undefined);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+f');await page.keyboard.press('Control+a');await page.keyboard.press('Backspace');
  await waitCount('download',10);await waitCount('folder-file',10);
  // A manual download refresh must observe changes rather than reuse its old snapshot.
  await folderWorker.evaluate(()=>{downloads=async()=>[{id:2000,name:'fresh-download.txt',type:'text/plain',size:1,time:999,thumb:null}];});
  await clickControl('data-qf-download-refresh');assert.equal((await waitCount('download',1)).first,'fresh-download.txt');
  await clickControl('data-qf-show-more','history');
  assert.equal(attr((await waitNodes(n=>cached(n)&&attr(n,'aria-label')==='page-23.txt'))[0],'aria-pressed'),'true','Refresh lost independent history selection');
  await clickControl('data-qf-show-less','history');
  // Scroll header and tools with file rows, but retain the attach footer.
  const scrollGeometry=await geometry(await panelNode(),String(function(){
    const scroll=this.querySelector('.main-scroll'),top=this.querySelector('.top'),footer=this.querySelector('.footer');
    scroll.scrollTop=0;const y=top.getBoundingClientRect().y,fy=footer.getBoundingClientRect().y;
    scroll.scrollTop=180;return {scroll:scroll.scrollTop,topMoved:top.getBoundingClientRect().y<y,footerStable:footer.getBoundingClientRect().y===fy};
  }));
  assert.ok(scrollGeometry.scroll>0&&scrollGeometry.topMoved&&scrollGeometry.footerStable,'Toolbar and list must scroll together');
  for(const viewport of [{width:1920,height:1080},{width:800,height:480},{width:1280,height:720}]){
    await page.setViewportSize(viewport);await page.waitForTimeout(250);
    const stable=await geometry(await panelNode(),String(function(){const r=this.getBoundingClientRect();return {w:r.width,h:r.height,resize:this.hasAttribute('data-resizing'),overflow:this.scrollWidth-this.clientWidth};}));
    assert.ok(stable.w>0&&stable.h>0&&!stable.resize&&stable.overflow<=1,'Picker failed viewport transition');
  }
  // Save and apply a named workflow using real trusted keyboard/click events.
  await page.keyboard.press('Control+f');await page.keyboard.type('folder-274');
  await waitCount('folder-file',1);
  await clickControl('data-qf-settings');
  await clickControl('data-qf-shortcut','search:alt+f');
  await clickControl('data-qf-preset-name');
  await page.keyboard.type('Folder workflow');
  await clickControl('data-qf-preset-save');
  await waitNodes(n=>attr(n,'data-qf-preset-remove')==='Folder workflow');
  await clickControl('data-qf-settings-close');
  await page.keyboard.press('Alt+f');
  assert.equal(await geometry(await panelNode(),String(function(){return this.getRootNode().activeElement===this.querySelector('input[type=search]');})),true,'Custom search shortcut did not focus search');
  await page.keyboard.press('Control+a');await page.keyboard.press('Backspace');
  await waitCount('folder-file',10);
  await clickControl('data-qf-preset-use','Folder workflow');
  assert.equal((await waitCount('folder-file',1)).first,'folder-274.txt');
  const presetState=await geometry(await panelNode(),String(function(){return {query:this.querySelector('input[type=search]').value,selection:this.querySelector('[data-qf-confirm]').disabled};}));
  assert.deepEqual(presetState,{query:'folder-274',selection:true});
  await page.keyboard.press('Escape');await host.waitFor({state:'detached'});
  await page.locator('#custom').click();await host.waitFor({state:'visible'});
  await waitNodes(n=>attr(n,'data-qf-preset-use')==='Folder workflow');
  await clickControl('data-qf-preset-use','Folder workflow');
  assert.equal((await waitCount('folder-file',1)).first,'folder-274.txt');
  await page.keyboard.press('Escape');await host.waitFor({state:'detached'});
  console.log('PASS: all four file sections paginate independently and search includes hidden pages; custom shortcut, saved preset, selection clearing and persistence');
  // Expand a real 275-file OPFS folder beyond the virtualization threshold.
  await page.locator('#custom').click();await host.waitFor({state:'visible'});
  await waitNodes(n=>attr(n,'data-qf-preset-use')==='Folder workflow');
  await page.keyboard.press('Alt+f');await page.keyboard.press('Control+a');await page.keyboard.press('Backspace');
  await clickControl('data-qf-settings');await clickControl('data-qf-option','pageSize:50');
  await clickControl('data-qf-settings-close');await waitCount('folder-file',50);
  async function virtualState(){
    return geometry(await panelNode(),String(function(){
      const grid=this.querySelector('#qf-section-folder-file'),nodes=[...grid.querySelectorAll('.tile')];
      return {loaded:Number(grid.dataset.loaded),virtual:grid.dataset.virtual==='true',mounted:nodes.length,first:nodes[0]?.getAttribute('aria-label'),last:nodes.at(-1)?.getAttribute('aria-label')};
    }));
  }
  async function waitLoaded(count){
    for(let i=0;i<120;i++){const value=await virtualState();if(value.loaded===count&&value.virtual&&value.mounted>0&&value.mounted<count)return value;await page.waitForTimeout(100);}
    throw Error('Virtualization did not settle: '+JSON.stringify(await virtualState()));
  }
  await clickControl('data-qf-show-more','folder-file');await waitLoaded(100);
  await clickControl('data-qf-show-more','folder-file');await waitLoaded(150);
  await geometry(await panelNode(),String(function(){
    const grid=this.querySelector('#qf-section-folder-file'),scroll=this.querySelector('.main-scroll');
    scroll.scrollTop+=grid.getBoundingClientRect().top-scroll.getBoundingClientRect().top;
    return true;
  }));
  const first=(await waitNodes(n=>attr(n,'aria-label')==='folder-000.txt'&&attr(n,'data-qf-index')==='0'))[0];
  await cdp.send('DOM.scrollIntoViewIfNeeded',{nodeId:first.nodeId});await clickNode(first);
  assert.equal(attr((await waitNodes(n=>attr(n,'aria-label')==='folder-000.txt'&&attr(n,'data-qf-index')==='0'))[0],'aria-pressed'),'true');
  await page.keyboard.press('End');
  await waitNodes(n=>attr(n,'aria-label')==='folder-149.txt'&&attr(n,'data-qf-index')==='149');
  const last=await virtualState();
  assert.ok(last.mounted<60&&last.last==='folder-149.txt','Virtual window did not move to end: '+JSON.stringify(last));
  await page.keyboard.press('Home');
  const returned=(await waitNodes(n=>attr(n,'aria-label')==='folder-000.txt'&&attr(n,'data-qf-index')==='0'))[0];
  assert.equal(attr(returned,'aria-pressed'),'true','Virtualization lost an off-screen selection');
  await clickControl('data-qf-show-less','folder-file');await waitCount('folder-file',50);
  assert.equal((await virtualState()).virtual,false);
  await page.keyboard.press('Escape');await host.waitFor({state:'detached'});
  console.log('PASS: 150 revealed folder files, bounded virtual rows, Home/End navigation, off-screen selection and Show less');

 }finally{
  if(context)await context.close();
  server.close();await rm(profile,{recursive:true,force:true});
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
