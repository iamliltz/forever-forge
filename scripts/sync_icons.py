#!/usr/bin/env python3
import concurrent.futures
import json
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
IDB_PATH = ROOT / "src" / "data" / "items_db.json"
ICONS_DIR = ROOT / "public" / "icons"
BASE_URL = "https://wow.zamimg.com/images/wow/icons/large/"
VALID_RE = re.compile(r"^[a-z0-9_-]+\.(?:jpg|jpeg|png|webp)$", re.IGNORECASE)


def extract_filename(url: str) -> str:
    if not url:
        return ""
    name = url.split("?", 1)[0].rsplit("/", 1)[-1].lower()
    if VALID_RE.match(name):
        return name
    raise AssertionError(f"Unexpected icon filename from URL: {url!r}")


def is_valid_image(path: Path) -> bool:
    if not path.exists() or path.stat().st_size <= 200:
        return False
    head = path.read_bytes()[:12]
    if head.startswith(b"\xff\xd8\xff"):
        return True
    if head.startswith(b"\x89PNG\r\n\x1a\n"):
        return True
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return True
    return False


def download_one(filename: str) -> tuple[str, int, str]:
    dst = ICONS_DIR / filename
    if is_valid_image(dst):
        return (filename, dst.stat().st_size, "cached")
    url = BASE_URL + filename
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (compatible; ForeverForgeIconSync/1.0)",
            "Accept": "image/jpeg,image/png,image/webp,*/*",
        },
    )
    last_err = None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                if resp.status != 200:
                    raise RuntimeError(f"HTTP {resp.status}")
                data = resp.read()
                if len(data) <= 200:
                    raise RuntimeError(f"Too small: {len(data)} bytes")
                if not (
                    data.startswith(b"\xff\xd8\xff")
                    or data.startswith(b"\x89PNG\r\n\x1a\n")
                    or (data[:4] == b"RIFF" and data[8:12] == b"WEBP")
                ):
                    raise RuntimeError("Invalid image magic bytes")
                dst.write_bytes(data)
                return (filename, len(data), "downloaded")
        except Exception as exc:
            last_err = exc
    raise RuntimeError(f"Failed to download {filename}: {last_err}")


def main():
    ICONS_DIR.mkdir(parents=True, exist_ok=True)
    db_paths = [IDB_PATH]
    p1_db_path = ROOT / "src" / "data" / "p1_items_db.json"
    if p1_db_path.exists():
        db_paths.append(p1_db_path)

    loaded_dbs: list[tuple[Path, dict]] = []
    filenames = {"inv_misc_questionmark.jpg"}
    for db_path in db_paths:
        items_db = json.loads(db_path.read_text(encoding="utf-8"))
        loaded_dbs.append((db_path, items_db))
        for it in items_db.values():
            if it.get("icon"):
                filenames.add(extract_filename(it["icon"]))
            origin = it.get("t0_origin")
            if origin and origin.get("t0_icon"):
                filenames.add(extract_filename(origin["t0_icon"]))

    sorted_names = sorted(filenames)
    print(f"Syncing {len(sorted_names)} unique icons from {len(loaded_dbs)} DB file(s) into {ICONS_DIR} ...")

    failures = []
    downloaded = 0
    cached = 0
    total_bytes = 0

    with concurrent.futures.ThreadPoolExecutor(max_workers=16) as pool:
        future_map = {pool.submit(download_one, name): name for name in sorted_names}
        for fut in concurrent.futures.as_completed(future_map):
            name = future_map[fut]
            try:
                _, size, status = fut.result()
                total_bytes += size
                if status == "downloaded":
                    downloaded += 1
                else:
                    cached += 1
            except Exception as exc:
                failures.append((name, str(exc)))

    if failures:
        print(f"[FAIL] {len(failures)} icons failed:")
        for n, err in failures[:20]:
            print(f"  {n}: {err}")
        sys.exit(1)

    # Rewrite all DB files to same-origin /icons/<name>
    total_rewritten = 0
    for db_path, items_db in loaded_dbs:
        rewritten = 0
        for it in items_db.values():
            if it.get("icon"):
                name = extract_filename(it["icon"])
                new_url = f"/icons/{name}"
                if it["icon"] != new_url:
                    it["icon"] = new_url
                    rewritten += 1
            origin = it.get("t0_origin")
            if origin and origin.get("t0_icon"):
                name = extract_filename(origin["t0_icon"])
                new_url = f"/icons/{name}"
                if origin["t0_icon"] != new_url:
                    origin["t0_icon"] = new_url
                    rewritten += 1

        # Keep items_db.json pretty-printed and p1_items_db.json minified
        if db_path.name == "p1_items_db.json":
            out_text = json.dumps(items_db, ensure_ascii=False, separators=(",", ":"))
        else:
            out_text = json.dumps(items_db, ensure_ascii=False, indent=2) + "\n"
        assert "wow.zamimg.com" not in out_text, f"wow.zamimg.com URL still present in {db_path.name}!"
        db_path.write_text(out_text, encoding="utf-8")
        total_rewritten += rewritten

        # Verify every referenced icon exists and is valid
        for it in items_db.values():
            for url in [it.get("icon"), (it.get("t0_origin") or {}).get("t0_icon")]:
                if not url:
                    continue
                assert url.startswith("/icons/"), f"Non-local icon URL: {url}"
                p = ICONS_DIR / url.removeprefix("/icons/")
                assert is_valid_image(p), f"Missing or invalid icon on disk: {p}"

    print(
        f"[OK] {len(sorted_names)} icons verified ({downloaded} downloaded, {cached} cached), "
        f"total {total_bytes / 1024:.1f} KB, rewrote {total_rewritten} URLs across {len(loaded_dbs)} DB file(s)."
    )


if __name__ == "__main__":
    main()
