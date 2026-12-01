# eval/intent — structural golden evaluation of the intent layer

This eval measures **intent detection**, not reply quality. Every utterance is replayed through
the real pipeline (`createSynthesizer` + one turn, default strategy `decision-table`) and the
result is scored on the wires the pipeline emitted: the `turn.intent` wires on the returned
circuit. The reply text is never inspected, and there is **no LLM anywhere** — every check is an
exact, deterministic assertion over wire attributes.

The intent layer itself is data: `knowledge/rules/intent/patterns.sop` (patterns) matched against
`knowledge/knowledge/lexicon/cues.sop` (cue phrases). A failing golden case is therefore usually a *data* bug —
a missing cue phrase or an over-broad condition — never a reason to special-case JS. That is the
intended fix path: add the cue, tighten the condition, re-run.

## Run it

```sh
node eval/intent/run-intent-eval.mjs
node eval/intent/run-intent-eval.mjs --group questions,negatives      # subset of groups
node eval/intent/run-intent-eval.mjs --strategy guided-synthesis      # any strategy, same checks
node eval/intent/run-intent-eval.mjs --nlu hmm-rules                  # offline NLU
```

Exit code is non-zero when any golden expectation fails. It prints a per-group table and writes:

- `eval/intent/last-run.md` — the score table plus every failure with the emitted intents
- `eval/intent/last-run.json` — the same, machine-readable (`groups.<id>.checks[*]`)

One fresh session is created per utterance (`synth.createSession()` then one `turn`), so the
assertion is about a single turn: state from earlier turns (e.g. a stated preference) cannot leak
in and mask a detection bug.

## Case file format

One file per group under `eval/intent/cases/`:

```md
# preferences — the user states how the agent should answer from now on

Case: preferences
## Utterances
1: Please keep your answers short from now on.
2: Keep it brief.

## Expected
- 1: state_pref arg.pref=max_sentences arg.val=2
- 2: state_pref arg.pref=max_sentences arg.val=2
```

Extra `#` lines above the header are prose for humans; the parser only reads `# <title>`,
`Case:`, `## Utterances` (`N: text`) and `## Expected` (`- N: ...`).

### What an expectation asserts

| Expectation | Meaning |
| --- | --- |
| `state_pref` | an intent of that kind must be emitted |
| `state_pref arg.pref=max_sentences arg.val=2` | that kind must be emitted **with** those args; the pairs are a subset check on that intent's own `arg.*` payload |
| `ask_question arg.q_kind=why, instruct arg.style=word_only` | both kinds in one turn (comma-separated blocks, each with its own args) |
| `none` | no `turn.intent` wire, or only `smalltalk` |

An **unexpected** non-`smalltalk` kind also fails the turn: a spurious intent is a defect in the
same way a missing one is. `smalltalk` is always tolerated, because it is the fallback kind that
says "nothing more specific applies".

## The negative convention (important)

`sop-to-action` chats with the user; most turns are ordinary statements. The convention this eval
encodes:

> A general statement about the world, with **no self marker** (`I`, `my`, ...) and **no knowledge
> cue** (`did you know`, `my name is`, `I live in`, `I love ...`), is **smalltalk**, NOT
> `add_knowledge`.

So `The sun is hot.` and `Lighthouses are usually painted white.` are negatives, while
`Did you know that lighthouses use Fresnel lenses?` and `My name is Eliza.` are `add_knowledge`.
Knowledge adds require explicit evidence, because wrongly filing a remark as a fact pollutes the
memory that later answers read. The same reasoning makes `What if the tide never came in?` a
question rather than a `state_rule`.

## Groups

| Group | Files | What it pins down |
| --- | --- | --- |
| `preferences` | `preferences.md` | `state_pref` payloads (`max_sentences`, `pref.followups`), incl. "from now on" variants |
| `rules` | `rules.md` | `state_rule` from rule markers (`remember that`, `rule`, `whenever`, `as a rule`) |
| `knowledge` | `knowledge.md` | `add_knowledge` from knowledge cues and self disclosures |
| `questions` | `questions.md` | `ask_question` with its resolved `arg.q_kind` payload |
| `instructions` | `instructions.md` | `instruct` styles, alone and combined with a question (multi-intent) |
| `corrections` | `corrections.md` | `correct` repairs |
| `greetings` | `greetings.md` | `greet` |
| `negatives` | `negatives.md` | `none` for open remarks about the world (`smalltalk` at most) |

The chat eval (`node eval/run-eval.mjs`, and demo-chat's `/eval`) is a different, reply-level eval;
this one asserts the intent wires underneath it.
