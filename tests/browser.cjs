// Browser regression: real extension frame, outside-click handlers, dynamic inputs,
// native fallback, clipboard bytes and explicit multi-select confirmation.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {createServer}=require('node:http');
const {mkdtemp,rm}=require('node:fs/promises');
const {tmpdir}=require('node:os');
const path=require('node:path');
const html='<!doctype html><meta charset="utf-8"><input id="direct" type="file"><div id="modal" role="dialog"><input id="hidden" type="file" multiple hidden><button id="custom">Browse files</button><button id="picker">Show picker</button></div><input id="folder" type="file" webkitdirectory><script>window.outside=0;window.changes=0;window.allPointer=0;document.addEventListener("pointerdown",()=>window.allPointer++,true);custom.onclick=()=>document.querySelector("#hidden").click();picker.onclick=()=>document.querySelector("#hidden").showPicker();document.addEventListener("pointerdown",e=>{if(!modal.contains(e.target)){window.outside++;if(window.autoClose)modal.remove();}},true);document.addEventListener("click",e=>{if(!modal.contains(e.target)&&window.autoClose){window.outside++;modal.remove();}},true);document.addEventListener("change",e=>{if(e.target.id==="hidden")window.changes++;});</script>';
(async()=>{
 const server=createServer((req,res)=>{res.setHeader('Content-Type','text/html');res.end(html);});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const profile=await mkdtemp(path.join(tmpdir(),'zen-qf-'));
 let context;
 try{
  const ext=path.resolve('dist/chromium');
  context=await chromium.launchPersistentContext(profile,{channel:'chromium',headless:true,args:['--disable-extensions-except='+ext,'--load-extension='+ext]});
  const page=await context.newPage();page.setDefaultTimeout(10000);
  page.on('console',m=>{if(m.type()==='warning'||m.type()==='error')console.log('BROWSER:',m.text());});
  page.on('pageerror',e=>console.log('PAGE ERROR:',e.message));
  await page.goto('http://127.0.0.1:'+server.address().port);
  await context.grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(page.url()).origin});
  const host=page.locator('[data-zen-quickfiles-picker]');
  const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');
  const u=new URL(worker.url());const extensionOrigin=u.protocol+'//'+u.host;
  async function frame(){
    for(let i=0;i<100;i++){
      const f=page.frames().find(f=>f.url().startsWith(extensionOrigin+'/picker.html#'));
      if(f){await f.getByRole('button',{name:'OK',exact:true}).waitFor({state:'visible'});return f;}
      await page.waitForTimeout(100);
    }
    throw Error('Extension picker frame did not load');
  }
  async function realClick(f,locator){
    await locator.scrollIntoViewIfNeeded();
    const rect=await locator.evaluate(n=>{const r=n.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};});
    const box=await host.boundingBox();
    if(!box)throw Error('Picker host has no bounds.');
    console.log('Picker pointer',Math.round(box.x+rect.x),Math.round(box.y+rect.y),'host',box.width,box.height,'target',await f.evaluate(({x,y})=>{const root=document.querySelector('#app').shadowRoot;return root.elementFromPoint(x,y)?.outerHTML.slice(0,140);},rect));
    await page.mouse.click(box.x+rect.x,box.y+rect.y);
  }
  const cached=f=>f.locator('[data-qf-key^="cached:"]');
  const confirm=f=>f.locator('[data-qf-confirm]');
  async function waitCached(f,n){
    await cached(f).nth(n-1).waitFor({state:'visible'});
    await f.getByRole('button',{name:'Read clipboard',exact:true}).waitFor({state:'visible'});
    for(let i=0;i<100;i++){if(await f.getByRole('button',{name:'Read clipboard',exact:true}).isEnabled())return;await page.waitForTimeout(100);}
    throw Error('Clipboard capture did not complete');
  }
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
    await page.locator(selector).click();const f=await frame();
    assert.equal(opened,0);
    console.log('Testing Cancel for',selector);await f.getByRole('button',{name:'Read clipboard',exact:true}).waitFor();
    for(let i=0;i<100&&!await f.getByRole('button',{name:'Read clipboard',exact:true}).isEnabled();i++)await page.waitForTimeout(100);
    await page.waitForTimeout(250);
    await f.evaluate(()=>{window.qfTestClicks=[];document.addEventListener('click',e=>window.qfTestClicks.push({trusted:e.isTrusted,button:e.composedPath().find(n=>n.nodeName==='BUTTON')?.textContent}),true);});
    await realClick(f,f.getByRole('button',{name:'Cancel',exact:true}));
    try{await host.waitFor({state:'detached'});}catch(e){console.log('Cancel diagnostic',await f.evaluate(()=>({clicks:window.qfTestClicks,viewport:[innerWidth,innerHeight],status:document.querySelector('#app').shadowRoot.querySelector('[role=status]').textContent})).catch(e=>String(e)));throw e;}
  }
  await page.locator('#custom').click();
  let f=await frame();
  const native=page.waitForEvent('filechooser');
  await realClick(f,f.getByRole('button',{name:'Browse files',exact:true}));
  // If a browser does not carry user activation across the frame, a separate
  // trusted native fallback button is shown. Chromium normally carries it.
  const result=await Promise.race([native.then(()=>true),page.waitForTimeout(1200).then(()=>false)]);
  if(!result){
    const cdp=await context.newCDPSession(page);await cdp.send('DOM.enable');
    const {root}=await cdp.send('DOM.getDocument',{depth:-1,pierce:true});
    function walk(n){if(n.nodeName==='BUTTON'&&(n.children||[]).some(c=>c.nodeValue==='Browse files'))return n;for(const c of [...(n.children||[]),...(n.shadowRoots||[])]){const hit=walk(c);if(hit)return hit;}}
    const button=walk(root);assert.ok(button,'Native fallback button missing');
    const {model}=await cdp.send('DOM.getBoxModel',{nodeId:button.nodeId});const q=model.border;
    await page.mouse.click((q[0]+q[4])/2,(q[1]+q[5])/2);await native;
  }
  await host.waitFor({state:'detached'});
  const folder=page.waitForEvent('filechooser');await page.locator('#folder').click();await folder;
  assert.equal(await host.count(),0);
  console.log('PASS: direct/custom/showPicker interception, native fallback, folder exclusion');

  await writeImage('#ff0000');
  await page.locator('#custom').click();f=await frame();await waitCached(f,1);
  await realClick(f,f.getByRole('button',{name:'Cancel',exact:true}));await host.waitFor({state:'detached'});
  await writeImage('#0000ff');
  await page.locator('#custom').click();f=await frame();await waitCached(f,2);
  await page.evaluate(()=>{window.autoClose=true;window.outside=0;window.allPointer=0;});
  // Deliberately replace the input while the extension is open.
  await page.evaluate(()=>{const old=document.querySelector('#hidden');old.replaceWith(old.cloneNode());});
  await realClick(f,cached(f).nth(0));await realClick(f,cached(f).nth(1));
  assert.equal(await page.locator('#modal').count(),1,'Website modal closed when selecting a file');
  assert.equal(await page.evaluate(()=>window.outside),0,'Picker clicks leaked into website');assert.equal(await page.evaluate(()=>window.allPointer),0,'Website received pointer events from picker');
  assert.equal(await page.locator('#hidden').evaluate(n=>n.files.length),0,'Files attached before OK');
  assert.equal(await f.locator('[data-qf-key][aria-pressed=true]').count(),2);
  await realClick(f,confirm(f));await host.waitFor({state:'detached'});
  const files=await page.locator('#hidden').evaluate(async n=>Promise.all(Array.from(n.files,async f=>({type:f.type,bytes:Array.from(new Uint8Array(await f.arrayBuffer()))}))));
  assert.equal(files.length,2);assert.ok(files.every(f=>f.type==='image/png'&&f.bytes[0]===137&&f.bytes[1]===80));assert.notDeepEqual(files[0].bytes,files[1].bytes);
  assert.equal(await page.evaluate(()=>window.changes),1);
  assert.equal(await page.locator('#modal').count(),1);
  console.log('PASS: clipboard history, outside-click isolation, input replacement, multi-select OK, actual file bytes');

  // Removing the original modal must never redirect attachments to an unrelated input.
  await page.evaluate(()=>{window.autoClose=false;});
  await page.locator('#custom').click();f=await frame();await waitCached(f,2);
  await realClick(f,cached(f).nth(0));
  await page.evaluate(()=>{document.querySelector('#hidden').remove();});
  await realClick(f,confirm(f));
  await f.getByRole('status').filter({hasText:'website'}).waitFor();
  assert.equal(await page.locator('#direct').evaluate(n=>n.files.length),0);
  assert.equal(await host.count(),1);
  await realClick(f,f.getByRole('button',{name:'Cancel',exact:true}));await host.waitFor({state:'detached'});
  await page.locator('#direct').click();f=await frame();await waitCached(f,2);
  await realClick(f,cached(f).nth(0));await realClick(f,cached(f).nth(1));
  assert.equal(await f.locator('[data-qf-key][aria-pressed=true]').count(),1);
  await realClick(f,confirm(f));await host.waitFor({state:'detached'});
  assert.equal(await page.locator('#direct').evaluate(n=>n.files.length),1);
  console.log('PASS: no unrelated-target fallback, picker remains open on errors, single-file restriction');
 }finally{
  if(context)await context.close();
  server.close();await rm(profile,{recursive:true,force:true});
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
