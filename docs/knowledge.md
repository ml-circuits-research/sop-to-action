# Source-oriented fact pack

For the default portable installation, use the [graph build](portable-knowledge.md). This guide builds the optional larger source-oriented pack.

A [record](../knowledge/schema/data/record.sop) carries a display label, a relation, a value, a source key and a source record identifier. The [release catalog](../knowledge/sources/releases.json) pins the original bytes and records redistribution terms. The [installed release manifest](../knowledge/data/manifest.json) gives the wire counts and SHA-256 of each uncompressed SOP stream.

| Source | Transformation | Evidence |
| --- | --- | --- |
| Simple English Wikipedia | First nonempty paragraph for each included article | Article URL, with contributor history and license |
| US GeoNames | One record for each available coordinate pair, country code, feature code or timezone | GeoNames feature URL |
| Princeton WordNet 3.1 | English sense definitions, synonyms, and named lexical or semantic relations between terms | Synset part of speech and offset in the release, with the [redistribution notice](../knowledge/sources/wordnet31.LICENSE) |

Run `npm run knowledge:stats` to read installed source counts and enumerate schema types, stage rules, native bindings, defaults and templates. Add `-- --distinct` to scan the index for the number of normalized labels and relation names.

## Install a pack

Use Python 3.11 or newer and Node 22.13 or newer. The only Python package dependency is the Wikipedia Parquet reader. Run from the project root.

```sh
python3 -m venv .cache/knowledge-venv
. .cache/knowledge-venv/bin/activate
python -m pip install -r tools/knowledge/requirements.txt
npm run knowledge:import
```

The importer reads the bundled [GeoNames snapshot](../knowledge/sources/snapshots/geonames-us-20261202.zip) and downloads the two revision-pinned inputs into `.cache/knowledge-inputs/<sha256>`, verifies it, emits compressed SOP files in `knowledge/data`, and streams their declarations through schema validation into a temporary SQLite file. It checks the index before atomically replacing the current database. Generated shards and SQLite are local build products. The GeoNames download address rotates, so the repository carries the original upstream archive unchanged under CC BY 4.0. The source catalog attributes GeoNames and records the terms. A changed input requires a reviewed release entry.

To rebuild offline from existing shards, or inspect a record directly, run

```sh
node tools/knowledge/build.mjs knowledge/data/knowledge.sqlite knowledge/data/*.sop.gz
npm run knowledge:lookup -- Saturn description
npm run knowledge:lookup -- "Mount Rainier" coordinates
npm run knowledge:lookup -- rabbit hypernym
```

SQLite opens read-only and answers indexed exact-label queries. A query only parses the selected records. The in-memory implementation accepts an explicit set of records for fast tests. Multiple senses and geographical names can yield different values. The source identifier distinguishes their origins. A WordNet relation with a synset target names a representative lemma from the target synset. This projection supports lexical lookup and requires richer target identity for sense-aware graph traversal.

## Adding another source

Register a reviewed revision and its license in the source catalog. Implement a deterministic adapter that emits a stable source key, English label, named relation, value and source record ID. Exercise ambiguous and missing inputs on a small fixture. Convert and validate the full source, then publish per-source counts and the uncompressed SOP digest. Imports run locally through Python, Node and SQLite. A request can query the new relation directly. Exposing it through chat additionally requires a declarative mapping from an admitted question to that relation.
