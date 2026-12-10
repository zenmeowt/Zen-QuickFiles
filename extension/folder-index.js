/* Chromium-generated local directory index. Treat it as text, never execute
 * its scripts or insert the returned HTML into a document. */
(() => {
  'use strict';
  const C=QFCore, api=globalThis.browser||globalThis.chrome;
  const safeName=n=>typeof n==='string'&&n.length>0&&n!=='.'&&n!=='..'&&!/[\\/:*\x00-\x1f]/.test(n);
  function parse(html){
    if(typeof html!=='string'||!/<script>\s*start\(/.test(html))throw Error('The path did not return a browser directory listing.');
    const files=[];let limited=false;
    for(const match of html.matchAll(/<script>\s*addRow\((.*?)\);?\s*<\/script>/gs)){
      let row;
      try{row=JSON.parse('['+match[1]+']');}catch{continue;}
      if(row.length!==7)continue;
      const [name,,directory,size,,time]=row;
      if(directory!==0||!safeName(name)||!Number.isSafeInteger(size)||size<0||!Number.isFinite(time)||/\.(crdownload|part|tmp)$/i.test(name))continue;
      // Chromium encodes modification time as seconds since Unix epoch.
      files.push({name,size,time:time*1000,type:C.mime(name),relative:name,thumb:null});
    }
    files.sort((a,b)=>b.time-a.time||a.name.localeCompare(b.name));
    if(files.length>250)limited=true;
    return {files:files.slice(0,250),limited};
  }
  async function allowed(){
    try{
      if(!api||!await api.permissions.contains({origins:['file:///*']}))return false;
      if(api.extension?.isAllowedFileSchemeAccess&&!await api.extension.isAllowedFileSchemeAccess())return false;
      return true;
    }catch{return false;}
  }
  function directoryURL(path){
    const value=C.fileURL(path.trim()).replace(/\/+$/,'')+'/';
    const u=new URL(value);
    if(u.protocol!=='file:'||u.host||u.pathname==='/'||/^\/[A-Za-z]:\/$/.test(u.pathname))throw Error('Choose a specific folder, not a drive root.');
    return value;
  }
  async function request(url,maxBytes=8*1024*1024,authorized=false){
    if(typeof url!=='string'||!url.startsWith('file:///')||(!authorized&&!await allowed()))throw Error('File URL access is not enabled in extension settings.');
    return new Promise((resolve,reject)=>{
      const xhr=new XMLHttpRequest();xhr.open('GET',url);xhr.responseType='blob';xhr.timeout=12000;
      xhr.onprogress=e=>{if(e.loaded>maxBytes){reject(Error('File or directory listing exceeds the size limit.'));xhr.abort();}};
      xhr.onload=()=>xhr.response&&(xhr.status===0||xhr.status===200)&&xhr.response.size<=maxBytes?resolve(xhr.response):reject(Error('Cannot read the local path.'));
      xhr.onerror=xhr.ontimeout=xhr.onabort=()=>reject(Error('Local folder access is unavailable. Check the path and file URL permission.'));
      xhr.send();
    });
  }
  async function list(url,authorized=false){return parse(await (await request(url,8*1024*1024,authorized)).text());}
  globalThis.QFFolderIndex={parse,allowed,directoryURL,list,request,safeName};
})();
