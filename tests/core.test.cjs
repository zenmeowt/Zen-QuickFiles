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
test('WASM exports match header packing if compiled',async t=>{
 const fs=require('node:fs'),path=require('node:path');
 const p=path.join(__dirname,'../target/wasm32-unknown-unknown/release/quickfiles_core.wasm');
 if(!fs.existsSync(p)){t.skip('Compile Rust WASM to run integration test');return;}
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(p));
 assert.equal(instance.exports.classify(...C.header(Uint8Array.from([137,80,78,71,13,10,26,10]))),1);
 assert.equal(instance.exports.classify(...C.header(new Uint8Array([0,1,2]))),0);
});

test('appearance preferences normalize safely and preserve valid settings',()=>{
 assert.deepEqual(C.normalizePrefs(),{layout:'grid',gridSize:120,theme:'dark',sort:'recent',previews:true,sizes:true,hideIncompatible:false});
 assert.deepEqual(C.normalizePrefs({layout:'list',gridSize:157,theme:'light',sort:'largest',previews:false,sizes:false,hideIncompatible:true}),{layout:'list',gridSize:160,theme:'light',sort:'largest',previews:false,sizes:false,hideIncompatible:true});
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
