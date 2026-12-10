// Browser-level regression for direct input, custom buttons, showPicker and native fallback.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {createServer}=require('node:http');
const {mkdtemp,rm}=require('node:fs/promises');
const {tmpdir}=require('node:os');
const path=require('node:path');
const html='<!doctype html><meta charset="utf-8"><input id="direct" type="file"><input id="hidden" type="file" hidden><button id="custom">Browse files</button><button id="picker">Show picker</button><input id="folder" type="file" webkitdirectory><script>custom.onclick=()=>hidden.click();picker.onclick=()=>hidden.showPicker();</script>';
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
 }finally{
  if(context)await context.close();
  server.close();await rm(profile,{recursive:true,force:true});
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
