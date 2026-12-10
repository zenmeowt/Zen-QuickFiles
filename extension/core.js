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
  const bytes = s => { const raw=atob(s); return Uint8Array.from(raw,c=>c.charCodeAt(0)); };
  const base64 = b => { let s=''; for(let i=0;i<b.length;i+=32768) s+=String.fromCharCode(...b.subarray(i,i+32768)); return btoa(s); };
  const header = b => {
    const h=new Uint8Array(12); h.set(b.subarray(0,12)); const d=new DataView(h.buffer);
    return [d.getUint32(0,true),d.getUint32(4,true),d.getUint32(8,true),Math.min(b.length,12)];
  };
  const size = n => n < 1024 ? n+' B' : n < 1048576 ? (n/1024).toFixed(0)+' KB' : (n/1048576).toFixed(1)+' MB';
  globalThis.QFCore={name,mime,accept,fileURL,bytes,base64,header,size};
})();
