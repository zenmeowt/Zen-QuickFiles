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
