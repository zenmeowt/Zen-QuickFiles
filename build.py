"""Generate browser-specific, dependency-free extension bundles."""
import json
import shutil
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"
WASM = ROOT / "target/wasm32-unknown-unknown/release/quickfiles_core.wasm"
assert WASM.read_bytes()[:4] == b"\0asm", "Compile Rust WASM first"
base = {
    "manifest_version": 3,
    "name": "Zen QuickFiles",
    "version": "0.1.0",
    "description": "Clipboard-first recent file picker. Local only.",
    "permissions": ["downloads", "clipboardRead", "storage"],
    "optional_host_permissions": ["file:///*"],
    "action": {"default_popup": "popup.html", "default_title": "Zen QuickFiles"},
    "content_scripts": [{
        "matches": ["http://*/*", "https://*/*"],
        "js": ["core.js", "panel.js", "content.js"],
        "run_at": "document_start"
    }],
    "content_security_policy": {"extension_pages": "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'"},
    "incognito": "not_allowed"
}
DIST.mkdir(exist_ok=True)
for browser in ("chromium", "firefox"):
    output = DIST / browser
    if output.exists():
        shutil.rmtree(output)
    shutil.copytree(ROOT / "extension", output)
    shutil.copyfile(WASM, output / "core.wasm")
    manifest = dict(base)
    if browser == "chromium":
        manifest["background"] = {"service_worker": "background.js"}
        manifest["minimum_chrome_version"] = "120"
    else:
        manifest["background"] = {"scripts": ["core.js", "background.js"]}
        manifest["browser_specific_settings"] = {
            "gecko": {"id": "zen-quickfiles@zenmeowt", "strict_min_version": "128.0",
                      "data_collection_permissions": {"required": ["none"]}}
        }
        # Firefox uses a different incognito manifest value set; omit unsupported value.
        manifest.pop("incognito", None)
    (output / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    archive = DIST / ("zen-quickfiles-" + browser + ".zip")
    with ZipFile(archive, "w", ZIP_DEFLATED) as z:
        for p in sorted(output.rglob("*")):
            if p.is_file():
                z.write(p, p.relative_to(output).as_posix())
    with ZipFile(archive) as z:
        assert z.testzip() is None
        assert "manifest.json" in z.namelist() and "core.wasm" in z.namelist()
        assert len(z.namelist()) == len(set(z.namelist()))
    print(archive.name, archive.stat().st_size, "bytes")
