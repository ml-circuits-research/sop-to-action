# sop-to-action — Chat Evaluation (turn-by-turn)

The default full run also replays a new 1% sample of 20,000 external English conversations. The independent fixed WildBench panel, replay seeds, reports and coverage limits are documented in the [external evaluation guide](external/README.md).

This folder contains the **file-based, turn-by-turn chat evaluation system** for
sop-to-action. Each case is a small scripted conversation; the runner replays the
user turns **one by one through a single live session per strategy**, so we can
measure:

- **context keeping** — does the assistant remember the name, facts, and focus
  stated earlier in the same conversation?
- **preference adherence** — does it respect the likes/style the user expressed?
- **knowledge use** — are answers grounded in the sop-knowledge-worlds catalog
  (honest, no invention)?

Scoring is **automatic and needs no LLM**. Cases can check short answers,
required or forbidden phrases, and reply length on any turn.
**LLM supervision is optional**: a judge scores naturalness and correctness 1-10
per case and per strategy from generated judge tasks.

## Layout

```
eval/
  run-eval.mjs            the runner (npm run eval:chat)
  rescore-eval.mjs        checks saved conversations (npm run eval:rescore)
  apply-judge-scores.mjs  merges judge scores (npm run eval:judge:apply)
  README.md               this file
  cases/<case-id>/
    chat.md               the scripted user turns (source of truth)
    expected.md           auto checks + judge hints
    response.md           WRITTEN BY THE RUNNER — last run's final ANSWERS per strategy (no transcripts)
  judge/
    tasks/<case>.<strategy>.md   optional LLM judge tasks
    scores.json                  WRITTEN BY THE LLM JUDGE — 1-10 scores
  wire/last-run.json      public wire results and full transcripts
  wire/last-run.md        public wire report
  last-run.json           historical strategy results and full transcripts
  last-run.md             historical strategy report
```

In the demo chat, `/eval` displays the saved report for the selected engine. Use `--report-dir DIR` to save an experiment separately.

## Case files

A case is a folder `eval/cases/<case-id>/` containing `chat.md` and `expected.md`
(`response.md` is generated). Use enough turns to exercise the behavior under
test. The eight-turn `classroom-moon-cards` case checks follow-up questions across
topic switches, a factual correction, and a request for a bare number.

### `chat.md`

Markdown with a header, then a `## Turns` section. Only lines matching an
unsigned integer followed by `:` inside the Turns section are turns (turn numbers
are used by the auto checks):

```
# Smoke case
Case: smoke
Focus: greeting, name memory, penguin knowledge

## Turns
1: Hi! I am Andrei and I love astronomy.
2: Can penguins fly? Answer with a single word: yes or no.
```

Cases that reproduce a demo CLI conversation can add `Input: cli` to the
header. The runner follows the selected CLI engine's input settings. Wire uses the original text. The legacy ensemble uses hybrid spelling. Runs keep
the original user text and record `cleanText` when spelling changes it.

### `expected.md`

Markdown with an `## Auto checks` section and a `## Judge hints` section:

```
# Expected — smoke
## Auto checks
- turn 2 expects: no accept: nope
## Judge hints
- The assistant should greet warmly and acknowledge Andrei's love of astronomy.
- Turn 2 must be grounded in k.animals (a penguin cannot fly) — honest, no invention.
```

- `- turn <N> expects: <answer>` — the checked answer for turn `N`.
- `- turn <N> exact: <answer>` — compare the whole reply, allowing case,
  whitespace, surrounding quotes and final punctuation to vary. Use an
  alternative if a spelled-out number is also acceptable.
- `- turn <N> contains: <phrase>` — require the phrase anywhere in the reply
  as consecutive whole words.
- `- turn <N> excludes: <phrase>` — require a nonempty reply with none of the
  listed phrases. Phrase checks compare words and cannot infer meaning or negation.
- `- turn <N> min sentences: <count>` and `max sentences: <count>` require a
  nonempty reply within the specified bounds. Each line counts as one check.
- `- turn <N> min words: <count>` sets a lower bound using whole-word tokens.
  `- turn <N> longer than turn: <earlier turn>` compares two delivered replies in the same conversation. Missing comparison evidence is unscored. Both checks measure length only.
- `- turn <N> source shard: <shard>` requires a sourced finding in the spoken
  reply. A trailing slash matches a shard prefix, such as `culture/`.
- `- turn <N> finding kind: <kind>` requires a finding of that type whose
  text is delivered in the reply. Text from findings that were only generated
  internally does not count.
- ` accept: <alt1>|<alt2>` — optional accepted alternatives on the same line.
- `## Judge hints` — case-author notes for inspecting a disagreement after scoring.

### `response.md` (runner-generated, overwritten each run)

**The answers, judgeable without any LLM.** Header `Run: <ISO timestamp> | seed <N>`,
then one section per (strategy, NLU) with the auto-checked turns only and the
per-section auto tally:

```
Run: 2025-01-01T00:00:00.000Z | seed 101

## decision-table (nlu: spacy)

Final answers:
- turn 3: No — even though penguin is a bird, penguin cannot fly (penguin can swim). [FAIL: near-miss]
- turn 4: 2. [PASS]

Auto: 1/2
```

- The heading is always `## <strategy> (nlu: <nlu>)`, so runs with several NLU
  engines stay unambiguous.
- Legacy `expects` checks show the first sentence. New check types display the
  criterion and whole reply. Both show a verdict tag: `[PASS]`, `[FAIL]`, or
  `[FAIL: near-miss]` (the answer token was in the first sentence but the reply ran
  longer than 2 sentences).
- Turns that are not auto-checked are **not** listed.
- `Auto: p/t` is the passed/total count of the auto checks for that section.
- Full transcripts live in `last-run.json` and in optional judge task files.

## Legacy `expects` semantics

`normalize(text)` = lowercase, trim, strip surrounding quotes and trailing
punctuation (`.!?;:,`) and whitespace; internal whitespace collapses to single
spaces. Numeric tokens compare as signed decimal values. Spelled-out numbers
need an explicit alternative.

A checked turn **PASSES** when the reply, taken exactly as returned by
`session.turn(text).reply`, satisfies **both** conditions:

1. **Brevity** — the reply has **at most 2 sentences** (`splitSentencesClean`).
2. **Content** — the expected answer, or one of its `accept` alternatives, appears
   as a **standalone token** inside the **first sentence**: the reply's first
   sentence is split into Unicode words and numeric tokens and compared
   token-by-token with the target's tokens. "Standalone" means word-boundary delimited, so
   expected `no` does not match `Nope` or `Not really`, and expected `2` does not
   match `2024`, `2.5`, or `-2`. Token and phrase checks compare signed decimals
   numerically. Use `exact` to require a specific representation, such as `2`
   instead of `2.0`. A multi-word target such as `mars has 2 moons` matches
   only when that whole word run appears consecutively.

The two rules are independent and both are required — that is the "answer with a
single word / just the number" discipline the last turns of a case ask for. For
example, for expected `2` the reply `Mars has 2 moons. Fun detail: it is a rocky
planet. Would you like to know more?` **fails**: the token `2` *is* standalone in
the first sentence (rule 2 holds), but the reply is three sentences (rule 1 fails).
The failure is recorded as a **near-miss** (`{ ok: false, matched: null, near: true }`
and `[FAIL: near-miss]` in `response.md`), because the model knew the answer and
only failed to stop.

Format is tolerated: casing, punctuation, and extra words *inside the first
sentence* are fine (`Noted, 45 it is, nice.` passes for `45`), and a second
sentence is allowed as long as the answer leads the reply. Only content and
brevity are strict; the answer must not be buried in a later sentence (there is no
last-sentence matching any more).

## Runner

```
npm run eval:chat
node eval/run-eval.mjs [--cases all|id1,id2] [--strategies default|all|legacy-all|csv] [--nlu csv] [--seed N] [--no-write] [--judge-tasks]
```

- `--cases all|id1,id2` — which cases to replay (default `all`, discovered under
  `eval/cases/`).
- `--strategies default|all|legacy-all|csv` selects the public `wire` engine,
  all available engines, the six historical reference engines, or an explicit list.
- `--nlu csv` — NLU strategy/strategies (default `spacy`); multiple values run the
  full matrix, one shared NLU reader per value.
- `--seed N` — seed for the synthesizer sessions (default `101`).
- `--no-write` — print scores and failed answers without updating artifacts.
- `--judge-tasks` — write the optional judge prompts and transcripts during a run
  that writes artifacts.

To replay a short conversation with the offline parser:

```sh
npm run eval:chat -- --cases classroom-moon-cards --strategies decision-table,guided-synthesis --nlu hmm-rules --no-write
```

For each NLU strategy the runner creates **one shared reader**, reusing successful
parses of identical text for the duration of the run. For each (case, strategy)
it creates a **fresh synthesizer and
session** and replays the case's turns **sequentially** — the same session for the
whole conversation, which is how context/preference keeping is measured. After the
run it writes `response.md` per case, `last-run.json`, and `last-run.md` unless
`--no-write` is set.

The runner prints progress lines and a final summary table. Pure functions
(`parseChatMd`, `parseExpectedMd`, `normalizeAnswer`, `tokenizeAnswer`,
`checkFinalAnswer`, `formatFinalAnswerLine`, `buildResponseMd`, `buildLastRunMd`, …)
are exported from `eval/run-eval.mjs` for reuse and testing.

## Rescore saved replies

```sh
npm run eval:rescore
npm run eval:rescore -- --legacy
npm run eval:rescore -- --run path/to/saved-run.json
```

The default opens the current wire report in `eval/wire/last-run.json`.
`--legacy` opens `eval/last-run.json`, and `--run` accepts a different saved file.
The command applies the current case checks to replies in a saved run and prints
the results without invoking NLU or synthesis or changing the saved run. Replay
the case when its input profile or the order, number, or text of the user turns
has changed. Legacy reports contain replies only for previously checked turns
and lack a complete conversation to verify.

Wire answer-check counts by outcome are rescored using the current checks.
Execution evidence and scores from a prior judge retain their saved values.

A missing saved reply and missing source evidence produce separate diagnostics.
Both leave the affected check unscored and exclude it from the denominator. A
saved empty findings list means the reply had no qualifying evidence and counts
as a failed evidence check. Older transcripts with source-only lists can still
score shard checks, but cannot score finding kinds. Other reply checks can
still use that turn's saved text.

## Judge flow (optional LLM supervision)

1. `npm run eval:chat -- --judge-tasks` writes `eval/judge/tasks/<case>.<strategy>.md`
   with the complete transcript and a common scoring rubric. The judge reads the exchange before seeing automatic results or case-author hints.
2. An LLM judge reads each task and scores:
   - **naturalness 1-10** — conversational flow, non-repetition, natural phrasing,
     respect for stated style preferences.
   - **correctness 1-10** — factual grounding, honest abstention instead of
     invention, respect for context, and final-answer discipline.
3. The judge merges its verdicts into `eval/judge/scores.json` (create or update,
   keep other entries for the same run):
   `{"<nlu>": {"<case>": {"<strategy>": {"runAt": "<timestamp from task>", "naturalness": 7, "correctness": 8, "note": "turns and observations"}}}}`
4. `npm run eval:judge:apply` fills `naturalness`/`correctness`/`judgeNote` in
   `eval/last-run.json` and regenerates `eval/last-run.md`.

No LLM is ever called from node — the judge is a human-prompted/external LLM step.
The judge reads the transcript from the task file; `response.md` only holds the
answers. If the run evaluated several NLU engines, the judge may also produce a
per-NLU nested `scores.json` (`{"<nlu>": {"<case>": {…}}}`); a flat `scores.json`
applies to the first NLU of the run. Entries carrying a different run timestamp are skipped. Historical entries without a timestamp can still be applied explicitly to their original run.

## Last-run files

`eval/last-run.json` (machine-readable):

```json
{
  "runAt": "2025-01-01T00:00:00.000Z",
  "seed": 101,
  "nlu": ["spacy"],
  "strategies": ["decision-table", "guided-synthesis"],
  "cases": ["smoke"],
  "results": {
    "spacy": {
      "smoke": {
        "decision-table": {
          "auto": {
            "passed": 1,
            "total": 2,
            "checks": [
              { "turn": 3, "expected": "no", "actual": "No. …", "ok": true },
              { "turn": 4, "expected": "2", "actual": "Mars has 2 moons. …", "ok": false, "near": true }
            ]
          },
          "transcript": [
            { "n": 1, "user": "Hi, I am Andrei and I love astronomy.", "assistant": "Hi, Andrei." },
            { "n": 2, "user": "I also like penguins.", "assistant": "Penguins are fascinating." },
            { "n": 3, "user": "Can penguins fly? Answer with a single word: yes or no.", "assistant": "No." },
            { "n": 4, "user": "How many moons does Mars have? Answer with just the number.", "assistant": "Mars has 2 moons. Phobos and Deimos orbit Mars. Both are small." }
          ],
          "naturalness": null,
          "correctness": null,
          "judgeNote": ""
        }
      }
    }
  }
}
```

`eval/last-run.md` (human-readable): run metadata, a table with one row per case
and one column per strategy (`auto x/y · nat N · corr N`, `—` when missing),
per-strategy automatic pass totals and rates, averages of available judge scores,
and a legend of the 1-10 scales.

## `/eval` in the demo chat

The demo chat (`npm run chat`) has an `/eval` command that prints the last run:
timestamp, seed, NLU, per case × strategy auto passed/total, naturalness and
correctness (`—` when not judged yet), and per-strategy totals and averages. If no
run exists yet, it prompts you to run `npm run eval:chat`.

## Seed case

`eval/cases/smoke/` is the seed case: 4 turns covering greeting, name/preference
memory, penguin knowledge, and a number question. Turns 3 (`no`, accept `nope`)
and 4 (`2`, accept `two`) are auto-checked — both must be answered with the bare
token in a reply of at most 2 sentences. Use it as the template for new cases.

## Tests

`test/eval-infra.test.mjs` covers the parsers, auto-check semantics, rescore
coverage, and judge-score merge. The end-to-end test
replays the smoke case through the live NLU and is opt-in because it is slow:

```
RUN_EVAL_E2E=1 node --test test/eval-infra.test.mjs
```

### Wire prototype evaluation

An unfiltered run evaluates the same `wire` engine as the public chat on the
fixed cases and a 1% WildChat sample. Wire admits raw input directly, while the
historical CLI path uses the hybrid spell bridge. Use `--strategies legacy-all`
for the historical matrix or `--strategies all` for a combined fixed matrix
and a wire/ensemble comparison on the same external sample. The fixed wire
reports go to `eval/wire/` and the external wire reports go to
`eval/external/wire/`. Reference comparison reports are kept separately.
Both runners accept `--report-dir DIR` for a separate publication directory.
`/eval wire` and `/eval legacy` select the corresponding saved report in chat.

```bash
npm run eval:chat -- --sample-seed ff0419964f46b060
npm run eval:chat -- --strategy wire --no-external
```

For each stage, the reports count passing audits over applicable audits for
input readiness, output attribution, and patch replay equality. They also
count observed stalls and typed input-to-result links. Selected-reply
lineage records stage handoffs. A separate behavior table separates checks on
answered and unsupported turns and counts task results delivered with
spoken evidence. Patch replay checks the recorded transitions
against the final store. It does not independently re-run native tools.
A structurally valid unsupported reply remains an unsupported reply.

Add `--blind-review 1` or `--blind-review 2` to prepare a small external
review queue when explicit checks are sparse. The first transcript is
selected by a saved-seed hash. An optional second prioritizes a higher
naturalness proxy despite unsupported behavior or a failed format or content
check. The review file contains the
user/assistant turns with anonymous labels. The run data retains the case
mapping and selection reason. The runner neither performs nor requires a
judge review, and the selected cases cannot support a corpus-wide estimate.

## Comparing brainVSS and spaCy

The synthesizer, demo and historical fixed-suite command default to spaCy. The public reader adapter also loads brainVSS. The formalizer project lists brainVSS as its priority. For new rule-development checks run both readers on the same inputs and preserve their names in the report. In the chat, use `/nlu brainvss`. Separate report directories keep comparisons from overwriting the default report.

```sh
node eval/run-eval.mjs --nlu brainvss,spacy --no-external --report-dir .cache/eval-reader-comparison
node eval/diagnostics/planning-acceptance.mjs --reader brainvss
```

On `f419dc5`, with upstream `soplang-nlu` at `6caec66`, both readers received the same 27 conversations and seed 101. All 340 answer strings and typed outcomes matched. Both passed 37/184 behavioral checks and delivered 14/340 task results. The upstream formalizer's own benchmark measures syntax on a different population. Our adapter currently admits the first proposed circuit. In two live interventions on the opening Bibi question and a request for a numbered date digest, brainVSS proposed two readings of each input. Replaying each reading gave the same result for that particular turn. The two-reader planning panel passed the same three of four cases with each reader. The requested date-filtered numbered digest remained unsupported. These samples do not establish equivalence on other requests. [brainVSS fixed report](comparison/brainvss/last-run.md) · [Compressed replay evidence](comparison/brainvss/last-run.json.gz) · [brainVSS planning panel](comparison/brainvss/planning-brainvss.json) · [spaCy planning panel](comparison/brainvss/planning-spacy.json)
