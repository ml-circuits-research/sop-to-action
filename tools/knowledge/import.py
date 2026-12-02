"""Download pinned releases, convert them to SOP, and replace the SQLite pack after validation."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from urllib.request import urlopen
from shutil import copyfileobj

ROOT = Path(__file__).resolve().parents[2]
RELEASES = json.loads((ROOT / "knowledge/sources/releases.json").read_text())


def digest(path):
    with path.open("rb") as handle:
        return hashlib.file_digest(handle, "sha256").hexdigest()


def fetch(source, release, cache):
    if "archive" in release:
        archive = ROOT / "knowledge/sources" / release["archive"]
        if digest(archive) != release["sha256"]:
            raise ValueError(f"Corrupt source snapshot: {archive}")
        return archive
    dest = cache / release["sha256"]
    if dest.exists() and digest(dest) == release["sha256"]:
        return dest
    with tempfile.NamedTemporaryFile(dir=cache, delete=False) as temp:
        partial = Path(temp.name)
    try:
        with urlopen(release["url"], timeout=120) as response, partial.open("wb") as out:
            copyfileobj(response, out)
        if digest(partial) != release["sha256"]:
            raise ValueError(f"{source}: publisher no longer serves the pinned bytes. "
                             f"Place the original input at {dest}, or review and pin a new release.")
        os.replace(partial, dest)
        return dest
    finally:
        partial.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=ROOT / ".cache/knowledge-inputs")
    parser.add_argument("--out", type=Path, default=ROOT / "knowledge/data")
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    args.out.mkdir(parents=True, exist_ok=True)
    shards = []
    for name, release in RELEASES.items():
        if release.get("browser_only"):
            continue
        raw = fetch(name, release, args.cache)
        shard = args.out / f"{name}.sop.gz"
        subprocess.run([sys.executable, ROOT / "tools/knowledge/convert.py", name, raw, shard], check=True)
        shards.append(shard)
    subprocess.run(["node", ROOT / "tools/knowledge/build.mjs", args.out / "knowledge.sqlite", *shards], check=True)


if __name__ == "__main__":
    main()
