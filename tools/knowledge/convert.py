"""Convert a pinned source to canonical SOP declarations. Requires pyarrow for Wikipedia."""
import argparse
import gzip
import hashlib
import io
import json
import os
from pathlib import Path
import re
import tempfile
import zipfile

from wikipedia_en import wikipedia_en
from wordnet import kind_definitions, wordnet

ROOT = Path(__file__).resolve().parents[2]
SOURCES = json.loads((ROOT / "knowledge/sources/releases.json").read_text())


def wikipedia(path):
    import pyarrow.parquet as pq
    for batch in pq.ParquetFile(path).iter_batches(batch_size=1024):
        for row in batch.to_pylist():
            lead = next((part.strip() for part in row["text"].splitlines() if part.strip()), "")
            if lead:
                yield row["id"], row["title"], "description", lead, row["url"]


def places(path, member):
    with zipfile.ZipFile(path) as archive, archive.open(member) as raw:
        for line in io.TextIOWrapper(raw, encoding="utf8"):
            fields = line.rstrip("\n").split("\t")
            if len(fields) != 19:
                raise ValueError("Expected 19 fields in the GeoNames dump")
            key, name = fields[:2]
            lat, lon, _, code, country = fields[4:9]
            if not key.isdecimal() or not name or not (-90 <= float(lat) <= 90 and -180 <= float(lon) <= 180):
                raise ValueError(f"Invalid place {key}")
            for relation, value in (("country_code", country), ("coordinates", f"{lat}, {lon}"),
                                    ("feature_code", code), ("timezone", fields[17])):
                if value:
                    yield key, name, relation, value, f"https://www.geonames.org/{key}/"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", choices=SOURCES)
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--kind-definitions", action="store_true",
                        help="project lower-case noun definitions from WordNet")
    args = parser.parse_args()
    if args.kind_definitions and args.source != "wordnet31":
        parser.error("--kind-definitions requires wordnet31")
    with args.input.open("rb") as f:
        digest = hashlib.file_digest(f, "sha256").hexdigest()
    if digest != SOURCES[args.source]["sha256"]:
        raise SystemExit(f"Input does not match the reviewed {args.source} release: {digest}")
    adapters = {
        "simplewiki": wikipedia,
        "enwiki": wikipedia_en,
        "geonames_us": lambda path: places(path, "US.txt"),
        "wordnet31": wordnet,
    }
    rows = (kind_definitions if args.kind_definitions else adapters[args.source])(args.input)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    temp = tempfile.NamedTemporaryFile(dir=args.output.parent, delete=False)
    try:
        count = 0
        with temp, gzip.GzipFile(filename="", fileobj=temp, mode="wb", compresslevel=2, mtime=0) as out:
            for key, label, relation, value, source_id in rows:
                if not re.fullmatch(r"[0-9]+", key) or not label.strip() or not value.strip():
                    raise ValueError(f"Invalid row in {args.source}")
                quote = lambda s: json.dumps(s, ensure_ascii=False)
                line = (f"@{args.source}.{key}.{relation} kb.record label={quote(label)} relation={relation} "
                        f"value={quote(value)} source={args.source} source_id={quote(source_id)}\n")
                out.write(line.encode("utf8"))
                count += 1
        if not count:
            raise ValueError("Source produced no records")
        os.replace(temp.name, args.output)
        print(f"{args.source}: {count} declarations, input SHA-256 {digest}", flush=True)
    finally:
        Path(temp.name).unlink(missing_ok=True)


if __name__ == "__main__":
    main()
