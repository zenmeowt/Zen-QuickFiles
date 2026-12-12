const test=require('node:test'),assert=require('node:assert/strict');
require('../extension/core.js');
const C=globalThis.QFCore;
test('filename and local URI escaping',()=>{
 assert.equal(C.name('C:\\Users\\Me\\logo.png'),'logo.png');
 assert.equal(C.fileURL('C:\\Users\\Me\\a #%.png'),'file:///C:/Users/Me/a%20%23%25.png');
 assert.equal(C.fileURL('/home/me/a b.png'),'file:///home/me/a%20b.png');
 assert.throws(()=>C.fileURL('\\\\server\\share\\secret'));
 assert.throws(()=>C.fileURL('C:\\x\\..\\secret'));
 assert.throws(()=>C.fileURL('https://example.org'));
});
test('accept types and extensions',()=>{
 assert.equal(C.accept('PIC.PNG','image/png','image/*,.pdf'),true);
 assert.equal(C.accept('test.pdf','application/pdf','.pdf'),true);
 assert.equal(C.accept('test.exe','application/octet-stream','image/*'),false);
 assert.equal(C.accept('test.png','image/png',''),true);
});
test('base64 and WASM header packing',()=>{
 const bytes=Uint8Array.from([137,80,78,71,13,10,26,10]);
 assert.deepEqual(C.bytes(C.base64(bytes)),bytes);
 assert.deepEqual(C.header(bytes),[0x474e5089,0x0a1a0a0d,0,8]);
});
test('base64 round trip across chunk boundaries',()=>{
 const data=Uint8Array.from({length:65539},(_,i)=>i%256);
 assert.deepEqual(C.bytes(C.base64(data)),data);
});
test('WASM exports match header packing if compiled',async t=>{
 const fs=require('node:fs'),path=require('node:path');
 const p=path.join(__dirname,'../target/wasm32-unknown-unknown/release/quickfiles_core.wasm');
 if(!fs.existsSync(p)){t.skip('Compile Rust WASM to run integration test');return;}
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(p));
 assert.equal(instance.exports.classify(...C.header(Uint8Array.from([137,80,78,71,13,10,26,10]))),1);
 assert.equal(instance.exports.classify(...C.header(new Uint8Array([0,1,2]))),0);
});

test('appearance preferences normalize safely and preserve valid settings',()=>{
 assert.deepEqual(C.normalizePrefs(),{layout:'grid',gridSize:120,theme:'dark',sort:'recent',previews:true,sizes:true,hideIncompatible:false,density:'comfortable',glass:true,pageSize:10,quickAttach:false,accent:'violet',sectionOrder:'default',checkUpdates:true,customTheme:{enabled:false,background:'#211c37',accent:'#7958e2',blur:22,opacity:96,radius:16},shortcuts:{search:'mod+f',preview:'alt+p',actions:'shift+f10',attach:'enter'},sectionLayout:[],collapsedSections:[],uploadPresets:[]});
 assert.deepEqual(C.normalizePrefs({layout:'list',gridSize:157,theme:'light',sort:'largest',previews:false,sizes:false,hideIncompatible:true}),{layout:'list',gridSize:160,theme:'light',sort:'largest',previews:false,sizes:false,hideIncompatible:true,density:'comfortable',glass:true,pageSize:10,quickAttach:false,accent:'violet',sectionOrder:'default',checkUpdates:true,customTheme:{enabled:false,background:'#211c37',accent:'#7958e2',blur:22,opacity:96,radius:16},shortcuts:{search:'mod+f',preview:'alt+p',actions:'shift+f10',attach:'enter'},sectionLayout:[],collapsedSections:[],uploadPresets:[]});
 assert.equal(C.normalizePrefs({density:'compact',glass:false}).density,'compact');
 assert.equal(C.normalizePrefs({density:'compact',glass:false}).glass,false);
 assert.equal(C.normalizePrefs({gridSize:999}).gridSize,200);
 assert.equal(C.normalizePrefs({gridSize:-50}).gridSize,80);
 assert.equal(C.normalizePrefs({gridSize:'160',theme:'invalid'}).gridSize,120);
 assert.equal(C.normalizePrefs({theme:'invalid'}).theme,'dark');
});
test('file sort modes do not mutate the original history',()=>{
 const items=[{name:'Image 10.png',time:1,size:30},{name:'Image 2.png',time:3,size:10},{name:'B.png',time:2,size:20}];
 assert.deepEqual(C.sortItems(items,'recent').map(x=>x.time),[3,2,1]);
 assert.deepEqual(C.sortItems(items,'oldest').map(x=>x.time),[1,2,3]);
 assert.deepEqual(C.sortItems(items,'name').map(x=>x.name),['B.png','Image 2.png','Image 10.png']);
 assert.deepEqual(C.sortItems(items,'name-desc').map(x=>x.name),['Image 10.png','Image 2.png','B.png']);
 assert.deepEqual(C.sortItems(items,'largest').map(x=>x.size),[30,20,10]);
 assert.deepEqual(C.sortItems(items,'smallest').map(x=>x.size),[10,20,30]);
 assert.deepEqual(items.map(x=>x.time),[1,3,2]);
});

require('../extension/folder-index.js');
test('directory listing is parsed as inert metadata',()=>{
 const html='<script>start("/Downloads");</script>\n<script>addRow("Photo #1.png","Photo%20%231.png",0,42949672960,"40 GB",1700000000,"date");</script>\n<script>addRow("Subfolder","Subfolder",1,0,"",0,"");</script>\n<script>addRow("../escape","../escape",0,3,"",0,"");</script>\n<script>addRow("bad.txt","bad.txt",0,3,"",0,globalThis.bad=true);</script>';
 const r=QFFolderIndex.parse(html);
 assert.equal(r.files.length,1);assert.equal(r.files[0].size,42949672960);
 assert.equal(r.files[0].time,1700000000000);assert.equal(r.files[0].name,'Photo #1.png');
 assert.equal(globalThis.bad,undefined);
 assert.throws(()=>QFFolderIndex.parse('<html>not a directory</html>'));
 assert.throws(()=>QFFolderIndex.directoryURL('C:\\'));
 assert.equal(QFFolderIndex.directoryURL('C:\\Users\\Me\\Downloads'),'file:///C:/Users/Me/Downloads/');
});

test('private history is isolated, bounded and never exposes bytes in metadata',()=>{
 const first=C.privateHistory(),second=C.privateHistory();
 const file=(id,size)=>({id,size,name:id,data:'secret',time:1});
 for(let i=0;i<5;i++)first.add(file(String(i),16*1024*1024));
 assert.deepEqual(first.list().map(x=>x.id),['4','3','2','1']);
 assert.equal(first.get('0'),undefined);
 assert.equal(first.get('4').data,'secret');
 assert.equal(first.list()[0].data,undefined);
 assert.deepEqual(second.list(),[]);
 first.clear();assert.deepEqual(first.list(),[]);
 for(let i=0;i<13;i++)second.add(file(String(i),1));
 assert.equal(second.list().length,12);
 assert.throws(()=>second.add(file('oversize',16*1024*1024+1)));
});
test('private messages never access persistent history; download modes cannot cross',async()=>{
 const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
 let listener;const shown=[];
 const records=[{id:1,incognito:false,state:'complete',filename:'normal.txt'},{id:2,incognito:true,state:'complete',filename:'private.txt'}];
 const api={runtime:{id:'test',getURL:p=>'extension://test/'+p,onInstalled:{addListener(){}},onMessage:{addListener(fn){listener=fn;}}},
  downloads:{search:async q=>q.id?records.filter(x=>x.id===q.id):records,getFileIcon:async()=>null,show:async id=>shown.push(id)},
  storage:{local:{get(){throw Error('Unexpected storage read');},set(){throw Error('Unexpected storage write');}}},extension:{inIncognitoContext:false}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../extension/background.js'),'utf8'),{QFCore:C,chrome:api,indexedDB:{open(){throw Error('Unexpected database access');}},console});
 const send=(op,fields={},sender={id:'test',tab:{incognito:true}})=>new Promise(resolve=>listener({op,...fields},sender,resolve));
 const listed=await send('list');assert.equal(listed.ok,true);assert.equal(listed.value.files.length,0);
 assert.equal(listed.value.downloads.map(x=>x.id).join(','),'2');
 for(const op of ['cache','cached','clear','auto','folder-config','history-manage','remember','recent-clear'])assert.equal((await send(op)).ok,false);
 assert.equal((await send('show',{id:1})).ok,false);
 assert.equal((await send('download',{id:1})).ok,false);
 assert.equal((await send('show',{id:2})).ok,true);
 const normal={id:'test',tab:{incognito:false}};
 assert.equal((await send('show',{id:2},normal)).ok,false);
 assert.equal((await send('show',{id:1},normal)).ok,true);
 const popup={id:'test',url:'extension://test/popup.html'};
 assert.equal((await send('list',{privateMode:true},popup)).value.downloads[0].id,2);
 assert.deepEqual(shown,[2,1]);
});

test('advanced search combines metadata filters without changing plain text search',()=>{
 const item={name:'My Logo.png',relative:'Design/My Logo.png',folderName:'Downloads',type:'image/png',size:6*1048576,time:Date.parse('2026-07-01T00:00:00')};
 assert.equal(C.searchFilter('my logo')(item),true);
 assert.equal(C.searchFilter('ext:png type:image folder:downloads size:>5mb after:2026-01-01')(item),true);
 assert.equal(C.searchFilter('ext:jpg')(item),false);
 assert.equal(C.searchFilter('size:<1mb')(item),false);
 assert.equal(C.searchFilter('before:2026-01-01')(item),false);
});

test('automatic Downloads detection uses only unambiguous conventional regular download paths',()=>{
 const record=filename=>({filename,state:'complete',exists:true,incognito:false});
 assert.equal(C.downloadsFolder([record('C:\\Users\\Me\\Downloads\\a.png'),record('C:\\Users\\Me\\Desktop\\b.png')]),'C:/Users/Me/Downloads');
 assert.equal(C.downloadsFolder([record('/home/me/Downloads/a.png')]),'/home/me/Downloads');
 assert.equal(C.downloadsFolder([record('/home/me/Documents/a.png')]),null);
 assert.equal(C.downloadsFolder([record('/tmp/Downloads/a.png')]),null);
 assert.equal(C.downloadsFolder([record('/home/me/Downloads/a.png'),record('/home/other/Downloads/b.png')]),null);
 assert.equal(C.downloadsFolder([{...record('/home/me/Downloads/a.png'),incognito:true}]),null);
});

test('file category filters classify common file extensions and MIME types',()=>{
 assert.equal(C.fileCategory({name:'art.png',type:'application/octet-stream'}),'image');
 assert.equal(C.fileCategory({name:'manual.pdf',type:'application/pdf'}),'document');
 assert.equal(C.fileCategory({name:'movie.mp4',type:'video/mp4'}),'media');
 assert.equal(C.fileCategory({name:'archive.zip',type:'application/zip'}),'other');
});

test('local directory index does not truncate at 250 files',()=>{
 const html='<script>start("/Downloads");</script>'+Array.from({length:350},(_,i)=>'<script>addRow('+JSON.stringify(['file-'+i+'.txt','file-'+i+'.txt',0,1,'1 B',1700000000+i,'date']).slice(1,-1)+');</script>').join('');
 const result=QFFolderIndex.parse(html);
 assert.equal(result.files.length,350);assert.equal(result.limited,false);
 assert.ok(result.files.some(x=>x.name==='file-0.txt'));
});

test('download pages extend beyond old 35-file cap and preserve private scope',async()=>{
 const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
 let listener,icons=0,queryLimit;
 const records=Array.from({length:80},(_,i)=>({id:i+1,incognito:true,state:'complete',exists:true,filename:'download-'+String(i).padStart(2,'0')+'.txt',fileSize:1,endTime:'2026-01-01T00:00:00Z'}));
 records.push({id:999,incognito:false,state:'complete',filename:'normal.txt'});
 const api={runtime:{id:'test',getURL:p=>'extension://test/'+p,onInstalled:{addListener(){}},onMessage:{addListener(fn){listener=fn;}}},
 downloads:{search:async q=>{queryLimit=q.limit;return records;},getFileIcon:async()=>{icons++;return null;}},extension:{inIncognitoContext:false}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../extension/background.js'),'utf8'),{QFCore:C,chrome:api,crypto:require('node:crypto').webcrypto,console,setTimeout:()=>1,clearTimeout:()=>{}});
 const sender={id:'test',tab:{id:1,incognito:true},frameId:0};
 const args={session:'a'.repeat(32),sort:'name',offset:0};
 const send=(op,fields={},who=sender)=>new Promise(resolve=>listener({op,...args,...fields},who,resolve));
 const first=(await send('download-page')).value;
 assert.equal(queryLimit,0);assert.equal(first.total,80);assert.equal(first.files.length,10);assert.equal(icons,10);
 const later=(await send('download-page',{offset:60,snapshot:first.snapshot})).value;
 assert.equal(later.files[0].name,'download-60.txt');assert.equal(later.files.length,10);assert.equal(icons,20);
 const search=(await send('download-page',{query:'download-79'})).value;
 assert.equal(search.total,1);assert.equal(search.files[0].id,80);
 const foreign=(await send('download-page',{offset:10,snapshot:first.snapshot},{...sender,tab:{id:2,incognito:true}})).value;
 assert.equal(foreign.restart,true);
 await send('listing-close');assert.equal((await send('download-page',{offset:10,snapshot:first.snapshot})).value.restart,true);
 const reopened=(await send('download-page')).value;
 assert.notEqual(reopened.snapshot,first.snapshot);
 assert.equal((await send('download-page',{offset:10,snapshot:first.snapshot})).value.restart,true);
 const fresh=(await send('download-page',{reset:true})).value;
 assert.notEqual(fresh.snapshot,reopened.snapshot);
});

test('download read rejects missing or changed files before returning bytes',async()=>{
 const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
 let listener,record={id:1,state:'complete',filename:'/home/me/Downloads/file.txt',fileSize:3,exists:true};
 const api={runtime:{id:'test',getURL:p=>'extension://test/'+p,onInstalled:{addListener(){}},onMessage:{addListener(fn){listener=fn;}}},downloads:{search:async()=>[record]},permissions:{contains:async()=>true},extension:{inIncognitoContext:false}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../extension/background.js'),'utf8'),{QFCore:C,chrome:api,console,Uint8Array,fetch:async()=>new Response(new Uint8Array([97,98,99]))});
 const send=()=>new Promise(resolve=>listener({op:'download',id:1},{id:'test',tab:{incognito:false}},resolve));
 assert.equal((await send()).value.data,'YWJj');
 record={...record,fileSize:4};assert.match((await send()).error,/size changed/);
 record={...record,exists:false};assert.match((await send()).error,/missing/);
});

test('workflow preferences and release versions are validated',()=>{
 assert.equal(C.normalizePrefs({pageSize:50,quickAttach:true,accent:'teal'}).pageSize,50);
 assert.equal(C.normalizePrefs({pageSize:1000}).pageSize,10);
 assert.equal(C.validRename('../unsafe.txt'),null);
 assert.equal(C.validRename('New name.png'),'New name.png');
 assert.equal(C.newerVersion('1.10.0','1.9.0'),true);
 assert.equal(C.newerVersion('1.1.0-beta','1.0.0'),false);
 assert.equal(C.newerVersion('1.0.0','1.0.0'),false);
 assert.deepEqual(C.disabledSites(['https://example.com','https://example.com/path','javascript:alert(1)']),['https://example.com']);
});

test('folder navigation scopes a metadata index without truncating descendants',()=>{
 const files=[{name:'a.txt',relative:'a.txt'},{name:'b.txt',relative:'Design/b.txt'},{name:'c.txt',relative:'Design/Assets/c.txt'},{name:'d.txt',relative:'Designs/d.txt'}];
 assert.deepEqual(C.folderBrowse(files).children,['Design','Designs']);
 assert.deepEqual(C.folderBrowse(files,'Design').files.map(x=>x.name),['b.txt','c.txt']);
 assert.deepEqual(C.folderBrowse(files,'Design').children,['Assets']);
});

test('smart search keeps exact and typed filters strict, supports typos',()=>{
 const files=[{name:'screenshot.png',type:'image/png',size:50,time:1},{name:'screen.zip',type:'application/zip',size:20,time:2}];
 assert.deepEqual(C.searchItems(files,'screeshot').map(x=>x.name),['screenshot.png']);
 assert.deepEqual(C.searchItems(files,'screen.zip').map(x=>x.name),['screen.zip']);
 assert.equal(C.searchItems(files,'ext:pnng').length,0);
 assert.equal(C.collectionMatch(files[0],'screenshots'),true);
 assert.equal(C.collectionMatch(files[1],'archive'),true);
 assert.equal(C.validGroup(' Work '),'Work');
 assert.equal(C.collectionMatch({favorite:true,group:'Work'},'group:Work'),true);
 assert.equal(C.smartSort(files,'smart',[{id:1,source:'cached',count:8,time:Date.now()}],'cached').length,2);
 const ranked=C.smartSort([{id:1,name:'a',time:1},{id:2,name:'b',time:2}],'smart',[{id:1,source:'cached',count:8,time:Date.now()}],'cached');
 assert.equal(ranked[0].id,1);
});

test('global folder pages combine authorized connections and skip unavailable ones',async()=>{
 const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
 let listener,scans=[];
 const records=['a','b','c'].map(id=>({id,kind:'handle',name:id,handle:{queryPermission:async()=> 'granted'}}));
 const folder={connections:async()=>records,get:async id=>records.find(r=>r.id===id),
  list:async(_,id)=>{scans.push(id);return id==='c'?{status:'permission',files:[]}:{status:'connected',connection:id,files:Array.from({length:15},(_,i)=>({id:id+i,name:id+'-'+i+'.txt',type:'text/plain',size:1,time:i,folderName:id}))};}};
 const api={runtime:{id:'test',getURL:p=>'extension://test/'+p,onInstalled:{addListener(){}},onMessage:{addListener(fn){listener=fn;}}},extension:{inIncognitoContext:false}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../extension/background.js'),'utf8'),{QFCore:C,QFFolder:folder,chrome:api,crypto:require('node:crypto').webcrypto,console,setTimeout:()=>1,clearTimeout:()=>{}});
 const sender={id:'test',tab:{id:1,incognito:true},frameId:0};
 const send=(fields)=>new Promise(resolve=>listener({op:'folder-page',session:'b'.repeat(32),offset:0,sort:'name',...fields},sender,resolve));
 const first=(await send({global:true})).value;
 assert.equal(first.total,30);assert.equal(first.files.length,10);assert.equal(first.limited,true);
 const second=(await send({global:true,offset:20,snapshot:first.snapshot})).value;
 assert.equal(second.files.length,10);assert.equal(scans.length,3);
 const searched=(await send({global:true,query:'b-14.txt'})).value;
 assert.equal(searched.total,1);assert.equal(searched.files[0].folderName,'b');
 const normal=(await send({global:false,connection:'a'})).value;
 assert.equal(normal.total,15);assert.notEqual(normal.snapshot,first.snapshot);
 const blocked=await new Promise(resolve=>listener({op:'history-bulk',action:'delete',ids:['x']},sender,resolve));
 assert.equal(blocked.ok,false);
});

test('advanced customization normalizes imported data and preserves legacy order',()=>{
 const p=C.normalizePrefs({customTheme:{enabled:true,background:'url(evil)',accent:'#ABCDEF',blur:999,opacity:0,radius:-10},shortcuts:{search:'alt+f',attach:'unknown'},sectionLayout:['downloads','downloads','wrong','history'],collapsedSections:['folders','wrong'],uploadPresets:[{name:' Design ',query:'ext:png',category:'image',layout:'list',pageSize:20},{name:'design'},{name:'bad\nname'}]});
 assert.deepEqual(p.customTheme,{enabled:true,background:'#211c37',accent:'#abcdef',blur:30,opacity:94,radius:0});
 assert.equal(p.shortcuts.search,'alt+f');assert.equal(p.shortcuts.attach,'enter');
 assert.deepEqual(C.sectionKeys(p),['downloads','history','favorites','folders']);
 assert.deepEqual(C.sectionKeys(C.normalizePrefs({sectionOrder:'folders'})),['folders','history','favorites','downloads']);
 assert.deepEqual(p.collapsedSections,['folders']);assert.equal(p.uploadPresets.length,1);
 assert.equal(p.uploadPresets[0].name,'Design');assert.equal(p.uploadPresets[0].pageSize,20);
 assert.equal(C.themePalette({background:'#ffffff',accent:'#000000'}).text,'#000000');
 assert.equal(C.themePalette({background:'#000000',accent:'#ffffff'}).accentText,'#000000');
 assert.equal(C.shortcutMatches({key:'F',altKey:true},'alt+f'),true);
 assert.equal(C.shortcutMatches({key:'f',ctrlKey:true,shiftKey:true},'mod+f'),false);
 assert.equal(C.shortcutMatches({key:'Enter',repeat:true},'enter'),false);
 assert.equal(C.shortcutMatches({key:'f',altKey:true},'off'),false);
});

test('virtual row windows stay bounded and cover the first and last rows',()=>{
 const top=C.virtualWindow(10000,4,100,8,0,600);
 assert.equal(top.start,0);assert.ok(top.end<=40);assert.ok(top.bottom>0);
 const middle=C.virtualWindow(10000,4,100,8,100000,600);
 assert.ok(middle.start>0&&middle.end-middle.start<=56);
 const end=C.virtualWindow(10001,4,100,8,1e9,600);
 assert.equal(end.end,10001);assert.equal(end.bottom,0);
 assert.deepEqual(C.virtualWindow(0,1,100,8,0,600),{start:0,end:0,top:0,bottom:0});
});
test('metadata index preserves exact-first and typed search across a large library',()=>{
 const files=Array.from({length:20000},(_,i)=>({id:i,name:'asset-'+i+'.png',relative:'Library/asset-'+i+'.png',type:'image/png',time:i,size:1024}));
 const index=C.metadataIndex();
 for(const query of ['asset-19999','assset-19999','ext:png size:>100b','Library','not-a-match']){
   assert.deepEqual(C.searchItems(files,query,index).map(x=>x.id),C.searchItems(files,query).map(x=>x.id));
 }
});

test('image preparation validates crop, rotation, aspect ratio and resource bounds',()=>{
 const p=C.imagePlan(640,480,{x:10,y:20,w:300,h:200,rotate:90,width:100,format:'image/webp',quality:.75,maxBytes:2048});
 assert.deepEqual(p,{x:10,y:20,w:300,h:200,rotate:90,width:100,height:150,format:'image/webp',quality:.75,maxBytes:2048});
 assert.throws(()=>C.imagePlan(640,480,{x:639,w:2}),/crop width/);
 assert.throws(()=>C.imagePlan(640,480,{rotate:45}),/Rotation/);
 assert.throws(()=>C.imagePlan(8192,8192),/megapixels/);
 assert.throws(()=>C.imagePlan(640,480,{width:8192,height:8192}),/megapixels/);
 assert.throws(()=>C.imagePlan(640,480,{quality:NaN}),/Quality/);
 assert.equal(C.copyName('photo.png','image/jpeg'),'photo-edited.jpg');
 assert.deepEqual(C.batchNames([{name:'a.PNG'},{name:'b.txt'},{name:'README'}],'Upload',7),['Upload-007.PNG','Upload-008.txt','Upload-009']);
 assert.throws(()=>C.batchNames([{name:'a.png'}],'../bad'),/prefix/);
});

test('visual crop geometry moves, resizes, zooms and maps all quarter turns',()=>{
 const rect={x:20,y:30,w:120,h:80};
 for(const angle of [0,90,180,270]){
   const rotated=C.rotateCrop(rect,640,480,angle);
   const side=angle===90||angle===270;
   assert.deepEqual(C.rotateCrop(rotated,side?480:640,side?640:480,(360-angle)%360),rect);
 }
 assert.deepEqual(C.dragCrop(rect,640,480,'move',-100,1000),{x:0,y:400,w:120,h:80});
 assert.deepEqual(C.dragCrop(rect,640,480,'se',-40,-20),{x:20,y:30,w:80,h:60});
 assert.deepEqual(C.dragCrop(rect,640,480,'nw',1000,1000),{x:139,y:109,w:1,h:1});
 assert.deepEqual(C.fitCrop(640,480,16/9),{x:0,y:60,w:640,h:360});
 assert.deepEqual(C.fitCrop(640,480,1,2),{x:200,y:120,w:240,h:240});
 const locked=C.dragCrop({x:10,y:10,w:160,h:90},640,480,'se',100,50,16/9);
 assert.ok(Math.abs(locked.w/locked.h-16/9)<.025);assert.equal(locked.x,10);assert.equal(locked.y,10);
 const tiny=C.fitCrop(1,16384,16/9,8);assert.ok(tiny.w===1&&tiny.h>=1);
});
