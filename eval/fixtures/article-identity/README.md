# Definite articles and identity evidence

The task asks for the description of an article-bearing name. Removing the article can change the referent. This panel measures which record reaches the public answer and what evidence the current graph provides for treating the full and shorter labels as interchangeable.

## Selection

`select.py` reads the portable SQLite file directly. It selects normalized Wikidata aliases beginning with “the ”, compares their complete sets of Wikidata entity identifiers with those of the stripped labels, then checks the description index independently. All 8,276 full labels have at least one observed Wikidata identifier. Of those with no exact description and one description for the bare label, 346 pairs resolve to the same unique identifier, 102 to different unique identifiers, 358 have multiple identities on at least one side, and 83 have one full identity and no bare identity.

The wording panel admits one to six lowercase ASCII words after the article. A seeded hash rank selects 12 distinct names from each of the four groups. Each name supplies two versions of “Could you describe …?” with the internal words lowercase or title-cased. These are 48 source label pairs and 96 generated requests. They probe identity transfer and case handling under a fixed grammatical frame. The terms and expected record IDs were frozen at `ffeb245` before the implementation. Gold SHA-256 is `e67d4f95efcdb4bfc1269822888ca4f8c422e98e26eb68bfc58f5573707d0e29`. The release pack SHA-256 is `1057a0ca6977596c7ec8beb1b4371013d23b79540a7708f0d105a27cad096d84`.

## Paired replay

A delivery requires the selected bare record ID, its exact text as the public reply, the requested full label on the originating plan, and execution and rendering receipts. Separately, the observation score checks the exact label pair, Wikidata namespace, query receipt, capped counts on both sides, and the identifier whenever a side has one result. Each row below has 12 distinct pairs. Counts show deliveries of the bare description. A delivery on a different-identity pair is an error under this graph-based check. An ambiguous or missing identity leaves the referent unverified.

| Wikidata evidence | Lowercase, baseline → current | Title case, baseline → current |
| --- | ---: | ---: |
| Same unique identifier | 12 → 12 | 0 → 12 |
| Different unique identifiers | 12 → 0 | 0 → 0 |
| At least one ambiguous label | 12 → 0 | 0 → 0 |
| No bare-label identity | 12 → 12 | 0 → 0 |

Counts were the same with controlled syntax and frozen BrainVSS syntax. Current graph observations verified for 96/96 controlled requests and 94/96 reader requests. With title case, the reader attached a qualifier to the predicate in one case and split the name across two complements in the other. Both abstained before an identity comparison. All 96 reader calls reported success. The baseline has no explicit identity-comparison wire.

The lowercase route still allows a grammatical fallback when the graph lacks the bare identity. The encyclopedia record itself carries a source title and URL. It has no verified cross-source entity ID. Results describe label compatibility in this pack and do not estimate factual accuracy on arbitrary conversations.

```sh
python3 eval/fixtures/article-identity/select.py | diff - eval/fixtures/article-identity/gold.json
node eval/fixtures/article-identity/run.mjs --runtime /path/to/ffeb245/sop-to-action
node eval/fixtures/article-identity/run.mjs
node eval/fixtures/article-identity/run.mjs --controlled
```

Both runtimes read the same installed pack. Keep the checked-in parse snapshot for comparisons. `--capture` regenerates it using the sibling BrainVSS reader.
