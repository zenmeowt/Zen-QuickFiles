import hashlib
import importlib.util
import io
import json
from pathlib import Path
import tempfile
import unittest
from zipfile import ZipFile

spec = importlib.util.spec_from_file_location("updater", Path(__file__).resolve().parents[1] / "tools/update_quickfiles.py")
updater = importlib.util.module_from_spec(spec)
spec.loader.exec_module(updater)

class UpdaterTests(unittest.TestCase):
    def package(self, version="1.2.0", extra=None, permissions=None):
        manifest = {"name":"Zen QuickFiles","manifest_version":3,"version":version,
                    "background":{"service_worker":"background.js"},"action":{"default_popup":"popup.html"},
                    "permissions":permissions or ["storage"]}
        buffer = io.BytesIO()
        with ZipFile(buffer,"w") as z:
            for name, data in {"manifest.json":json.dumps(manifest), "background.js":"",
                               "popup.html":"", "core.wasm":b"\0asm"}.items():
                z.writestr(name,data)
            if extra:
                z.writestr(extra,b"bad")
        return buffer.getvalue()

    def test_checksum(self):
        data = self.package()
        sums = (hashlib.sha256(data).hexdigest()+"  "+updater.ASSET+"\n").encode()
        updater.verify_checksum(data,sums)
        with self.assertRaises(ValueError):
            updater.verify_checksum(data+b"changed",sums)

    def test_version_order(self):
        self.assertGreater(updater.version("1.10.0"),updater.version("1.9.0"))
        with self.assertRaises(ValueError):
            updater.version("1.2.0-beta")

    def test_extract_safe_package(self):
        with tempfile.TemporaryDirectory() as tmp:
            updater.extract_checked(self.package(),Path(tmp),{"permissions":["storage"]},"1.2.0")
            self.assertEqual(updater.manifest(Path(tmp))["version"],"1.2.0")

    def test_reject_path_and_permission_changes(self):
        for data in (self.package(extra="../bad"),self.package(extra="a\\b"),
                     self.package(permissions=["storage","tabs"]),self.package(version="1.3.0")):
            with tempfile.TemporaryDirectory() as tmp, self.assertRaises(ValueError):
                updater.extract_checked(data,Path(tmp),{"permissions":["storage"]},"1.2.0")
