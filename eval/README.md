# sop-to-action — Chat Evaluation (turn-by-turn)

This folder contains the **file-based, turn-by-turn chat evaluation system** for
sop-to-action. Each case is a small scripted conversation; the runner replays the
user turns **one by one through a single live session per strategy**, so we can
measure:

- **context keeping** — does the assistant remember the name, facts, and focus
  stated earlier in the same conversation?
- **preference adherence** — does it respect the likes/style the user expressed?
- **knowledge use** — are answers grounded in the sop-knowledge-worlds catalog
  (honest, no invention)?

Scoring is **automatic and needs no LLM**: strict checks on the final single-word
answers (the answer token must lead the reply and the reply must stay short).
**LLM supervision is optional**: a judge scores naturalness and correctness 1-10
per case and per strategy from generated judge tasks.

## Layout

```
eval/
  run-eval.mjs            the runner (npm run eval:chat)
  apply-judge-scores.mjs  merges judge scores (npm run eval:judge:apply)
  README.md               this file
  cases/<case-id>/
    chat.md               the scripted user turns (source of truth)
    expected.md           auto checks + judge hints
    response.md           WRITTEN BY THE RUNNER — last run's final ANSWERS per strategy (no transcripts)
  judge/
    tasks/<case>.<strategy>.md   WRITTEN BY THE RUNNER — LLM judge tasks (the full transcript lives here)
    scores.json                  WRITTEN BY THE LLM JUDGE — 1-10 scores
  last-run.json           WRITTEN BY THE RUNNER — machine-readable results of the last run
  last-run.md             WRITTEN BY THE RUNNER — human-readable report of the last run
```

The last run is always kept at the eval root and is displayable from the demo chat
with the `/eval` command.

## Case files

A case is a folder `eval/cases/<case-id>/` containing `chat.md` and `expected.md`
(`response.md` is generated). Conversations should have ~20 user turns and **end
with questions answerable with a single word** — yes/no, a number, or a fixed
word/phrase — so the final answers can be checked exactly.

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
- ` accept: <alt1>|<alt2>` — optional accepted alternatives on the same line.
- `## Judge hints` — free text passed verbatim to the LLM judge.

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
- Each line is the reply's **first sentence only** — the part the check looked at,
  not the whole reply — followed by its verdict tag: `[PASS]`, `[FAIL]`, or
  `[FAIL: near-miss]` (the answer token was in the first sentence but the reply ran
  longer than 2 sentences).
- Turns that are not auto-checked are **not** listed.
- `Auto: p/t` is the passed/total count of the auto checks for that section.
- Full transcripts are **not** written here. They live in the judge task files
  (`eval/judge/tasks/*.md`), which are the only artifacts that carry them.

## Auto-check semantics (no LLM)

`normalize(text)` = lowercase, trim, strip surrounding quotes and trailing
punctuation (`.!?;:,`) and whitespace; internal whitespace collapses to single
spaces. Numbers are compared numerically when both sides parse as a number
(digits only — no number words).

A checked turn **PASSES** when the reply, taken exactly as returned by
`session.turn(text).reply`, satisfies **both** conditions:

1. **Brevity** — the reply has **at most 2 sentences** (`splitSentencesClean`).
2. **Content** — the expected answer, or one of its `accept` alternatives, appears
   as a **standalone token** inside the **first sentence**: the reply's first
   sentence is split into word tokens (on every non-alphanumeric character) and
   compared token-by-token with the target's tokens, case-insensitively, with
   digits compared numerically. "Standalone" means word-boundary delimited, so
   expected `no` does not match `Nope` or `Not really`, and expected `2` does not
   match `2024` or `2.5`. A multi-word target such as `mars has 2 moons` matches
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
node eval/run-eval.mjs [--cases all|id1,id2] [--strategies all|csv] [--nlu csv] [--seed N]
```

- `--cases all|id1,id2` — which cases to replay (default `all`, discovered under
  `eval/cases/`).
- `--strategies all|csv` — which synthesis strategies to run (default `all`:
  decision-table, beam-kernel, horn-regression, guided-synthesis, episodic-qud).
- `--nlu csv` — NLU strategy/strategies (default `spacy`); multiple values run the
  full matrix, one shared NLU reader per value.
- `--seed N` — seed for the synthesizer sessions (default `101`).

For each NLU strategy the runner creates **one shared reader** and passes it to
every synthesizer. For each (case, strategy) it creates a **fresh synthesizer and
session** and replays the case's turns **sequentially** — the same session for the
whole conversation, which is how context/preference keeping is measured. After the
run it writes, in order: `response.md` per case, `last-run.json`, `last-run.md`,
and the judge tasks (clearing stale tasks in `eval/judge/tasks/` first).

The runner prints progress lines and a final summary table. Pure functions
(`parseChatMd`, `parseExpectedMd`, `normalizeAnswer`, `tokenizeAnswer`,
`checkFinalAnswer`, `formatFinalAnswerLine`, `buildResponseMd`, `buildLastRunMd`, …)
are exported from `eval/run-eval.mjs` for reuse and testing.

## Judge flow (optional LLM supervision)

1. `npm run eval:chat` writes `eval/judge/tasks/<case>.<strategy>.md` — one task
   per case × strategy containing the full transcript (the only artifact that
   carries it), the Judge hints, the machine-checked auto results (context only),
   and instructions.
2. An LLM judge reads each task and scores:
   - **naturalness 1-10** — conversational flow, non-repetition, natural phrasing,
     respect for stated style preferences.
   - **correctness 1-10** — factual grounding, honest abstention instead of
     invention, respect for context, and final-answer discipline.
3. The judge merges its verdicts into `eval/judge/scores.json` (create or update,
   keep other entries):
   `{"<case>": {"<strategy>": {"naturalness": 7, "correctness": 8, "note": "…"}}}`
4. `npm run eval:judge:apply` fills `naturalness`/`correctness`/`judgeNote` in
   `eval/last-run.json` and regenerates `eval/last-run.md`.

No LLM is ever called from node — the judge is a human-prompted/external LLM step.
The judge reads the transcript from the task file; `response.md` only holds the
answers. If the run evaluated several NLU engines, the judge may also produce a
per-NLU nested `scores.json` (`{"<nlu>": {"<case>": {…}}}`); a flat `scores.json`
applies to the first NLU of the run.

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
per-strategy averages of naturalness/correctness, and a legend of the 1-10 scales.

## `/eval` in the demo chat

The demo chat (`npm run chat`) has an `/eval` command that prints the last run:
timestamp, seed, NLU, per case × strategy auto passed/total, naturalness and
correctness (`—` when not judged yet), and per-strategy averages. If no run exists
yet it prints ``Nicio rulare de eval — rulează mai întâi `npm run eval:chat`.``

## Seed case

`eval/cases/smoke/` is the seed case: 4 turns covering greeting, name/preference
memory, penguin knowledge, and a number question. Turns 3 (`no`, accept `nope`)
and 4 (`2`, accept `two`) are auto-checked — both must be answered with the bare
token in a reply of at most 2 sentences. Use it as the template for new cases.

## Tests

`test/eval-infra.test.mjs` covers the parsers, the auto-check semantics, and the
judge-score merge (including the CLI, on a temp directory). The end-to-end test
replays the smoke case through the live NLU and is opt-in because it is slow:

```
RUN_EVAL_E2E=1 node --test test/eval-infra.test.mjs
```
