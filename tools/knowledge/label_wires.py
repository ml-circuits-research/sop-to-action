"""Materialize normalized source aliases into attributed SOP label wires."""
import gzip
import hashlib
import json
import os
from pathlib import Path
import tempfile

ROOT = Path(__file__).resolve().parents[2]


def convert(path):
    source = path.name.split(".")[0]
    if path.name.endswith(".labels-bridge.jsonl.gz"):
        source = "wikidata_english"
    dest = path.with_name(source + ".labels.sop.gz")
    with tempfile.NamedTemporaryFile(dir=dest.parent, delete=False) as temp:
        try:
            with gzip.open(path, "rt", encoding="utf8") as incoming, gzip.GzipFile(filename="", fileobj=temp, mode="wb", mtime=0, compresslevel=2) as out:
                for entry in incoming:
                    iri, label, *rank = json.loads(entry)
                    if rank and (len(rank) != 1 or not isinstance(rank[0], bool) or source != "wikidata_english"):
                        raise ValueError("Invalid preferred label flag")
                    flag = " preferred=true" if rank == [True] else ""
                    if not iri.strip() or not label.strip():
                        raise ValueError("Empty alias field")
                    key = hashlib.sha256((iri + "\0" + label).encode()).hexdigest()
                    term, text = (json.dumps(value, ensure_ascii=False) for value in (iri, label))
                    line = f'@{source}.label.{key} kb.label term={term} text={text} source={source} source_id={term}{flag}\n'
                    out.write(line.encode())
            temp.close()
            os.replace(temp.name, dest)
        finally:
            Path(temp.name).unlink(missing_ok=True)


if __name__ == "__main__":
    for path in sorted((ROOT / "knowledge/data/browser-inputs").glob("*.labels*.jsonl.gz")):
        convert(path)
