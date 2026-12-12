/* Shared popup and in-page picker. All file selection requires a trusted user action. */
(() => {
  'use strict';
  const api=globalThis.browser||chrome,C=QFCore;
  const css="\n:host{all:initial;color-scheme:dark;font:14px/1.5 system-ui,sans-serif;color:#f4f0ff}\n*,*::before,*::after{box-sizing:border-box}\n.panel{\n --s1:4px;--s2:8px;--s3:12px;--s4:16px;--s5:20px;--s6:24px;\n --inset:20px;--bg:#191622;--surface:#211b2c;--field:#120f1b;--preview:#15111e;--footer:#1d1829;\n --text:#f4f0ff;--muted:#b8acc9;--subtle:#cdb9ea;--border:#403651;--soft-border:#352c42;--control:#2b2338;\n --hover:#403052;--accent:#8254df;--accent-hover:#9867ed;--accent-border:#b08aff;--selected:#3c2859;\n --focus:#c19bff;--status:#e0c7ff;--badge:#2d2638;--scroll:#665679;\n color-scheme:dark;color:var(--text);background:var(--bg);border:1px solid var(--border);border-radius:16px;\n font:14px/1.5 system-ui,-apple-system,sans-serif;text-align:start;direction:ltr;\n inline-size:min(720px,calc(100vw - 32px));block-size:min(720px,calc(100vh - 32px));\n block-size:min(720px,calc(100dvh - 32px));display:flex;flex-direction:column;overflow:hidden;\n box-shadow:0 24px 80px #0009;container-type:inline-size;\n}\n.panel[data-theme=light]{\n color-scheme:light;--bg:#faf8fd;--surface:#fff;--field:#fff;--preview:#f1ecf7;--footer:#f3eef9;\n --text:#292238;--muted:#695b7b;--subtle:#664698;--border:#cfc2df;--soft-border:#e1d8eb;--control:#eee8f5;\n --hover:#e9ddf8;--accent:#7145c4;--accent-hover:#6337ae;--accent-border:#8655d2;--selected:#ede2ff;\n --focus:#7145c4;--status:#623d96;--badge:#ebe2f4;--scroll:#a797bc;\n}\n.overlay{position:fixed;inset:0;background:#08061055;display:grid;place-items:center;z-index:2147483647}\n.top,.line,.actions,.brand-wrap,.top-buttons{display:flex;align-items:center;gap:var(--s2);min-inline-size:0}\n.top{justify-content:space-between;padding:var(--s4) var(--inset);border-block-end:1px solid var(--soft-border);flex:none}\n.brand-wrap{flex:1;gap:var(--s3)}.brand-wrap>div:last-child{min-inline-size:0}\n.mark{inline-size:40px;block-size:40px;display:grid;place-items:center;background:transparent;border-radius:11px;flex:none;position:relative}\n.brand{font-size:17px;font-weight:750;line-height:1.25;letter-spacing:-.35px;white-space:nowrap}\n.kicker{font-size:11px;line-height:1.4;color:var(--muted);margin-block-start:var(--s1)}\n.top-buttons{flex:none;gap:var(--s2)}\n.icon{display:block;inline-size:18px;block-size:18px;flex:none;pointer-events:none}\n.mark .brand-logo,.mark .brand-fallback{display:block;position:absolute;inset:0;inline-size:100%;block-size:100%;object-fit:contain;pointer-events:none}.mark .brand-logo{visibility:hidden}.mark[data-loaded=true] .brand-logo{visibility:visible}.mark[data-loaded=true] .brand-fallback{visibility:hidden}\nbutton,input{font:inherit}\nbutton{display:inline-flex;align-items:center;justify-content:center;gap:var(--s2);min-block-size:36px;padding:7px 12px;margin:0;color:var(--text);background:var(--control);border:1px solid var(--border);border-radius:8px;cursor:pointer;white-space:nowrap;line-height:1.35;transition:background .12s,border-color .12s}\nbutton:hover{background:var(--hover);border-color:var(--accent-border)}\nbutton:focus-visible,input:focus-visible{outline:2px solid var(--focus);outline-offset:2px}\nbutton:disabled{opacity:.45;cursor:not-allowed}\n.primary{background:var(--accent);border-color:var(--accent);color:white;font-weight:650}\n.primary:hover{background:var(--accent-hover)}\n.ghost{background:transparent;border-color:transparent}\n.small{font-size:12px;min-block-size:34px;padding:6px 10px}\n.settings-trigger,.close{inline-size:40px;block-size:40px;padding:0;flex:none}\n.settings-trigger[aria-expanded=true]{background:var(--selected);border-color:var(--accent-border)}\n.tools{padding:var(--s4) var(--inset) var(--s3);flex:none}\n.search-wrap{position:relative;display:flex;align-items:center;inline-size:100%}\n.search-icon{position:absolute;inset-inline-start:12px;inset-block-start:50%;transform:translateY(-50%);color:var(--muted);pointer-events:none}\n.search-icon .icon{inline-size:18px;block-size:18px}\ninput[type=search]{display:block;inline-size:100%;block-size:44px;min-inline-size:0;background:var(--field);color:var(--text);border:1px solid var(--border);border-radius:9px;padding:0 12px 0 40px;line-height:1.5}\ninput[type=search]::placeholder{color:var(--muted);opacity:1}\n.line{justify-content:space-between;flex-wrap:wrap;margin-block-start:var(--s3)}\n.line label{margin-inline-start:auto;min-block-size:32px}\nlabel{display:flex;align-items:center;gap:var(--s2);font-size:12px;color:var(--muted);cursor:pointer}\ninput[type=checkbox]{margin:0;inline-size:16px;block-size:16px;accent-color:var(--accent);cursor:pointer;flex:none}\n.body{padding:0 var(--inset) var(--s4);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--scroll) transparent;scrollbar-gutter:stable;min-block-size:0;min-inline-size:0;flex:1}\nh2{display:flex;align-items:center;gap:var(--s2);font-size:11px;font-weight:750;letter-spacing:.8px;color:var(--subtle);text-transform:uppercase;margin:var(--s4) 0 var(--s3);line-height:1.5}\nh2 .icon{inline-size:16px;block-size:16px}\n.count{font-size:11px;background:var(--badge);color:var(--muted);padding:2px 6px;border-radius:6px;letter-spacing:0;font-variant-numeric:tabular-nums}\n.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,var(--tile-size,120px)),1fr));gap:var(--s3);min-inline-size:0}\n.tile{position:relative;display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;gap:var(--s1);min-inline-size:0;padding:var(--s2);text-align:start;background:var(--surface);border:1px solid var(--soft-border);border-radius:10px;white-space:normal}\n.tile:hover{background:var(--hover);border-color:var(--accent-border)}\n.tile[aria-pressed=true]{background:var(--selected);border-color:var(--accent-border);box-shadow:0 0 0 1px var(--accent-border)}\n.preview{display:grid;place-items:center;position:relative;aspect-ratio:1;min-block-size:0;min-inline-size:0;background:var(--preview);border:1px solid var(--soft-border);border-radius:6px;overflow:hidden;color:var(--subtle)}\n.preview img{display:block;inline-size:100%;block-size:100%;min-inline-size:0;object-fit:contain}\n.preview .type-label{display:grid;place-items:center;gap:4px;font-size:11px;line-height:1.2;font-weight:650;letter-spacing:.25px}\n.type-label .icon{inline-size:26px;block-size:26px}\n.preview.has-thumb .type-label,.panel[data-previews=false] .preview img{display:none}\n.panel[data-previews=false] .preview .type-label{display:grid}\n.filename{display:block;min-inline-size:0;font-size:12px;font-weight:500;line-height:1.4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-inline:1px}\n.size{font-size:11px;line-height:1.4;color:var(--muted);padding-inline:1px;font-variant-numeric:tabular-nums}\n.panel[data-sizes=false] .size{display:none}\n.tick{position:absolute;z-index:1;inset-inline-end:12px;inset-block-start:12px;inline-size:22px;block-size:22px;border-radius:6px;border:1px solid var(--scroll);background:var(--field);color:transparent;display:grid;place-items:center;pointer-events:none}\n.tick .icon{inline-size:16px;block-size:16px}\n.tile[aria-pressed=true] .tick{background:var(--accent);border-color:var(--accent-border);color:white}\n.panel[data-layout=list] .grid{grid-template-columns:minmax(0,1fr);gap:var(--s2)}\n.panel[data-layout=list] .tile{display:grid;grid-template-columns:44px minmax(0,1fr) auto;align-items:center;gap:var(--s3);padding:var(--s2) 40px var(--s2) var(--s2);min-block-size:62px}\n.panel[data-layout=list] .preview{inline-size:44px;block-size:44px}\n.panel[data-layout=list] .type-label{font-size:9px;gap:2px}\n.panel[data-layout=list] .type-label .icon{inline-size:16px;block-size:16px}\n.panel[data-layout=list] .size{white-space:nowrap}\n.panel[data-layout=list] .tick{inset-block-start:50%;transform:translateY(-50%);inset-inline-end:10px}\n.panel[data-layout=list][data-sizes=false] .tile{grid-template-columns:44px minmax(0,1fr)}\n.empty{font-size:12px;color:var(--muted);padding:var(--s4);border:1px dashed var(--border);border-radius:9px;line-height:1.5}\n.footer{flex:none;padding:var(--s3) var(--inset);border-block-start:1px solid var(--soft-border);background:var(--footer)}\n.status{block-size:28px;overflow:auto;overflow-wrap:anywhere;font-size:12px;line-height:1.4;color:var(--status);margin-block-end:var(--s2)}\n.actions{justify-content:space-between;flex-wrap:wrap}\n.sub{font-size:11px;color:var(--muted);line-height:1.4;margin-block-start:var(--s2)}\n.selection-bar{display:flex;align-items:center;justify-content:space-between;gap:var(--s3);margin-block-start:var(--s3);padding-block-start:var(--s3);border-block-start:1px solid var(--soft-border)}\n.selection-label{color:var(--muted);font-size:12px;min-inline-size:0}\n.selection-buttons{display:flex;align-items:center;gap:var(--s2);flex:none}\n.confirm{min-inline-size:92px;min-block-size:40px}\n.settings-box{padding:var(--s4);margin:var(--s1) 0 var(--s4);background:var(--surface);border:1px solid var(--border);border-radius:10px}\n.settings-box[hidden]{display:none}\n.folder-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 12px}.folder-note{flex:1;min-inline-size:120px;color:var(--muted);font-size:11px;overflow-wrap:anywhere}.folder-tools .small{min-block-size:32px}.folder-tools .icon{inline-size:16px;block-size:16px}\n.settings-head,.settings-row{display:flex;align-items:center;justify-content:space-between;gap:var(--s3);flex-wrap:wrap}\n.settings-head{margin-block-end:var(--s3)}\n.settings-title{font-size:14px;font-weight:700}\n.settings-row{margin-block:var(--s3)}\n.settings-label{font-size:12px;color:var(--text);font-weight:550}\n.settings-options{display:flex;gap:var(--s1);flex-wrap:wrap;min-inline-size:0}\n.settings-options button,.setting-toggle{font-size:12px;min-block-size:32px;padding:5px 9px}\n.settings-options button[aria-pressed=true],.setting-toggle[aria-pressed=true]{background:var(--selected);border-color:var(--accent-border);color:var(--text)}\n.setting-toggle{min-inline-size:52px}\n.settings-slider{display:grid;grid-template-columns:minmax(0,1fr) 56px;align-items:center;gap:var(--s3);flex:1;min-inline-size:140px}\n.settings-slider input{inline-size:100%;block-size:28px;margin:0;accent-color:var(--accent);cursor:ew-resize;touch-action:pan-y}\n.settings-slider input:disabled{opacity:.4;cursor:not-allowed}\n.settings-value{font-size:12px;font-weight:600;color:var(--subtle);text-align:end;font-variant-numeric:tabular-nums}\n.settings-divider{border:0;border-block-start:1px solid var(--soft-border);margin:var(--s4) 0}\n.settings-note{color:var(--muted);font-size:11px;line-height:1.5;margin:var(--s3) 0 0}\n.popup{inline-size:100%;block-size:100%}\n.popup .panel{inline-size:100%;block-size:100%;border:0;border-radius:0;box-shadow:none}\n@container(max-width:470px){\n .top,.tools,.footer,.body{--inset:12px}\n .top{gap:8px;flex-wrap:wrap}\n .brand{font-size:15px}.kicker{font-size:10px}\n .top-buttons{gap:4px}.settings-trigger,.close{inline-size:36px;block-size:36px}\n .top-buttons .primary{font-size:12px;padding:7px 9px}\n .mark{inline-size:36px;block-size:36px}.brand-wrap{gap:8px}\n .settings-box{padding:12px}.settings-row{gap:8px}\n .grid{gap:8px}\n}\n@container(max-width:360px){\n .top-buttons{margin-inline-start:auto}\n .line{gap:8px}.line label{margin-inline-start:0}\n .selection-bar{gap:8px}.confirm{min-inline-size:72px}\n .settings-options button{padding:5px 7px}\n .panel[data-layout=list] .tile{gap:8px}\n}\n@media(max-height:540px){.panel{block-size:calc(100vh - 16px);block-size:calc(100dvh - 16px)}.top,.tools,.footer{padding-block:8px}.sub{display:none}.status{block-size:24px}.selection-bar{margin-block-start:8px;padding-block-start:8px}}\n@media(prefers-reduced-motion:reduce){button{transition:none}}\n@media(forced-colors:active){.tile[aria-pressed=true],button[aria-pressed=true]{outline:2px solid Highlight}.tile[aria-pressed=true] .tick{color:HighlightText;background:Highlight}}\n\n[hidden]{display:none!important}\n.tile[data-manage-selected=true]{outline:2px solid var(--accent-border);outline-offset:-2px}\n\n/* Glass effects are limited to one backdrop surface. */\n.panel{position:relative;isolation:isolate}\n.panel[data-glass=true]{--bg:#211a30;--surface:#ffffff0c;--field:#0c0a15a6;--preview:#14102088;--footer:#1d172ac9;--border:#ffffff29;--soft-border:#ffffff19;--control:#ffffff0e;--hover:#a384ed27;--selected:#9a6df039;background:linear-gradient(145deg,#2d2145dd,#171427ed 52%,#20182ce8);border-color:#d4c0ff32;box-shadow:0 24px 80px #08051088,inset 0 1px 0 #ffffff13}\n.panel[data-glass=true][data-theme=light]{--bg:#f4effb;--surface:#ffffff9c;--field:#ffffffa6;--preview:#e6dcef8c;--footer:#f3edf9d9;--border:#7860a744;--soft-border:#7860a726;--control:#ffffff9c;--hover:#d5c2eeaa;--selected:#d9c8f6;background:linear-gradient(145deg,#fbf8ffdf,#e9e2f7e8 55%,#f6efffea);border-color:#a28dc366;box-shadow:0 24px 80px #3b285033,inset 0 1px 0 #fff9}\n@supports(backdrop-filter:blur(12px)){.overlay .panel[data-glass=true]{backdrop-filter:blur(12px) saturate(120%)}}\n.panel[data-glass=true] .tile{box-shadow:inset 0 1px 0 #ffffff0c}\n.panel[data-glass=true] .tile[aria-pressed=true]{box-shadow:0 0 0 1px var(--accent-border)}\n.panel[data-glass=true] .primary{background:linear-gradient(135deg,var(--accent),var(--accent-hover))}\n.panel[data-glass=true] .primary:hover{background:var(--accent-hover)}\n.popup .panel{box-shadow:none}\n.file-filters{display:flex;align-items:center;gap:4px;flex-wrap:wrap;margin-block:4px 8px}\n.file-filters .small{min-block-size:30px;padding:5px 9px}\n.filter[aria-pressed=true],.management button[aria-pressed=true],.folder-choices button[aria-pressed=true]{background:var(--selected);border-color:var(--accent-border)}\n.help-button{margin-inline-start:auto}\n.help-text{color:var(--muted);font-size:12px;line-height:1.5;margin:8px 0;overflow-wrap:anywhere}\n.management{justify-content:flex-start;margin-block:8px}\n.folder-choices{justify-content:flex-start;flex-wrap:wrap}\n.section-toggle{margin-inline-start:auto;min-inline-size:28px;min-block-size:28px;padding:2px 6px;font-size:14px;background:transparent;border-color:transparent}\n.section-toggle:hover{background:var(--control)}\nh2{letter-spacing:.55px;margin-block:14px 8px}\n.tile[data-favorite=true] .filename::before{content:'★ ';color:var(--subtle)}\n.panel[data-density=compact] .grid{gap:6px}\n.panel[data-density=compact] .tile{padding:5px;gap:2px}\n.panel[data-density=compact][data-layout=list] .tile{grid-template-columns:32px minmax(0,1fr) auto;padding:5px 36px 5px 6px;min-block-size:44px}\n.panel[data-density=compact][data-layout=list] .preview{inline-size:32px;block-size:32px}\n.panel[data-density=compact][data-layout=list][data-sizes=false] .tile{grid-template-columns:32px minmax(0,1fr)}\n.modal-layer{position:absolute;z-index:5;inset:12px;display:flex;flex-direction:column;min-block-size:0;min-inline-size:0;margin:0;padding:0;border:1px solid var(--border);border-radius:14px;background:var(--bg);box-shadow:0 12px 32px #0005;overflow:hidden}\n.panel[data-overlay]>.top,.panel[data-overlay]>.tools,.panel[data-overlay]>.body,.panel[data-overlay]>.footer{opacity:.18;pointer-events:none}\n.panel[data-glass=true] .modal-layer{background:linear-gradient(155deg,#302545,#211a30 75%);border-color:#ffffff36}\n.panel[data-glass=true][data-theme=light] .modal-layer{background:linear-gradient(155deg,#fcfaff,#eee5f9);border-color:#a28dc366}\n.modal-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;margin:0;border-block-end:1px solid var(--soft-border);flex:none;min-inline-size:0}\n.modal-head .settings-title{font-size:17px;overflow-wrap:anywhere;min-inline-size:0}\n.modal-head .sub{margin:2px 0 0}\n.modal-body{padding:4px 16px 14px;min-block-size:0;min-inline-size:0;flex:1;overflow:auto;scrollbar-width:thin;overscroll-behavior:contain}\n.modal-actions{display:flex;justify-content:space-between;gap:8px;padding:12px 16px;border-block-start:1px solid var(--soft-border);flex:none}\n.preview-body{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px}\n.large-preview{max-inline-size:100%;max-block-size:85%;min-block-size:0;object-fit:contain;border-radius:8px;background:var(--preview)}\n.selection-buttons{gap:4px}\n@container(max-width:360px){.modal-layer{inset:6px}.modal-head,.modal-actions{padding:10px}.modal-body{padding-inline:10px}.selection-bar{flex-wrap:wrap}.selection-buttons{margin-inline-start:auto}.selection-buttons .small{padding:4px 6px}.file-filters .small{padding:4px 7px}}\n@media(prefers-reduced-transparency:reduce){.overlay .panel[data-glass=true]{backdrop-filter:none;background:var(--bg)}.panel[data-glass=true] .tile{background:var(--bg)}}\n@media(forced-colors:active){.panel,.modal-layer,.tile{background:Canvas!important;color:CanvasText!important;backdrop-filter:none!important;box-shadow:none!important}}\n\n/* 0.9.1 — content-first layout and visible translucent glass.\n   The picker uses one backdrop filter, not a separate blur on every tile. */\n.overlay{background:rgba(8,6,18,.22)}\n.panel{--inset:16px;inline-size:min(760px,calc(100vw - 32px));border-radius:22px}\n.top{padding:10px var(--inset);border-block-end:1px solid var(--soft-border)}\n.brand{font-size:16px;letter-spacing:-.4px}\n.kicker{margin-block-start:1px}\n.top-buttons .primary{min-block-size:36px}\n.tools{padding:10px var(--inset) 8px}\n.search-row{display:flex;gap:8px;align-items:center}\n.search-row .search-wrap{flex:1;min-inline-size:0}\n.capture-button{flex:none;min-block-size:44px;font-size:12px;font-weight:600}\n.filter-toolbar{margin-block-start:8px}\n.file-filters{margin:0;gap:4px;align-items:center}\n.file-filters .filter{border-color:transparent;background:transparent;border-radius:8px;min-block-size:30px;font-size:12px;font-weight:550;padding:5px 10px}\n.file-filters .filter[aria-pressed=true]{border-color:var(--accent-border);background:var(--selected)}\n.file-filters .filter:hover{background:var(--hover)}\n.help-button{order:9;margin-inline-start:auto;min-inline-size:28px}\n.body{padding:0 var(--inset) 12px}\nh2{font-size:12px;text-transform:none;letter-spacing:.15px;margin:12px 0 7px;gap:6px}\nh2 .icon{inline-size:16px;block-size:16px}\nh2 .count{font-size:10px;border-radius:8px;padding:1px 6px}\n.section-actions{display:flex;align-items:center;gap:2px;margin-inline-start:auto;min-inline-size:0}\n.section-actions .small{font-size:11px;padding:4px 7px;min-block-size:28px}\n.section-actions+.section-toggle{margin-inline-start:0}\n.section-toggle{color:var(--muted);min-block-size:26px;min-inline-size:26px}\n.line:has([data-qf-clear-history]){margin:0 0 8px;gap:6px;padding:7px;border:1px solid var(--soft-border);border-radius:10px;background:var(--surface)}\n.danger{color:var(--text);border-color:var(--border)}\n.danger[data-confirm=true]{color:#fff;background:#a34662;border-color:#ea8eaa}\n.grid{gap:8px}\n.tile{border-radius:12px;padding:7px;gap:3px}\n.preview{aspect-ratio:1.5;min-block-size:0;border-radius:8px}\n.filename{font-size:12px;font-weight:600}\n.size{font-size:10px}\n.tick{inset-block-start:10px;inset-inline-end:10px;inline-size:20px;block-size:20px;border-radius:7px;opacity:.72}\n.tile:hover .tick,.tile[aria-pressed=true] .tick{opacity:1}\n.folder-tools{margin-bottom:6px;gap:6px}\n.folder-note{font-size:11px}\n.footer{padding:8px var(--inset) 10px}\n.status{block-size:auto;max-block-size:34px;min-block-size:0;font-size:11px;margin:0 0 6px;overflow:auto}\n.status:empty{display:none}\n.selection-bar{margin:0;padding:0;border:0;min-block-size:36px}\n.selection-label{font-size:12px;font-weight:550}\n.selection-buttons{gap:5px}\n.confirm{min-block-size:36px;min-inline-size:92px}\n.privacy-note{font-size:11px;color:var(--muted)}\n.empty{padding:10px 12px;border-style:solid;background:var(--surface)}\n.panel[data-glass=true]{\n --bg:#211c37;--surface:rgba(255,255,255,.075);--field:rgba(13,13,29,.31);--preview:rgba(10,12,28,.22);--footer:rgba(22,18,40,.28);\n --text:#f6f5ff;--muted:#c9c7df;--subtle:#d9d5f4;--border:rgba(227,222,255,.25);--soft-border:rgba(225,222,255,.16);\n --control:rgba(255,255,255,.10);--hover:rgba(191,176,255,.18);--selected:rgba(169,135,255,.23);--accent:#7958e2;--accent-hover:#9676ff;--accent-border:#c1acff;\n background:\n radial-gradient(ellipse at 0% 0%,rgba(145,99,234,.24),transparent 48%),\n radial-gradient(ellipse at 100% 90%,rgba(79,157,220,.21),transparent 54%),\n linear-gradient(145deg,rgba(28,23,48,.73),rgba(16,17,34,.76));\n border:1px solid rgba(233,226,255,.38);\n box-shadow:0 24px 80px rgba(5,5,20,.4),inset 0 1px 0 rgba(255,255,255,.25),inset 0 -1px 0 rgba(160,180,255,.08);\n}\n@supports(backdrop-filter:blur(18px)){.overlay .panel[data-glass=true]{backdrop-filter:blur(22px) saturate(145%)}}\n.panel[data-glass=true] .top{background:linear-gradient(100deg,rgba(255,255,255,.07),transparent)}\n.panel[data-glass=true] .tile{border-color:rgba(232,226,255,.19);box-shadow:inset 0 1px 0 rgba(255,255,255,.12)}\n.panel[data-glass=true] .tile[aria-pressed=true]{border-color:var(--accent-border);box-shadow:0 0 0 1px var(--accent-border)}\n.panel[data-glass=true] .primary{background:linear-gradient(135deg,#7756d9,#9b7bff);border-color:#c0a9ff88;box-shadow:inset 0 1px 0 #ffffff36;color:#fff}\n.panel[data-glass=true][data-theme=light]{--bg:#f2edfc;--text:#25223c;--muted:#504763;--subtle:#544282;--surface:rgba(255,255,255,.54);--field:rgba(255,255,255,.62);--preview:rgba(121,95,173,.10);--footer:rgba(245,239,255,.46);--border:rgba(96,75,142,.26);--soft-border:rgba(96,75,142,.16);--control:rgba(255,255,255,.53);--hover:rgba(167,140,226,.24);--selected:rgba(154,115,235,.25);--accent-border:#8b65cf;background:radial-gradient(ellipse at 0 0,#c5affb66,transparent 50%),radial-gradient(ellipse at 100% 100%,#a6ddf366,transparent 55%),linear-gradient(145deg,#f9f5ffe0,#e9e3f9dc);border-color:#fff9;box-shadow:0 22px 64px #20123b35,inset 0 1px 0 #fff}\n.panel[data-glass=true][data-theme=light] .tile{border-color:rgba(96,75,142,.2)}\n.popup{background:radial-gradient(ellipse at 5% 0%,#684da2 0,transparent 58%),radial-gradient(ellipse at 100% 100%,#315879 0,transparent 52%),#211a33}\n.popup .panel{border:0;border-radius:0;box-shadow:none}\n.popup .panel[data-glass=true][data-theme=light]{background:radial-gradient(ellipse at 0 0,#d6c6f7,transparent 50%),radial-gradient(ellipse at 100% 100%,#c9e9f8,transparent 50%),#faf7ff}\n.modal-layer{inset:18px;max-inline-size:520px;margin-inline:auto;box-shadow:0 24px 60px #0006}\n.panel[data-glass=true] .modal-layer{background:linear-gradient(150deg,#43345cfa,#211d36fa 70%);border-color:#e4d9ff55}\n.panel[data-glass=true][data-theme=light] .modal-layer{background:linear-gradient(145deg,#faf7fffc,#e9e1f9fc);border-color:#fff9}\n.modal-head{padding:12px 16px}\n.modal-body{padding:6px 16px 12px}\n.modal-actions{padding:10px 16px}\n@container(max-width:470px){.top,.tools,.footer,.body{--inset:12px}.capture-button{padding-inline:9px}.file-filters .filter{padding-inline:7px}.section-actions .small{padding-inline:5px}.modal-layer{inset:9px}}\n@container(max-width:360px){.top{gap:5px}.search-row{gap:5px}.capture-button{font-size:0;gap:0;padding-inline:10px}.capture-button .icon{inline-size:18px;block-size:18px}.file-filters .filter{font-size:11px;padding-inline:6px}.section-actions{gap:0}.section-actions .small{font-size:10px;padding-inline:4px}.selection-buttons{gap:3px}.selection-bar{flex-wrap:wrap}.confirm{min-inline-size:76px}}\n@media(prefers-reduced-transparency:reduce){.panel[data-glass=true]{backdrop-filter:none;background:var(--bg)}.panel[data-glass=true] .tile{background:var(--bg)}}\n@media(forced-colors:active){.panel,.modal-layer,.tile{background:Canvas!important;color:CanvasText!important;backdrop-filter:none!important;box-shadow:none!important}}\n\n.page-controls{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:6px;margin:8px 0 12px;min-inline-size:0}.page-summary{color:var(--muted);font-size:11px;margin-inline-end:4px;font-variant-numeric:tabular-nums}.show-more{color:var(--text);border-color:var(--accent-border);background:var(--selected)}.show-more:hover{background:var(--hover)}.show-less{color:var(--muted)}\n\n/* One scroll surface for header, search and file sections; attachment footer stays visible. */\n.main-scroll{flex:1 1 auto;min-block-size:0;min-inline-size:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--scroll) transparent;scrollbar-gutter:stable}\n.main-scroll .body{overflow:visible;scrollbar-gutter:auto;min-block-size:0}\n.panel[data-overlay]>.main-scroll{opacity:.18;pointer-events:none}\n.panel[data-glass=true]{background-color:rgba(28,23,48,.48)}\n.panel[data-glass=true][data-theme=light]{background-color:rgba(242,237,252,.55)}\n/* Suspend the live backdrop while the browser reallocates compositor surfaces. */\n.overlay .panel[data-resizing=true]{backdrop-filter:none!important;background-color:var(--bg)!important}\n.panel[data-resizing=true] .tile,.panel[data-resizing=true] .preview{background-color:var(--surface)}\n@media(max-height:320px){.panel{block-size:calc(100dvh - 8px)}.footer{padding-block:5px}}\n.popup .panel{inline-size:100%;block-size:100%}\n\n.version-label{display:inline-block;vertical-align:middle;font-size:10px;font-weight:600;margin-inline-start:6px;padding:2px 5px;border:1px solid var(--border);border-radius:5px;color:var(--muted);letter-spacing:0}\n.update-label{color:var(--text);background:var(--selected)}\n.settings-section{margin:16px 0 6px;color:var(--subtle);font-size:12px;font-weight:700;letter-spacing:.3px}\n.storage-stats{padding:8px;border:1px solid var(--soft-border);border-radius:10px;background:var(--surface)}\n.storage-row{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-block:5px}\n.storage-track{height:5px;border-radius:5px;background:var(--field);overflow:hidden;margin-bottom:10px}\n.storage-fill{height:100%;background:var(--accent);border-radius:5px}\n.context-actions{display:flex;flex-direction:column;gap:8px;margin-top:12px}\n.rename-input{box-sizing:border-box;width:100%;padding:8px;color:var(--text);background:var(--field);border:1px solid var(--border);border-radius:7px;font:inherit}\n.panel[data-accent=blue]{--accent:#426bd5;--accent-hover:#7394f5;--accent-border:#9cb8ff;--selected:#567ce544}\n.panel[data-accent=teal]{--accent:#157c76;--accent-hover:#28988d;--accent-border:#71cfc0;--selected:#319c9144}\n.panel[data-accent=rose]{--accent:#b14d7d;--accent-hover:#cc6599;--accent-border:#f0a2c8;--selected:#cc659944}\n.panel[data-glass=true]:not([data-accent=violet]) .primary{background:linear-gradient(135deg,var(--accent),var(--accent-hover));border-color:var(--accent-border)}\n@container(max-width:360px){.version-label{font-size:9px;margin-inline-start:3px;padding:1px 3px}}\n\n.folder-nav{display:flex;flex-direction:column;gap:5px;margin:0 0 8px}\n.folder-crumbs{display:flex;flex-wrap:wrap;align-items:center;gap:4px}\n.folder-crumbs .small{max-width:100%;overflow-wrap:anywhere}\n.tile[data-possible-duplicate=true] .size::after{content:' · possible duplicate';color:var(--muted);font-size:9px}\n\n.collection-row{display:flex;flex-wrap:wrap;gap:4px;padding-block:6px}.collection-row .filter{font-size:11px}.collection-row .filter[aria-pressed=true]{background:var(--selected);border-color:var(--accent-border)}.preview-text{box-sizing:border-box;white-space:pre-wrap;overflow-wrap:anywhere;width:100%;max-height:100%;overflow:auto;text-align:left;font:12px/1.5 monospace;user-select:text;padding:10px;background:var(--field);border-radius:8px}.preview-media{width:100%;max-height:80%;background:var(--field);border-radius:8px}.tile[data-manage-selected=true]{outline:2px solid var(--accent-border)}\n\n.customization-box{padding:10px;border:1px solid var(--soft-border);border-radius:10px;background:var(--surface);display:flex;flex-direction:column;gap:8px}\n.custom-theme-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}\n.custom-field{display:flex;flex-direction:column;gap:3px;min-width:0}\n.custom-field .rename-input{min-width:0;font-size:12px}\n.section-edit-row{display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap}\n.section-edit-row .line{gap:4px;flex-wrap:wrap}.preset-list,.preset-bar{display:flex;gap:5px;flex-wrap:wrap}.preset-list{flex-direction:column}.preset-bar{align-items:center;padding:4px 0}.preset-bar .small{max-width:100%;overflow-wrap:anywhere}\n.panel[data-custom-theme=true]{--bg:var(--custom-bg);--surface:var(--custom-surface);--field:var(--custom-field);--preview:var(--custom-field);--footer:var(--custom-bg);--text:var(--custom-text);--muted:var(--custom-text);--subtle:var(--custom-text);--border:var(--custom-border);--soft-border:var(--custom-border);--control:var(--custom-surface);--hover:var(--custom-surface);--selected:var(--custom-selected);--accent:var(--custom-accent);--accent-hover:var(--custom-accent);--accent-border:var(--custom-focus);--focus:var(--custom-focus);--status:var(--custom-text);--badge:var(--custom-surface);--scroll:var(--custom-border);background:var(--bg);border-color:var(--border);border-radius:var(--custom-radius)}\n.overlay .panel[data-custom-theme=true][data-glass=true]{background:color-mix(in srgb,var(--bg) calc(var(--custom-opacity)*100%),transparent);backdrop-filter:blur(var(--custom-blur)) saturate(125%);border-color:var(--border)}\n.panel[data-custom-theme=true] .modal-layer{background:var(--bg);border-color:var(--border)}\n.panel[data-custom-theme=true] .tile{border-color:var(--border);background:var(--surface)}\n.panel[data-custom-theme=true] .tile[aria-pressed=true]{border-color:var(--focus);background:var(--selected);box-shadow:0 0 0 1px var(--focus)}\n.panel[data-custom-theme=true] .primary,.panel[data-custom-theme=true] .tile[aria-pressed=true] .tick{background:var(--accent);color:var(--custom-accent-text);border-color:var(--focus)}\n.panel[data-custom-theme=true] .primary:hover{background:var(--accent);outline:2px solid var(--focus)}\n@media(prefers-reduced-transparency:reduce){.overlay .panel[data-custom-theme=true][data-glass=true]{backdrop-filter:none;background:var(--bg)}}\n@media(forced-colors:active){.panel[data-custom-theme=true],.panel[data-custom-theme=true] .tile,.panel[data-custom-theme=true] .modal-layer{background:Canvas!important;color:CanvasText!important;backdrop-filter:none!important}}\n@container(max-width:350px){.custom-theme-fields{grid-template-columns:1fr}}\n\n.main-scroll{overflow-anchor:none}\n.panel .grid[data-virtual=true]{grid-template-columns:repeat(var(--qf-columns),minmax(0,1fr));grid-auto-rows:var(--qf-row-height);align-items:stretch}\n.panel .grid[data-virtual=true]>.tile{box-sizing:border-box;block-size:var(--qf-row-height);min-block-size:0;overflow:hidden}\n.panel .grid[data-virtual=true]>.tile .preview{flex-shrink:1}\n.panel .grid[data-virtual=true]>.tile .filename{flex-shrink:0}\n.panel .grid[data-virtual=true]:focus-visible{outline:2px solid var(--focus);outline-offset:2px}\n\n.prepared-list{display:flex;flex-direction:column;gap:6px;margin-block:8px}\n.prepared-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px;justify-content:space-between;border:1px solid var(--soft-border);border-radius:8px;padding:8px;background:var(--surface)}\n.prepared-description{flex:1;min-width:110px;overflow:hidden}\n.compare-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-block:8px}\n.compare-cell{display:flex;flex-direction:column;min-width:0;gap:5px;overflow:hidden}\n.edit-canvas{display:block;max-width:100%;height:auto;max-height:260px;object-fit:contain;background:var(--preview);border:1px solid var(--soft-border);border-radius:6px}\n.tile[data-qf-prepared] .filename::after{content:' · prepared';color:var(--status);font-size:10px}\n.selection-buttons{flex-wrap:wrap}\n@container(max-width:350px){.compare-grid{grid-template-columns:1fr}}\n\n.file-tools-modal[data-editor=true]{max-inline-size:660px}\n.crop-editor{display:flex;flex-direction:column;gap:8px;margin:10px 0}\n.crop-canvas{display:block;width:100%;height:auto;box-sizing:border-box;aspect-ratio:880/500;border:1px solid var(--soft-border);border-radius:10px;touch-action:none;user-select:none;cursor:default;background:#131620}\n.crop-canvas:focus-visible{outline:2px solid var(--accent);outline-offset:2px}\n.crop-toolbar,.crop-ratios,.crop-zoom{display:flex;align-items:center;gap:6px;flex-wrap:wrap}\n.crop-ratios button[aria-pressed=true]{background:var(--selected);border-color:var(--accent-border);color:var(--text)}\n.crop-readout{margin-left:auto;color:var(--muted);font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap}\n.crop-zoom{flex-wrap:nowrap}.crop-slider{flex:1;min-width:0;accent-color:var(--accent)}\n.crop-zoom-value{min-width:48px;font-variant-numeric:tabular-nums;color:var(--muted);font-size:12px;text-align:right}\n.crop-hint{margin:0;color:var(--muted);font-size:11px;line-height:1.5}\n.crop-output{display:flex;flex-direction:column;gap:6px;margin:10px 0}\n.crop-output .edit-canvas{align-self:center;max-height:220px}\n\n.crop-actions{display:flex;flex-direction:column;gap:6px;align-items:stretch}.crop-actions .settings-note{margin:0;overflow-wrap:anywhere}.crop-action-row{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap}.crop-action-row .primary{flex:1;min-width:140px}\n";
  const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;};
  // Small, locally bundled icon set. SVG geometry is independent of system fonts.
  const iconPaths={
    search:['M21 21l-5.2-5.2','M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z'],
    settings:['M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z','M9.2 3h5.6l.6 3 2 .9 2.6-1.3 2.1 3.7-2.1 2.1v2.1l2.1 2.1-2.1 3.7-2.6-1.3-2 .9-.6 3H9.2l-.6-3-2-.9-2.6 1.3-2.1-3.7L4 13.5v-2.1L1.9 9.3 4 5.6l2.6 1.3 2-.9.6-3Z'],
    close:['m6 6 12 12','M18 6 6 18'],
    check:['m5 12 4 4L19 6'],
    folder:['M3 7V5a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v2','M3 7v12a2 2 0 0 0 2 2h13a2 2 0 0 0 1.9-1.4L23 11H7l-4 8'],
    clipboard:['M9 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3','M9 2h6v5H9z'],
    download:['M12 3v12','m7 10 5 5 5-5','M4 16v4h16v-4'],
    file:['M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-9z','M13 3v7h7'],
    image:['M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z','m3 17 5-5 4 4 3-3 6 6','M8 7a1 1 0 1 0 0 2 1 1 0 0 0 0-2z'],

  };
  // The build embeds the exact same PNG used in manifest.icons. A matching
  // vector fallback remains visible if a site's CSP blocks data: images.
  const brandPNG='__QF_BRAND_PNG__';
  function brandLogo(){
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 128 128');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('focusable','false');
    svg.setAttribute('class','brand-fallback');
    const shape=(tag,attrs)=>{
      const node=document.createElementNS(ns,tag);
      for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
      svg.append(node);
    };
    shape('rect',{x:3,y:3,width:122,height:122,rx:28,fill:'#6340b8'});
    shape('rect',{x:23,y:27,width:36,height:20,rx:7,fill:'#b694f9'});
    shape('rect',{x:23,y:35,width:75,height:66,rx:12,fill:'#b694f9'});
    shape('rect',{x:29,y:46,width:78,height:59,rx:12,fill:'#f7f2ff'});
    shape('path',{d:'M70 51 50 79H65L59 98 85 70H70Z',fill:'#6a41c6'});
    const mark=el('div','mark');
    mark.setAttribute('aria-hidden','true');
    mark.append(svg);
    if(brandPNG.startsWith('data:image/png;base64,')){
      const img=el('img','brand-logo');
      img.alt='';img.width=40;img.height=40;img.draggable=false;
      img.setAttribute('data-qf-brand','');
      img.addEventListener('load',()=>{mark.dataset.loaded='true';},{once:true});
      img.addEventListener('error',()=>{img.remove();},{once:true});
      mark.append(img);
      img.src=brandPNG;
    }
    return mark;
  }
  function icon(name){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
    for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false',class:'icon','data-qf-icon':name}))svg.setAttribute(key,value);
    for(const d of iconPaths[name]||iconPaths.file){const path=document.createElementNS(ns,'path');path.setAttribute('d',d);svg.append(path);}
    return svg;
  }
  async function send(op,args={}){const r=await api.runtime.sendMessage({op,...args});if(!r?.ok)throw Error(r?.error||'Extension is unavailable. Reload the page.');return r.value;}
  const trusted=(fn)=>e=>{if(e.isTrusted)fn(e);};
  function mount(root,{target=null,onClose=()=>{},browse=()=>{},popup=false,resolveTarget=()=>target,isolate=false,privateWindow=false}={}) {
    const privateMode=privateWindow||api.extension?.inIncognitoContext===true;
    const version=api.runtime.getManifest().version;
    const history=privateMode?C.privateHistory():null;
    let privateSequence=0;
    const listingSession=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
    const request=(op,args={})=>send(op,{...args,privateMode});
    try{const sheet=new CSSStyleSheet();sheet.replaceSync(css);root.adoptedStyleSheets=[sheet];}catch{const style=el('style');style.textContent=css;root.append(style);}
    const shell=el('div',popup?'popup':'overlay'), panel=el('section','panel');shell.append(panel);root.append(shell);
    const mainControls=[];let overlayKind=null,returnFocus=null,previewGeneration=0;
    const tileData=new WeakMap();
    function visibleControls(container){
      return [...container.querySelectorAll('button,input:not([type=hidden]),select,[tabindex="0"]')].filter(n=>!n.disabled&&!n.closest('[hidden],[inert]')&&n.getClientRects().length);
    }
    function modalLayer(kind,layer,focus){
      if(overlayKind)closeLayer(false);
      returnFocus=root.activeElement;
      overlayKind=kind;layer.hidden=false;panel.dataset.overlay=kind;
      for(const node of mainControls)node.inert=true;
      focus.focus({preventScroll:true});
    }
    function closeLayer(restore=true){
      if(!overlayKind)return false;
      previewGeneration++;settingsBox.hidden=true;previewLayer.hidden=true;contextLayer.hidden=true;toolsLayer.hidden=true;clearTools();previewImage.removeAttribute('src');previewImage.hidden=true;clearRichPreview();
      settingsButton.setAttribute('aria-expanded','false');
      overlayKind=null;delete panel.dataset.overlay;
      for(const node of mainControls)node.inert=false;
      const previous=returnFocus;returnFocus=null;
      if(restore)(previous?.isConnected&&!previous.disabled?previous:search).focus({preventScroll:true});
      return true;
    }
    panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Zen QuickFiles');
    const top=el('div','top'), brand=el('div','brand-wrap'), words=el('div'), topButtons=el('div','top-buttons');
    const mark=brandLogo();brand.append(mark,words);const brandTitle=el('div','brand','Zen QuickFiles'),versionLabel=el('span','version-label','v'+version);versionLabel.setAttribute('data-qf-version',version);brandTitle.append(versionLabel);words.append(brandTitle,el('div','kicker',privateMode?'Private mode · temporary files':target?'Choose a file to attach':'Your recent files, in one place'));top.append(brand,topButtons);
    const handlers=new WeakMap();
    function button(label,fn,cls){const b=el('button',cls,label);b.type='button';handlers.set(b,fn);b.addEventListener('click',trusted(fn));return b;}
    const settingsButton=button('',()=>toggleSettings(),'ghost settings-trigger');settingsButton.append(icon('settings'));
    settingsButton.setAttribute('aria-label','Settings');
    settingsButton.setAttribute('title','Settings');
    settingsButton.setAttribute('aria-expanded','false');settingsButton.setAttribute('aria-haspopup','dialog');settingsButton.setAttribute('aria-controls','qf-settings-dialog');
    settingsButton.setAttribute('data-qf-settings','');
    settingsButton.disabled=true;
    topButtons.append(settingsButton);
    if(target){const b=button('Browse files',()=>{try{browse();}catch(e){status.textContent=e.message;}},'primary');b.prepend(icon('folder'));topButtons.append(b);}
    if(!popup){const x=button('',onClose,'ghost close');x.append(icon('close'));x.setAttribute('aria-label','Close picker');topButtons.append(x);}panel.append(top);
    const tools=el('div','tools'), searchWrap=el('div','search-wrap');const searchIcon=el('span','search-icon');searchIcon.append(icon('search'));searchWrap.append(searchIcon);tools.append(searchWrap);panel.append(tools);
    const search=el('input');search.type='search';search.placeholder='Search files…';search.setAttribute('aria-label','Search files');searchWrap.append(search);
    const read=button('Clipboard',()=>capture(),'capture-button');read.prepend(icon('clipboard'));read.setAttribute('aria-label','Read clipboard');read.title='Read clipboard (or paste with Ctrl+V)';
    const auto=el('input');auto.type='checkbox';auto.checked=true;
    const label=el('label');label.append(auto,document.createTextNode('Auto-read clipboard'));
    const searchRow=el('div','search-row');searchRow.append(searchWrap,read);tools.append(searchRow);
    const clipTitle=el('h2','','Clipboard'), clip=el('div','grid'), downTitle=el('h2','','Recent downloads'), down=el('div','grid');
    const folderTitle=el('h2','','Folders'),folderGrid=el('div','grid'),folderTools=el('div','folder-tools'),folderNote=el('span','folder-note','Checking folder connection…');
    const folderManage=button('Connect folder',async()=>{try{await request('folder-config');status.textContent='Choose your folder in the new tab, then return and refresh.';}catch(e){status.textContent=e.message;}},'small');
    folderManage.setAttribute('data-qf-folder-manage','');folderManage.prepend(icon('folder'));
    const folderRefresh=button('Refresh',()=>refreshFolder(),'small');folderRefresh.setAttribute('data-qf-folder-refresh','');
    const downloadRefresh=button('Refresh',()=>refreshDownloads(),'small ghost');
    downloadRefresh.setAttribute('data-qf-download-refresh','');downloadRefresh.setAttribute('aria-label','Refresh downloads');
    downloadRefresh.title='Refresh recent downloads';
    const downloadActions=el('div','section-actions');downloadActions.append(downloadRefresh);downTitle.append(downloadActions);
    folderTools.append(folderNote,folderManage,folderRefresh);
    const body=el('div','body');
    const favoriteTitle=el('h2','','Favorites'),favoriteGrid=el('div','grid');
    const management=el('div','section-actions'),manage=button('Manage',()=>{managing=!managing;managed.clear();paintManagement();render();},'small ghost');
    manage.setAttribute('data-qf-manage-history','');manage.setAttribute('aria-label','Manage history');manage.title='Pin, unpin or delete history files';
    const recentToggle=button('Recent',()=>{recentOnly=!recentOnly;recentToggle.setAttribute('aria-pressed',String(recentOnly));render();},'small filter');recentToggle.title='Show recently attached files';recentToggle.setAttribute('aria-label','Recently used');
    recentToggle.setAttribute('data-qf-recent','');recentToggle.setAttribute('aria-pressed','false');
    const recentClear=button('Clear recent',()=>run(async()=>{await request('recent-clear');}), 'small');
    recentClear.hidden=true;
    management.append(manage);
    const manageBar=el('div','line'),manageLabel=el('span','folder-note','Select a history file');
    const pin=button('Pin',()=>manageItem('pin'),'small'),unpin=button('Unpin',()=>manageItem('unpin'),'small'),remove=button('Delete',()=>manageItem('delete'),'small');unpin.setAttribute('data-qf-unpin','');
    pin.setAttribute('data-qf-pin','');remove.setAttribute('data-qf-delete','');
    manageBar.append(manageLabel,pin,unpin,remove);manageBar.hidden=true;pin.disabled=unpin.disabled=remove.disabled=true;
    const folderChoices=el('div','line folder-choices');
    const folderNav=el('div','folder-nav');folderNav.hidden=true;let folderPath='',folderNavLimit=10;
    const filters=el('div','file-filters');filters.setAttribute('role','group');filters.setAttribute('aria-label','File type filters');
    const filterButtons=new Map();let category='all';
    for(const [value,label] of [['all','All'],['image','Images'],['document','Docs'],['media','Media'],['other','Other']]){
      const b=button(label,()=>{category=value;for(const [key,node] of filterButtons)node.setAttribute('aria-pressed',String(key===category));render();},'small filter');
      b.setAttribute('aria-pressed',String(value==='all'));b.setAttribute('data-qf-filter',value);filterButtons.set(value,b);filters.append(b);
    }
    const setCategory=value=>{
      category=value;for(const [key,node] of filterButtons)node.setAttribute('aria-pressed',String(key===category));render();
    };
    const collectionRow=el('div','collection-row');collectionRow.hidden=true;
    const collections=button('Collections',()=>{collectionRow.hidden=!collectionRow.hidden;collections.setAttribute('aria-expanded',String(!collectionRow.hidden));paintCollections();},'small filter');
    collections.setAttribute('aria-expanded','false');collections.setAttribute('data-qf-collections','');filters.append(collections);
    let collectionSignature='';
    function paintCollections(){
      const choices=[['screenshots','Screenshots'],['video','Videos'],['audio','Audio'],['pdf','PDFs'],['archive','Archives']];
      if(!privateMode)for(const name of [...new Set(state.files.filter(x=>x.favorite&&x.group).map(x=>x.group))])choices.push(['group:'+name,name]);
      const signature=JSON.stringify(choices);
      if(signature===collectionSignature){for(const b of collectionRow.children)b.setAttribute('aria-pressed',String(b.getAttribute('data-qf-collection')===category));return;}
      collectionSignature=signature;collectionRow.replaceChildren();
      for(const [key,label] of choices){
        const b=button(label,()=>setCategory(category===key?'all':key),'small filter');
        b.setAttribute('aria-pressed',String(category===key));b.setAttribute('data-qf-collection',key);collectionRow.append(b);
      }
    }
    const globalButton=button('All folders',()=>{
      globalFolders=!globalFolders;globalButton.setAttribute('aria-pressed',String(globalFolders));
      folderPath='';resetRemote('folder-file');void loadRemote('folder-file',{reset:true});
    },'small filter');globalButton.setAttribute('aria-pressed','false');globalButton.setAttribute('data-qf-global-folders','');filters.append(globalButton);
    const searchHelp=button('?',()=>{help.hidden=!help.hidden;searchHelp.setAttribute('aria-expanded',String(!help.hidden));},'small help-button');
    searchHelp.setAttribute('aria-label','Search and keyboard help');searchHelp.setAttribute('aria-expanded','false');filters.append(searchHelp);
    if(!privateMode)filters.append(recentToggle,recentClear);
    const help=el('p','help-text','Files stay local. Paste with Ctrl+V. Search: ext:png, type:image, size:>5mb, folder:Downloads. Ctrl+F search, arrows navigate, Space select, Enter attach, Alt+P preview, Esc close. Enable download access in the toolbar popup settings.');
    help.hidden=true;
    const pageSize=()=>prefs.pageSize;
    const collapsed=new Set(),visibleLimits=new Map(),pagers=new Map();
    let filterSignature='',remoteReady=false,remoteTimer,disposed=false;
    const remote=new Map(['folder-file','download'].map(key=>[key,{files:[],total:0,snapshot:null,seq:0,loading:false,error:''}]));
    function resetPages(){visibleLimits.clear();}
    function resetRemote(key){
      const page=remote.get(key);page.seq++;page.files=[];page.total=0;page.snapshot=null;page.loading=false;page.error='';
    }
    function scheduleRemote(){
      clearTimeout(remoteTimer);
      for(const key of remote.keys()){resetRemote(key);remote.get(key).loading=true;}
      remoteTimer=setTimeout(()=>{if(!disposed&&root.host.isConnected)for(const key of remote.keys())void loadRemote(key);},100);
    }
    async function loadRemote(key,{append=false,reset=false}={}){
      if(disposed||!root.host.isConnected)return;
      const page=remote.get(key);
      if(append&&page.loading)return;
      if(reset)resetRemote(key);
      const seq=++page.seq,offset=append?page.files.length:0;
      page.loading=true;page.error='';render(key);
      try{
        const next=await request(key==='download'?'download-page':'folder-page',{
          session:listingSession,offset,snapshot:page.snapshot,reset,
          connection:folderConnection,global:globalFolders,folderPath,query:search.value.trim(),category,sort:prefs.sort,
          recentOnly,accept:prefs.hideIncompatible&&target?target.accept:'',previews:prefs.previews,lazyIcons:true,pageSize:pageSize()
        });
        if(disposed||seq!==page.seq||!root.host.isConnected)return;
        if(next.restart){
          resetRemote(key);status.textContent='File list refreshed. Select Show more to continue.';
          return loadRemote(key);
        }
        if(key==='folder-file'){
          const old=folderConnection;
          folder={...next,files:[]};if(!globalFolders)folderConnection=folder.connection;paintFolderNav();
          if(!globalFolders&&old&&folderConnection!==old)for(const [id,value] of selection)if(value.source==='folder-file')selection.delete(id);
          paintFolder();
        }
        if(append)page.files.push(...next.files);else page.files=next.files;
        page.total=next.total;page.snapshot=next.snapshot;
      }catch(e){
        if(disposed||seq!==page.seq)return;
        page.error=e.message||'Unable to load files.';
        if(key==='folder-file'&&!page.files.length){folder={...folder,status:'error',error:page.error};paintFolder();}
      }finally{
        if(!disposed&&seq===page.seq&&root.host.isConnected){
          page.loading=false;render(key);syncSelection();
        }
      }
    }
    const sections=[[clipTitle,clip,'history'],[favoriteTitle,favoriteGrid,'favorites'],[folderTitle,folderGrid,'folder-file'],[downTitle,down,'download']];
    for(const [heading,grid,key] of sections){
      grid.id='qf-section-'+key;
      const collapse=button('−',()=>{if(collapsed.has(key))collapsed.delete(key);else collapsed.add(key);paintSection(heading,grid,key);scheduleWindow();},'section-toggle');
      collapse.setAttribute('data-qf-collapse',key);collapse.setAttribute('aria-controls',grid.id);collapse.setAttribute('aria-expanded','true');heading.append(collapse);
      const pager=el('div','page-controls');pager.hidden=true;
      const summary=el('span','page-summary');summary.setAttribute('aria-live','polite');
      const more=button('Show 10 more',async()=>{
        const page=remote.get(key),previous=page?page.files.length:visibleLimits.get(key)||pageSize();
        if(page?.loading)return;
        if(page)await loadRemote(key,{append:page.files.length>0});
        else{visibleLimits.set(key,previous+pageSize());render(key);}
        if(more.hidden){
          if(!root.activeElement||root.activeElement===more){if(grid.dataset.virtual==='true')focusVirtual(key,previous);else grid.querySelectorAll('.tile')[previous]?.focus({preventScroll:true});}
        }else if(!root.activeElement)more.focus({preventScroll:true});
      },'small show-more');
      more.setAttribute('data-qf-show-more',key);more.setAttribute('aria-controls',grid.id);
      const less=button('Show less',()=>{
        visibleLimits.delete(key);
        const page=remote.get(key);
        if(page){page.seq++;page.loading=false;page.files=page.files.slice(0,pageSize());}
        render(key);
        if(!more.hidden)more.focus({preventScroll:true});
      },'small ghost show-less');
      less.setAttribute('data-qf-show-less',key);less.setAttribute('aria-controls',grid.id);
      pager.append(summary,more,less);pagers.set(key,{pager,summary,more,less,total:0,shown:0});
    }
    function paintPager(key){
      const page=pagers.get(key),remaining=page.total-page.shown;
      const error=remote.get(key)?.error;
      page.pager.hidden=collapsed.has(key)||(page.total<=pageSize()&&!error);
      page.summary.textContent=error||page.shown+' of '+page.total+' files';
      const loading=remote.get(key)?.loading===true;
      if(key==='download')downloadRefresh.setAttribute('aria-disabled',String(loading));
      page.more.hidden=remaining<=0&&!error;
      // Keep the actual button focusable during asynchronous loading; the
      // handler ignores repeat requests while the page is pending.
      page.more.setAttribute('aria-disabled',String(loading));
      page.more.textContent=loading?'Loading…':error?'Retry':'Show '+Math.min(pageSize(),Math.max(0,remaining))+' more';
      page.less.hidden=page.shown<=pageSize();
    }
    function paintSection(heading,grid,key){
      const b=heading.querySelector('[data-qf-collapse]'),closed=collapsed.has(key);
      grid.hidden=closed||(key==='favorites'&&(privateMode||!state.files.some(x=>x.favorite)));
      b.textContent=closed?'+':'−';b.setAttribute('aria-expanded',String(!closed));b.setAttribute('aria-label',(closed?'Expand ':'Collapse ')+({history:'Clipboard',favorites:'Favorites','folder-file':'Connected folders',download:'Recent downloads'}[key]));
      paintPager(key);
    }
    const presetBar=el('div','preset-bar');presetBar.hidden=true;presetBar.setAttribute('aria-label','Upload presets');
    const toolbar=el('div','filter-toolbar');toolbar.append(filters,collectionRow,presetBar,help);tools.append(toolbar);
    clipTitle.insertBefore(management,clipTitle.querySelector('[data-qf-collapse]'));
    body.append(clipTitle,manageBar,clip,pagers.get('history').pager,favoriteTitle,favoriteGrid,pagers.get('favorites').pager,folderTitle,folderTools,folderChoices,folderNav,folderGrid,pagers.get('folder-file').pager,downTitle,down,pagers.get('download').pager);panel.append(body);
    const status=el('div','status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    const footer=el('div','footer');footer.append(status);panel.append(footer);
    const file=el('input');file.type='file';file.multiple=true;file.hidden=true;panel.append(file);
    
    const addHistory=button('+ Add',()=>{if(!busy&&!autoCapturing)file.click();},'small ghost');addHistory.title='Add files to history';addHistory.setAttribute('aria-label','Add to history');addHistory.setAttribute('data-qf-add-history','');
    const clearHistory=button('Clear history',async()=>{
      if(busy||autoCapturing){status.textContent='Clipboard capture in progress. Try again shortly.';return;}
      if(clearHistory.dataset.confirm!=='true'){clearHistory.dataset.confirm='true';clearHistory.textContent='Confirm clear';return;}
      clearHistory.dataset.confirm='false';clearHistory.textContent='Clear history';
      try{if(privateMode)history.clear();else await request('clear');liveFiles.clear();for(const [key,item] of selection)if(item.source==='cached')selection.delete(key);managed.clear();paintManagement();await refresh();status.textContent=privateMode?'History cleared.':'History cleared. Favorites kept.';}catch(e){status.textContent=e.message;}
    },'small danger');clearHistory.setAttribute('data-qf-clear-history','');
    management.prepend(addHistory);
    if(privateMode){manage.hidden=true;management.append(clearHistory);}else manageBar.append(clearHistory);
    const access=button('Enable download file access',async()=>{try{const ok=await api.permissions.request({origins:['file:///*']});status.textContent=ok?'Permission granted. Chromium may also require Allow access to file URLs in extension settings.':'Permission not granted. Use Browse files.';if(ok)void refreshFolder();}catch{status.textContent='This browser does not support local download reads. Use Browse files.';}finally{accessNote.textContent=status.textContent;}},'small');
    if(!target)footer.append(el('div','privacy-note',privateMode?'Private session · temporary files':'Local storage · files stay on your device'));
    let state={files:[],downloads:[],auto:true},busy=false,autoCapturing=false,refreshId=0;
    let managing=false,recentOnly=false,folderConnection,globalFolders=false;const managed=new Map();let confirmBulk=false,recentFolders=[];
    let folder={status:'loading',name:'',files:[],limited:false};
    let prefs=C.normalizePrefs(), saveQueue=Promise.resolve();
    const settingsBox=el('section','settings-box modal-layer');
    settingsBox.hidden=true;settingsBox.id='qf-settings-dialog';settingsBox.setAttribute('role','dialog');settingsBox.setAttribute('aria-modal','true');settingsBox.setAttribute('aria-label','Picker settings');
    const scrollMain=el('div','main-scroll');
    panel.insertBefore(scrollMain,top);scrollMain.append(top,tools,body);
    panel.append(settingsBox);mainControls.push(scrollMain,footer);
    const settingsHead=el('div','settings-head modal-head'),settingsWords=el('div');
    settingsWords.append(el('div','settings-title','Settings'),el('div','sub','Customize your QuickFiles experience'));
    const settingsClose=button('',()=>closeLayer(),'ghost close');settingsClose.append(icon('close'));settingsClose.setAttribute('aria-label','Close settings');settingsClose.setAttribute('data-qf-settings-close','');
    settingsHead.append(settingsWords,settingsClose);settingsBox.append(settingsHead);
    const settingsBody=el('div','modal-body');settingsBox.append(settingsBody);
    const settingsActions=el('div','modal-actions');settingsBox.append(settingsActions);
    const previewLayer=el('section','modal-layer preview-layer');previewLayer.hidden=true;previewLayer.setAttribute('role','dialog');previewLayer.setAttribute('aria-modal','true');previewLayer.setAttribute('aria-label','File preview');
    const previewHead=el('div','modal-head'),previewName=el('div','settings-title'),previewClose=button('',()=>closeLayer(),'ghost close');
    previewClose.append(icon('close'));previewClose.setAttribute('aria-label','Close preview');previewClose.setAttribute('data-qf-preview-close','');
    previewHead.append(previewName,previewClose);
    const previewBody=el('div','modal-body preview-body'),previewInfo=el('p','help-text'),previewImage=el('img','large-preview');
    previewImage.alt='Selected file preview';previewImage.hidden=true;
    const previewText=el('pre','preview-text');previewText.hidden=true;
    const previewMedia=el('video','preview-media');previewMedia.hidden=true;previewMedia.controls=true;previewMedia.preload='metadata';let mediaURL=null;
    function clearRichPreview(){previewText.hidden=true;previewText.textContent='';previewMedia.pause();previewMedia.removeAttribute('src');previewMedia.load();previewMedia.hidden=true;if(mediaURL){URL.revokeObjectURL(mediaURL);mediaURL=null;}}
    previewBody.append(previewInfo,previewImage,previewText,previewMedia);previewLayer.append(previewHead,previewBody);panel.append(previewLayer);
    const contextLayer=el('section','modal-layer file-actions-modal');contextLayer.hidden=true;contextLayer.setAttribute('role','dialog');contextLayer.setAttribute('aria-modal','true');contextLayer.setAttribute('aria-label','File actions');
    const contextHead=el('div','modal-head'),contextName=el('div','settings-title'),contextClose=button('',()=>closeLayer(),'ghost close');
    contextClose.append(icon('close'));contextClose.setAttribute('aria-label','Close file actions');contextHead.append(contextName,contextClose);
    const contextBody=el('div','modal-body');contextLayer.append(contextHead,contextBody);panel.append(contextLayer);
    const toolsLayer=el('section','modal-layer file-tools-modal');toolsLayer.hidden=true;toolsLayer.setAttribute('role','dialog');toolsLayer.setAttribute('aria-modal','true');toolsLayer.setAttribute('aria-label','File preparation');
    const toolsHead=el('div','modal-head'),toolsTitle=el('div','settings-title'),toolsClose=button('',()=>closeLayer(),'ghost close');
    toolsClose.append(icon('close'));toolsClose.setAttribute('aria-label','Close file preparation');toolsClose.setAttribute('data-qf-tools-close','');
    const toolsBody=el('div','modal-body'),toolsActions=el('div','modal-actions crop-actions');toolsActions.hidden=true;toolsHead.append(toolsTitle,toolsClose);toolsLayer.append(toolsHead,toolsBody,toolsActions);panel.append(toolsLayer);
    let toolsGeneration=0,editorBitmap=null,cropController=null;
    function clearTools(){toolsGeneration++;cropController?.dispose();cropController=null;toolsLayer.removeAttribute('data-editor');toolsActions.hidden=true;toolsActions.replaceChildren();editorBitmap?.close();editorBitmap=null;for(const canvas of toolsBody.querySelectorAll('canvas')){canvas.width=0;canvas.height=0;}toolsBody.replaceChildren();}
    function openTools(title){modalLayer('tools',toolsLayer,toolsClose);clearTools();toolsTitle.textContent=title;return toolsGeneration;}
    const toolsActive=generation=>!disposed&&root.host.isConnected&&overlayKind==='tools'&&toolsGeneration===generation;
    const done=button('Done',()=>closeLayer(),'primary');done.setAttribute('data-qf-settings-done','');settingsActions.append(done);
    const reset=button('Reset display',()=>changePrefs({...C.normalizePrefs(),shortcuts:prefs.shortcuts,uploadPresets:prefs.uploadPresets}),'small ghost');
    reset.setAttribute('data-qf-reset','');settingsActions.prepend(reset);
    const groups=new Map();
    function choices(key,label,values){
      const row=el('div','settings-row'), options=el('div','settings-options');
      row.append(el('span','settings-label',label),options);
      for(const [value,text] of values){
        const b=button(text,()=>changePrefs(key==='sectionOrder'?{sectionOrder:value,sectionLayout:[]}:{[key]:value}),'small');
        b.setAttribute('data-qf-option',key+':'+value);
        b.setAttribute('aria-pressed','false');
        options.append(b);
      }
      groups.set(key,options);settingsBody.append(row);
    }
    const sectionLabel=label=>settingsBody.append(el('h3','settings-section',label));
    sectionLabel('Appearance');
    choices('layout','View',[['grid','Grid'],['list','List']]);
    const sliderRow=el('div','settings-row'), sliderWrap=el('div','settings-slider'), slider=el('input'), sliderValue=el('span','settings-value');
    slider.type='range';slider.min='80';slider.max='200';slider.step='10';slider.value='120';
    slider.setAttribute('aria-label','Grid tile size');slider.setAttribute('data-qf-grid-size','');
    sliderValue.setAttribute('aria-live','polite');
    sliderWrap.append(slider,sliderValue);sliderRow.append(el('span','settings-label','Grid tile size'),sliderWrap);settingsBody.append(sliderRow);
    choices('theme','Theme',[['dark','Dark'],['light','Light'],['system','System']]);
    choices('accent','Accent',[['violet','Violet'],['blue','Blue'],['teal','Teal'],['rose','Rose']]);
    choices('sort','Sort by',[['smart','Smart'],['recent','Newest'],['oldest','Oldest'],['name','A–Z'],['name-desc','Z–A'],['largest','Largest'],['smallest','Smallest']]);
    choices('density','Density',[['comfortable','Comfortable'],['compact','Compact']]);
    settingsBody.append(el('hr','settings-divider'));
    const toggles=new Map();
    function toggle(key,label,onClick){
      const row=el('div','settings-row'),b=button('On',onClick,'setting-toggle');
      b.setAttribute('aria-label',label);b.setAttribute('data-qf-toggle',key);
      row.append(el('span','settings-label',label),b);settingsBody.append(row);toggles.set(key,b);
    }
    toggle('glass','Glass effects',()=>changePrefs({glass:!prefs.glass}));
    sectionLabel('Custom theme');
    const customThemeBox=el('div','customization-box'),themeControls=el('div','custom-theme-fields');
    const themeEnabled=button('Use custom theme',()=>changePrefs({customTheme:{...prefs.customTheme,enabled:!prefs.customTheme.enabled}}),'small');themeEnabled.setAttribute('data-qf-custom-theme','');
    customThemeBox.append(themeEnabled,el('p','settings-note','Six-digit hex colors. Text contrast follows the chosen background.'));
    const themeInputs={};
    for(const [key,label] of [['background','Background hex'],['accent','Accent hex'],['blur','Glass blur (0–30 px)'],['opacity','Glass opacity (94–100%)'],['radius','Corner radius (0–24 px)']]){
      const row=el('label','custom-field'),input=el('input','rename-input');
      input.type='text';input.maxLength=7;input.setAttribute('aria-label',label);input.setAttribute('data-qf-theme-field',key);
      row.append(el('span','settings-label',label),input);themeInputs[key]=input;themeControls.append(row);
    }
    const themeStatus=el('p','settings-note');
    const applyTheme=button('Apply custom theme',()=>{
      const next={enabled:true,background:themeInputs.background.value.trim(),accent:themeInputs.accent.value.trim(),blur:Number(themeInputs.blur.value),opacity:Number(themeInputs.opacity.value),radius:Number(themeInputs.radius.value)};
      if(!/^#[0-9a-f]{6}$/i.test(next.background)||!/^#[0-9a-f]{6}$/i.test(next.accent)||!['blur','opacity','radius'].every(key=>themeInputs[key].value.trim()&&Number.isFinite(next[key]))){themeStatus.textContent='Enter valid #RRGGBB colors and numeric values.';return;}
      changePrefs({customTheme:next});themeStatus.textContent='Custom theme applied.';
    },'small');applyTheme.setAttribute('data-qf-theme-apply','');
    const themeDefaults=button('Reset custom colors',()=>{changePrefs({customTheme:C.normalizeTheme({})});themeStatus.textContent='Default theme restored.';},'small ghost');
    const themeActions=el('div','line');themeActions.append(applyTheme,themeDefaults);customThemeBox.append(themeControls,themeActions,themeStatus);settingsBody.append(customThemeBox);
    let themeSignature='';
    function paintCustomTheme(){
      const t=prefs.customTheme,palette=C.themePalette(t),signature=JSON.stringify(t);
      if(signature!==themeSignature){themeSignature=signature;for(const key of Object.keys(themeInputs))themeInputs[key].value=String(t[key]);}
      themeEnabled.setAttribute('aria-pressed',String(t.enabled));themeEnabled.textContent=t.enabled?'Custom theme enabled':'Use custom theme';
      panel.dataset.customTheme=String(t.enabled);
      const colors={'--custom-bg':palette.bg,'--custom-accent':palette.accent,'--custom-text':palette.text,'--custom-accent-text':palette.accentText,'--custom-surface':palette.surface,'--custom-field':palette.field,'--custom-border':palette.border,'--custom-selected':palette.selected,'--custom-focus':palette.focus,'--custom-blur':t.blur+'px','--custom-opacity':String(t.opacity/100),'--custom-radius':t.radius+'px'};
      for(const [key,value] of Object.entries(colors))panel.style.setProperty(key,value);
      if(t.enabled)panel.style.colorScheme=palette.light?'light':'dark';else panel.style.removeProperty('color-scheme');
    }
    toggle('previews','Image thumbnails',()=>changePrefs({previews:!prefs.previews}));
    toggle('sizes','File-size labels',()=>changePrefs({sizes:!prefs.sizes}));
    toggle('hideIncompatible','Hide incompatible files',()=>changePrefs({hideIncompatible:!prefs.hideIncompatible}));
    sectionLabel('Behavior');
    toggle('auto','Auto-read clipboard',()=>{auto.checked=!auto.checked;updateAuto();paintSettings();});
    toggle('quickAttach','Double-click to attach one file',()=>changePrefs({quickAttach:!prefs.quickAttach}));
    choices('pageSize','Files per page',[[10,'10'],[20,'20'],[30,'30'],[50,'50']]);
    choices('sectionOrder','First section',[['default','Clipboard'],['favorites','Favorites'],['folders','Folders'],['downloads','Downloads']]);
    sectionLabel('Keyboard shortcuts');
    const shortcutRows=new Map();
    const shortcutLabel=value=>value==='off'?'Disabled':value.split('+').map(x=>x==='mod'?'Ctrl/⌘':x==='f10'?'F10':x.charAt(0).toUpperCase()+x.slice(1)).join(' + ');
    for(const [key,label] of [['search','Focus search'],['preview','Preview file'],['actions','File actions'],['attach','Attach selected files']]){
      const row=el('div','settings-row'),options=el('div','settings-options');row.append(el('span','settings-label',label),options);
      for(const value of C.SHORTCUTS[key]){
        const b=button(shortcutLabel(value),()=>changePrefs({shortcuts:{...prefs.shortcuts,[key]:value}}),'small');b.setAttribute('data-qf-shortcut',key+':'+value);options.append(b);
      }
      settingsBody.append(row);shortcutRows.set(key,options);
    }
    settingsBody.append(el('p','settings-note','Only active inside an open picker. Escape, Tab and native clipboard shortcuts remain unchanged. Attach still requires selected files.'));
    settingsBody.append(button('Reset shortcuts',()=>changePrefs({shortcuts:C.normalizeShortcuts({})}),'small ghost'));
    sectionLabel('Section layout');
    const sectionNames={history:'Clipboard',favorites:'Favorites',folders:'Connected folders',downloads:'Recent downloads'};
    const sectionEditor=el('div','customization-box');sectionEditor.setAttribute('data-qf-section-editor','');settingsBody.append(sectionEditor);
    let sectionSignature='';
    function paintSectionEditor(){
      const keys=C.sectionKeys(prefs),signature=JSON.stringify([keys,prefs.collapsedSections]);
      if(signature===sectionSignature)return;
      sectionSignature=signature;sectionEditor.replaceChildren();
      keys.forEach((key,index)=>{
        const row=el('div','section-edit-row'),name=el('span','settings-label',sectionNames[key]),actions=el('div','line');
        for(const [offset,label] of [[-1,'↑'],[1,'↓']]){
          const b=button(label,()=>{
            const next=C.sectionKeys(prefs),i=next.indexOf(key),j=i+offset;
            if(j<0||j>=next.length)return;
            [next[i],next[j]]=[next[j],next[i]];
            changePrefs({sectionLayout:next,sectionOrder:'default'});
            sectionEditor.querySelector('[data-qf-section-move="'+key+':'+offset+'"]')?.focus({preventScroll:true});
          },'small');b.disabled=index+offset<0||index+offset>=keys.length;b.setAttribute('aria-label',(offset<0?'Move up ':'Move down ')+sectionNames[key]);b.setAttribute('data-qf-section-move',key+':'+offset);actions.append(b);
        }
        const fold=button(prefs.collapsedSections.includes(key)?'Collapsed':'Expanded',()=>{
          const next=new Set(prefs.collapsedSections);if(next.has(key))next.delete(key);else next.add(key);
          changePrefs({collapsedSections:[...next]});
        },'small');fold.setAttribute('data-qf-section-fold',key);fold.setAttribute('aria-pressed',String(prefs.collapsedSections.includes(key)));actions.append(fold);
        row.append(name,actions);sectionEditor.append(row);
      });
    }
    settingsBody.append(button('Reset section layout',()=>changePrefs({sectionLayout:[],sectionOrder:'default',collapsedSections:[]}),'small ghost'));
    sectionLabel('Upload presets');
    const presetEditor=el('div','customization-box'),presetName=el('input','rename-input'),presetList=el('div','preset-list'),presetMessage=el('p','settings-note');
    presetName.type='text';presetName.maxLength=40;presetName.placeholder='Preset name, e.g. Design assets';presetName.setAttribute('aria-label','Upload preset name');presetName.setAttribute('data-qf-preset-name','');
    const savePreset=button('Save current filters as preset',()=>{
      const name=presetName.value.trim(),draft={name,query:search.value,category,sort:prefs.sort,layout:prefs.layout,pageSize:prefs.pageSize,hideIncompatible:prefs.hideIncompatible,global:globalFolders,recentOnly};
      const candidate=C.normalizePresets([draft])[0];
      if(!candidate){presetMessage.textContent='Enter a valid preset name.';return;}
      const old=prefs.uploadPresets.find(x=>x.name.toLowerCase()===name.toLowerCase());
      if(old){presetMessage.textContent='That preset name already exists. Remove it or use another name.';return;}
      if(prefs.uploadPresets.length>=12){presetMessage.textContent='Save up to 12 presets.';return;}
      changePrefs({uploadPresets:[...prefs.uploadPresets,candidate]});presetName.value='';presetMessage.textContent='Preset saved.';
    },'small');savePreset.setAttribute('data-qf-preset-save','');
    presetEditor.append(el('p','settings-note','Set search and file filters before opening Settings. Presets store filters, sort, view and page size, never file contents or attachment selections.'),presetName,savePreset,presetList,presetMessage);settingsBody.append(presetEditor);
    let presetSignature='';
    function paintPresets(){
      const signature=JSON.stringify(prefs.uploadPresets);
      if(signature===presetSignature)return;presetSignature=signature;presetList.replaceChildren();presetBar.replaceChildren();presetBar.hidden=!prefs.uploadPresets.length;
      if(!presetBar.hidden)presetBar.append(el('span','settings-note','Presets'));
      for(const preset of prefs.uploadPresets){
        const row=el('div','section-edit-row'),name=el('span','settings-label',preset.name),remove=button('Remove',()=>changePrefs({uploadPresets:prefs.uploadPresets.filter(x=>x.name!==preset.name)}),'small ghost');
        remove.setAttribute('aria-label','Remove preset '+preset.name);remove.setAttribute('data-qf-preset-remove',preset.name);row.append(name,remove);presetList.append(row);
        const use=button(preset.name,()=>applyPreset(preset),'small filter');use.setAttribute('data-qf-preset-use',preset.name);presetBar.append(use);
      }
    }
    function applyPreset(preset){
      if(busy||managing)return;
      const changedScope=globalFolders!==preset.global;
      selection.clear();syncSelection();
      search.value=preset.query;category=preset.category;recentOnly=!privateMode&&preset.recentOnly;
      recentToggle.setAttribute('aria-pressed',String(recentOnly));
      for(const [key,node] of filterButtons)node.setAttribute('aria-pressed',String(key===category));
      globalFolders=preset.global;globalButton.setAttribute('aria-pressed',String(globalFolders));folderPath='';
      changePrefs({sort:preset.sort,layout:preset.layout,pageSize:preset.pageSize,hideIncompatible:preset.hideIncompatible});
      render();paintCollections();
      clearTimeout(remoteTimer);
      resetRemote('folder-file');resetRemote('download');
      void loadRemote('folder-file',{reset:changedScope});void loadRemote('download');
      status.textContent='Preset applied. Select files to attach.';
    }
    sectionLabel('File management');
    const storageStats=el('div','storage-stats');storageStats.setAttribute('data-qf-storage','');settingsBody.append(storageStats);
    function paintStorage(){
      storageStats.replaceChildren();
      for(const [label,items] of [['Clipboard history',state.files.filter(x=>!x.favorite)],['Favorites',privateMode?[]:state.files.filter(x=>x.favorite)]]){
        const used=items.reduce((sum,x)=>sum+x.size,0),row=el('div','storage-row'),bar=el('div','storage-track'),fill=el('div','storage-fill');
        row.append(el('span','settings-label',label),el('span','settings-note',items.length+'/12 · '+C.size(used)+' / 64 MiB'));
        fill.style.width=Math.min(100,100*used/(64*1024*1024))+'%';bar.append(fill);storageStats.append(row,bar);
      }
    }
    sectionLabel('Website preferences');
    if(!privateMode){
      if(target)settingsBody.append(button('Disable on this website',async()=>{
        try{await request('site-disable');onClose();}catch(e){settingsMessage.textContent=e.message;}
      },'small'));
      if(popup)settingsBody.append(button('Enable on all websites',async()=>{
        try{await request('sites-reset');settingsMessage.textContent='All websites enabled.';}catch(e){settingsMessage.textContent=e.message;}
      },'small'));
    }
    sectionLabel('Privacy and backup');
    const backupInput=el('input');backupInput.type='file';backupInput.accept='.json,application/json';backupInput.hidden=true;settingsBody.append(backupInput);
    if(!privateMode){
      const backupActions=el('div','line');
      backupActions.append(button('Export preferences',()=>{
        const blob=new Blob([JSON.stringify({format:'zen-quickfiles-preferences',version:1,appearance:prefs,auto:state.auto},null,2)],{type:'application/json'});
        const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='zen-quickfiles-preferences.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
      },'small'),button('Import preferences',()=>backupInput.click(),'small'));
      settingsBody.append(backupActions);
      backupInput.addEventListener('change',trusted(async()=>{
        const file=backupInput.files?.[0];backupInput.value='';
        if(!file)return;
        try{
          if(file.size>65536)throw Error('Preference backup is too large.');
          const value=JSON.parse(await file.text());
          if(value?.format!=='zen-quickfiles-preferences'||value.version!==1||!value.appearance||typeof value.appearance!=='object'||Array.isArray(value.appearance))throw Error('Invalid QuickFiles preference backup.');
          changePrefs(C.normalizePrefs(value.appearance));
          if(typeof value.auto==='boolean'){auto.checked=value.auto;await updateAuto();}
          settingsMessage.textContent='Preferences imported. Files and folder connections were not changed.';
        }catch(e){settingsMessage.textContent=e.message;}
      }));
    }
    sectionLabel('About and updates');
    const whatsNew=el('p','settings-note','What’s new in v'+version+': visual crop box, drag handles, zoom, aspect ratio presets and live rotation.');settingsBody.append(whatsNew);
    const updateNote=el('p','settings-note','Installed version v'+version);updateNote.setAttribute('data-qf-about',version);settingsBody.append(updateNote);
    const updateBadge=el('span','version-label update-label','Update available');updateBadge.hidden=true;brandTitle.append(updateBadge);
    async function updateCheck(force=false){
      try{
        const result=await request('update-check',{force});
        if(disposed)return;
        updateBadge.hidden=result.status!=='available';
        updateNote.textContent='Installed v'+version+' · '+(result.status==='available'?'v'+result.version+' is available.':result.status==='current'?'Up to date.':'Enable GitHub update access in toolbar Settings.')+(result.checked?' Last checked: '+new Date(result.checked).toLocaleString()+'.':'');
      }catch(e){if(force)updateNote.textContent=e.message;}
    }
    if(!privateMode){
      toggle('checkUpdates','Check for updates when opened',()=>changePrefs({checkUpdates:!prefs.checkUpdates}));
      if(popup)settingsBody.append(button('Enable / check for updates',async()=>{
        try{if(await api.permissions.request({origins:['https://api.github.com/*']}))await updateCheck(true);else updateNote.textContent='Update permission declined.';}catch(e){updateNote.textContent=e.message;}
      },'small'));
      else settingsBody.append(button('Check for updates',()=>updateCheck(true),'small'));
      settingsBody.append(button('View releases',()=>request('open-releases').catch(e=>settingsMessage.textContent=e.message),'small'));
      settingsBody.append(el('p','settings-note','Unpacked builds need the optional Windows updater or manual replacement. Store-installed builds use browser-managed updates.'));
    }
    const settingsMessage=el('p','settings-note');settingsMessage.setAttribute('role','status');settingsBody.append(settingsMessage);
    settingsBody.append(el('hr','settings-divider'),el('p','settings-note',privateMode?'Private clipboard history and display changes apply only to this picker.':'Preferences are saved automatically. Files stay local. Paste files with Ctrl+V.'));
    const accessNote=el('p','settings-note');accessNote.setAttribute('role','status');
    if(!privateMode){if(popup)settingsBody.append(access,accessNote);else settingsBody.append(el('p','settings-note','To enable local download access, open Settings in the toolbar popup.'));}
    function toggleSettings(){
      if(overlayKind==='settings'){closeLayer();return;}
      paintStorage();modalLayer('settings',settingsBox,settingsClose);
      settingsButton.setAttribute('aria-expanded','true');
    }
    function applyDefaultFolds(){collapsed.clear();for(const key of prefs.collapsedSections)collapsed.add(key==='folders'?'folder-file':key);}
    function orderSections(){
      const groups={history:[clipTitle,manageBar,clip,pagers.get('history').pager],favorites:[favoriteTitle,favoriteGrid,pagers.get('favorites').pager],folders:[folderTitle,folderTools,folderChoices,folderNav,folderGrid,pagers.get('folder-file').pager],downloads:[downTitle,down,pagers.get('download').pager]};
      const keys=C.sectionKeys(prefs);
      for(const key of keys)body.append(...groups[key]);
    }
    function paintSettings(){
      const theme=prefs.theme==='system'?(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):prefs.theme;
      panel.dataset.layout=prefs.layout;panel.dataset.theme=theme;panel.dataset.density=prefs.density;panel.dataset.glass=String(prefs.glass);
      panel.dataset.previews=String(prefs.previews);panel.dataset.sizes=String(prefs.sizes);
      panel.dataset.sort=prefs.sort;panel.dataset.gridSize=String(prefs.gridSize);panel.dataset.accent=prefs.accent;panel.dataset.pageSize=String(prefs.pageSize);
      panel.style.setProperty('--tile-size',prefs.gridSize+'px');
      paintCustomTheme();paintSectionEditor();paintPresets();
      for(const [key,row] of shortcutRows)for(const b of row.children)b.setAttribute('aria-pressed',String(b.getAttribute('data-qf-shortcut')===key+':'+prefs.shortcuts[key]));
      help.textContent='Files stay local. Paste with Ctrl+V. Search: ext:png, type:image, size:>5mb, folder:Downloads. Search: '+shortcutLabel(prefs.shortcuts.search)+'; preview: '+shortcutLabel(prefs.shortcuts.preview)+'; actions: '+shortcutLabel(prefs.shortcuts.actions)+'; attach: '+shortcutLabel(prefs.shortcuts.attach)+'. Arrows navigate, Space selects, Esc closes. Enable download access in toolbar Settings.';
      slider.value=String(prefs.gridSize);sliderValue.textContent=prefs.gridSize+' px';
      slider.disabled=prefs.layout==='list';
      sliderRow.setAttribute('aria-disabled',String(slider.disabled));
      for(const [key,group] of groups)for(const b of group.children)b.setAttribute('aria-pressed',String(b.getAttribute('data-qf-option')===key+':'+prefs[key]));
      for(const [key,b] of toggles){const value=key==='auto'?auto.checked:prefs[key];b.textContent=value?'On':'Off';b.setAttribute('aria-pressed',String(value));}
    }
    function changePrefs(patch){
      const before=prefs;prefs=C.normalizePrefs({...prefs,...patch});paintSettings();
      if(before.sort!==prefs.sort||before.hideIncompatible!==prefs.hideIncompatible||before.pageSize!==prefs.pageSize)render();
      if(before.sectionOrder!==prefs.sectionOrder||JSON.stringify(before.sectionLayout)!==JSON.stringify(prefs.sectionLayout))orderSections();
      if(JSON.stringify(before.collapsedSections)!==JSON.stringify(prefs.collapsedSections)){applyDefaultFolds();render();}
      if(before.previews!==prefs.previews){previewEpoch++;previewCache.clear();previewQueue.clear();render();}
      if(before.gridSize!==prefs.gridSize||before.layout!==prefs.layout||before.density!==prefs.density||before.sizes!==prefs.sizes)scheduleWindow();
      if(privateMode)return;
      const snapshot={...prefs};
      // Serialize preference writes; a rapid slider drag cannot overwrite newer values.
      saveQueue=saveQueue.catch(()=>{}).then(()=>api.storage.local.set({qfAppearance:snapshot})).catch(e=>{status.textContent='Could not save settings: '+e.message;});
    }
    function readSlider(){if(!slider.disabled&&Number(slider.value)!==prefs.gridSize)changePrefs({gridSize:Number(slider.value)});}
    slider.addEventListener('input',trusted(readSlider));
    slider.addEventListener('change',trusted(readSlider));
    paintSettings();
    if(privateMode){favoriteTitle.hidden=true;favoriteGrid.hidden=true;}
    const selection=new Map(), liveFiles=new Map();let rangeAnchor=null;
    const groupManage=button('Collection',()=>showGroupTools(),'small');groupManage.disabled=true;groupManage.setAttribute('data-qf-group-manage','');manageBar.append(groupManage);
    function showGroupTools(){
      if(!managed.size||privateMode||busy)return;
      const ids=[...managed.keys()],generation=openTools('Assign favorite collection');
      const field=el('input','rename-input');field.type='text';field.maxLength=48;field.placeholder='Collection name (blank removes)';field.setAttribute('aria-label','Batch collection name');field.setAttribute('data-qf-group-name','');
      const message=el('p','settings-note');let working=false;
      const save=button('Apply collection',async()=>{if(working)return;working=true;save.disabled=true;try{await request('history-bulk',{ids,action:'group',name:field.value});if(!disposed){if(toolsActive(generation)){managed.clear();closeLayer();paintManagement();}await refresh();status.textContent='Collection updated.';}}catch(e){message.textContent=e.message;}finally{working=false;save.disabled=false;}},'primary');save.setAttribute('data-qf-group-save','');
      toolsBody.append(el('p','settings-note','Assign a shared name to selected favorites, or leave blank to remove their collection.'),field,save,message);
    }
    const keyOf=(item,source)=>source+':'+item.id;
    const selectionBar=el('div','selection-bar'), selectionLabel=el('span','selection-label'), selectionButtons=el('div','selection-buttons');
    selectionLabel.setAttribute('aria-live','polite');
    const previewButton=button('Preview',()=>{const chosen=selection.values().next().value;if(chosen)void showPreview(chosen.item,chosen.source,chosen);},'small ghost');
    previewButton.setAttribute('data-qf-preview-selected','');previewButton.disabled=true;
    const confirm=button('Attach',()=>attach(),'primary confirm');confirm.setAttribute('data-qf-confirm','');
    const prepareButton=button('File tools',()=>showSelectionTools(),'small ghost');prepareButton.setAttribute('data-qf-file-tools','');
    const cancel=button('Cancel',()=>onClose(),'ghost');selectionButtons.append(prepareButton,previewButton,cancel,confirm);selectionBar.append(selectionLabel,selectionButtons);
    if(target)footer.append(selectionBar);
    function paintManagement(){
      manage.setAttribute('aria-pressed',String(managing));manage.textContent=managing?'Done':'Manage';clearHistory.dataset.confirm='false';clearHistory.textContent='Clear history';
      manageBar.hidden=!managing;recentClear.hidden=!recentOnly||privateMode;
      confirmBulk=false;remove.textContent='Delete';
      manageLabel.textContent=managed.size?managed.size+' selected':'Select history or favorites';
      pin.disabled=unpin.disabled=remove.disabled=!managed.size;
      groupManage.disabled=!managed.size||[...managed.values()].some(item=>!item.favorite);
      for(const node of panel.querySelectorAll('[data-qf-history-id]'))node.setAttribute('data-manage-selected',String(managing&&managed.has(node.getAttribute('data-qf-history-id'))));
    }
    async function manageItem(action){
      if(!managed.size||privateMode||busy||autoCapturing)return;
      if(action==='delete'&&!confirmBulk){confirmBulk=true;remove.textContent='Confirm delete';return;}
      const ids=[...managed.keys()];
      await run(async()=>{
        const count=await request('history-bulk',{ids,action});
        if(action==='delete')for(const id of ids){liveFiles.delete(id);selection.delete('cached:'+id);}
        managed.clear();paintManagement();status.textContent=count+' file(s) '+(action==='delete'?'removed':action==='pin'?'pinned':'unpinned')+'.';
      });
    }
    function syncSelection(){
      const total=[...selection.values()].reduce((n,x)=>n+selectedMeta(x).size,0),edited=[...selection.values()].filter(x=>x.prepared||x.rename).length;
      selectionLabel.textContent=selection.size?selection.size+' selected · '+C.size(total)+(edited?' · '+edited+' prepared':''):target?.multiple?'Select one or more files':'Select one file';
      prepareButton.disabled=busy||managing;
      previewButton.disabled=busy||selection.size!==1;
      confirm.textContent=selection.size?'Attach ('+selection.size+')':'Attach';confirm.disabled=busy||!selection.size;
      for(const tile of panel.querySelectorAll('[data-qf-key]'))paintSelectedTile(tile);
    }
    function paintSelectedTile(tile){const entry=selection.get(tile.getAttribute('data-qf-key'));tile.setAttribute('aria-pressed',String(!!entry));tile.toggleAttribute('data-qf-prepared',!!(entry?.prepared||entry?.rename));}
    function setBusy(value){busy=value;read.disabled=value||autoCapturing;syncSelection();}
    syncSelection();
    // Folder scans return metadata only. Decode previews on viewport entry, with
    // at most two requests in flight and a bounded in-memory thumbnail cache.
    const previewCache=new Map(),previewQueue=new Map();let previewActive=0;
    const rendered=new Map(),windowModels=new Map(),VIRTUAL_THRESHOLD=80;
    let windowFrame=0,duplicateGroups=new Map();
    const duplicateKey=item=>JSON.stringify([item.name.toLowerCase(),item.size]);
    function scheduleWindow(){
      if(disposed||windowFrame)return;
      windowFrame=requestAnimationFrame(()=>{
        windowFrame=0;if(disposed||!root.host.isConnected)return;
        let changed=false;
        for(const [key,model] of windowModels){
          if(model.items.length<=VIRTUAL_THRESHOLD||model.grid.hidden)continue;
          if(paintWindow(key,model))changed=true;
        }
        if(changed)paintDuplicateHints();
      });
    }
    scrollMain.addEventListener('scroll',scheduleWindow,{passive:true});
    const windowResize=typeof ResizeObserver==='function'?new ResizeObserver(scheduleWindow):null;
    windowResize?.observe(scrollMain);
    // Fixed row geometry only for large expanded lists.
    function windowGeometry(grid,count,forceIndex=null){
      if(count<=VIRTUAL_THRESHOLD||grid.hidden||!grid.clientWidth)return null;
      const width=grid.clientWidth,gap=parseFloat(getComputedStyle(grid).columnGap)||0;
      const columns=prefs.layout==='list'?1:Math.max(1,Math.floor((width+gap)/(prefs.gridSize+gap)));
      const tileWidth=(width-(columns-1)*gap)/columns;
      const rowHeight=prefs.layout==='list'?(prefs.density==='compact'?44:64):Math.ceil(tileWidth/1.5+(prefs.density==='compact'?39:49));
      const top=scrollMain.getBoundingClientRect().top-grid.getBoundingClientRect().top;
      const viewport=scrollMain.clientHeight;
      const range=C.virtualWindow(count,columns,rowHeight,gap,forceIndex===null?top:Math.floor(forceIndex/columns)*(rowHeight+gap),viewport,3);
      return {...range,columns,rowHeight,gap};
    }
    function focusVirtual(key,index){
      const model=windowModels.get(key);
      if(!model||index<0||index>=model.items.length)return false;
      const metrics=windowGeometry(model.grid,model.items.length,index);
      if(!metrics)return false;
      const offset=model.grid.getBoundingClientRect().top-scrollMain.getBoundingClientRect().top;
      scrollMain.scrollTop+=offset+Math.floor(index/metrics.columns)*(metrics.rowHeight+metrics.gap);
      paintWindow(key,model,index);
      const node=rendered.get(key)?.get(model.items[index].id)?.node;
      if(node&&!node.disabled){node.focus({preventScroll:true});return true;}
      return false;
    }
    function paintWindow(key,model,forceIndex=null){
      const {grid,items,source}=model;
      // Avoid mounting hundreds of rows in a collapsed virtual section.
      const metrics=windowGeometry(grid,items.length,forceIndex);
      const start=metrics?.start||0,end=metrics?.end??(grid.hidden&&items.length>VIRTUAL_THRESHOLD?0:items.length);
      const signature=JSON.stringify([start,end,metrics?.columns,metrics?.rowHeight,metrics?.top,metrics?.bottom,prefs.previews]);
      if(model.signature===signature)return false;
      model.signature=signature;grid.dataset.loaded=String(items.length);
      if(metrics){
        grid.dataset.virtual='true';grid.style.setProperty('--qf-columns',metrics.columns);
        grid.style.setProperty('--qf-row-height',metrics.rowHeight+'px');
        grid.style.paddingBlockStart=metrics.top+'px';grid.style.paddingBlockEnd=metrics.bottom+'px';
      }else{
        delete grid.dataset.virtual;grid.style.removeProperty('--qf-columns');grid.style.removeProperty('--qf-row-height');
        grid.style.removeProperty('padding-block-start');grid.style.removeProperty('padding-block-end');
      }
      const previous=rendered.get(key)||new Map(),next=new Map(),nodes=[];
      for(let i=start;i<end;i++){
        const item=items[i],sig=[item.name,item.relative,item.type,item.size,item.time,item.thumb,prefs.previews,target?.accept,item.favorite,managing,item.folderName,item.group];
        let record=previous.get(item.id);
        if(!record||!sig.every((v,j)=>v===record.signature[j]))record={signature:sig,node:tile(item,source)};
        record.node.dataset.qfIndex=String(i);
        record.node.setAttribute('aria-description',C.size(item.size)+(metrics?' · File '+(i+1)+' of '+items.length:'')+(item.favorite?' · Favorite':''));
        next.set(item.id,record);nodes.push(record.node);
      }
      const keep=new Set(nodes),active=root.activeElement;
      if(active?.classList.contains('tile')&&active.parentNode===grid&&!keep.has(active)){
        grid.dataset.qfFocusIndex=active.dataset.qfIndex||'0';grid.tabIndex=-1;grid.focus({preventScroll:true});
      }
      rendered.set(key,next);
      for(const child of Array.from(grid.children)){
        if(keep.has(child))continue;
        const preview=child.querySelector('[data-qf-preview]');
        if(preview){previewObserver?.unobserve(preview);const id=preview.dataset.qfPreviewKey;if(previewQueue.get(id)===preview)previewQueue.delete(id);}
        child.remove();
      }
      if(!nodes.length){
        if(items.length||source==='folder-file'&&folder.status!=='connected'&&!model.external?.loading)return true;
        const empty=el('div','empty',model.empty);empty.style.gridColumn='1/-1';grid.append(empty);
      }else{
        nodes.forEach((node,i)=>{
          const fresh=node.parentNode!==grid;
          if(grid.children[i]!==node)grid.insertBefore(node,grid.children[i]||null);
          const preview=fresh&&node.querySelector('[data-qf-preview]');
          if(preview)previewObserver?.observe(preview);
          if(target)paintSelectedTile(node);
        });
      }
      return true;
    }
    function putPreview(node,data){
      if(!node.isConnected||!prefs.previews||!data||!/^data:image\/(jpeg|png|webp);base64,/.test(data)||node.classList.contains('has-thumb')||node.querySelector('img'))return;
      const img=el('img');img.alt='';img.loading='lazy';img.addEventListener('load',()=>node.classList.add('has-thumb'),{once:true});img.addEventListener('error',()=>img.remove(),{once:true});img.src=data;node.append(img);
    }
    let previewEpoch=0;
    function pumpPreviews(){
      if(disposed)return;
      while(previewActive<2&&previewQueue.size){
        const [id,node]=previewQueue.entries().next().value;previewQueue.delete(id);
        if(!node.isConnected||!prefs.previews)continue;
        if(previewCache.has(id)){const data=previewCache.get(id);previewCache.delete(id);previewCache.set(id,data);putPreview(node,data);continue;}
        previewActive++;const epoch=previewEpoch,source=node.dataset.qfPreviewSource;
        const fileId=source==='download'?Number(node.dataset.qfPreview):node.dataset.qfPreview;
        request(source==='download'?'download-icon':'folder-preview',{id:fileId}).then(data=>{
          if(disposed||epoch!==previewEpoch||!prefs.previews)return;
          const safe=typeof data==='string'&&data.length<=100000?data:null;
          previewCache.set(id,safe);
          while(previewCache.size>64||[...previewCache.values()].reduce((n,x)=>n+(x?.length||0),0)>1000000)previewCache.delete(previewCache.keys().next().value);
          putPreview(node,safe);
        }).catch(()=>{}).finally(()=>{previewActive--;pumpPreviews();});
      }
    }
    const previewObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(!entry.isIntersecting)continue;
        previewObserver.unobserve(entry.target);const id=entry.target.dataset.qfPreviewKey;
        if(id&&prefs.previews)previewQueue.set(id,entry.target);
      }
      pumpPreviews();
    },{root:scrollMain,rootMargin:'0px'}):null;
    function tile(item,source){
      const compatible=!target||C.accept(item.name,item.type,target.accept);
      const b=button('',e=>choose(item,source,e),'tile');b.setAttribute('aria-label',item.name);
      tileData.set(b,{item,source});b.setAttribute('aria-description',C.size(item.size)+(item.favorite?' · Favorite':''));
      if(item.favorite)b.setAttribute('data-favorite','true');
      if(source==='cached'&&!privateMode){b.setAttribute('data-qf-history-id',item.id);b.setAttribute('data-manage-selected',String(managing&&managed.has(item.id)));}
      if(target){const key=keyOf(item,source);b.setAttribute('data-qf-key',key);b.setAttribute('aria-pressed',String(selection.has(key)));const tick=el('span','tick');tick.append(icon('check'));tick.setAttribute('aria-hidden','true');b.append(tick);}b.disabled=!compatible&&!(managing&&source==='cached'&&!privateMode);b.title=(item.relative||item.name)+(compatible?'':' — not accepted by this upload field');
      const p=el('div','preview');
      const typeLabel=el('span','type-label');typeLabel.append(icon(item.type?.startsWith('image/')?'image':'file'),el('span','', (item.name.includes('.')?item.name.split('.').pop():'FILE').toUpperCase().slice(0,5)));p.append(typeLabel);
      if(item.thumb&&/^data:image\/(png|jpeg|webp);base64,/.test(item.thumb)){const img=el('img');img.alt='';img.loading='lazy';img.src=item.thumb;p.classList.add('has-thumb');p.append(img);}
      if(prefs.previews&&previewObserver&&(source==='download'||source==='folder-file'&&item.type.startsWith('image/')&&item.size<=8*1024*1024)){
        p.dataset.qfPreview=String(item.id);p.dataset.qfPreviewSource=source;p.dataset.qfPreviewKey=keyOf(item,source);
      }
      const clipboardName=/^Clipboard-\d+\.(png|jpe?g|webp|gif)$/i.test(item.name)?'Clipboard · '+new Date(item.time).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}):item.name;
      b.append(p,el('span','filename',clipboardName),el('span','size',C.size(item.size)));return b;
    }
    function render(onlySection=false){
      const q=search.value.trim().toLowerCase();
      // Filter and sort the full metadata list before limiting the rendered tiles.
      const signature=JSON.stringify([q,category,recentOnly,prefs.sort,prefs.hideIncompatible,prefs.pageSize,recentOnly||prefs.sort==='smart'?state.recent:null]);
      if(signature!==filterSignature){filterSignature=signature;resetPages();onlySection=false;if(remoteReady)scheduleRemote();}
      if(onlySection===true)onlySection='folder-file';
      const recent=new Map((state.recent||[]).map(x=>[x.source+':'+x.id,x.time]));
      recentClear.hidden=!recentOnly||privateMode;
      const hasFavorites=!privateMode&&state.files.some(x=>x.favorite);
      favoriteTitle.hidden=!hasFavorites;favoriteGrid.hidden=!hasFavorites||collapsed.has('favorites');
      for(const [grid,items,source,heading,section] of [[clip,state.files.filter(x=>!x.favorite),'cached',clipTitle,'history'],[favoriteGrid,privateMode?[]:state.files.filter(x=>x.favorite),'cached',favoriteTitle,'favorites'],[folderGrid,remote.get('folder-file').files,'folder-file',folderTitle,'folder-file'],[down,remote.get('download').files,'download',downTitle,'download']]){
        if(onlySection&&section!==onlySection)continue;
        const external=remote.get(section);
        const eligible=external?items:items.filter(x=>C.collectionMatch(x,category)&&(!recentOnly||recent.has(keyOf(x,source)))&&(!prefs.hideIncompatible||!target||C.accept(x.name,x.type,target.accept)));
        const found=external?items:C.smartSort(C.searchItems(eligible,q),prefs.sort,state.recent,source);
        if(recentOnly&&!external)found.sort((a,b)=>recent.get(keyOf(b,source))-recent.get(keyOf(a,source)));
        const total=external?external.total:found.length;
        const count=heading.querySelector('.count');
        if(count)count.textContent=String(total);
        else heading.prepend(icon(source==='cached'?'clipboard':source==='folder-file'?'folder':'download'));
        if(!count)heading.insertBefore(el('span','count',String(total)),heading.querySelector('.section-actions')||heading.querySelector('[data-qf-collapse]'));
        const visible=external?found:found.slice(0,visibleLimits.get(section)||pageSize());
        const page=pagers.get(section);page.total=total;page.shown=visible.length;
        paintSection(heading,grid,section);
        const empty=external?.loading?'Loading files…':external?.error||(q||recentOnly||category!=='all'?'No matching files':source==='cached'?'No clipboard files yet. Copy an image, or paste it here with Ctrl+V.':source==='folder-file'?'No files in the connected folder':'No recent downloads');
        const model={grid,items:visible,source,external,empty,signature:null};
        windowModels.set(section,model);paintWindow(section,model);
      }
      rebuildDuplicateGroups();
      if(!collectionRow.hidden)paintCollections();
      scheduleWindow();
    }
    function rebuildDuplicateGroups(){
      duplicateGroups=new Map();
      for(const model of windowModels.values())for(const item of model.items){
        if(!item.size)continue;
        const key=duplicateKey(item),entry={item,source:model.source};
        let group=duplicateGroups.get(key);
        if(!group)duplicateGroups.set(key,group=[]);
        group.push(entry);
      }
      paintDuplicateHints();
    }
    function paintDuplicateHints(){
      for(const node of body.querySelectorAll('.tile')){
        const item=tileData.get(node)?.item;
        if(item?.size&&duplicateGroups.get(duplicateKey(item))?.length>1)node.setAttribute('data-possible-duplicate','true');
        else node.removeAttribute('data-possible-duplicate');
      }
    }
    function paintFolderNav(){
      folderNav.replaceChildren();folderNav.hidden=folder.status!=='connected'||(!folderPath&&!folder.children?.length);
      if(folderNav.hidden)return;
      const go=path=>{folderPath=path;folderNavLimit=10;resetRemote('folder-file');void loadRemote('folder-file');};
      const crumbs=el('div','folder-crumbs');crumbs.append(button('All files',()=>go(''),'small'));
      let prefix='';
      for(const part of folderPath.split('/').filter(Boolean)){
        prefix=prefix?prefix+'/'+part:part;const path=prefix;crumbs.append(el('span','settings-note','/'),button(part,()=>go(path),'small'));
      }
      folderNav.append(crumbs);
      const children=el('div','folder-crumbs');
      for(const name of (folder.children||[]).slice(0,folderNavLimit)){
        children.append(button('📁 '+name,()=>go(folderPath?folderPath+'/'+name:name),'small'));
      }
      if((folder.children||[]).length>folderNavLimit)children.append(button('More folders',()=>{folderNavLimit+=10;paintFolderNav();},'small'));
      folderNav.append(children);
    }
    function paintFolder(){
      folderChoices.replaceChildren();
      const choices=[...(folder.choices||[])];
      const rank=id=>{const i=recentFolders.indexOf(id);return i<0?100:i;};
      choices.sort((a,b)=>rank(a.id)-rank(b.id));
      if(choices.length>1)for(const x of choices){
        const b=button(x.name,()=>{if(folderRefresh.disabled||(!globalFolders&&folderConnection===x.id))return;globalFolders=false;globalButton.setAttribute('aria-pressed','false');folderConnection=x.id;folderPath='';folderNavLimit=10;
          if(!privateMode){recentFolders=[x.id,...recentFolders.filter(id=>id!==x.id)].slice(0,6);void api.storage.local.set({qfRecentFolders:recentFolders}).catch(()=>{});}for(const [key,value] of selection)if(value.source==='folder-file')selection.delete(key);syncSelection();void refreshFolder();},'small');
        b.setAttribute('aria-pressed',String(x.id===folder.connection));b.setAttribute('data-qf-folder-choice',x.id);folderChoices.append(b);
      }
      paintFolderNav();
      const connected=folder.status==='connected';
      folderManage.disabled=privateMode;
      folderRefresh.disabled=false;folderRefresh.textContent='Refresh';
      folderManage.replaceChildren(icon('folder'),document.createTextNode(connected||folder.choices?.length?'Manage folders':folder.status==='permission'?'Restore access':'Connect folder'));
      folderNote.textContent=connected?folder.name+(folder.limited?' · some files or folders unavailable (depth or permission limit)':folder.mode==='path'?' · live files (top level)':' · live folder files'):
        folder.status==='loading'?'Checking folder connection…':folder.status==='unsupported'?'Live folder access unavailable. Use Browse files.':
        folder.status==='permission'?'Folder access needs permission.':folder.status==='error'?folder.error:'Connect your computer’s Downloads folder.';
    }
    async function refreshFolder(){
      if(disposed||folderRefresh.disabled)return;
      folderRefresh.disabled=true;previewEpoch++;previewCache.clear();previewQueue.clear();
      // Rebuild only the folder tiles so their previews can be re-observed.
      rendered.delete('folder-file');
      try{await loadRemote('folder-file',{reset:true});}
      finally{folderRefresh.disabled=false;}
    }
    async function refreshDownloads(){
      if(disposed||remote.get('download').loading)return;
      previewEpoch++;previewCache.clear();previewQueue.clear();rendered.delete('download');
      await loadRemote('download',{reset:true});
    }
    async function refresh(){
      const id=++refreshId;
      let next;
      try{next=await request('list',{historyOnly:true});}
      catch(e){
        if(id!==refreshId||disposed||!root.host.isConnected)return;
        next={...state,auto:false,warning:'History unavailable: '+(e.message||'Reload the extension.')};
      }
      if(id!==refreshId||disposed||!root.host.isConnected)return;
      state=privateMode?{...next,files:history.list(),auto:state.auto}:next;
      auto.checked=state.auto;paintSettings();render();syncSelection();
      if(next.warning)status.textContent=next.warning;
      if(!remoteReady){remoteReady=true;void loadRemote('download');void loadRemote('folder-file');}
    }
    async function thumb(blob) {
      if(!/^image\/(png|jpeg|gif|webp)$/.test(blob.type))return null;
      let img;
      try{img=await createImageBitmap(blob);const canvas=document.createElement('canvas');const scale=Math.min(1,160/Math.max(img.width,img.height));canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/jpeg',.75);}catch{return null;}finally{img?.close();}
    }
    async function store(blob,filename,automatic=false){
      if(disposed)throw Error('Picker was closed.');
      if(!blob.size||blob.size>16*1024*1024)throw Error('Cache limit: 16 MB per file. Use Browse files for larger files.');
      const preview=await thumb(blob);
      if(disposed)throw Error('Picker was closed.');
      if(privateMode){
        const id='private-'+(++privateSequence);
        const entry=history.add({id,name:C.name(filename).slice(0,255),type:blob.type||C.mime(filename),size:blob.size,time:Date.now(),thumb:preview,data:blob});
        const ids=new Set(history.list().map(x=>x.id));
        for(const [key,item] of selection)if(item.source==='cached'&&!ids.has(item.item.id))selection.delete(key);
        return entry;
      }
      const data=C.base64(new Uint8Array(await blob.arrayBuffer()));
      if(disposed)throw Error('Picker was closed.');
      const entry=await request('cache',{name:filename,type:blob.type,data,thumb:preview,clipboard:filename.startsWith('Clipboard-'),automatic});
      // Retain the actual current-session bytes, even if history is evicted in another tab.
      if(disposed)return entry;
      liveFiles.delete(entry.id);liveFiles.set(entry.id,{name:entry.name,type:entry.type,data:blob});
      let retained=0,count=0;
      for(const [id,value] of [...liveFiles].reverse()){
        if(count>=12||retained+value.data.size>64*1024*1024)liveFiles.delete(id);
        else{retained+=value.data.size;count++;}
      }
      return entry;
    }
    async function run(fn){if(busy||autoCapturing)return;setBusy(true);try{await fn();await refresh();}catch(e){status.textContent=e.message||'Operation failed.';}finally{setBusy(false);}}
    async function automaticCapture(fn){
      if(busy||autoCapturing||!root.host.isConnected)return;
      autoCapturing=true;read.disabled=true;
      try{await fn();if(root.host.isConnected)await refresh();}
      catch(e){if(!busy&&root.host.isConnected)status.textContent=e.message||'Clipboard capture failed.';}
      finally{autoCapturing=false;read.disabled=busy;}
    }
    function capture(automatic=false){
      const report=message=>{if(!automatic||(!busy&&root.host.isConnected))status.textContent=message;};
      return (automatic?automaticCapture:run)(async()=>{
      let files=[],blocked=false,skipped=0;
      try{files=await QFClipboard.readAsync();}catch{blocked=true;}
      if(!files.length){
        try{
          const result=await request('clipboard');skipped=result.skipped||0;
          files=result.items.map(x=>new File([C.bytes(x.data)],x.name,{type:x.type}));
          blocked=false;
        }catch{ /* The focused page or extension clipboard context may be restricted. */ }
      }
      let count=0,errors=[];
      for(const blob of files){
        if(automatic&&!root.host.isConnected)return;
        const filename=blob.name||'Clipboard-'+Date.now()+'.png';
        try{await store(blob,filename.startsWith('Clipboard-')?filename:filename==='image.png'?'Clipboard-'+Date.now()+'.png':filename,automatic);count++;}
        catch(e){errors.push(e.message);}
      }
      if(count)report(count+' clipboard file'+(count===1?'':'s')+' captured.'+(skipped||errors.length?' Some files exceeded the cache limit.':''));
      else if(errors.length)report(errors[0]);
      else if(blocked)report('Clipboard read blocked. Press Ctrl+V in this picker to add an image.');
      else if(!automatic)report('No image or file exposed by the clipboard.');
    });}
    file.addEventListener('change',trusted(()=>{const selected=Array.from(file.files||[]);file.value='';run(async()=>{let count=0;for(const f of selected){await store(f,f.name);count++;}status.textContent=count+' file(s) added.';});}));
    function paste(e){const files=Array.from(e.clipboardData?.files||[]);if(!files.length)return;e.preventDefault();e.stopPropagation();run(async()=>{for(const f of files)await store(f,f.name||'Clipboard.png');status.textContent='Clipboard files added.';});}
    shell.addEventListener('paste',trusted(paste));
    async function updateAuto(){const wanted=auto.checked;try{if(!privateMode)await request('auto',{value:wanted});state.auto=wanted;}catch(e){auto.checked=state.auto;status.textContent=e.message;}finally{paintSettings();}}
    auto.addEventListener('change',trusted(updateAuto));
    search.addEventListener('input',()=>render());
    function selectedMeta(entry){const file=entry.prepared;return {name:entry.rename||file?.name||entry.item.name,type:file?.type||entry.item.type,size:file?.size??entry.item.size};}
    async function resolveSelected(entry){
      const file=entry.prepared||await resolveFile(entry.item,entry.source);
      return entry.rename?new File([file],entry.rename,{type:file.type,lastModified:file.lastModified}):file;
    }
    function revealedEntries(){
      const entries=[],seen=new Set();
      for(const grid of body.querySelectorAll('.grid')){
        if(grid.hidden)continue;
        const key=grid.id.slice('qf-section-'.length),model=windowModels.get(key);
        if(!model)continue;
        for(const item of model.items){
          const id=keyOf(item,model.source);if(seen.has(id))continue;seen.add(id);
          const entry=selection.get(id)||{item,source:model.source},meta=selectedMeta(entry);
          if(!target||C.accept(meta.name,meta.type,target.accept))entries.push(entry);
        }
      }
      return entries;
    }
    function selectEntries(entries,{invert=false}={}){
      if(!target?.multiple||busy||managing)return;
      const prior=invert?new Set(selection.keys()):null;
      if(prior)for(const entry of entries){const key=keyOf(entry.item,entry.source);if(prior.has(key))selection.delete(key);}
      let limited=false,total=[...selection.values()].reduce((n,x)=>n+selectedMeta(x).size,0);
      for(const entry of entries){
        const key=keyOf(entry.item,entry.source);
        if(selection.has(key)||prior?.has(key))continue;
        const meta=selectedMeta(entry);
        if(!C.accept(meta.name,meta.type,target.accept))continue;
        if(selection.size>=50||total+meta.size>64*1024*1024){limited=true;continue;}
        selection.set(key,entry);total+=meta.size;
      }
      syncSelection();
      status.textContent=limited?'Selection limited to 50 files and 64 MB.':'Selection updated.';
    }
    function showSelectionTools(){
      if(!target||busy||managing)return;
      openTools('Upload preparation');
      const note=el('p','settings-note','Prepare copies for this upload only. Originals and cached filenames are not changed.');
      const actions=el('div','context-actions');
      if(target.multiple){
        const all=button('Select all revealed compatible files',()=>{selectEntries(revealedEntries());showSelectionTools();},'small');all.setAttribute('data-qf-select-all','');
        const invert=button('Invert revealed selection',()=>{selectEntries(revealedEntries(),{invert:true});showSelectionTools();},'small');invert.setAttribute('data-qf-invert','');actions.append(all,invert);
      }
      const clear=button('Clear selection',()=>{selection.clear();rangeAnchor=null;syncSelection();showSelectionTools();},'small');clear.setAttribute('data-qf-clear-selection','');actions.append(clear);
      toolsBody.append(note,actions);
      const selected=[...selection.values()];
      if(!selected.length){toolsBody.append(el('p','settings-note','Select files first. Shift-click selects a range in an expanded section.'));return;}
      const list=el('div','prepared-list');list.setAttribute('data-qf-prepared-list','');
      for(const entry of selected){
        const meta=selectedMeta(entry),row=el('div','prepared-row'),description=el('div','prepared-description');
        description.append(el('strong','filename',meta.name),el('span','settings-note',C.size(meta.size)+(entry.prepared||entry.rename?' · Prepared copy':' · Original')));
        const controls=el('div','line');
        if(editableImage(meta)){
          const edit=button('Edit image',()=>void showEditor(entry.item,entry.source,entry),'small');edit.setAttribute('data-qf-edit-selected','');controls.append(edit);
        }
        if(entry.prepared||entry.rename)controls.append(button('Restore original',()=>{delete entry.prepared;delete entry.rename;syncSelection();showSelectionTools();},'small ghost'));
        controls.append(button('Remove',()=>{selection.delete(keyOf(entry.item,entry.source));syncSelection();showSelectionTools();},'small ghost'));
        row.append(description,controls);list.append(row);
      }
      toolsBody.append(list);
      const prefix=el('input','rename-input');prefix.type='text';prefix.placeholder='Filename prefix';prefix.maxLength=180;prefix.setAttribute('aria-label','Batch rename prefix');prefix.setAttribute('data-qf-batch-prefix','');
      const start=el('input','rename-input');start.type='text';start.inputMode='numeric';start.value='1';start.maxLength=4;start.setAttribute('aria-label','Starting number');start.setAttribute('data-qf-batch-start','');
      const message=el('p','settings-note');message.setAttribute('role','status');
      const rename=button('Rename selected copies',()=>{
        try{
          const names=C.batchNames(selected.map(selectedMeta),prefix.value,Number(start.value));
          if(names.some((name,i)=>!C.accept(name,selectedMeta(selected[i]).type,target.accept)))throw Error('Renamed files do not match the upload field.');
          selected.forEach((entry,i)=>{entry.rename=names[i];});
          syncSelection();showSelectionTools();
        }catch(e){message.textContent=e.message;}
      },'small');rename.setAttribute('data-qf-batch-rename','');
      toolsBody.append(el('h3','settings-section','Batch rename'),prefix,start,rename,message);
      if(selected.length===2){
        const compare=button('Compare selected files',()=>void showComparison(selected[0],selected[1]),'small');compare.setAttribute('data-qf-compare','');toolsBody.append(compare);
      }
      toolsBody.append(button('Done — return to picker',()=>closeLayer(),'primary'));
    }
    const editableImage=item=>/^image\/(png|jpeg|webp|bmp|avif)$/.test(item.type||C.mime(item.name))&&item.size>0&&item.size<=C.IMAGE_LIMIT;
    function paintBitmap(canvas,bitmap,max=480){
      const scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height));
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
    }
    async function decodeImage(file){
      if(!editableImage(file))throw Error('Supported image formats: PNG, JPEG, WebP, BMP and AVIF (up to 16 MiB).');
      const bitmap=await createImageBitmap(file);
      if(bitmap.width>16384||bitmap.height>16384||bitmap.width*bitmap.height>C.IMAGE_PIXELS){bitmap.close();throw Error('Image exceeds the 16 megapixel editing limit.');}
      return bitmap;
    }
    async function encodeImage(bitmap,plan){
      const canvas=document.createElement('canvas');canvas.width=plan.width;canvas.height=plan.height;
      try{
        const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas is unavailable.');
        if(plan.format==='image/jpeg'){ctx.fillStyle='#ffffff';ctx.fillRect(0,0,plan.width,plan.height);}
        const sideways=plan.rotate===90||plan.rotate===270;
        ctx.translate(plan.width/2,plan.height/2);ctx.rotate(plan.rotate*Math.PI/180);
        const w=sideways?plan.height:plan.width,h=sideways?plan.width:plan.height;
        ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
        ctx.drawImage(bitmap,plan.x,plan.y,plan.w,plan.h,-w/2,-h/2,w,h);
        let quality=plan.quality;
        for(let i=0;i<7;i++){
          const blob=await new Promise(resolve=>canvas.toBlob(resolve,plan.format,quality));
          if(!blob||blob.type!==plan.format)throw Error('This browser cannot encode the selected format.');
          if(blob.size<=plan.maxBytes)return {blob,quality};
          if(plan.format==='image/png'||quality<=.1)break;
          quality=Math.max(.1,quality-.15);
        }
        throw Error('Target size not reached. Reduce dimensions or choose JPEG/WebP.');
      }finally{canvas.width=0;canvas.height=0;}
    }
    // A bounded canvas avoids allocating a second full-size image. Its crop
    // frame is expressed in rotated source pixels, independently of CSS size.
    function makeCropEditor(bitmap,inputs,changed){
      const wrapper=el('div','crop-editor'),canvas=el('canvas','crop-canvas');
      canvas.width=880;canvas.height=500;canvas.tabIndex=0;canvas.setAttribute('aria-label','Interactive image crop. Drag inside to move; drag handles to resize. Arrow keys move, Shift and arrow keys resize, plus and minus zoom.');canvas.setAttribute('data-qf-crop-canvas','');
      const toolbar=el('div','crop-toolbar'),ratios=el('div','crop-ratios'),zoomRow=el('div','crop-zoom'),readout=el('span','crop-readout');
      readout.setAttribute('data-qf-crop-readout','');readout.setAttribute('aria-live','polite');
      let angle=0,ratio=0,rect={x:0,y:0,w:bitmap.width,h:bitmap.height},drag=null,frame=0,dead=false,writing=false,skipClick=false;
      const dimensions=()=>angle%180?{w:bitmap.height,h:bitmap.width}:{w:bitmap.width,h:bitmap.height};
      const layout=()=>{const {w,h}=dimensions(),scale=Math.min((canvas.width-36)/w,(canvas.height-36)/h);return {x:(canvas.width-w*scale)/2,y:(canvas.height-h*scale)/2,scale,w,h};};
      const getSource=()=>{const d=dimensions();return C.rotateCrop(rect,d.w,d.h,(360-angle)%360);};
      const zoomValue=()=>{const d=dimensions(),ar=ratio||rect.w/rect.h,max=Math.min(d.w,d.h*ar);return Math.max(1,max/rect.w);};
      const zoom=el('input','crop-slider');zoom.type='range';zoom.min='1';zoom.max='8';zoom.step='0.05';zoom.value='1';zoom.setAttribute('aria-label','Crop zoom');zoom.setAttribute('data-qf-crop-zoom','');
      const zoomText=el('span','crop-zoom-value','100%');
      const corners=['nw','ne','sw','se'],edges=['n','e','s','w'];
      function handles(l){
        const x=l.x+rect.x*l.scale,y=l.y+rect.y*l.scale,w=rect.w*l.scale,h=rect.h*l.scale;
        return {nw:[x,y],ne:[x+w,y],sw:[x,y+h],se:[x+w,y+h],n:[x+w/2,y],e:[x+w,y+h/2],s:[x+w/2,y+h],w:[x,y+h/2]};
      }
      function paint(){
        frame=0;if(dead)return;
        const l=layout(),ctx=canvas.getContext('2d'),x=l.x+rect.x*l.scale,y=l.y+rect.y*l.scale,w=rect.w*l.scale,h=rect.h*l.scale;
        ctx.clearRect(0,0,canvas.width,canvas.height);
        ctx.fillStyle='#131620';ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.save();ctx.beginPath();ctx.rect(l.x,l.y,l.w*l.scale,l.h*l.scale);ctx.clip();
        // Checkerboard makes transparent PNGs legible.
        ctx.fillStyle='#333743';ctx.fillRect(l.x,l.y,l.w*l.scale,l.h*l.scale);ctx.fillStyle='#454958';
        for(let yy=0;yy<l.h*l.scale;yy+=16)for(let xx=0;xx<l.w*l.scale;xx+=16)if((Math.floor(xx/16)+Math.floor(yy/16))%2===0)ctx.fillRect(l.x+xx,l.y+yy,16,16);
        ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(angle*Math.PI/180);
        ctx.drawImage(bitmap,-bitmap.width*l.scale/2,-bitmap.height*l.scale/2,bitmap.width*l.scale,bitmap.height*l.scale);ctx.restore();
        ctx.fillStyle='rgba(4,6,14,.68)';ctx.fillRect(l.x,l.y,l.w*l.scale,Math.max(0,y-l.y));ctx.fillRect(l.x,y+h,l.w*l.scale,Math.max(0,l.y+l.h*l.scale-y-h));ctx.fillRect(l.x,y,Math.max(0,x-l.x),h);ctx.fillRect(x+w,y,Math.max(0,l.x+l.w*l.scale-x-w),h);
        ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.strokeStyle='rgba(255,255,255,.65)';ctx.lineWidth=1;
        for(let i=1;i<3;i++){ctx.beginPath();ctx.moveTo(x+w*i/3,y);ctx.lineTo(x+w*i/3,y+h);ctx.moveTo(x,y+h*i/3);ctx.lineTo(x+w,y+h*i/3);ctx.stroke();}ctx.restore();
        ctx.strokeStyle='#ffffff';ctx.lineWidth=2;ctx.strokeRect(x,y,w,h);
        const pts=handles(l),scale=Math.max(.65,canvas.width/Math.max(1,canvas.clientWidth)),radius=Math.min(11,Math.max(5,4*scale));
        ctx.lineWidth=1.5;ctx.fillStyle='#ffffff';ctx.strokeStyle='#252331';
        for(const key of [...corners,...(ratio?[]:edges)]){const [hx,hy]=pts[key];ctx.fillRect(hx-radius,hy-radius,radius*2,radius*2);ctx.strokeRect(hx-radius,hy-radius,radius*2,radius*2);}
      }
      function schedule(){if(!dead&&!frame)frame=requestAnimationFrame(paint);}
      function sync(){
        if(dead)return;
        writing=true;
        const source=getSource();for(const key of ['x','y','w','h'])inputs[key].value=String(source[key]);inputs.rotate.value=String(angle);writing=false;
        const z=zoomValue();zoom.value=String(Math.min(8,z));zoomText.textContent=Math.round(z*100)+'%';
        readout.textContent=rect.w+' × '+rect.h+' px · '+angle+'°';
        canvas.dataset.qfCrop=JSON.stringify(source);canvas.dataset.qfRotation=String(angle);
        for(const b of ratios.children)b.setAttribute('aria-pressed',String(Number(b.dataset.qfCropRatio)===ratio));
        changed();schedule();
      }
      function setZoom(value){const d=dimensions(),ar=ratio||rect.w/rect.h;rect=C.fitCrop(d.w,d.h,ar,Math.max(1,Math.min(8,value)),rect.x+rect.w/2,rect.y+rect.h/2);sync();}
      for(const [value,label] of [[0,'Free'],[1,'1:1'],[16/9,'16:9'],[9/16,'9:16'],[4/3,'4:3'],[3/2,'3:2']]){
        const b=button(label,()=>{ratio=value;const d=dimensions();if(ratio)rect=C.fitCrop(d.w,d.h,ratio,1,rect.x+rect.w/2,rect.y+rect.h/2);sync();},'small');b.dataset.qfCropRatio=String(value);ratios.append(b);
      }
      function rotate(delta){const source=getSource();angle=(angle+delta+360)%360;rect=C.rotateCrop(source,bitmap.width,bitmap.height,angle);if(ratio)ratio=0;sync();}
      const left=button('↶ 90°',()=>rotate(-90),'small'),right=button('↷ 90°',()=>rotate(90),'small'),reset=button('Reset crop',()=>{angle=0;ratio=0;rect={x:0,y:0,w:bitmap.width,h:bitmap.height};sync();},'small ghost');
      left.setAttribute('aria-label','Rotate left 90 degrees');left.setAttribute('data-qf-crop-rotate','left');right.setAttribute('aria-label','Rotate right 90 degrees');right.setAttribute('data-qf-crop-rotate','right');reset.setAttribute('data-qf-crop-reset','');
      const minus=button('−',()=>setZoom(zoomValue()/1.25),'small'),plus=button('+',()=>setZoom(zoomValue()*1.25),'small');
      minus.setAttribute('aria-label','Zoom out');minus.setAttribute('data-qf-crop-zoom-out','');plus.setAttribute('aria-label','Zoom in');plus.setAttribute('data-qf-crop-zoom-in','');
      toolbar.append(left,right,reset,readout);zoomRow.append(minus,zoom,plus,zoomText);
      wrapper.append(canvas,toolbar,ratios,zoomRow,el('p','crop-hint','Drag the frame to move it. Drag its handles to crop. Zoom changes the selected area; the original stays intact.'));
      function point(e){const r=canvas.getBoundingClientRect(),l=layout();return {x:(e.clientX-r.left)*canvas.width/Math.max(1,r.width),y:(e.clientY-r.top)*canvas.height/Math.max(1,r.height),l};}
      function hit(p){
        const tolerance=Math.max(10,12*canvas.width/Math.max(1,canvas.clientWidth)),pts=handles(p.l);
        let nearest=null,distance=tolerance*tolerance;
        for(const key of [...corners,...(ratio?[]:edges)]){const [x,y]=pts[key],d=(x-p.x)**2+(y-p.y)**2;if(d<distance){distance=d;nearest=key;}}
        if(nearest)return nearest;
        const x=(p.x-p.l.x)/p.l.scale,y=(p.y-p.l.y)/p.l.scale;
        return x>=rect.x&&x<=rect.x+rect.w&&y>=rect.y&&y<=rect.y+rect.h?'move':null;
      }
      function pointer(e){
        if(dead||!e.isTrusted)return false;
        const isCanvas=e.composedPath().includes(canvas)||root.elementFromPoint(e.clientX,e.clientY)===canvas;
        if(e.type==='pointerdown'){
          if(drag)return false;
          skipClick=false;
          if(!isCanvas||e.button!==0)return false;
          const p=point(e),handle=hit(p);if(!handle)return false;
          skipClick=true;
          drag={id:e.pointerId,handle,start:p,rect:{...rect}};canvas.focus({preventScroll:true});
          try{canvas.setPointerCapture(e.pointerId);}catch{}
          e.preventDefault();return true;
        }
        if(e.type==='pointermove'){
          if(drag?.id===e.pointerId){
            const p=point(e),d=dimensions(),dx=(p.x-drag.start.x)/drag.start.l.scale,dy=(p.y-drag.start.y)/drag.start.l.scale;
            rect=C.dragCrop(drag.rect,d.w,d.h,drag.handle,dx,dy,ratio);sync();e.preventDefault();return true;
          }
          if(isCanvas){const h=hit(point(e));canvas.style.cursor=h==='move'?'move':h?h+'-resize':'default';}
          return false;
        }
        if(drag?.id===e.pointerId&&['pointerup','pointercancel','lostpointercapture'].includes(e.type)){drag=null;try{if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);}catch{}return true;}
        return false;
      }
      function wheel(e){if(dead||!e.isTrusted||!(e.composedPath().includes(canvas)||root.elementFromPoint(e.clientX,e.clientY)===canvas)||!e.ctrlKey)return false;e.preventDefault();setZoom(zoomValue()*(e.deltaY>0?1/1.1:1.1));return true;}
      function input(e){
        if(dead||writing||!e.isTrusted)return;
        if(root.activeElement===zoom||e.composedPath().includes(zoom)){setZoom(Number(zoom.value));return;}
        if(!Object.values(inputs).some(node=>root.activeElement===node||e.composedPath().includes(node)))return;
        changed();
        const number=k=>/^\d+$/.test(inputs[k].value.trim())?Number(inputs[k].value):NaN;
        const x=number('x'),y=number('y'),w=number('w'),h=number('h'),a=number('rotate');
        if([x,y,w,h,a].every(Number.isSafeInteger)&&x>=0&&y>=0&&w>0&&h>0&&x+w<=bitmap.width&&y+h<=bitmap.height&&[0,90,180,270].includes(a)){
          const next=C.rotateCrop({x,y,w,h},bitmap.width,bitmap.height,a);
          if(a!==angle||JSON.stringify(next)!==JSON.stringify(rect)){angle=a;ratio=0;rect=next;const source=getSource();canvas.dataset.qfCrop=JSON.stringify(source);canvas.dataset.qfRotation=String(angle);readout.textContent=rect.w+' × '+rect.h+' px · '+angle+'°';zoom.value=String(Math.min(8,zoomValue()));zoomText.textContent=Math.round(zoomValue()*100)+'%';for(const b of ratios.children)b.setAttribute('aria-pressed',String(Number(b.dataset.qfCropRatio)===ratio));schedule();}
        }
      }
      function key(e){
        if(root.activeElement!==canvas)return false;
        const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
        if(delta){const d=dimensions(),step=e.altKey?10:1;rect=C.dragCrop(rect,d.w,d.h,e.shiftKey?'se':'move',delta[0]*step,delta[1]*step,e.shiftKey?ratio:0);sync();e.preventDefault();return true;}
        if(e.key==='+'||e.key==='='){setZoom(zoomValue()*1.25);e.preventDefault();return true;}
        if(e.key==='-'){setZoom(zoomValue()/1.25);e.preventDefault();return true;}return false;
      }
      const onPointer=trusted(pointer),onWheel=trusted(wheel),onInput=trusted(input);
      if(!isolate){for(const type of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,onPointer);canvas.addEventListener('wheel',onWheel,{passive:false});wrapper.addEventListener('input',onInput);for(const node of Object.values(inputs))node.addEventListener('input',onInput);}
      const observer=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;observer?.observe(canvas);
      sync();
      return {wrapper,pointer,wheel,input,key,consumeClick(e){if(e.detail>0&&skipClick){skipClick=false;return true;}return false;},dispose(){dead=true;observer?.disconnect();if(frame)cancelAnimationFrame(frame);if(drag){try{if(canvas.hasPointerCapture(drag.id))canvas.releasePointerCapture(drag.id);}catch{}drag=null;}}};
    }
    async function showEditor(item,source,entry=null){
      if(busy||disposed)return;
      const generation=openTools('Edit image copy');
      const message=el('p','settings-note','Loading image…');message.setAttribute('role','status');toolsBody.append(message);
      let bitmap;
      try{
        const original=entry?await resolveSelected(entry):await resolveFile(item,source);
        if(!toolsActive(generation))return;
        bitmap=await decodeImage(original);
        if(!toolsActive(generation)){bitmap.close();return;}
        editorBitmap=bitmap;
        message.textContent=original.name+' · '+bitmap.width+' × '+bitmap.height+' px · '+C.size(original.size);
        toolsLayer.dataset.editor='true';
        const after=el('canvas','edit-canvas'),output=el('div','crop-output');output.hidden=true;output.append(el('span','settings-label','Generated copy'),after);
        const fields=el('div','custom-theme-fields'),precise=el('div','custom-theme-fields'),inputs={};precise.hidden=true;
        const definitions=[['x','Crop X',0],['y','Crop Y',0],['w','Crop width',bitmap.width],['h','Crop height',bitmap.height],['rotate','Rotation (0/90/180/270)',0],['width','Output width (0 = auto)',0],['height','Output height (0 = proportional)',0],['quality','JPEG/WebP quality %',85],['limit','Target size KiB',16384]];
        for(const [key,label,value] of definitions){
          const row=el('label','custom-field'),input=el('input','rename-input');input.type='text';input.inputMode='numeric';input.value=String(value);input.maxLength=6;input.setAttribute('aria-label',label);input.setAttribute('data-qf-image-field',key);inputs[key]=input;row.append(el('span','settings-label',label),input);(['x','y','w','h','rotate'].includes(key)?precise:fields).append(row);
        }
        let format='image/png';
        const formats=el('div','settings-options');
        for(const [value,label] of [['image/png','PNG'],['image/jpeg','JPEG'],['image/webp','WebP']]){
          const b=button(label,()=>{format=value;for(const node of formats.children)node.setAttribute('aria-pressed',String(node.dataset.qfImageFormat===format));invalidate();},'small');
          b.dataset.qfImageFormat=value;b.setAttribute('aria-pressed',String(value===format));formats.append(b);
        }
        const result=el('p','settings-note');result.setAttribute('data-qf-image-result','');result.setAttribute('role','status');
        let generated=null,generatedSignature='',working=false;
        function invalidate(){if(generated||!output.hidden){generated=null;use.disabled=true;output.hidden=true;after.width=0;after.height=0;result.textContent='Crop or output settings changed. Generate a new preview.';}}
        const signature=()=>JSON.stringify([format,...Object.values(inputs).map(x=>x.value)]);
        const plan=()=>{
          const numeric=key=>{const value=inputs[key].value.trim();if(!/^\d+$/.test(value))throw Error('Enter whole numbers in every field.');return Number(value);};
          const rotate=numeric('rotate'),w=numeric('w'),h=numeric('h'),sideways=rotate===90||rotate===270,naturalWidth=sideways?h:w;
          return C.imagePlan(bitmap.width,bitmap.height,{x:numeric('x'),y:numeric('y'),w,h,rotate,width:numeric('width')||naturalWidth,height:numeric('height')||undefined,format,quality:numeric('quality')/100,maxBytes:numeric('limit')*1024});
        };
        const use=button(target?'Use generated copy':'Save copy to history',async()=>{
          if(working||!generated||!toolsActive(generation))return;
          if(signature()!==generatedSignature){result.textContent='Settings changed. Generate a new preview first.';return;}
          if(target){
            if(!C.accept(generated.name,generated.type,target.accept)){result.textContent='Generated format is not accepted by this upload field.';return;}
            const key=keyOf(item,source),total=[...selection].reduce((n,[id,x])=>n+(id===key||!target.multiple?0:selectedMeta(x).size),generated.size);
            if((target.multiple&&!selection.has(key)&&selection.size>=50)||total>64*1024*1024){result.textContent='Selection exceeds 50 files or 64 MB.';return;}
            if(!target.multiple)selection.clear();
            // Replacing a selected copy keeps its insertion order, so the batch name review matches upload order.
            selection.set(key,{item,source,prepared:generated});syncSelection();closeLayer();status.textContent='Edited copy selected. Attach when ready.';
          }else{
            const file=generated;closeLayer();await run(async()=>{await store(file,file.name);status.textContent='Edited copy saved to history. Original unchanged.';});
          }
        },'primary');use.disabled=true;use.setAttribute('data-qf-image-use','');
        const generate=button('Generate preview',async()=>{
          if(working||!toolsActive(generation))return;
          working=true;generate.disabled=true;use.disabled=true;generated=null;output.hidden=true;result.textContent='Processing locally…';
          try{
            const p=plan(),sig=signature(),{blob,quality}=await encodeImage(bitmap,p);
            if(!toolsActive(generation))return;
            if(sig!==signature()){result.textContent='Settings changed; generate again.';return;}
            const decoded=await decodeImage(blob);
            try{if(!toolsActive(generation)||sig!==signature())return;paintBitmap(after,decoded);output.hidden=false;}finally{decoded.close();}
            generated=new File([blob],C.copyName(original.name,p.format),{type:blob.type,lastModified:original.lastModified});
            generatedSignature=sig;
            result.textContent=generated.name+' · '+p.width+' × '+p.height+' px · '+C.size(blob.size)+(p.format==='image/png'?'':' · '+Math.round(quality*100)+'% quality');
            use.disabled=false;output.scrollIntoView({block:'nearest'});
          }catch(e){if(toolsActive(generation))result.textContent=e.message||'Image processing failed.';}
          finally{working=false;if(toolsActive(generation))generate.disabled=false;}
        },'small');generate.setAttribute('data-qf-image-generate','');
        const preciseToggle=button('Precise crop coordinates',()=>{precise.hidden=!precise.hidden;preciseToggle.setAttribute('aria-expanded',String(!precise.hidden));},'small ghost');preciseToggle.setAttribute('data-qf-crop-precise','');preciseToggle.setAttribute('aria-expanded','false');
        cropController=makeCropEditor(bitmap,inputs,invalidate);
        const outputTitle=el('h3','settings-section','Output settings');
        toolsBody.append(cropController.wrapper,preciseToggle,precise,outputTitle,fields,formats,el('p','settings-note','Zero output width uses crop width; zero height preserves the aspect ratio. JPEG uses a white background.'),output);
        const actionRow=el('div','crop-action-row');actionRow.append(generate,use);toolsActions.append(result,actionRow);toolsActions.hidden=false;
      }catch(e){if(toolsActive(generation))message.textContent=e.message||'Image unavailable.';if(bitmap&&editorBitmap!==bitmap)bitmap.close();}
    }
    async function showComparison(a,b){
      const generation=openTools('Compare files');
      const message=el('p','settings-note','Reading selected copies…');message.setAttribute('role','status');message.setAttribute('data-qf-compare-result','');
      const grid=el('div','compare-grid');toolsBody.append(grid,message);
      try{
        const hashes=[];
        for(const entry of [a,b]){
          const meta=selectedMeta(entry);
          if(meta.size>8*1024*1024)throw Error('Comparison supports files up to 8 MiB each.');
          const file=await resolveSelected(entry);if(!toolsActive(generation))return;
          if(file.size>8*1024*1024)throw Error('Comparison supports files up to 8 MiB each.');
          const cell=el('div','compare-cell');cell.append(el('strong','filename',file.name),el('span','settings-note',C.size(file.size)));
          if(editableImage(file)){
            let bitmap;
            try{bitmap=await decodeImage(file);if(!toolsActive(generation))return;const canvas=el('canvas','edit-canvas');paintBitmap(canvas,bitmap,320);cell.append(canvas,el('span','settings-note',bitmap.width+' × '+bitmap.height+' px'));}catch{}finally{bitmap?.close();}
          }
          if(!toolsActive(generation))return;grid.append(cell);
          hashes.push(C.base64(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))));
        }
        if(toolsActive(generation))message.textContent=hashes[0]===hashes[1]?'Identical file contents (SHA-256).':'Different file contents (SHA-256).';
      }catch(e){if(toolsActive(generation))message.textContent=e.message||'Comparison failed.';}
    }
    async function resolveFile(item,source){
      const value=source==='cached'&&privateMode?history.get(item.id):source==='cached'&&liveFiles.has(item.id)?liveFiles.get(item.id):await request(source,{id:item.id});
      if(!value||(!(value.data instanceof Blob)&&typeof value.data!=='string'))throw Error('File contents are unavailable.');
      const data=value.data instanceof Blob?value.data:C.bytes(value.data);
      return new File([data],value.name,{type:value.type||C.mime(value.name)});
    }
    function context(e){
      const hit=root.elementFromPoint(e.clientX,e.clientY)?.closest('.tile');
      const entry=tileData.get(hit);if(!entry||overlayKind||busy)return;
      e.preventDefault();showActions(entry.item,entry.source);
    }
    function doubleClick(e){
      const hit=root.elementFromPoint(e.clientX,e.clientY)?.closest('.tile'),entry=tileData.get(hit);
      if(!target||!prefs.quickAttach||!entry||hit.disabled||overlayKind||busy||managing)return;
      e.preventDefault();selection.clear();selection.set(keyOf(entry.item,entry.source),entry);syncSelection();void attach();
    }
    function drop(e){
      if(overlayKind||!Array.from(e.dataTransfer?.types||[]).includes('Files'))return;
      e.preventDefault();if(e.type!=='drop')return;
      const files=Array.from(e.dataTransfer.files||[]).slice(0,50);
      if(files.length)void run(async()=>{for(const file of files)await store(file,file.name);status.textContent=files.length+' file(s) added to history.';});
    }
    function showActions(item,source){
      contextName.textContent=item.name;contextBody.replaceChildren(el('p','settings-note',C.size(item.size)+' · '+(item.type||'File')));
      const actions=el('div','context-actions'),message=el('p','settings-note');
      const action=(label,fn)=>actions.append(button(label,fn,'small'));
      const selectedEntry=selection.get(keyOf(item,source));
      action('Preview',()=>showPreview(item,source,selectedEntry));
      if(editableImage(selectedEntry?selectedMeta(selectedEntry):item)){
        const edit=button('Edit image copy',()=>void showEditor(item,source,selectedEntry),'small');edit.setAttribute('data-qf-edit-image','');actions.append(edit);
      }
      if(target&&C.accept(item.name,item.type,target.accept))action('Select / deselect',()=>{closeLayer();void choose(item,source);});
      if(source==='download')action('Show in folder',async()=>{try{await request('show',{id:item.id});closeLayer();}catch(e){message.textContent=e.message;}});
      if(source==='cached'&&!privateMode){
        const manageAction=async(action,name)=>{
          try{
            await request('history-manage',{id:item.id,action,name});
            if(action==='delete'||action==='rename'){liveFiles.delete(item.id);selection.delete(keyOf(item,source));}
            closeLayer();await refresh();
          }catch(e){message.textContent=e.message;}
        };
        action(item.favorite?'Unpin favorite':'Pin favorite',()=>manageAction(item.favorite?'unpin':'pin'));
        if(item.favorite){
          const group=el('input','rename-input');group.type='text';group.value=item.group||'';group.placeholder='Collection name (blank removes)';group.maxLength=48;group.setAttribute('aria-label','Favorite collection');
          contextBody.append(group);action('Save collection',()=>manageAction('group',group.value));
        }
        const rename=el('input','rename-input');rename.type='text';rename.value=item.name;rename.maxLength=255;rename.setAttribute('aria-label','New cached filename');
        contextBody.append(rename);action('Rename cached copy',()=>manageAction('rename',rename.value));
        let confirmDelete=false;const deleteButton=button('Delete cached copy',()=>{if(!confirmDelete){confirmDelete=true;deleteButton.textContent='Confirm deletion';return;}void manageAction('delete');},'small');actions.append(deleteButton);
      }
      const candidates=(duplicateGroups.get(duplicateKey(item))||[]).filter(x=>keyOf(x.item,x.source)!==keyOf(item,source));
      if(candidates.length&&item.size<=8*1024*1024){
        const candidate=candidates[0];
        action('Compare side by side',()=>void showComparison(selectedEntry||{item,source},selection.get(keyOf(candidate.item,candidate.source))||candidate));
        let comparing=false;
        action('Compare bytes with '+(candidate.item.folderName||candidate.source),async()=>{
          if(comparing)return;comparing=true;message.textContent='Comparing two local files…';
          try{
            const hash=async entry=>{
              const file=await resolveFile(entry.item,entry.source);
              if(file.size>8*1024*1024)throw Error('Comparison limit is 8 MiB per file.');
              return C.base64(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())));
            };
            const a=await hash({item,source}),b=await hash(candidate);
            message.textContent=a===b?'Identical file contents (SHA-256).':'Files have different contents.';
          }catch(e){message.textContent=e.message;}finally{comparing=false;}
        });
      }
      contextBody.append(actions,message);modalLayer('actions',contextLayer,contextClose);
    }
    async function showPreview(item,source,entry=null){
      if(!root.host.isConnected||busy)return;
      modalLayer('preview',previewLayer,previewClose);
      const generation=++previewGeneration;
      clearRichPreview();
      const meta=entry?selectedMeta(entry):item;
      const detail=C.size(meta.size)+' · '+(meta.type||C.mime(meta.name))+(item.time?' · '+new Date(item.time).toLocaleString():'')+(entry?.prepared||entry?.rename?' · Prepared copy':'');
      previewName.textContent=meta.name;previewInfo.textContent=detail;
      previewImage.hidden=true;
      const kind=type=>/^image\/(png|jpeg|gif|webp|bmp|avif)$/.test(type)?'image':/^text\/(plain|csv|markdown)$/.test(type)?'text':/^(audio\/(mpeg|wav|ogg|mp4|flac)|video\/(mp4|webm|ogg))$/.test(type)?'media':'unsupported';
      const mode=kind(meta.type||C.mime(meta.name)),max=mode==='text'?1024*1024:8*1024*1024;
      if(mode==='unsupported'||meta.size>max){
        previewInfo.textContent+=' · Full preview unavailable for this file type or size.';return;
      }
      previewInfo.textContent+=' · Loading preview…';
      try{
        const file=entry?await resolveSelected(entry):await resolveFile(item,source);
        if(generation!==previewGeneration||overlayKind!=='preview'||!root.host.isConnected)return;
        if(file.size>max||kind(file.type)!==mode)throw Error('Preview unavailable for this file.');
        if(mode==='text'){
          const text=await file.slice(0,65536).text();
          if(generation!==previewGeneration||disposed||overlayKind!=='preview')return;
          previewText.textContent=text+(file.size>65536?'\n\n[Preview truncated at 64 KiB]':'');previewText.hidden=false;previewInfo.textContent=detail;return;
        }
        if(mode==='media'){
          mediaURL=URL.createObjectURL(file);previewMedia.src=mediaURL;previewMedia.hidden=false;
          previewInfo.textContent=detail+' · Play locally (browser codec support varies).';return;
        }
        const bitmap=await createImageBitmap(file);
        try{
          if(generation!==previewGeneration||overlayKind!=='preview'||!root.host.isConnected)return;
          const scale=Math.min(1,900/Math.max(bitmap.width,bitmap.height));
          const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
          canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
          previewImage.src=canvas.toDataURL('image/png');previewImage.hidden=false;
          previewInfo.textContent=detail+' · '+bitmap.width+' × '+bitmap.height+' px';
        }finally{bitmap.close();}
      }catch(e){if(generation===previewGeneration&&overlayKind==='preview')previewInfo.textContent=e.message||'Preview unavailable.';}
    }
    function keydown(e){
      if(!e.isTrusted)return false;
      const active=root.activeElement,stop=()=>{e.preventDefault();return true;};
      if(e.key==='Escape'&&overlayKind){closeLayer();return stop();}
      if(e.key==='Tab'&&(overlayKind||!popup)){
        const list=visibleControls(overlayKind==='settings'?settingsBox:overlayKind==='preview'?previewLayer:overlayKind==='actions'?contextLayer:overlayKind==='tools'?toolsLayer:panel);
        if(list.length&&((e.shiftKey&&active===list[0])||(!e.shiftKey&&active===list.at(-1))||!list.includes(active))){
          (e.shiftKey?list.at(-1):list[0]).focus();return stop();
        }
      }
      if(overlayKind){if(overlayKind==='tools'&&cropController?.key(e))return true;return false;}
      if((e.key==='ContextMenu'||C.shortcutMatches(e,prefs.shortcuts.actions))&&tileData.has(active)){const x=tileData.get(active);showActions(x.item,x.source);return stop();}
      if(C.shortcutMatches(e,prefs.shortcuts.search)){scrollMain.scrollTop=0;search.focus({preventScroll:true});search.select();return stop();}
      if(C.shortcutMatches(e,prefs.shortcuts.preview)){
        const entry=tileData.get(active)||selection.values().next().value;
        if(entry){void showPreview(entry.item,entry.source,selection.get(keyOf(entry.item,entry.source))||entry);return stop();}
      }
      if(C.shortcutMatches(e,prefs.shortcuts.attach)&&active===search&&target&&selection.size&&!managing&&!busy){void attach();return stop();}
      if(!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End'].includes(e.key)||e.altKey||e.ctrlKey||e.metaKey)return false;
      const virtualGrid=active?.closest?.('.grid[data-virtual=true]');
      if(virtualGrid){
        const key=virtualGrid.id.slice('qf-section-'.length),model=windowModels.get(key);
        if(model){
          const index=Number(active.dataset.qfIndex??virtualGrid.dataset.qfFocusIndex??0),columns=Number(virtualGrid.style.getPropertyValue('--qf-columns'))||1;
          const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns,Home:-index,End:model.items.length-1-index}[e.key];
          let next=index+delta;
          while(next>=0&&next<model.items.length&&target&&!C.accept(model.items[next].name,model.items[next].type,target.accept))next+=delta<0?-1:1;
          if(next>=0&&next<model.items.length&&focusVirtual(key,next))return stop();
        }
      }
      const tiles=[...panel.querySelectorAll('.tile')].filter(n=>!n.disabled&&!n.closest('[hidden]')&&n.getClientRects().length);
      if(active===search&&e.key==='ArrowDown'&&tiles.length){tiles[0].focus();return stop();}
      const index=tiles.indexOf(active);if(index<0)return false;
      let next=index;
      if(e.key==='Home')next=0;else if(e.key==='End')next=tiles.length-1;
      else if(e.key==='ArrowLeft')next=index-1;else if(e.key==='ArrowRight')next=index+1;
      else{
        const a=active.getBoundingClientRect(),cx=a.x+a.width/2,cy=a.y+a.height/2,dir=e.key==='ArrowDown'?1:-1;
        let best=Infinity;
        for(let i=0;i<tiles.length;i++){
          const b=tiles[i].getBoundingClientRect(),dy=(b.y+b.height/2-cy)*dir,dx=Math.abs(b.x+b.width/2-cx);
          if(dy<=4)continue;const score=dy+dx*.7;if(score<best){best=score;next=i;}
        }
      }
      tiles[Math.max(0,Math.min(tiles.length-1,next))]?.focus();return stop();
    }
    async function choose(item,source,event=null){
      if(busy)return;
      if(managing&&source==='cached'&&!privateMode){if(managed.has(item.id))managed.delete(item.id);else managed.set(item.id,item);paintManagement();return;}
      if(target){
        const key=keyOf(item,source);
        if(event?.shiftKey&&target.multiple&&rangeAnchor?.source===source){
          const model=[...windowModels.values()].find(m=>m.source===source&&m.items.some(x=>x.id===item.id)&&m.items.some(x=>x.id===rangeAnchor.id));
          if(model){const a=model.items.findIndex(x=>x.id===rangeAnchor.id),b=model.items.findIndex(x=>x.id===item.id);selectEntries(model.items.slice(Math.min(a,b),Math.max(a,b)+1).map(item=>({item,source})));return;}
        }
        rangeAnchor={id:item.id,source};
        if(selection.has(key))selection.delete(key);
        else{
          if(!target.multiple)selection.clear();
          if(selection.size>=50){status.textContent='Select up to 50 files per batch.';return;}
          selection.set(key,{item,source});
        }
        status.textContent='';syncSelection();return;
      }
      setBusy(true);
      try{
        if(source==='download'){await request('show',{id:item.id});status.textContent='Showing download.';return;}
        const f=await resolveFile(item,source);
        const url=URL.createObjectURL(f),a=el('a');a.href=url;a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);status.textContent=source==='folder-file'?'Folder file saved.':'Cached file saved.';
      }catch(e){status.textContent=e.message||'Could not open file.';}finally{setBusy(false);}
    }
    async function attach(){
      if(busy||!target||!selection.size)return;
      let upload=resolveTarget();
      if(!upload){status.textContent='The website upload dialog is no longer available. Cancel and reopen it.';return;}
      if(!upload.multiple&&selection.size>1){status.textContent='This upload field accepts one file only.';return;}
      setBusy(true);status.textContent='Preparing selected files…';
      try{
        const transfer=new DataTransfer();let total=0;
        // Snapshot selection; reject oversized batches before allocating file bytes.
        const selected=[...selection.values()];
        if(selected.reduce((sum,entry)=>sum+selectedMeta(entry).size,0)>64*1024*1024)throw Error('Selected files exceed 64 MB. Use Browse files for larger batches.');
        for(const entry of selected){
          const {item,source}=entry;
          if(disposed||!root.host.isConnected)throw Error('Picker was closed.');
          let f;
          try{f=await resolveSelected(entry);}catch(e){throw Error(item.name+': '+e.message);}
          if(disposed||!root.host.isConnected)throw Error('Picker was closed.');
          if(!C.accept(f.name,f.type,target.accept))throw Error(f.name+': file type is not accepted.');
          total+=f.size;
          if(total>64*1024*1024)throw Error('Selected files exceed 64 MB. Use Browse files for larger batches.');
          transfer.items.add(f);
        }
        if(!root.host.isConnected)throw Error('Picker was closed.');
        upload=resolveTarget();
        if(!upload)throw Error('The website changed its upload dialog. No files were attached.');
        if(!upload.multiple&&transfer.files.length>1)throw Error('This field now accepts only one file.');
        if([...transfer.files].some(f=>!C.accept(f.name,f.type,upload.accept)))throw Error('The upload field now rejects a selected file type.');
        // Assign once, after every selected file has been resolved successfully.
        upload.files=transfer.files;
        upload.dispatchEvent(new Event('input',{bubbles:true,composed:true}));
        upload.dispatchEvent(new Event('change',{bubbles:true,composed:true}));
        if(!privateMode)void request('remember',{items:selected.map(({item,source})=>({source,id:item.id}))}).catch(()=>{});
        onClose();
      }catch(e){status.textContent=e.message||'Could not attach selected files. Use Browse files.';}finally{setBusy(false);}
    }
    if(!popup){panel.setAttribute('aria-modal','true');if(!isolate)shell.addEventListener('click',trusted(e=>{if(e.target===shell)onClose();}));}
    if(!isolate){shell.addEventListener('contextmenu',trusted(context));shell.addEventListener('dblclick',trusted(doubleClick));for(const type of ['dragenter','dragover','drop'])shell.addEventListener(type,trusted(drop));}
    if(!isolate)shell.addEventListener('keydown',trusted(e=>{if(keydown(e))return;if(e.key==='Escape'&&!popup){e.stopPropagation();onClose();}}));
    let resizeTimer;
    const viewport=window.visualViewport;
    function resizeGlass(){
      panel.dataset.resizing='true';clearTimeout(resizeTimer);
      scheduleWindow();resizeTimer=setTimeout(()=>{delete panel.dataset.resizing;scheduleWindow();},180);
    }
    window.addEventListener('resize',resizeGlass);
    viewport?.addEventListener('resize',resizeGlass);
    document.addEventListener('fullscreenchange',resizeGlass);
    function dispose(){
      if(disposed)return;disposed=true;clearTimeout(remoteTimer);clearTimeout(resizeTimer);
      window.removeEventListener('resize',resizeGlass);viewport?.removeEventListener('resize',resizeGlass);
      document.removeEventListener('fullscreenchange',resizeGlass);
      void request('listing-close',{session:listingSession}).catch(()=>{});
      if(windowFrame)cancelAnimationFrame(windowFrame);scrollMain.removeEventListener('scroll',scheduleWindow);windowResize?.disconnect();
      previewGeneration++;clearRichPreview();clearTools();previewObserver?.disconnect();previewQueue.clear();previewCache.clear();rendered.clear();windowModels.clear();duplicateGroups.clear();selection.clear();managed.clear();
      for(const key of remote.keys())resetRemote(key);state={files:[],downloads:[],auto:false};liveFiles.clear();history?.clear();
    }
    search.focus({preventScroll:true});
    // Render existing files before automatic clipboard reads; selection remains
    // available while the background capture finishes.
    api.storage.local.get(['auto','qfAppearance',...(!privateMode?['qfRecentFolders','qfSeenVersion']:[])]).catch(()=>{
      status.textContent='Preferences unavailable; using safe defaults.';
      return {auto:false,unavailable:true};
    }).then(async settings=>{
      if(disposed||!root.host.isConnected)return;
      if(!privateMode){
        recentFolders=Array.isArray(settings.qfRecentFolders)?settings.qfRecentFolders.filter(x=>typeof x==='string').slice(0,6):[];
        if(settings.qfSeenVersion&&C.newerVersion(version,settings.qfSeenVersion)){
          whatsNew.textContent='Updated to v'+version+' from v'+settings.qfSeenVersion+'. Visual crop box, drag handles, zoom, aspect ratio presets and live rotation.';
          const notice=button('What’s new',()=>{paintStorage();modalLayer('settings',settingsBox,settingsClose);settingsButton.setAttribute('aria-expanded','true');whatsNew.scrollIntoView({block:'center'});notice.remove();},'small ghost');
          notice.setAttribute('aria-label','What’s new in version '+version);brandTitle.append(notice);
        }
        if(!settings.unavailable)void api.storage.local.set({qfSeenVersion:version}).catch(()=>{});
      }
      prefs=C.normalizePrefs(settings.qfAppearance);if(privateMode)prefs=C.normalizePrefs({...prefs,uploadPresets:[]});applyDefaultFolds();orderSections();auto.checked=privateMode?false:settings.auto!==false;
      state.auto=auto.checked;paintSettings();settingsButton.disabled=false;
      await refresh();
      if(!privateMode&&prefs.checkUpdates&&!disposed)void updateCheck();
      if(settings.unavailable){auto.checked=false;state.auto=false;paintSettings();}
      if(auto.checked&&!busy&&!disposed&&root.host.isConnected)void capture(true);
    }).catch(e=>{settingsButton.disabled=false;status.textContent=e.message;});
    // Window capture shields the private shadow from the website; route only real
    // user clicks to our registered controls, never page-generated events.
    return {
      activate(e){
        if(!e.isTrusted)return;
        if(cropController?.consumeClick(e)){e.preventDefault();return;}
        const hit=e.detail===0?root.activeElement:root.elementFromPoint(e.clientX,e.clientY);
        const b=hit?.closest?.('button');
        if(b&&handlers.has(b)){e.preventDefault();if(!b.disabled)handlers.get(b)(e);return;}
        if(hit===auto||hit?.closest?.('label')===label){
          // The checkbox has already received native pre-activation when directly clicked.
          e.preventDefault();const wanted=hit===auto?auto.checked:!auto.checked;
          queueMicrotask(()=>{auto.checked=wanted;updateAuto();});
          return;
        }
        if(hit===search)search.focus({preventScroll:true});
      },
      paste,keydown,dispose,context,doubleClick,drop,
      searchShortcut:e=>C.shortcutMatches(e,prefs.shortcuts.search),
      cropPointer:e=>cropController?.pointer(e),cropWheel:e=>cropController?.wheel(e),
      input(e){if(root.activeElement===search)render();else if(root.activeElement===slider)readSlider();else cropController?.input(e);}
    };
  }
  globalThis.QFPanel={mount};
})();
