# Source-backed descriptions with exact sentence bounds

The independent authored panel covers geography, science and culture with direct, modal, preposed and other forms of factual description requests. The initial 22 prompts were frozen before reading candidate outputs. Two additional availability controls were chosen using the installed SQLite index alone, one with distinct description records and one with a description shorter than the requested count. The final cohort has 12 exact requests, one maximum request and 11 controls. Each runtime processes the same recorded BrainVSS syntax in a fresh session against the same portable database.

A delivery requires that the count and subject belong to one factual-description goal and to the lookup that supplies the reply. The oracle independently reads the lookup's source from SQLite, checks the attached record and receipts, validates every cited text span against the original record, and counts the reply's leading distinct complete source sentences with ICU English segmentation. Missing, ambiguous and too-short sources are non-deliveries. Their dispositions count as verified only when the corresponding evidence also supports them. Generic unsupported replies receive no delivery credit. The controls measure unintended grounding or activation. Some controls deliberately license unrelated story execution or an unbounded factual answer. The maximum request is reported separately.

| Original authored exact requests (12) | Baseline `3b50ca5` | First factual candidate | Candidate with exact-title precedence |
| --- | ---: | ---: | ---: |
| Correctly grounded | 0 | 8 | 8 |
| Verified exact deliveries | 0 | 0 | 2 |
| Verified missing | 0 | 2 | 2 |
| Verified ambiguous | 0 | 1 | 1 |
| Verified source too short | 0 | 0 | 2 |

The original panel became a regression set after its first candidate replay revealed missed lookups for article-bearing titles. The latest candidate verified excerpts for the Danube and the Bayeux Tapestry. Four exact requests stayed unsupported and one found a disambiguation heading with no independently scoreable prose. The heading produced a short-source disposition without delivery credit. The maximum request stayed unsupported.

A separate nine-case lexical-article panel was frozen before the article integration. The candidate grounded all six exact requests and delivered five independently verified excerpts. These include two exact titles with a capitalized leading article and two descriptions that use the article-stripped fallback after the exact title is missing. The remaining request was correctly reported missing. The baseline delivered zero. Across both panels, the candidate triggered zero false activations on 14 controls and returned the existing unbounded Saturn answer. All 33 turns had successful reader capture and zero final runtime errors.

The previously frozen 15 natural writing requests retained all unsupported replies. Fixed (340 turns), WildBench development (16), WildChat general (332) and WildChat conversation (333) matched the previous bounded-story replays on delivered replies, dispositions and automated checks. These results provide mechanistic checks on the installed pack. They do not estimate prevalence of factual sentence-bound descriptions, verify the truth of the original records or grade independently authored prose.

## Reproduce

Run from the repository root with the portable SQLite pack installed. The captured syntax is included. Use `--record` only to collect a new live BrainVSS snapshot.

```sh
mkdir -p .cache/factual-output
base=$(mktemp -d .cache/factual-output-3b50ca5.XXXXXX)
mkdir "$base/sop-to-action"
git archive 3b50ca5 | tar -x -C "$base/sop-to-action"
ln -s "$(realpath ../soplang-nlu)" "$base/soplang-nlu"

node --test eval/fixtures/factual-output/oracle.test.mjs
node eval/fixtures/factual-output/run.mjs --runtime "$base/sop-to-action" > .cache/factual-output/before.json
node eval/fixtures/factual-output/run.mjs > .cache/factual-output/after.json
node eval/fixtures/factual-output/run.mjs --articles --runtime "$base/sop-to-action" > .cache/factual-output/article-pinned.json
node eval/fixtures/factual-output/run.mjs --articles > .cache/factual-output/article-after.json
```
