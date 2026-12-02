"""Join pinned CC0 Wikidata English labels and aliases to selected graph IDs."""

import argparse
import gzip
from hashlib import file_digest
import json
from pathlib import Path
import re
from shutil import copyfileobj
from tempfile import NamedTemporaryFile
from urllib.request import urlopen

from wikidata_graph import DIRECT_PROPERTY, ENTITY

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_FOLDER = ROOT / "knowledge/data/browser-inputs"
RELEASES = ROOT / "knowledge/sources/label-releases.json"
GRAPH_IDS = re.compile(
    r' subject="' + re.escape(ENTITY) + r'(Q[0-9]+)"'
    r' predicate="' + re.escape(DIRECT_PROPERTY) + r'(P[0-9]+)"'
    r' object="' + re.escape(ENTITY) + r'(Q[0-9]+)"'
)


def identifiers(path):
    scoped = set()
    with gzip.open(path, "rt", encoding="utf-8") as source:
        for row, line in enumerate(source, 1):
            triple = GRAPH_IDS.search(line)
            if not triple:
                raise ValueError(f"Invalid Wikidata edge on row {row}")
            scoped.update(triple.groups())
    return scoped


def verify(path, release):
    with path.open("rb") as file:
        actual = file_digest(file, "sha256").hexdigest()
    if path.stat().st_size != release["bytes"] or actual != release["sha256"]:
        raise ValueError(f"Unexpected size or SHA256 for {path}: {actual}")


def bootstrap(cache, manifest=RELEASES, *, fetch=True):
    releases = json.loads(manifest.read_text(encoding="utf-8"))["wikidata_english"]
    paths = {"labels": [], "aliases": []}
    cache.mkdir(parents=True, exist_ok=True)
    for release in releases["files"]:
        path = cache / release["sha256"]
        if not path.exists() and fetch:
            staged = None
            try:
                with NamedTemporaryFile(dir=cache, delete=False) as out:
                    staged = Path(out.name)
                    with urlopen(release["url"], timeout=120) as source:
                        copyfileobj(source, out)
                verify(staged, release)
                staged.replace(path)
            finally:
                if staged is not None:
                    staged.unlink(missing_ok=True)
        else:
            verify(path, release)
        paths[release["role"]].append(str(path))
    return paths


def bridge(connection, scoped, label_paths, alias_paths, alias_limit):
    connection.execute("CREATE TEMP TABLE selected_ids AS SELECT unnest(?::VARCHAR[]) AS id", [sorted(scoped)])
    return connection.execute("""
        WITH values_by_source AS (
            SELECT id, trim(value) AS value, 0 AS priority
                FROM read_parquet(?) JOIN selected_ids USING (id) WHERE language = 'en'
            UNION ALL
            SELECT id, trim(value) AS value, 1 AS priority
                FROM read_parquet(?) JOIN selected_ids USING (id) WHERE language = 'en'
                    AND length(value) <= 120 AND NOT regexp_matches(value, '[[:cntrl:]]')
        ), distinct_names AS (
            SELECT id, value, priority
            FROM values_by_source
            WHERE value <> ''
            QUALIFY row_number() OVER (PARTITION BY id, lower(value) ORDER BY priority, value) = 1
        ), ranked_names AS (
            SELECT id, value, priority, row_number() OVER (
                PARTITION BY id, priority ORDER BY length(value), value
            ) AS rank
            FROM distinct_names
        )
        SELECT id, value, priority FROM ranked_names
        WHERE priority = 0 OR rank <= ?
        ORDER BY id, priority, rank
    """, [label_paths, alias_paths, alias_limit])


def export(rows, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    ids, preferred, aliases = set(), set(), 0
    try:
        with NamedTemporaryFile(dir=path.parent, delete=False) as temporary:
            staged = Path(temporary.name)
            with gzip.GzipFile(filename="", fileobj=temporary, mode="wb", compresslevel=5, mtime=0) as destination:
                while batch := rows.fetchmany(8192):
                    for item, value, priority in batch:
                        iri = (DIRECT_PROPERTY if item.startswith("P") else ENTITY) + item
                        destination.write((json.dumps([iri, value, priority == 0], ensure_ascii=False) + "\n").encode("utf-8"))
                        ids.add(item)
                        if priority == 0:
                            preferred.add(item)
                        else:
                            aliases += 1
        staged.replace(path)
    finally:
        if "staged" in locals():
            staged.unlink(missing_ok=True)
    return {"matched": len(ids), "preferred": len(preferred), "aliases": aliases,
            "matched_properties": sum(item.startswith("P") for item in ids)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--edges", type=Path, default=DEFAULT_FOLDER / "wikidata5m.sop.gz")
    parser.add_argument("--cache", type=Path, default=ROOT / ".cache/knowledge-inputs")
    parser.add_argument("--out", type=Path, default=DEFAULT_FOLDER / "wikidata5m.labels-bridge.jsonl.gz")
    parser.add_argument("--alias-limit", type=int, default=3)
    parser.add_argument("--no-fetch", action="store_true")
    options = parser.parse_args()
    if options.alias_limit < 0:
        parser.error("Alias limit must be nonnegative")
    import duckdb

    scoped = identifiers(options.edges)
    paths = bootstrap(options.cache, fetch=not options.no_fetch)
    with duckdb.connect(config={"threads": 4}) as connection:
        counts = export(bridge(connection, scoped, paths["labels"], paths["aliases"], options.alias_limit), options.out)
    print(json.dumps({"selected_ids": len(scoped), **counts}, indent=2))


if __name__ == "__main__":
    main()
