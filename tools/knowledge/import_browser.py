"""Build the portable offline knowledge pack mechanically from pinned raw releases."""
import json
import os
from pathlib import Path
import subprocess
import sys
from importlib import import_module

source_import = import_module("import")
ROOT = source_import.ROOT
CACHE = ROOT / ".cache/knowledge-inputs"
TOOLS = ROOT / "tools/knowledge"
DATA = ROOT / "knowledge/data"


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    DATA.mkdir(parents=True, exist_ok=True)
    graphs = json.loads((ROOT / "knowledge/sources/graphs.json").read_text())
    for name, release in graphs.items():
        raw = source_import.fetch(name, release, CACHE)
        cached = CACHE / release["sha256"]
        if not cached.exists():
            os.link(raw, cached)
    for source in ("simplewiki", "enwiki"):
        raw = source_import.fetch(source, source_import.RELEASES[source], CACHE)
        subprocess.run([sys.executable, TOOLS / "convert.py", source, raw, DATA / f"{source}.sop.gz"], check=True)
    wordnet = source_import.fetch("wordnet31", source_import.RELEASES["wordnet31"], CACHE)
    subprocess.run([sys.executable, TOOLS / "convert.py", "wordnet31", wordnet,
                    DATA / "browser-inputs/wordnet31.kind-definitions.sop.gz", "--kind-definitions"], check=True)
    subprocess.run([sys.executable, TOOLS / "select_graph.py"], check=True)
    subprocess.run([sys.executable, TOOLS / "select_wikidata.py"], check=True)
    subprocess.run([sys.executable, TOOLS / "aliases_graph.py"], check=True)
    subprocess.run([sys.executable, TOOLS / "label_wires.py"], check=True)
    subprocess.run(["node", TOOLS / "build-browser.mjs"], check=True)


if __name__ == "__main__":
    main()
