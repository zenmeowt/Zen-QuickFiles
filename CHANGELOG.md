# Zen QuickFiles changelog

## 1.5.1 — Interactive Image Crop Editor
- Replaced the default coordinate-first crop interface with a large visual canvas, movable crop box, resize handles, rule-of-thirds guide and dimmed outside area.
- Free crop and 1:1, 16:9, 9:16, 4:3 and 3:2 aspect-ratio presets; locked ratios resize from corner handles.
- Zoom controls adjust the crop around its center; rotation buttons preview the actual orientation.
- Keyboard move/resize/zoom, optional precise source-pixel coordinates, and reset crop.
- Output format, compression, resizing, local processing and explicit attachment confirmation remain unchanged.

## 1.5.0 — Advanced File Tools
- Local non-destructive image preparation: pixel crop, quarter-turn rotation, resize, PNG/JPEG/WebP conversion, quality and output size controls.
- Review original and generated image previews, dimensions and encoded file size before choosing a temporary upload copy; toolbar picker can explicitly save a copy to history.
- Batch rename selected upload copies with an indexed filename prefix, preserving extensions.
- Compare two selected files with side-by-side image previews when supported and exact SHA-256 content verification.
- Select all revealed compatible files, invert revealed selection and Shift-click ranges; existing 50-file/64 MiB upload limits still apply.
- Batch assign pinned files to named collections, or remove collection assignments.
- Original source files remain unchanged. No additional permissions, dependencies or storage migration. Existing MIT licensing and GitHub distribution are retained.

## 1.4.0 — Performance & Optimization II
- Session-scoped metadata indexes and reusable sorted views; bounded exact/fuzzy query cache, with typed filters preserved.
- Virtualized rows once an expanded file section exceeds 80 entries. Existing page sizes, Show more/less, selected files, keyboard navigation and search remain available.
- Viewport-driven download icons and folder thumbnails, two concurrent preview requests and bounded LRU caches.
- Bounded parallel metadata reads for live folder scans; processed directory handles released during traversal.
- Snapshot memory-pressure eviction (100,000 rows across retained snapshots, never truncating the active library); immediate picker cleanup on close.
- MIT license included in both extension packages. No new permissions or storage migration.

## 1.3.0 — Advanced Customization
- Custom background and accent colors, glass blur and opacity, corner radius, and adaptive foreground colors.
- Configurable search, preview, file-action and attach shortcuts inside the open picker.
- Full section ordering and remembered default collapsed sections.
- Save up to twelve named upload presets with search, filters, sort, view, page size and folder scope; apply without attaching files.
- Existing appearance defaults, storage, update channel, and browser permissions remain unchanged.

## 1.2.0 — Intelligent File Management
- Exact-first typo-tolerant filename search and optional Smart ranking from recent attachment frequency and recency.
- Opt-in all-folder search, metadata-based smart collections, and named groups for cached favorites.
- Atomic bulk pin, unpin and deletion; bounded on-demand SHA-256 duplicate comparison.
- Text and browser-supported audio/video previews, modification time and image dimensions.
- Update-check timestamp, installed-version notes, recently browsed folder shortcuts, Windows updater diagnostics and explicit rollback.
- Windows CI tests for updater logic. No continuous clipboard polling, embedded PDF renderer or new permissions.

## 1.1.0 — Smart Workflow
- Manifest-derived version labels, optional public GitHub update checks and a Windows unpacked updater.
- Grouped Settings, four accents, adjustable page sizes, section priority, preference backup and storage summaries.
- Contextual file actions, cached-copy renaming, optional double-click attach, drag-and-drop, per-origin website exclusions, subfolder breadcrumbs and potential duplicate hints.
- Refreshed README and actual browser screenshots in releases.

## 1.0.0 — Stable milestone
- Preserve the v0.9.3 UI, local-first storage and file-management workflows.
- Add explicit download refresh, unique listing snapshot identities, and storage failure isolation.
- Reject known missing or size-changed downloads; stop further file preparation on picker close.
- Clear stale preview work on folder refresh and discard pending previews on close.
- Validate packaged manifest references, permissions, WASM, version, ZIP integrity and SHA-256 checksums.
- Publish regular GitHub releases only after automated build and Chromium regression checks.

## 0.9.3
Remove fixed folder and download count limits, paginate metadata in the background, scroll the toolbar with files, suspend backdrop blur during viewport changes, and preserve keyboard focus and duplicate clipboard tiles.

## 0.9.2
Ten visible files per section with Show more and Show less.

## 0.9.1
Content-first glass interface, compact attachment footer, contextual history actions.

## 0.9.0
Glass theme, separate Settings modal, keyboard navigation, image preview, filters, collapsible sections and density controls.

## 0.8.0
Favorites, multiple folders, recent references, advanced search, individual deletion and automatic authorized Downloads-folder detection.

## 0.7.0
Binary history storage, atomic migration, faster listing and incremental rendering.

## 0.6.5
Fixed intrinsic toolbar popup dimensions.
