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
  const ext=path.resolve('dist/chromium');
  context=await chromium.launchPersistentContext(profile,{channel:'chromium',headless:true,args:['--disable-extensions-except='+ext,'--load-extension='+ext]});
  const page=await context.newPage();page.setDefaultTimeout(8000);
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
  // Open with two distinct clipboard images in succession. History must retain both.
  await writeImage('#ff0000');
  await page.locator('#custom').click();
  await waitNodes(cached);
  await page.keyboard.press('Escape');
  await host.waitFor({state:'detached'});
  await writeImage('#0000ff');
  await page.locator('#custom').click();
  await waitNodes(cached,2);
  // Recreate the upload field while the picker is open; page capture listeners must not see picker clicks.
  await page.evaluate(()=>{const old=document.querySelector('#hidden');old.replaceWith(old.cloneNode());window.seen=0;window.autoClose=true;});
  // Select multiple files via real user clicks. Do not attach until OK.
  for(let i=0;i<2;i++){const nodes=await waitNodes(cached,2);await clickNode(nodes[i]);}
  assert.equal(await page.locator('#hidden').evaluate(n=>n.files.length),0,'Selection must not attach before OK');
  const selected=await waitNodes(n=>cached(n)&&attr(n,'aria-pressed')==='true',2);
  assert.equal(selected.length,2);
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
  for(let i=0;i<2;i++){const nodes=await waitNodes(cached,2);await clickNode(nodes[i]);}
  assert.equal((await waitNodes(n=>cached(n)&&attr(n,'aria-pressed')==='true')).length,1);
  await clickNode((await waitNodes(ok))[0]);await host.waitFor({state:'detached'});
  assert.equal(await page.locator('#direct').evaluate(n=>n.files.length),1);
  console.log('PASS: automatic image clipboard capture, history, multiple selected images, OK confirmation, file bytes, single-file restriction');
  // Missing original field: keep the picker open and refuse to redirect to #direct.
  await page.locator('#custom').click();await waitNodes(cached,2);
  await clickNode((await waitNodes(cached,2))[0]);
  await page.evaluate(()=>document.querySelector('#hidden').remove());
  await clickNode((await waitNodes(ok))[0]);await page.waitForTimeout(250);
  assert.equal(await host.count(),1,'Picker unexpectedly dismissed when target disappeared');
  assert.equal(await page.locator('#direct').evaluate(n=>n.files.length),1,'Unrelated upload field changed');
  await page.keyboard.press('Escape');await host.waitFor({state:'detached'});
  console.log('PASS: missing upload target fails without redirecting to unrelated field');
 }finally{
  if(context)await context.close();
  server.close();await rm(profile,{recursive:true,force:true});
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
