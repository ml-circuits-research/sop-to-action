# Wikidata5M property names

The catalog contains the preferred English display names of the direct Wikidata properties present in the pinned browser graph. The underlying name data comes from the [Wikidata English label release](../../sources/label-releases.json) under CC0. Inclusion in the graph is determined by its Wikidata5M edge inventory. The browser pack and source digests are recorded in the [original browser manifest](../browser-v1-manifest.json) and the [generation receipt](../../../libs/semantics/eval/wikidata-properties/wikidata5m-properties.json).

The pack contains 650 distinct direct properties, 642 with preferred names. The catalog records names, property identifiers and source. A name alone supplies neither a direction nor a fact.

Run `node libs/semantics/eval/wikidata-properties/prepare.mjs` to verify the checked-in catalog from the local pinned SQLite pack. Pass `--write` to regenerate the catalog and receipt. The generator opens the database read-only.
