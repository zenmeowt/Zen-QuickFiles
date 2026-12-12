"""Generate browser-specific, dependency-free extension bundles."""
import base64
import json
import hashlib
import tomllib
from icons import generate_icons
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
    "version": tomllib.loads((ROOT / "Cargo.toml").read_text())["package"]["version"],
    "description": "Clipboard-first recent file picker. Local only.",
    "permissions": ["downloads", "clipboardRead", "storage"],
    "optional_host_permissions": ["file:///*", "https://api.github.com/*"],
    "icons": {str(n): f"icons/icon-{n}.png" for n in (16, 32, 48, 128)},
    "action": {"default_popup": "popup.html", "default_title": "Zen QuickFiles",
               "default_icon": {str(n): f"icons/icon-{n}.png" for n in (16, 32, 48, 128)}},
    "content_scripts": [{
        "matches": ["http://*/*", "https://*/*"],
        "js": ["core.js", "clipboard-reader.js", "panel.js", "content.js"],
        "run_at": "document_start", "all_frames": True
    }, {
        "matches": ["http://*/*", "https://*/*"],
        "js": ["page-hook.js"], "run_at": "document_start",
        "world": "MAIN", "all_frames": True
    }],
    "content_security_policy": {"extension_pages": "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'"},
    "incognito": "spanning"
}
DIST.mkdir(exist_ok=True)
for browser in ("chromium", "firefox"):
    output = DIST / browser
    if output.exists():
        shutil.rmtree(output)
    shutil.copytree(ROOT / "extension", output)
    shutil.copyfile(ROOT / "LICENSE", output / "LICENSE")
    shutil.copyfile(WASM, output / "core.wasm")
    generate_icons(output / "icons")
    panel = output / "panel.js"
    source = panel.read_text(encoding="utf-8")
    marker = "__QF_BRAND_PNG__"
    assert source.count(marker) == 1, "Expected one header logo marker"
    logo_data = base64.b64encode((output / "icons/icon-128.png").read_bytes()).decode("ascii")
    panel.write_text(source.replace(marker, "data:image/png;base64," + logo_data), encoding="utf-8")
    manifest = dict(base)
    if browser == "chromium":
        manifest["incognito"] = "split"
        manifest["background"] = {"service_worker": "background.js"}
        manifest["permissions"] = base["permissions"] + ["offscreen"]
        manifest["minimum_chrome_version"] = "120"
    else:
        manifest["background"] = {"scripts": ["core.js", "clipboard-reader.js", "folder.js", "background.js"]}
        manifest["browser_specific_settings"] = {
            "gecko": {"id": "zen-quickfiles@zenmeowt", "strict_min_version": "128.0",
                      "data_collection_permissions": {"required": ["none"]}}
        }
    (output / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    archive = DIST / ("zen-quickfiles-" + browser + ".zip")
    with ZipFile(archive, "w", ZIP_DEFLATED) as z:
        for p in sorted(output.rglob("*")):
            if p.is_file():
                z.write(p, p.relative_to(output).as_posix())
    with ZipFile(archive) as z:
        assert z.testzip() is None
        assert "manifest.json" in z.namelist() and "core.wasm" in z.namelist()
        assert z.read("LICENSE") == (ROOT / "LICENSE").read_bytes()
        packaged = json.loads(z.read("manifest.json"))
        assert packaged["version"] == base["version"]
        assert packaged["incognito"] == ("split" if browser == "chromium" else "spanning")
        assert packaged["manifest_version"] == 3
        assert z.read("core.wasm")[:4] == b"\0asm"
        references = [packaged["action"]["default_popup"], *packaged["icons"].values(),
                      *packaged["action"]["default_icon"].values()]
        references += [script for group in packaged["content_scripts"] for script in group["js"]]
        background = packaged["background"]
        references += [background["service_worker"]] if "service_worker" in background else background["scripts"]
        assert set(references) <= set(z.namelist()), "Manifest references missing files"
        assert set(packaged["permissions"]) == ({"downloads", "clipboardRead", "storage", "offscreen"} if browser == "chromium" else {"downloads", "clipboardRead", "storage"}), "Unexpected permission change"
        assert packaged["optional_host_permissions"] == ["file:///*", "https://api.github.com/*"]
        assert not any(p.startswith("/") or ".." in Path(p).parts for p in z.namelist()), "Unsafe archive path"
        assert len(z.namelist()) == len(set(z.namelist()))
        assert ("data:image/png;base64," + base64.b64encode(z.read("icons/icon-128.png")).decode("ascii")).encode("ascii") in z.read("panel.js"), "Header logo must match the packaged PNG"
        for n in (16, 32, 48, 128):
            assert z.read(f"icons/icon-{n}.png")[:8] == b"\x89PNG\r\n\x1a\n"
    print(archive.name, archive.stat().st_size, "bytes")

# Ship integrity hashes of the exact tested archives, without changing their names.
archives = [DIST / f"zen-quickfiles-{browser}.zip" for browser in ("chromium", "firefox")]
(DIST / "SHA256SUMS.txt").write_text("".join(f"{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}\n" for p in archives), encoding="ascii")
