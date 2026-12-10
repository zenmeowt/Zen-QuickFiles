# Zen QuickFiles

A standalone, local-first browser extension inspired by Opera Easy Files. Clipboard history is always shown before recent downloads. No native companion, server, analytics, or external runtime.

## Install
Open the repository's **Actions** tab, select a successful **Build extensions** run, and download the Chromium or Firefox artifact. Extract the artifact and, if it contains another ZIP, extract that ZIP too.

- Chrome, Brave, Edge, Opera, Opera GX, Vivaldi and other compatible Chromium browsers: open the browser's extensions page (e.g. chrome://extensions or opera://extensions), enable Developer mode and choose **Load unpacked**, selecting the extracted Chromium folder.
- Firefox: open about:debugging#/runtime/this-firefox, select **Load Temporary Add-on**, and select the extracted Firefox manifest.json. Temporary installs are removed on browser restart. Persistent Firefox installs require Mozilla signing.
- Safari is not supported by this build.

## Use
Click a website upload field or a custom Browse files button to open the picker. The extension handles direct input clicks, programmatic input.click() from user actions, and supported showPicker() calls. Reload any already-open pages after upgrading. Clipboard appears first; recent completed downloads appear below. Clipboard is read automatically each time the picker or toolbar popup opens (disable Auto-read clipboard in the panel if desired). Use Read clipboard to refresh or Ctrl+V to paste a file. Browser APIs may not expose filesystem copy operations. Text is never stored. Clipboard capture is not continuous and cannot recover copies made before installation.
Select one or more compatible cached files or downloads, then press OK. Single-file website inputs permit only one selection. The picker attaches the entire successful batch in one change event. It isolates trusted picker interactions at window capture to avoid website outside-click handlers, retains selections until OK/Cancel, and safely recovers a unique replacement of the original upload field. It does not attach to unrelated forms if the original upload dialog is removed. Some sites with unusual focus or event handling may still need the native picker. Chromium may require **Allow access to file URLs** on the extension details page and the **Enable download file access** button in the extension's toolbar popup. Downloads metadata is available without local-file permission. Direct reads of local downloads are browser-dependent, particularly in Firefox; if denied, use **Browse files** to attach the original through the native picker. **Add to clipboard history** lets you explicitly cache local files for reuse on browsers that cannot read download paths. It does not change the OS clipboard. Only regular upload inputs are supported; detached or closed-shadow inputs, restricted pages, cross-origin frame restrictions and some sites may require the native picker. Opera's own Easy Files may also appear when using Browse files; disable Opera's native feature if you prefer only this extension.
The toolbar popup lets you capture and manage cached items, save a cached file or show a download in its folder. It is not tied to a website upload field.

### Customize the picker
Click the Settings gear in the picker or toolbar popup. Choose Grid or List view, adjust the grid tile size between 80 and 200 CSS pixels, select Dark, Light, or System theme, and sort each section by newest, oldest, filename, largest or smallest. Toggle image thumbnails, file-size labels, incompatible files, and automatic clipboard capture. Display changes apply live and are saved locally, shared between the picker and toolbar popup on opening. Grid tile size is disabled in List view; clipboard always precedes downloads. Reset display restores appearance defaults without clearing history or changing the separate clipboard setting.

## Privacy and limits
All history stays in the extension's local IndexedDB. Clipboard and imported files are capped at 16 MiB each, 12 entries and 64 MiB combined; old entries are evicted. Direct download attachment is capped at 32 MiB per file and 64 MiB per batch; larger files work via Browse. File paths are not sent to website scripts. Only a user-selected file is assigned to an upload input. Clipboard reads occur only when opening the picker or popup (default on, configurable), clicking Read clipboard, or pasting explicitly. No continuous background polling. Clear history deletes the extension's copies, not the source files. No background clipboard polling. Download access is optional and limited in implementation to browser download history; file URL permission itself is broad, so only grant it if desired.

## Build
Requires Rust stable, the wasm32-unknown-unknown target, Node 22+ and Python 3.11+. No npm dependencies.
```sh
rustup target add wasm32-unknown-unknown
cargo test
node --test tests/core.test.cjs
cargo build --release --target wasm32-unknown-unknown
python3 build.py
```
Output: dist/chromium/, dist/firefox/ and corresponding ZIP files. Rust/WASM classifies file signatures (not full file validation), while JavaScript handles DOM and browser APIs. Rust is not required on the end user's machine. GitHub Actions builds both packages on each push. CI checks logic, packaging and representative Chromium upload interactions. Brave/Roblox and Firefox still need manual smoke testing. PNG icons are generated reproducibly during packaging.

## UI design
The picker uses local inline SVG icons (no icon fonts or remote assets), a 4 px spacing scale, theme tokens, responsive grid and container queries. Reference: [Google Chrome Modern Web Guidance — icons](https://github.com/GoogleChrome/modern-web-guidance/blob/main/skills/modern-web-guidance/guides/ui-atoms/icons.md) and [responsive design](https://github.com/GoogleChrome/modern-web-guidance/blob/main/skills/modern-web-guidance/guides/css/responsive-design.md). Browser regression checks cover icon dimensions, alignment, responsive overflow and existing upload behavior.

The header displays the same original PNG logo as the browser toolbar and extension manifest, with a matching vector fallback for websites that block embedded images. The build verifies the embedded PNG matches the packaged icon byte for byte.

## Connect a local Downloads folder
Choose Connect folder, then either use the browser's read-only folder picker or enter the actual local directory path in the extension settings. Chromium can block the default Downloads folder through the folder-picker API; Brave may disable that API. The optional local-path mode uses the browser's existing file URL permission, which is broader than the selected folder. It lists the top-level files of the explicitly configured path by parsing Chromium's directory index as data, never executing its scripts. Enable Allow access to file URLs in the extension details if required. Firefox lacks this backend and uses normal Browse when live access is unavailable. No folder upload, bulk import, or persistent copies. Existing obsolete imported snapshots are deleted from extension storage on upgrade; original files are never touched. Folder scans return metadata only, up to 250 recent files, with bounded traversal for live handles. Visible image tiles may request local thumbnails (two concurrent, up to 8 MiB per source image). Actual attachment reads selected files only, with existing 32 MiB per-file and 64 MiB batch limits. Large files can still be listed and selected through the native picker. No background polling. Browser download history and clipboard remain independent. Real OS-folder permissions remain browser-dependent.
