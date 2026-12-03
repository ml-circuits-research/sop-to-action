# SOP catalog in the browser pack

The version-two browser SQLite file stores source-attributed SOP wires alongside the existing records and graph. The current release contains 2,642 wires from 99 source files in 41 worlds. The source manifest enumerates the included data and stage programs. A declared world and wire ID identify a wire. A source row records its source key, original relative path, SHA-256, and wire count.

The wire table stores canonical SOP. The slot table also records each value's slot, occurrence, canonical position, token kind, raw token, decoded value, and JavaScript-lowercase value. Even equal decoded values remain separate occurrences. Original source indentation and comments belong to the pinned source file. The references table points to the target in the same world first, then to a unique target in a directly imported world. Generic manifests can retain unresolved, ambiguous, or variable references. The declaration index and `sop_wire_declared_type` view expose direct visible type attestations. Schema inheritance is handled by the SOP schema validator.

The shipped manifest checks every concrete wire against its owning schema before import. It rejects dangling concrete references, validates the graph rule envelope and parses rule DSL expressions, and verifies the identity and structural flags of `core.type`, `core.slot`, and `core.module` declarations. This is a catalog and graph-rule admission check. Stage-specific input and output validity remains the responsibility of the consuming stage.

## Included sources

| Worlds | Installed source families |
| --- | --- |
| `schema.knowledge`, `schema.graph-rules`, `schema.a2`–`schema.a7` | Knowledge edge, label, and record schemas, graph rule schema, and native stage schemas |
| `wikidata5m` | All 642 exact generated preferred property-name wires, with the declaring `relation.lexeme` type and its four slots visible through `schema.a2` |
| `a2.*` | Native goal interpretation and ownership, context and participant hypotheses, information demands, response restrictions, goal-role alternatives, conversational roles, relation and record evidence, native event frames and advisory role preferences |
| `a3`, `a4.refinement`, `a4.methods`, `a4.creative-planning` | Goal preservation, refinement and method policies, including advisory creative composition paths |
| `a5`, `a6`, `a7` | Lowering signatures and rules, observation execution policy, and native realization templates, repetition grouping policy, and rules |

The manifest gives the complete included path list. Independent rule worlds preserve local addresses that also name catalog wires. For example, the rule and the data wire named `information.oblique` are distinct. The manifest omits the sibling A1 formalizer schema and model, legacy chat and strategy SOP, evaluation-only fixtures and strategies, and unlisted experimental files. Existing record and edge projections keep their own indexed tables.

## Read it

```js
const store = openKnowledgeStore({ path: 'knowledge/data/browser.sqlite' });
try {
  const rows = store.sopCatalog.find({
    world: 'wikidata5m',
    type: 'relation.lexeme',
    whereFolded: { head: 'CAPITAL' },
  });
  const origin = store.sopCatalog.source('wikidata5m', rows[0].id);
  const schema = store.sopCatalog.declarations('wikidata5m', 'relation.lexeme');
} finally {
  store.close();
}
```

Exact `where` and lowercase-exact `whereFolded` can use a decoded string or a `{ kind, value }` selector. `find` searches one world and supports `limit` and `after` for paging in wire-ID order. `get(world,id)`, `source(world,id)`, `references(world,id)`, and `declarations(world,type)` expose identity and provenance. Memory stores accept `sopSources` entries containing `world`, `source`, optional `path` and `imports`, and either `text` or canonical `wires`. Reads return the same shapes in memory and SQLite. Version-one packs remain readable and report `sopCatalog.available === false`.

## Build and verify

Use the ordinary `npm run knowledge:browser` source build for a fresh installation. It assembles the legacy graph and record base from the pinned streams, then uses the same version-one-to-version-two installer as a local upgrade. From a verified existing v1 installation this faster command needs no source downloads:

```sh
node tools/knowledge/upgrade-browser.mjs
```

Use `--source PATH` to use an existing detached copy of the exact v1 pack. Use `--stage-only PATH` to build and verify a candidate at an unused path without installing it. The installer requires the exact historical base SHA-256 and keeps it at `knowledge/data/browser-v1.sqlite` alongside the verbatim `browser-v1-manifest.json`. `node tools/knowledge/build-browser.mjs --legacy` builds or verifies that archived base from already prepared streams. A rebuild with Node 22.23.2 and SQLite 3.51.3 reproduced the historical pack byte for byte. SQLite byte reproducibility depends on the pinned source streams and the build engine. If the historical digest fails, use an exact archived base. Current release bytes and source totals are in `browser-manifest.json`.

Publication checks the staged copy, binds provenance and byte counts, and uses same-directory rename. The installer keeps a pending manifest during the final switch so a rerun can finish an interrupted manifest publication or reject an unexplained digest mismatch. A crashed publisher may leave the `browser.sqlite-install-lock` directory. Its `pid` identifies the owner to check before removing a stale lock and rerunning.

```sh
node --test libs/knowledge/test/sop-catalog.test.mjs
sha256sum knowledge/data/browser.sqlite knowledge/data/browser-v1.sqlite
```

[SOP source manifest](sop-catalog.json) · [Current browser manifest](../data/browser-manifest.json) · [Wikidata source attribution](../data/wikidata5m/README.md)


## Reproduce the first version-two release

Existing indexed-property evaluation receipts identify the first version-two database by SHA-256 `d29c8a76630a99963929308b65300f8cd9df72512b7413ba430be4086aec607d`. The active database now has a different digest. To rebuild the historical version-two file without changing the installed pack, extract the frozen knowledge sources and stage the migration from the exact v1 archive.

```sh
historical_sop=.cache/sop-catalog/first-v2-sources
mkdir -p "$historical_sop"
git archive 02a78d6e24505a8d67822e7d0af05a550f3d9960 knowledge | tar -xf - -C "$historical_sop"
node tools/knowledge/upgrade-browser.mjs \
  --source knowledge/data/browser-v1.sqlite \
  --sop-manifest "$historical_sop/knowledge/sources/sop-catalog.json" \
  --stage-only .cache/sop-catalog/first-v2.sqlite
sha256sum .cache/sop-catalog/first-v2.sqlite
```

Use the staged file with `--pack` in the indexed-property replay or breadth runner when comparing against the historical receipts. [Frozen source revision and release manifest](https://github.com/ml-circuits-research/sop-to-action/blob/02a78d6e24505a8d67822e7d0af05a550f3d9960/knowledge/data/browser-manifest.json)

The composed native A2 session receipt uses the later release at commit `7761e8c`, SHA-256 `857177c04dfcb13c54c1696679ebf5cf8f66ced990bb748ce96f6722d2b54755`. To reproduce it, extract that revision with the same procedure and stage into a separate directory as `browser.sqlite`. Copy the matching archived `knowledge/data/browser-manifest.json` beside it, then pass that directory as `--pack-directory` to the session replay.
