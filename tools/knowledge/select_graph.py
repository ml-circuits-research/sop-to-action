"""Build deterministic browser SOP edge shards and optional searchable labels.

Keep all asserted WordNet and named RDF ontology edges. For ConceptNet's
English graph, keep all relations with up to 3,000 assertions. For larger
relations, sample each assertion by its stable key at 1/12 for RelatedTo,
Synonym and ExternalURL, and 1/3 for all other predicates. --scale changes
these sampling rates without changing the rare-relation cutoff.
"""

import argparse
from collections import Counter
from contextlib import contextmanager
import gzip
import hashlib
import json
import math
from pathlib import Path
import re
import tempfile
from urllib.parse import unquote

import concept_graph
import ontology_graph
import wordnet_graph


ROOT = Path(__file__).resolve().parents[2]
RARE_LIMIT = 3000
DENSE_RELATIONS = {"RelatedTo", "Synonym", "ExternalURL"}
COMPONENT = re.compile(r"[A-Za-z0-9_-]+")


def _selected(key, relation, scale):
    divisor = 12 if relation in DENSE_RELATIONS else 3
    if scale >= divisor:
        return True
    stable_hash = hashlib.blake2b(key.encode("ascii"), digest_size=8).digest()
    cutoff = scale / divisor * (1 << 64)
    return int.from_bytes(stable_hash, "big") < cutoff


def concept_selection(rows, scale, rare_limit=RARE_LIMIT):
    by_relation = {}
    for row in rows:
        key, _, predicate, _, _ = row
        relation = predicate.rsplit("/", 1)[-1]
        if relation not in by_relation:
            by_relation[relation] = []
        pending = by_relation[relation]
        if pending is None:
            if _selected(key, relation, scale):
                yield row
        else:
            pending.append(row)
            if len(pending) > rare_limit:
                yield from (candidate for candidate in pending if _selected(candidate[0], relation, scale))
                by_relation[relation] = None
    for pending in by_relation.values():
        if pending:
            yield from pending


def term_label(iri):
    """Derive human-searchable text from the source's English node identity."""
    concept_prefix = f"{concept_graph.IRI_BASE}{concept_graph.ENGLISH_NODE}"
    wordnet_prefix = f"{wordnet_graph.PREFIX}:lemma:en:"
    if iri.startswith(concept_prefix):
        term, *_ = iri.removeprefix(concept_prefix).split("/", 1)
        return unquote(term).replace("_", " ")
    if iri.startswith(wordnet_prefix):
        return unquote(iri.removeprefix(wordnet_prefix))
    return ""


def _quoted(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


@contextmanager
def _gzip_text(path):
    with path.open("wb") as raw, gzip.GzipFile(filename="", fileobj=raw, mode="wb", compresslevel=6, mtime=0) as zipped:
        yield zipped


def _verified_input(directory, digest):
    if not re.fullmatch(r"[0-9a-f]{64}", digest):
        raise ValueError(f"Invalid release SHA-256 {digest!r}")
    path = directory / digest
    with path.open("rb") as raw:
        actual = hashlib.file_digest(raw, "sha256").hexdigest()
    if actual != digest:
        raise ValueError(f"Release checksum mismatch for {path}: got {actual}")
    return path


def _source_rows(source, release, path, scale):
    if source == "wordnet_graph31":
        return wordnet_graph.edges(path)
    if source == "conceptnet57":
        return concept_selection(concept_graph.edges(path), scale)
    return ontology_graph.edges(path, format=release["format"], source_url=release["url"])


def project(source, rows, directory, additional_labels=()):
    """Write reproducible gzip shards and return unique alias and edge counts."""
    if not COMPONENT.fullmatch(source):
        raise ValueError(f"Invalid source key {source!r}")
    directory.mkdir(parents=True, exist_ok=True)
    edge_name = f"{source}.sop.gz"
    label_name = f"{source}.labels.jsonl.gz"
    alias_iris = set()
    counts = Counter()
    with tempfile.TemporaryDirectory(dir=directory) as temporary:
        pending = Path(temporary)
        with _gzip_text(pending / edge_name) as out, _gzip_text(pending / label_name) as aliases:
            for key, subject, predicate, obj, evidence in rows:
                if not COMPONENT.fullmatch(key) or not all((subject, predicate, obj, evidence)):
                    raise ValueError(f"Invalid graph row {source}.{key}")
                record = (
                    f"@{source}.{key} kb.edge subject={_quoted(subject)} "
                    f"predicate={_quoted(predicate)} object={_quoted(obj)} "
                    f"source={source} source_id={_quoted(evidence)}\n"
                )
                out.write(record.encode("utf8"))
                counts[predicate] += 1
                for iri in (subject, obj):
                    if iri not in alias_iris and (label := term_label(iri)):
                        alias_iris.add(iri)
                        aliases.write((_quoted([iri, label]) + "\n").encode("utf8"))
            extra_aliases = 0
            for iri, label in additional_labels:
                if term_label(iri) == label and iri in alias_iris:
                    continue
                aliases.write((_quoted([iri, label]) + "\n").encode("utf8"))
                extra_aliases += 1
        if not counts:
            raise ValueError(f"Selection yielded no edges for {source}")
        for name in (edge_name, label_name):
            (pending / name).replace(directory / name)
    return {"edges": counts.total(), "labels": len(alias_iris) + extra_aliases, "predicates": dict(sorted(counts.items()))}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", nargs="*", help="Source keys to project (default: WordNet, ConceptNet and all RDF ontologies)")
    parser.add_argument("--catalog", type=Path, default=ROOT / "knowledge/sources/graphs.json")
    parser.add_argument("--inputs", type=Path, default=ROOT / ".cache/knowledge-inputs")
    parser.add_argument("--output", type=Path, default=ROOT / "knowledge/data/browser-inputs")
    parser.add_argument("--scale", type=float, default=1.0, help="Multiplier for ConceptNet sampling rates")
    args = parser.parse_args()
    if not math.isfinite(args.scale) or args.scale <= 0:
        parser.error("--scale must be a finite positive number")
    releases = json.loads(args.catalog.read_text(encoding="utf8"))
    sources = args.source or [
        source for source, release in releases.items()
        if source in {"wordnet_graph31", "conceptnet57", "disease_ontology"} or release.get("format") in {"nt", "xml"}
    ]
    for source in sources:
        release = releases[source]
        path = _verified_input(args.inputs, release["sha256"])
        if source == "disease_ontology":
            from disease_ontology import read_projection

            xrefs = release["wikidata_cross_references"]
            mapping = ROOT / xrefs["path"]
            with mapping.open("rb") as raw:
                if hashlib.file_digest(raw, "sha256").hexdigest() != xrefs["sha256"]:
                    raise ValueError(f"Wikidata cross-reference checksum mismatch for {mapping}")
            rows, labels, scope = read_projection(path, mapping)
            counts = {**project(source, rows, args.output, labels), "rdf_scope": scope}
        else:
            counts = project(source, _source_rows(source, release, path, args.scale), args.output)
        print(json.dumps({"source": source, **counts}, sort_keys=True), flush=True)


if __name__ == "__main__":
    main()
