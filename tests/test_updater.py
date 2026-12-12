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
        # Patch both ZIP headers so Windows' writer cannot normalize the fixture.
        raw_backslash = self.package(extra="a/b").replace(b"a/b", b"a\\b")
        for data in (self.package(extra="../bad"),raw_backslash,
                     self.package(permissions=["storage","tabs"]),self.package(version="1.3.0")):
            with tempfile.TemporaryDirectory() as tmp, self.assertRaises(ValueError):
                updater.extract_checked(data,Path(tmp),{"permissions":["storage"]},"1.2.0")

    def test_diagnostics(self):
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp)
            updater.record_status(home, "deferred", "Browser running")
            updater.record_status(home, "current", "1.2.0")
            result = json.loads((home / "status.json").read_text())
            self.assertEqual(result["state"], "current")
            self.assertEqual(result["message"], "1.2.0")
            self.assertFalse((home / "status.tmp").exists())

    def test_rollback_and_deferred_update(self):
        from unittest.mock import patch
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp).resolve() / "QuickFiles"
            backup = Path(tmp).resolve() / "QuickFiles.backup-1.1.0-123"
            folder.mkdir()
            backup.mkdir()
            updater.extract_checked(self.package("1.2.0"), folder, {"permissions":["storage"]}, "1.2.0")
            updater.extract_checked(self.package("1.1.0"), backup, {"permissions":["storage"]}, "1.1.0")
            with patch.object(updater, "browsers_running", return_value=True):
                self.assertEqual(updater.update(folder)[0], "deferred")
                with self.assertRaises(ValueError):
                    updater.restore_backup(folder, backup)
            with patch.object(updater, "browsers_running", return_value=False):
                self.assertEqual(updater.restore_backup(folder, backup), "1.1.0")
            self.assertEqual(updater.manifest(folder)["version"], "1.1.0")
            self.assertEqual(len(list(Path(tmp).glob("QuickFiles.backup-1.2.0-*"))), 1)
