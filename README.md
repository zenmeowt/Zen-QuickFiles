<div align="center">

<img src="docs/logo.svg" width="100" alt="Zen QuickFiles logo">

# Zen QuickFiles

**Your files, one click away.**

A fast, local-first file picker for your browser. Find clipboard images, favorite files, recent downloads and connected folders without digging through your file explorer.

[![Latest release](https://img.shields.io/github/v/release/zenmeowt/Zen-QuickFiles?style=for-the-badge&color=8059df)](https://github.com/zenmeowt/Zen-QuickFiles/releases/latest)
[![Build](https://img.shields.io/github/actions/workflow/status/zenmeowt/Zen-QuickFiles/build.yml?branch=main&style=for-the-badge)](https://github.com/zenmeowt/Zen-QuickFiles/actions)
[![Downloads](https://img.shields.io/github/downloads/zenmeowt/Zen-QuickFiles/total?style=for-the-badge&color=5279d7)](https://github.com/zenmeowt/Zen-QuickFiles/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-2ea44f?style=for-the-badge)](LICENSE)

[**Download latest release**](https://github.com/zenmeowt/Zen-QuickFiles/releases/latest) · [Quick start](#-quick-start) · [Automatic updates](#-automatic-updates) · [Support](SUPPORT.md)

</div>

---

## ✨ Meet your new file picker

<p align="center">
<img src="https://github.com/zenmeowt/Zen-QuickFiles/releases/latest/download/picker-dark.png" width="48%" alt="QuickFiles dark glass picker">
<img src="https://github.com/zenmeowt/Zen-QuickFiles/releases/latest/download/settings-light.png" width="48%" alt="QuickFiles light settings">
</p>

<p align="center">
<img src="https://github.com/zenmeowt/Zen-QuickFiles/releases/latest/download/crop-editor.png" width="70%" alt="Interactive visual crop editor">
</p>

> Screenshots are captured from the Chromium browser regression suite. The glass effect varies with the page behind it.

| | Feature | What it does |
|:--:|---|---|
| 📋 | Clipboard | Capture images and files, paste, or import files for reuse. |
| ⭐ | Favorites | Pin important cached files so normal history eviction keeps them. |
| 📁 | Folders | Connect up to six folders; browse subfolders with breadcrumbs and discover conventional Downloads locations when authorized. |
| ⬇️ | Downloads | Browse recent completed downloads; refresh without closing the picker. |
| 🔍 | Smart search | Exact-first typo-tolerant search, metadata filters, and opt-in all-folder search. |
| ⚡ | Progressive loading | Start with 10–50 files per page; large expanded sections virtualize rows near the viewport. |
| 🎨 | Glass interface | Dark, Light and System themes, custom colors, blur, opacity, corner radius, grid/list layouts and density controls. |
| 🖱️ | File actions | Right-click a file to preview, select, pin, rename a cached copy or remove it; locate downloads. |
| 🔒 | Privacy | Local file storage, temporary private history and optional permissions. |
| ⚙️ | Workflow | Optional double-click attach, drag-and-drop, customizable shortcuts and section layout, preference backup and website exclusions. |
| 🎛️ | Upload presets | Save and restore search filters, sort order, view, page size and folder scope without attaching files. |
| 🗂️ | Collections | Automatic categories, named favorite groups and bulk management. |
| 🔎 | Rich previews | Images, bounded plain text and supported audio/video; file metadata for other formats. |
| 🛠️ | File preparation | Edit, convert, compress and batch-rename upload copies; compare files and select compatible files in bulk. |

## 🚀 Quick start

### Chromium (Chrome, Edge, Brave, Opera, Opera GX, Vivaldi)

1. [Download the Chromium ZIP](https://github.com/zenmeowt/Zen-QuickFiles/releases/latest/download/zen-quickfiles-chromium.zip).
2. Extract it into a permanent folder of your choice.
3. Open your browser's extensions page (for example, `chrome://extensions` or `edge://extensions`).
4. Enable Developer mode, choose **Load unpacked**, and select the extracted folder.
5. Refresh open website tabs. Click a website's file upload button to open QuickFiles.

### Firefox

1. [Download the Firefox ZIP](https://github.com/zenmeowt/Zen-QuickFiles/releases/latest/download/zen-quickfiles-firefox.zip) and extract it.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on** and select `manifest.json`.

Firefox builds are unsigned and temporary; persistent installation and native automatic updates require Mozilla signing. Safari is not supported.

> **Upgrading?** Keep the same unpacked directory, replace its files, reload the extension and refresh website tabs. Do not uninstall if you want to keep existing local history.

## 🔄 Automatic updates

**Windows / unpacked Chromium:** The optional [Windows updater](https://github.com/zenmeowt/Zen-QuickFiles/releases/latest/download/update_quickfiles.py) checks public GitHub releases and updates the same extension folder when supported Chromium browsers are closed. It needs Python 3.11+ and one explicit setup. No GitHub account, token, administrator privileges or browser-policy modifications are needed.

Open PowerShell in the directory containing the downloaded updater and run:

```powershell
py -3 update_quickfiles.py --folder "C:\Path\To\Your\Extracted\QuickFiles" --install
```

Replace the example path with the exact existing unpacked extension folder. The updater installs a user-level scheduled task, checks every two hours, verifies the release SHA-256 checksum, and stages a replacement with rollback protection. Browsers are never force-closed. It preserves the folder path so browser-managed extension storage remains associated with the same unpacked extension. To disable the scheduled check:

```powershell
py -3 update_quickfiles.py --uninstall
```

**Updater diagnostics and rollback:** Download the current updater script once and repeat the install command to upgrade the scheduled helper itself (the previous helper is not self-updating). Use `py -3 update_quickfiles.py --status` to inspect its last result. To restore an older backup, close supported browsers and run:

```powershell
py -3 update_quickfiles.py --folder "C:\Path\To\QuickFiles" --rollback "C:\Path\To\QuickFiles.backup-1.1.0-123"
```

Rollback disables the scheduled task to avoid immediately reinstalling the newer release; repeat `--install` to re-enable it. Backups are retained intentionally; remove old backup directories manually after verifying you no longer need them.

**In the extension:** Settings → About and updates displays the installed version. Enable the optional GitHub update access once in the toolbar popup; future picker openings can check for updates (cached for six hours, no continuous polling). The version checker does not install executable code. Browser-store versions, if published, use the browser's native update mechanism. No store listing is claimed here.

## 🧭 Using QuickFiles

- **Attach:** Select one or more compatible files, then press **Attach**. For unsupported sites, use **Browse files** to open the native picker.
- **Clipboard:** Copy a file or image, open the picker, or press `Ctrl+V`. Text is not stored. Clipboard access depends on browser support.
- **Favorites:** Right-click a cached file or use Manage history to pin or unpin it.
- **Duplicate hints:** Matching names and byte sizes among displayed files are marked as possible duplicates. Right-click to compare one matching pair on demand using SHA-256 (8 MiB per file). Cached clipboard deduplication continues to use hashes.
- **Smart collections:** Open Collections to filter screenshots, videos, audio, PDFs or archives; assign named groups to pinned copies in File actions. Choose Smart sorting to rank recently/frequently attached files within each section.
- **All folders:** Enable All folders to search all authorized connected folders, instead of scanning every folder on startup. Recently selected folders appear first in the folder switcher. Some unavailable folders may be skipped; permission and index limits still apply.
- **Bulk actions:** Open Manage, select multiple cached files, then pin, unpin or confirm deletion. Bulk moves reject overflow rather than evict unrelated files.
- **Previews:** Plain text is displayed as text, limited to 64 KiB from files up to 1 MiB. Audio/video uses browser-supported codecs and local object URLs for files up to 8 MiB; some site policies may block playback. PDFs show metadata only.
- **Folders:** Choose Manage folders to connect a read-only folder. Chromium may require **Allow access to file URLs** in extension details and **Enable download file access** in toolbar Settings. Custom locations may require manual connection.
- **Settings:** Change appearance, page size, ordering, quick attach and automatic capture. Export or import appearance and behavior preferences only (no files, paths or website exclusions).
- **Website preferences:** Disable QuickFiles from an in-page Settings dialog; re-enable all sites in toolbar Settings.

### Prepare files before uploading

1. Select an image, open **File tools**, then **Edit image** (or right-click an image and choose **Edit image copy**).
2. Drag the crop box to move it and drag its handles to resize. Choose Free, 1:1, 16:9, 9:16, 4:3 or 3:2, zoom with the slider or +/− buttons, and rotate left/right with a live orientation preview. Use **Precise crop coordinates** for source-pixel values when needed. With the canvas focused, arrow keys move, Shift+arrows resize and +/− zoom. Ctrl+wheel over the canvas also zooms the crop.
3. Set output dimensions, format, quality, and target size in KiB. Zero output width uses the rotated crop width; zero height preserves its aspect ratio.
4. Choose **Generate preview** and review the crop and generated image, resulting dimensions and size.
5. Choose **Use generated copy** to stage it for the current upload, then Attach when ready. In the toolbar picker, **Save copy to history** is an explicit separate action.

PNG preserves transparency; JPEG composites onto white. PNG, JPEG, WebP, BMP and AVIF input decoding depends on browser support. Output is static PNG, JPEG or WebP. Animation and original metadata are not preserved. Inputs and outputs are limited to 16 MiB and decoded images to 16 megapixels; output dimensions are limited to 8192 pixels per side. If the target size cannot be reached at the requested dimensions and supported quality levels, the editor asks you to reduce dimensions or change format instead of silently changing the crop.

**File tools** also offers select all/invert for revealed compatible files, a review of selected copies, batch rename using a prefix and starting number, and side-by-side comparison for two selected files (up to 8 MiB each). Shift-click adds a range within the same revealed section. Select all and invert apply only to revealed files in expanded sections, not every indexed file. Prepared copies and upload names are temporary; removing a selection or closing the picker discards them. Original files and cached filenames are never overwritten by these upload tools.

In Manage mode, select pinned history files and choose **Collection** to assign a common named collection or remove the assignment.

### Built for large libraries

- Searches reuse session-local metadata and sorted views; only requested pages cross the extension messaging boundary.
- After more than 80 files are revealed in a section, only nearby rows are mounted. Scroll and use the arrow keys to reach other revealed files; Home and End jump within the expanded section. Show more and Show less work as before.
- Folder thumbnails and download icons load when visible, with at most two preview requests in flight. No permanent metadata index or new permission is required.
- Older snapshots can expire or be evicted under memory pressure. The active library is not truncated by the snapshot budget; the browser's Downloads API and local directory indexes still supply full metadata lists. Existing file-size, folder-depth and directory-index limits remain.

### Make QuickFiles yours

- **Custom theme:** In Settings, enter background and accent colors as `#RRGGBB`, choose blur (0–30 px), opacity (94–100%) and corner radius (0–24 px), then Apply custom theme. Text colors adapt to the chosen background. Disable custom theme to return to the standard appearance.
- **Keyboard shortcuts:** Choose one of the supported combinations for search, preview, file actions and attach, or disable a shortcut. Only the open picker responds. Escape, Tab and paste behavior remain available.
- **Section layout:** Move any section up or down and choose whether it starts collapsed. Individual section toggles in the picker remain temporary. Reset section layout restores the original order.
- **Upload presets:** Set the desired search, type/collection filter, sort, view, page size, compatible-file filter and folder scope. Open Settings, name the preset, and save it. Choose its button in the picker to restore that workflow. Applying a preset clears selection and does not attach anything. Up to twelve presets can be stored.
- **Preference backups:** Exports include your customizations and saved search terms, so share them only if you intend to disclose those terms. Private pickers do not load saved upload presets or persist changes.

### Search examples

| Query | Finds |
|---|---|
| `logo` | Names containing logo |
| `ext:png` | PNG files |
| `type:image` | Image files |
| `folder:Downloads` | Matching folder names or paths |
| `size:>5mb` | Files larger than 5 MiB |
| `ext:png size:<2mb` | PNG images under 2 MiB |
| `after:2026-12-01` | Files dated December 1 onward |

### Default keyboard shortcuts (customizable in Settings)

| Shortcut | Action |
|---|---|
| `Ctrl+F` | Focus search |
| `↓` / arrow keys | Navigate tiles |
| `Space` | Select a focused file |
| `Enter` (in search) | Attach selected files |
| `Alt+P` | Preview |
| `Shift+F10` | File actions |
| `Esc` | Close the current modal, then picker |

## 🛡️ Privacy & limits

QuickFiles has no analytics server and does not upload your file history. Actual attachments are delivered only to the website upload input you choose. Optional GitHub requests check public release metadata; no filename, clipboard or website data is included. Files remain local except when you deliberately attach or save them. Private clipboard history is temporary, auto-read is off by default in private pickers, and persistent history is not displayed there. Existing authorized local folders are shared with the OS; private mode cannot isolate those OS folders. Private update checks and persistent preference changes are disabled.

| Resource | Limit |
|---|---|
| History / favorites | 12 files and 64 MiB each |
| Cached file | 16 MiB |
| Direct download / batch | 32 MiB per file / 64 MiB combined |
| Folder listing | No fixed file-count limit; live depth and local index byte limits apply |
| Recently used | 30 references |
| Connected folders | 6 |

Some restricted pages, closed shadow inputs, custom upload controls and browser file permissions require native Browse. Chromium regression tests are automated; Firefox runtime, private-window behavior and GPU-specific rendering need manual validation.

## 🧰 Build from source

Requires Rust stable, the `wasm32-unknown-unknown` target, Python 3.11+, and Node.js 22 for tests.

```bash
rustup target add wasm32-unknown-unknown
cargo test
cargo build --release --target wasm32-unknown-unknown
python3 build.py
node --test tests/core.test.cjs
python3 -m unittest discover -s tests -p 'test_*.py'
```

The `dist/` directory contains both browser ZIPs and SHA256SUMS.txt. The [GitHub Actions workflow](https://github.com/zenmeowt/Zen-QuickFiles/actions) runs Chromium regressions before publishing a regular release.

## 📚 More information

[Changelog](CHANGELOG.md) · [Troubleshooting & support](SUPPORT.md) · [Release archive](https://github.com/zenmeowt/Zen-QuickFiles/releases) · [Report an issue](https://github.com/zenmeowt/Zen-QuickFiles/issues)

## 📄 License

Zen QuickFiles is released under the [MIT License](LICENSE).

Copyright © 2026 Zen (zenmeowt). Contributions and reuse are welcome under the license terms.

<div align="center">

**Zen QuickFiles** — less searching, more doing.

</div>
