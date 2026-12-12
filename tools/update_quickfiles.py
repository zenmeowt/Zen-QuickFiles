"""Opt-in updater for unpacked Zen QuickFiles on Windows.

Run with --folder PATH --install once; the scheduled task then runs --folder PATH.
No admin, browser policy edits, browser termination, or credentials are required.
"""
import argparse
import csv
import hashlib
import io
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import stat
import subprocess
import sys
import tempfile
import time
import urllib.request
from zipfile import ZipFile

REPO = "https://github.com/zenmeowt/Zen-QuickFiles"
API = "https://api.github.com/repos/zenmeowt/Zen-QuickFiles/releases/latest"
ASSET = "zen-quickfiles-chromium.zip"
TASK = "Zen QuickFiles Updater"
MAX_ZIP = 10 * 1024 * 1024
MAX_EXPANDED = 20 * 1024 * 1024
BROWSERS = {"chrome.exe", "msedge.exe", "brave.exe", "opera.exe", "opera_gx.exe",
            "vivaldi.exe", "chromium.exe"}

def version(value):
    if not isinstance(value, str) or not re.fullmatch(r"\d{1,5}\.\d{1,5}\.\d{1,5}", value):
        raise ValueError("Unsupported release version")
    return tuple(map(int, value.split(".")))

def manifest(folder):
    data = json.loads((folder / "manifest.json").read_text(encoding="utf-8"))
    if data.get("name") != "Zen QuickFiles" or data.get("manifest_version") != 3:
        raise ValueError("Select the existing Zen QuickFiles extension folder")
    if not data.get("background", {}).get("service_worker"):
        raise ValueError("Only unpacked Chromium is supported")
    version(data["version"])
    return data

def selected_folder(value):
    raw = Path(value).expanduser().absolute()
    resolved = raw.resolve(strict=True)
    if raw != resolved or not resolved.is_dir() or resolved == resolved.parent:
        raise ValueError("Select a real extension directory, not a link or drive root")
    if any(getattr(p.lstat(), "st_file_attributes", 0) & 0x400 for p in [resolved, *resolved.parents]):
        raise ValueError("Reparse-point directories are not supported")
    manifest(resolved)
    return resolved

def download(url, cap):
    req = urllib.request.Request(url, headers={"User-Agent": "ZenQuickFilesUpdater/1", "Accept": "*/*"})
    with urllib.request.urlopen(req, timeout=25) as response:
        from urllib.parse import urlsplit
        dest = urlsplit(response.geturl())
        if dest.scheme != "https" or dest.hostname not in {
            "api.github.com", "github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com"
        }:
            raise ValueError("Unexpected release download location")
        data = response.read(cap + 1)
    if len(data) > cap:
        raise ValueError("Release response exceeds size limit")
    return data

def verify_checksum(data, checksum_text):
    expected = []
    for line in checksum_text.decode("ascii").splitlines():
        parts = line.split()
        if len(parts) == 2 and parts[1].lstrip("*") == ASSET and re.fullmatch(r"[0-9a-fA-F]{64}", parts[0]):
            expected.append(parts[0].lower())
    if len(expected) != 1 or hashlib.sha256(data).hexdigest() != expected[0]:
        raise ValueError("Release checksum mismatch")

def extract_checked(data, destination, current, expected_version):
    with ZipFile(io.BytesIO(data)) as archive:
        infos = archive.infolist()
        if len(infos) > 500 or sum(x.file_size for x in infos) > MAX_EXPANDED:
            raise ValueError("Release archive exceeds safety limits")
        seen = set()
        for entry in infos:
            # ZipInfo can normalize separators and truncate NUL on some platforms.
            name = entry.orig_filename
            if name != entry.filename or '\0' in name:
                raise ValueError("Unsafe original archive entry")
            p = PurePosixPath(name)
            if (p.is_absolute() or not p.parts or ".." in p.parts or
                "\\" in name or ":" in name or any(
                    not part or part.endswith((".", " ")) or
                    re.search(r'[<>|?*\x00-\x1f]', part) or
                    part.split(".")[0].upper() in {"CON","PRN","AUX","NUL", *("COM"+str(i) for i in range(1,10)), *("LPT"+str(i) for i in range(1,10))}
                    for part in p.parts
                ) or stat.S_ISLNK(entry.external_attr >> 16) or name.casefold() in seen):
                raise ValueError("Unsafe archive entry")
            seen.add(name.casefold())
        if archive.testzip() is not None:
            raise ValueError("Corrupt release archive")
        archive.extractall(destination)
    candidate = manifest(destination)
    if candidate["version"] != expected_version:
        raise ValueError("Package version does not match release")
    for key in ("permissions", "optional_permissions", "host_permissions", "optional_host_permissions"):
        if not set(candidate.get(key, [])) <= set(current.get(key, [])):
            raise ValueError("Update adds permissions; install this release manually")
    if (destination / "core.wasm").read_bytes()[:4] != b"\0asm":
        raise ValueError("Invalid WASM payload")
    references = [candidate["action"]["default_popup"], candidate["background"]["service_worker"]]
    references += [path for group in candidate.get("content_scripts", []) for path in group.get("js", [])]
    for reference in references:
        if not isinstance(reference, str) or "\\" in reference or ":" in reference or PurePosixPath(reference).is_absolute() or ".." in PurePosixPath(reference).parts or not (destination / reference).is_file():
            raise ValueError("Package references missing or unsafe files")

def browsers_running():
    output = subprocess.check_output(["tasklist", "/FO", "CSV", "/NH"], text=True, errors="replace")
    return any(row and row[0].casefold() in BROWSERS for row in csv.reader(output.splitlines()))

def record_status(home, state, message):
    """Bounded local diagnostics; do not include filenames from file history."""
    record = {"state": state, "message": str(message)[:500], "checked": int(time.time())}
    target = home / "status.json"
    temp = home / "status.tmp"
    temp.write_text(json.dumps(record, indent=2), encoding="utf-8")
    temp.replace(target)

def restore_backup(folder, backup):
    if browsers_running():
        raise ValueError("Close supported Chromium browsers before rolling back")
    backup = selected_folder(backup)
    if backup.parent != folder.parent or not re.fullmatch(re.escape(folder.name) + r"\.backup-\d+\.\d+\.\d+-\d+", backup.name):
        raise ValueError("Choose a backup created next to this extension folder")
    current = manifest(folder)
    previous = manifest(backup)
    if version(previous["version"]) >= version(current["version"]):
        raise ValueError("Choose an older backup")
    saved = folder.with_name(folder.name + ".backup-" + current["version"] + "-" + str(time.time_ns()))
    folder.rename(saved)
    try:
        backup.rename(folder)
    except BaseException:
        saved.rename(folder)
        raise
    return previous["version"]

def update(folder):
    if browsers_running():
        print("Browsers running; update deferred.")
        return "deferred", "Supported Chromium browser is running."
    old = manifest(folder)
    release = json.loads(download(API, 1024 * 1024))
    tag = release.get("tag_name", "")
    if not isinstance(tag, str) or not tag.startswith("v") or release.get("draft") or release.get("prerelease"):
        raise ValueError("Invalid stable release")
    latest = tag[1:]
    if version(latest) <= version(old["version"]):
        print("Already up to date:", old["version"])
        return "current", old["version"]
    base = REPO + "/releases/download/" + tag + "/"
    sums = download(base + "SHA256SUMS.txt", 65536)
    package = download(base + ASSET, MAX_ZIP)
    verify_checksum(package, sums)
    stage = Path(tempfile.mkdtemp(prefix=".quickfiles-stage-", dir=folder.parent))
    backup = folder.with_name(folder.name + ".backup-" + old["version"] + "-" + str(time.time_ns()))
    try:
        extract_checked(package, stage, old, latest)
        if browsers_running() or manifest(folder)["version"] != old["version"]:
            print("Browser started or folder changed; update deferred.")
            return "deferred", "Browser started or extension folder changed."
        folder.rename(backup)
        try:
            stage.rename(folder)
        except BaseException:
            backup.rename(folder)
            raise
        print("Updated to", latest, "; previous version retained at", backup)
        return "updated", latest
    finally:
        if stage.exists():
            shutil.rmtree(stage)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--folder", help="Existing unpacked Chromium extension directory")
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--install", action="store_true", help="Opt in to a two-hour user scheduled task")
    modes.add_argument("--uninstall", action="store_true", help="Remove the scheduled task")
    modes.add_argument("--status", action="store_true", help="Display last updater status")
    modes.add_argument("--rollback", metavar="BACKUP", help="Restore a specific older backup; disables automatic updates first")
    args = parser.parse_args()
    if os.name != "nt":
        parser.error("The scheduler and browser-process guard support Windows only")
    home = Path(os.environ["LOCALAPPDATA"]) / "ZenQuickFilesUpdater"
    home.mkdir(parents=True, exist_ok=True)
    if args.status:
        path = home / "status.json"
        print(path.read_text(encoding="utf-8") if path.exists() else "No update checks recorded.")
        return
    if args.uninstall:
        subprocess.run(["schtasks", "/Delete", "/TN", TASK, "/F"], check=True)
        print("Automatic updater task removed.")
        return
    if not args.folder:
        parser.error("--folder is required")
    folder = selected_folder(args.folder)
    if home.resolve() == folder or folder in home.resolve().parents:
        raise ValueError("Updater must be outside the extension directory")
    if args.install:
        script = home / "update_quickfiles.py"
        if Path(__file__).resolve() != script.resolve():
            shutil.copyfile(__file__, script)
        command = subprocess.list2cmdline([sys.executable, str(script), "--folder", str(folder)])
        subprocess.run(["schtasks", "/Create", "/TN", TASK, "/SC", "HOURLY", "/MO", "2",
                        "/TR", command, "/IT", "/F"], check=True)
        print("Automatic updates enabled for this user. Checks run every two hours.")
    import msvcrt
    with (home / "update.lock").open("a+b") as lock:
        lock.seek(0, 2)
        if lock.tell() == 0:
            lock.write(b"0")
            lock.flush()
        lock.seek(0)
        try:
            msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
        except OSError:
            print("Another updater is already running.")
            return
        try:
            try:
                if args.rollback:
                    subprocess.run(["schtasks", "/Change", "/TN", TASK, "/DISABLE"], check=True)
                    restored = restore_backup(folder, args.rollback)
                    record_status(home, "rolled-back", restored + " (automatic task disabled)")
                    print("Restored", restored, "; automatic updates disabled.")
                else:
                    state, message = update(folder)
                    record_status(home, state, message)
            except Exception as error:
                record_status(home, "failed", str(error))
                raise
        finally:
            lock.seek(0)
            msvcrt.locking(lock.fileno(), msvcrt.LK_UNLCK, 1)

if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print("Update failed:", error, file=sys.stderr)
        sys.exit(1)
