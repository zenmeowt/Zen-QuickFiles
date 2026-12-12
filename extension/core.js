/* Shared, pure helpers. No browser-specific dependencies. */
(() => {
  'use strict';
  const TYPES = {png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',svg:'image/svg+xml',bmp:'image/bmp',avif:'image/avif',pdf:'application/pdf',zip:'application/zip',txt:'text/plain',csv:'text/csv',mp4:'video/mp4',webm:'video/webm',mp3:'audio/mpeg',wav:'audio/wav'};
  const name = path => String(path || '').split(/[\\/]/).pop() || 'Unnamed file';
  const mime = path => TYPES[name(path).split('.').pop().toLowerCase()] || 'application/octet-stream';
  const accept = (filename, type, filter) => {
    const rules = String(filter || '').toLowerCase().split(',').map(x => x.trim()).filter(Boolean);
    if (!rules.length) return true;
    const n = filename.toLowerCase(), m = (type || mime(n)).toLowerCase().split(';')[0];
    return rules.some(r => r === '*/*' || (r.startsWith('.') ? n.endsWith(r) : r.endsWith('/*') ? m.startsWith(r.slice(0,-1)) : m === r));
  };
  const fileURL = path => {
    if (typeof path !== 'string' || !path || path.includes('\0') || /^[\\/]{2}/.test(path)) throw Error('Unsupported local path');
    const p = path.replace(/\\/g,'/');
    if (p.split('/').some(s => s === '..' || s === '.')) throw Error('Invalid local path');
    if (/^[A-Za-z]:\//.test(p)) return 'file:///' + p.slice(0,2) + p.slice(2).split('/').map(encodeURIComponent).join('/');
    if (p.startsWith('/')) return 'file://' + p.split('/').map(encodeURIComponent).join('/');
    throw Error('Unsupported local path');
  };
  // Native codecs on newer engines, bounded allocation fallback elsewhere.
  const bytes = s => {
    if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(s);
    const raw=atob(s),out=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);
    return out;
  };
  const base64 = b => {
    if(typeof b.toBase64==='function')return b.toBase64();
    let s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));
    return btoa(s);
  };
  const header = b => {
    const h=new Uint8Array(12); h.set(b.subarray(0,12)); const d=new DataView(h.buffer);
    return [d.getUint32(0,true),d.getUint32(4,true),d.getUint32(8,true),Math.min(b.length,12)];
  };
  const size = n => n < 1024 ? n+' B' : n < 1048576 ? (n/1024).toFixed(0)+' KB' : (n/1048576).toFixed(1)+' MB';
  const SECTION_KEYS=Object.freeze(['history','favorites','folders','downloads']);
  const SHORTCUTS=Object.freeze({
    search:['mod+f','alt+f','mod+shift+f','off'],
    preview:['alt+p','alt+shift+p','mod+shift+p','off'],
    actions:['shift+f10','alt+shift+m','mod+shift+m','off'],
    attach:['enter','alt+enter','mod+enter','off']
  });
  const hex=(value,fallback)=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)?value.toLowerCase():fallback;
  const bounded=(value,min,max,fallback)=>typeof value==='number'&&Number.isFinite(value)?Math.round(Math.max(min,Math.min(max,value))):fallback;
  function normalizeTheme(value){
    const t=value&&typeof value==='object'?value:{};
    return {enabled:t.enabled===true,background:hex(t.background,'#211c37'),accent:hex(t.accent,'#7958e2'),
      blur:bounded(t.blur,0,30,22),opacity:bounded(t.opacity,94,100,96),radius:bounded(t.radius,0,24,16)};
  }
  function normalizeShortcuts(value){
    return Object.fromEntries(Object.entries(SHORTCUTS).map(([key,allowed])=>[key,allowed.includes(value?.[key])?value[key]:allowed[0]]));
  }
  function shortcutMatches(e,shortcut){
    if(!shortcut||shortcut==='off'||e.isComposing||e.repeat)return false;
    const parts=shortcut.split('+'),key=parts.pop();
    return String(e.key||'').toLowerCase()===key&&!!(e.ctrlKey||e.metaKey)===parts.includes('mod')&&!!e.altKey===parts.includes('alt')&&!!e.shiftKey===parts.includes('shift');
  }
  function sectionKeys(prefs){
    const explicit=Array.isArray(prefs?.sectionLayout)?[...new Set(prefs.sectionLayout.filter(x=>SECTION_KEYS.includes(x)))]:[];
    if(explicit.length)return [...explicit,...SECTION_KEYS.filter(x=>!explicit.includes(x))];
    const first=prefs?.sectionOrder;
    return SECTION_KEYS.includes(first)?[first,...SECTION_KEYS.filter(x=>x!==first)]:[...SECTION_KEYS];
  }
  function presetCategory(value){
    return typeof value==='string'&&(['all','image','document','media','other','screenshots','archive','video','audio','pdf'].includes(value)||value.startsWith('group:')&&value.length<=54)?value:'all';
  }
  function normalizePresets(value){
    if(!Array.isArray(value))return [];
    const out=[],seen=new Set();
    for(const p of value.slice(0,40)){
      if(!p||typeof p.name!=='string')continue;
      const name=p.name.trim();
      if(!name||name.length>40||/[\x00-\x1f]/.test(name)||seen.has(name.toLowerCase()))continue;
      seen.add(name.toLowerCase());
      out.push({name,query:typeof p.query==='string'?p.query.slice(0,256):'',category:presetCategory(p.category),
        sort:['recent','oldest','name','name-desc','largest','smallest','smart'].includes(p.sort)?p.sort:'recent',
        layout:p.layout==='list'?'list':'grid',pageSize:[10,20,30,50].includes(p.pageSize)?p.pageSize:10,
        hideIncompatible:p.hideIncompatible===true,global:p.global===true,recentOnly:p.recentOnly===true});
      if(out.length>=12)break;
    }
    return out;
  }
  function themePalette(theme){
    const t=normalizeTheme(theme);
    const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
    const luminance=h=>rgb(h).map(x=>{const v=x/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
    const ink=h=>luminance(h)>.179?'#000000':'#ffffff';
    const mix=(a,b,x)=>'#'+rgb(a).map((v,i)=>Math.round(v+(rgb(b)[i]-v)*x).toString(16).padStart(2,'0')).join('');
    const text=ink(t.background),surface=mix(t.background,text,.07),field=mix(t.background,text,.035);
    return {bg:t.background,accent:t.accent,text,accentText:ink(t.accent),surface,field,border:mix(t.background,text,.3),
      selected:mix(t.background,t.accent,.12),focus:text,light:text==='#000000'};
  }
  const DEFAULT_PREFS=Object.freeze({layout:'grid',gridSize:120,theme:'dark',sort:'recent',previews:true,sizes:true,hideIncompatible:false,density:'comfortable',glass:true,pageSize:10,quickAttach:false,accent:'violet',sectionOrder:'default',checkUpdates:true});
  function normalizePrefs(value){
    const p=value&&typeof value==='object'?value:{};
    const gridSize=typeof p.gridSize==='number'&&Number.isFinite(p.gridSize)?Math.max(80,Math.min(200,Math.round(p.gridSize/10)*10)):DEFAULT_PREFS.gridSize;
    return {
      layout:p.layout==='list'?'list':'grid',gridSize,
      theme:['dark','light','system'].includes(p.theme)?p.theme:'dark',
      sort:['recent','oldest','name','name-desc','largest','smallest','smart'].includes(p.sort)?p.sort:'recent',
      previews:p.previews!==false,sizes:p.sizes!==false,hideIncompatible:p.hideIncompatible===true,density:p.density==='compact'?'compact':'comfortable',glass:p.glass!==false,pageSize:[10,20,30,50].includes(p.pageSize)?p.pageSize:10,quickAttach:p.quickAttach===true,accent:['violet','blue','teal','rose'].includes(p.accent)?p.accent:'violet',sectionOrder:['default','favorites','folders','downloads'].includes(p.sectionOrder)?p.sectionOrder:'default',checkUpdates:p.checkUpdates!==false,
      customTheme:normalizeTheme(p.customTheme),shortcuts:normalizeShortcuts(p.shortcuts),sectionLayout:Array.isArray(p.sectionLayout)&&p.sectionLayout.some(x=>SECTION_KEYS.includes(x))?sectionKeys(p):[],collapsedSections:Array.isArray(p.collapsedSections)?[...new Set(p.collapsedSections.filter(x=>SECTION_KEYS.includes(x)))]:[],uploadPresets:normalizePresets(p.uploadPresets)
    };
  }
  const collator=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
  function sortItems(items,mode){
    const byName=(a,b)=>collator.compare(String(a.name||''),String(b.name||''));
    const recent=(a,b)=>(b.time||0)-(a.time||0)||byName(a,b);
    const compare={
      recent,oldest:(a,b)=>(a.time||0)-(b.time||0)||byName(a,b),
      name:(a,b)=>byName(a,b)||recent(a,b),
      'name-desc':(a,b)=>byName(b,a)||recent(a,b),
      largest:(a,b)=>(b.size||0)-(a.size||0)||recent(a,b),
      smallest:(a,b)=>(a.size||0)-(b.size||0)||recent(a,b)
    };
    return [...items].sort(compare[mode]||recent);
  }
  // Exact results take precedence. Fuzzy fallback is bounded and never relaxes
  // explicit metadata filters or very short queries.
  function fuzzyWord(word,candidate){
    if(Math.abs(word.length-candidate.length)>1)return false;
    if(word.length===candidate.length){
      const diff=[];for(let i=0;i<word.length;i++)if(word[i]!==candidate[i])diff.push(i);
      return diff.length<=1||(diff.length===2&&diff[1]===diff[0]+1&&word[diff[0]]===candidate[diff[1]]&&word[diff[1]]===candidate[diff[0]]);
    }
    const [a,b]=word.length<candidate.length?[word,candidate]:[candidate,word];
    let i=0,j=0,skips=0;while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;}else if(++skips>1)return false;else j++;}
    return true;
  }
  // Build normalized metadata lazily, once per snapshot. Keep file bytes and
  // decoded thumbnails out of this index. Typed filters retain their semantics.
  function metadataIndex(){
    const entries=new WeakMap();
    return item=>{
      let value=entries.get(item);
      if(!value){
        const text=String(item.relative||item.name||'').toLowerCase();
        value={text,words:null};
        entries.set(item,value);
      }
      return value;
    };
  }
  function searchItems(items,query,index=null){
    const normalized=String(query||'').trim().toLowerCase();
    if(!normalized)return items.slice();
    const typed=/(?:^|\s)(type|ext|folder|size|before|after):/.test(normalized);
    const exact=index&&!typed?items.filter(x=>index(x).text.includes(normalized)):items.filter(searchFilter(query));
    if(exact.length)return exact;
    const q=String(query||'').trim().toLowerCase();
    if(!/^[\p{L}\p{N}][\p{L}\p{N} _.-]{3,79}$/u.test(q)||!/\p{L}/u.test(q))return exact;
    const words=q.split(/[\s_.-]+/).filter(Boolean);
    if(words.length>6)return exact;
    return items.filter(item=>{
      const record=index?index(item):null;
      const parts=record?(record.words||(record.words=record.text.slice(0,1024).split(/[\s/_.-]+/).filter(Boolean))):String(item.relative||item.name).toLowerCase().slice(0,1024).split(/[\s/_.-]+/).filter(Boolean);
      return words.every(w=>parts.some(p=>p.includes(w)||(w.length>=4&&fuzzyWord(w,p))));
    });
  }
  // Window geometry is independent of DOM and works for both list/grid rows.
  function virtualWindow(count,columns,rowHeight,gap,top,viewport,overscan=3){
    if(count<=0)return {start:0,end:0,top:0,bottom:0};
    columns=Math.max(1,Math.floor(columns));rowHeight=Math.max(1,rowHeight);gap=Math.max(0,gap);
    const step=rowHeight+gap,rows=Math.ceil(count/columns);
    const first=Math.min(rows-1,Math.max(0,Math.floor(top/step)-overscan));
    const last=Math.min(rows,Math.max(first+1,Math.ceil((top+viewport)/step)+overscan));
    return {start:first*columns,end:Math.min(count,last*columns),top:first*step,bottom:(rows-last)*step};
  }
  function collectionMatch(item,category){
    if(category==='all')return true;
    const n=String(item.name||'').toLowerCase(),type=String(item.type||'').toLowerCase();
    if(category==='screenshots')return fileCategory(item)==='image'&&/(screen[\s_-]*(shot|capture)|snip|clipboard)/i.test(n);
    if(category==='archive')return /\.(zip|rar|7z|tar|gz|bz2|xz|tgz)$/i.test(n);
    if(category==='video')return type.startsWith('video/')||/\.(mp4|webm|mov|mkv|avi|m4v)$/i.test(n);
    if(category==='audio')return type.startsWith('audio/')||/\.(mp3|wav|ogg|flac|m4a|aac|opus)$/i.test(n);
    if(category==='pdf')return type==='application/pdf'||n.endsWith('.pdf');
    if(category.startsWith('group:'))return item.favorite===true&&item.group===category.slice(6);
    return fileCategory(item)===category;
  }
  function smartSort(items,mode,references,source){
    if(mode!=='smart')return sortItems(items,mode);
    const refs=new Map((references||[]).filter(x=>x.source===source).map(x=>[x.id,x]));
    const now=Date.now();
    const score=x=>{const r=refs.get(x.id);return r?100+Math.min(100,r.count||1)*5+Math.max(0,30-(now-r.time)/86400000):0;};
    return sortItems(items,'recent').sort((a,b)=>score(b)-score(a));
  }
  function validGroup(value){
    if(typeof value!=='string')return null;
    const n=value.trim();return n.length<=48&&!/[\x00-\x1f]/.test(n)?n:null;
  }
  // Per-picker memory only. Entries include bytes and are never sent to storage.
  function privateHistory(){
    const entries=new Map();
    return {
      add(entry){
        if(!Number.isInteger(entry.size)||entry.size<=0||entry.size>16*1024*1024)throw Error('Cache limit: 16 MB per file.');
        entries.delete(entry.id);entries.set(entry.id,entry);
        let total=0,count=0;
        for(const [id,item] of [...entries].reverse()){
          if(count>=12||total+item.size>64*1024*1024)entries.delete(id);
          else{total+=item.size;count++;}
        }
        return entry;
      },
      list:()=>[...entries.values()].reverse().map(({data,...meta})=>meta),
      get:id=>entries.get(id),
      clear:()=>entries.clear()
    };
  }
  // Optional search tokens: type:image, ext:png, folder:downloads,
  // size:>5mb, before:2026-01-01, after:2026-01-01. Plain text stays unchanged.
  function searchFilter(query){
    const terms=String(query||'').toLowerCase().match(/(?:[^\s"]+|"[^"]*")+/g)||[];
    const typed=terms.some(t=>/^(type|ext|folder|size|before|after):/.test(t));
    if(!typed){const q=String(query||'').trim().toLowerCase();return x=>(x.relative||x.name).toLowerCase().includes(q);}
    return x=>terms.every(raw=>{
      const t=raw.replace(/"/g,''),at=t.indexOf(':'),key=t.slice(0,at),value=t.slice(at+1);
      if(key==='type')return (x.type||'').toLowerCase().startsWith(value);
      if(key==='ext')return x.name.toLowerCase().endsWith('.'+value.replace(/^\./,''));
      if(key==='folder')return (x.folderName||x.relative||'').toLowerCase().includes(value);
      if(key==='size'){
        const m=value.match(/^(>=|<=|>|<|=)?(\d+(?:\.\d+)?)(b|kb|mb|gb)?$/);
        if(!m)return false;
        const n=Number(m[2])*({b:1,kb:1024,mb:1048576,gb:1073741824}[m[3]||'b']);
        return ({'>':x.size>n,'<':x.size<n,'>=':x.size>=n,'<=':x.size<=n,'=':x.size===n})[m[1]||'='];
      }
      if(key==='before'||key==='after'){
        if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
        const date=Date.parse(value+'T00:00:00');
        return Number.isFinite(date)&&(key==='before'?x.time<date:x.time>=date);
      }
      return (x.relative||x.name).toLowerCase().includes(t);
    });
  }
  // The downloads API exposes completed file paths, not the configured default
  // directory. Infer only an unambiguous conventional user Downloads folder.
  function downloadsFolder(records){
    const candidates=new Set();
    for(const record of records||[]){
      if(!record||record.incognito===true||record.state!=='complete'||record.exists===false||typeof record.filename!=='string')continue;
      const p=record.filename.replace(/\\/g,'/');
      const parent=p.slice(0,p.lastIndexOf('/'));
      if(!/^(?:[a-z]:\/Users\/[^/]+\/Downloads|\/(?:home|Users)\/[^/]+\/Downloads)$/i.test(parent))continue;
      try{fileURL(parent);candidates.add(parent);}catch{}
    }
    return candidates.size===1?[...candidates][0]:null;
  }
  function fileCategory(item){
    const type=String(item.type||'').toLowerCase(),ext=String(item.name||'').split('.').pop().toLowerCase();
    if(type.startsWith('image/')||/^(png|jpe?g|gif|webp|bmp|avif|svg|ico|heic|tiff?)$/.test(ext))return 'image';
    if(/^(audio|video)\//.test(type)||/^(mp[34]|wav|ogg|mov|mkv|webm|flac|m4a)$/.test(ext))return 'media';
    if(/^(pdf|docx?|xlsx?|pptx?|txt|csv|rtf|odt|ods|md)$/.test(ext)||type.startsWith('text/')||type==='application/pdf')return 'document';
    return 'other';
  }
  const IMAGE_LIMIT=16*1024*1024;
  const IMAGE_PIXELS=16*1024*1024;
  const IMAGE_FORMATS=Object.freeze({'image/png':'png','image/jpeg':'jpg','image/webp':'webp'});
  function imagePlan(width,height,options={}){
    const integer=(value,min,max,label)=>{
      if(!Number.isSafeInteger(value)||value<min||value>max)throw Error('Invalid '+label+'.');
      return value;
    };
    integer(width,1,16384,'image width');integer(height,1,16384,'image height');
    if(width*height>IMAGE_PIXELS)throw Error('Image exceeds 16 megapixels.');
    const x=integer(options.x??0,0,width-1,'crop X'),y=integer(options.y??0,0,height-1,'crop Y');
    const w=integer(options.w??width-x,1,width-x,'crop width'),h=integer(options.h??height-y,1,height-y,'crop height');
    const rotate=integer(options.rotate??0,0,270,'rotation');
    if(![0,90,180,270].includes(rotate))throw Error('Rotation must be 0, 90, 180 or 270 degrees.');
    const sideways=rotate===90||rotate===270, naturalWidth=sideways?h:w,naturalHeight=sideways?w:h;
    const outWidth=integer(options.width??naturalWidth,1,8192,'output width');
    const outHeight=integer(options.height??Math.max(1,Math.round(naturalHeight*outWidth/naturalWidth)),1,8192,'output height');
    if(outWidth*outHeight>IMAGE_PIXELS)throw Error('Output exceeds 16 megapixels.');
    const format=options.format??'image/png';
    if(!Object.hasOwn(IMAGE_FORMATS,format))throw Error('Unsupported output format.');
    const quality=options.quality??0.85;
    if(typeof quality!=='number'||!Number.isFinite(quality)||quality<0.1||quality>1)throw Error('Quality must be 10–100%.');
    const maxBytes=integer(options.maxBytes??IMAGE_LIMIT,1,IMAGE_LIMIT,'target size');
    return {x,y,w,h,rotate,width:outWidth,height:outHeight,format,quality,maxBytes};
  }
  // All crop operations use image pixels, not CSS pixels. The display can
  // rotate independently; inverse mapping keeps the original encoder contract.
  function clampCrop(rect,width,height){
    const w=Math.max(1,Math.min(width,Math.round(rect.w))),h=Math.max(1,Math.min(height,Math.round(rect.h)));
    return {x:Math.max(0,Math.min(width-w,Math.round(rect.x))),y:Math.max(0,Math.min(height-h,Math.round(rect.y))),w,h};
  }
  function rotateCrop(rect,width,height,angle){
    const {x,y,w,h}=rect;
    if(angle===90)return {x:height-y-h,y:x,w:h,h:w};
    if(angle===180)return {x:width-x-w,y:height-y-h,w,h};
    if(angle===270)return {x:y,y:width-x-w,w:h,h:w};
    return {...rect};
  }
  function fitCrop(width,height,ratio,zoom=1,cx=width/2,cy=height/2){
    ratio=Number.isFinite(ratio)&&ratio>0?ratio:width/height;
    zoom=Math.max(1,Math.min(64,zoom));
    const w=Math.min(width,height*ratio)/zoom,h=w/ratio;
    return clampCrop({x:cx-w/2,y:cy-h/2,w,h},width,height);
  }
  function dragCrop(rect,width,height,handle,dx,dy,ratio=0){
    if(handle==='move')return clampCrop({...rect,x:rect.x+dx,y:rect.y+dy},width,height);
    const west=handle.includes('w'),east=handle.includes('e'),north=handle.includes('n'),south=handle.includes('s');
    if(!west&&!east&&!north&&!south)return {...rect};
    let x=rect.x,y=rect.y,w=rect.w,h=rect.h;
    if(ratio>0&&(west||east)&&(north||south)){
      const ax=west?x+w:x,ay=north?y+h:y;
      const wantedW=w+(west?-dx:dx),wantedH=h+(north?-dy:dy);
      const maxW=west?ax:width-ax,maxH=north?ay:height-ay;
      const max=Math.min(maxW,maxH*ratio);
      const min=Math.min(max,Math.max(1,ratio));
      const actual=Math.max(min,Math.min(max,(wantedW+wantedH/ratio)/(1+1/(ratio*ratio))));
      // Orthogonal projection onto (ratio, 1). Use a positive bounded size.
      w=Math.max(1,Math.min(maxW,Math.round(actual)));h=Math.max(1,Math.min(maxH,Math.round(actual/ratio)));
      return clampCrop({x:west?ax-w:ax,y:north?ay-h:ay,w,h},width,height);
    }
    const right=x+w,bottom=y+h;
    if(west)x=Math.max(0,Math.min(right-1,Math.round(x+dx)));
    if(east)w=Math.max(1,Math.min(width-x,Math.round(w+dx)));
    if(west)w=right-x;
    if(north)y=Math.max(0,Math.min(bottom-1,Math.round(y+dy)));
    if(south)h=Math.max(1,Math.min(height-y,Math.round(h+dy)));
    if(north)h=bottom-y;
    return clampCrop({x,y,w,h},width,height);
  }
  function copyName(filename,format=null){
    const original=name(filename),dot=original.lastIndexOf('.');
    const stem=dot>0?original.slice(0,dot):original;
    const extension=format?IMAGE_FORMATS[format]:dot>0?original.slice(dot+1):'';
    const suffix='-edited'+(extension?'.'+extension:'');
    return validRename(stem.slice(0,Math.max(1,255-suffix.length))+suffix)||'edited.'+(extension||'file');
  }
  function batchNames(items,prefix,start=1){
    if(!Array.isArray(items)||!items.length||items.length>50||!Number.isInteger(start)||start<1||start>9999)throw Error('Invalid batch.');
    if(typeof prefix!=='string'||!validRename(prefix)||prefix.length>180)throw Error('Enter a valid prefix of up to 180 characters.');
    return items.map((item,i)=>{
      const original=name(item.name),dot=original.lastIndexOf('.'),extension=dot>0?original.slice(dot):'';
      const renamed=validRename(prefix.trim()+'-'+String(start+i).padStart(3,'0')+extension);
      if(!renamed)throw Error('A generated filename is invalid.');
      return renamed;
    });
  }
  function validRename(value){
    if(typeof value!=='string')return null;
    const n=value.trim();
    return n&&n.length<=255&&n!=='.'&&n!=='..'&&!/[\\/:*?"<>|\x00-\x1f]/.test(n)?n:null;
  }
  function siteOrigin(value){
    try{const u=new URL(value);return /^https?:$/.test(u.protocol)?u.origin:null;}catch{return null;}
  }
  function disabledSites(value){
    return Array.isArray(value)?[...new Set(value.filter(x=>typeof x==='string'&&siteOrigin(x)===x))].slice(0,100):[];
  }
  function newerVersion(candidate,current){
    const parse=x=>typeof x==='string'&&/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(x)?x.split('.').map(Number):null;
    const a=parse(candidate),b=parse(current);
    if(!a||!b)return false;
    for(let i=0;i<3;i++)if(a[i]!==b[i])return a[i]>b[i];
    return false;
  }
  function folderBrowse(files,path=''){
    const prefix=typeof path==='string'&&path.length<=4096?path:'';
    const children=new Set(),within=[];
    for(const file of files){
      const relative=file.relative||file.name||'';
      if(prefix&&!relative.startsWith(prefix+'/'))continue;
      within.push(file);
      const rest=prefix?relative.slice(prefix.length+1):relative;
      const slash=rest.indexOf('/');
      if(slash>0)children.add(rest.slice(0,slash));
    }
    return {files:within,children:[...children].sort((a,b)=>collator.compare(a,b))};
  }
  globalThis.QFCore={name,mime,accept,fileURL,bytes,base64,header,size,normalizePrefs,sortItems,privateHistory,searchFilter,downloadsFolder,fileCategory,validRename,siteOrigin,disabledSites,newerVersion,folderBrowse,searchItems,collectionMatch,smartSort,validGroup,normalizeTheme,normalizeShortcuts,shortcutMatches,sectionKeys,normalizePresets,themePalette,SHORTCUTS,metadataIndex,virtualWindow,imagePlan,clampCrop,rotateCrop,fitCrop,dragCrop,copyName,batchNames,IMAGE_LIMIT,IMAGE_PIXELS,IMAGE_FORMATS};
})();
