# Zen QuickFiles support

## Installation and upgrade
Download the regular release ZIP for your browser and extract it. Chromium: replace the files in your existing unpacked extension folder, reload the extension on the extensions page, and reload open website tabs. Do not uninstall if you want to retain local history. Firefox: temporary installation through about:debugging requires selecting manifest.json; persistent installation requires Mozilla signing. Safari is not supported.

To verify an archive, compare its SHA-256 hash with SHA256SUMS.txt from the same release. On Windows PowerShell, run `Get-FileHash .\zen-quickfiles-chromium.zip -Algorithm SHA256`. On Linux run `sha256sum -c SHA256SUMS.txt` with both archives present.

## Troubleshooting
- Picker does not open: reload the website after extension updates. Some protected pages, custom upload controls and closed shadow inputs require the native picker.
- Local file unavailable: check the optional file URL permission in the extension details and toolbar Settings. Reconnect the folder if needed, or use Browse files.
- Downloads missing: click Refresh in the Recent downloads section. Browser history or private mode may hide some records.
- Large directory: ten files initially, Show more reveals further results; search includes the available directory index. Path listings retain an 8 MiB response limit and handle traversal is depth-limited.
- Visual artifacts: disable Glass effects in Settings, especially on a GPU with unstable compositor rendering.
- History unavailable: reopen the picker; do not uninstall or delete browser storage to troubleshoot unless you intend to lose your cached files. Browse files remains available.

## Compatibility checks
Automated validation covers representative Chromium upload flows, storage migration, metadata pagination, file management, keyboard navigation, previews, viewport geometry and package integrity. Before distributing to a new environment, manually check normal and private windows, local file access, native fallback, site-specific upload controls, operating system folder permissions and window maximization/restoration. Firefox runtime behavior and signing are not covered by the Chromium regression suite.

When reporting an issue, include extension version, browser version, OS, operation and error text. Do not include private files, clipboard contents or local paths unless you intentionally choose to share them.

## Automatic updates
See the README for the optional Windows Python updater and one-time scheduled task setup. It only updates a selected unpacked Chromium folder while browsers are closed. The release checksum detects corruption; it is not an independent code signature. Store installation and Firefox signing are separate distribution steps.

## Customization
If a custom theme is difficult to read, disable it in Settings or use Reset display. Reset display retains shortcut choices and upload presets; use the separate shortcut and preset controls to change those. Saved upload presets contain search terms, not file contents, and applying one clears the current selection. Private windows do not load stored presets.

## Large libraries
When more than 80 files are revealed, the picker mounts only nearby rows. The page counter counts revealed files rather than DOM nodes. Search still covers all available metadata. A snapshot can expire or be evicted under memory pressure; reopen or refresh to rebuild it. No permanent file index is stored.

## Advanced file tools
The editor produces temporary copies, not in-place edits. It supports static raster image output, not animated conversion, PDF editing or arbitrary file conversion. For compression, lower the target size and use JPEG/WebP or reduce dimensions; PNG quality is lossless and does not respond to the quality field. File comparison is limited to 8 MiB per file. Bulk selection covers revealed compatible files and preserves existing upload limits. Some browser codecs may be unavailable. Original files remain unchanged.

## Visual cropping
Drag inside the crop frame to move it, or drag a handle to resize. Choose a fixed ratio for proportional corner resizing. Zoom changes the selected area, not the output pixel dimensions. Rotate buttons display the rotated image and crop; rotation returns to free aspect ratio to preserve the selected region. Reset crop restores the full original. Precise crop coordinates remain available under the optional control and are measured in source pixels. Keyboard arrows move the focused crop, Shift+arrows resize, and +/− zoom.
