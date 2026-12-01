# M6 — the `ensemble` strategy: five candidates, one data-driven pick

The five engines answer the same turn in 17–84 ms each and they agree on the front end (spell
bridge, `soplang-nlu`, the circuit, `lex.bind`, `interpret.*`) but disagree on the plan, the
findings they publish and the text that reaches `chat.reply`. That disagreement used to be a
matter of taste: a host picked one engine with `--strategy` and lived with its weaknesses.

`ensemble` turns the disagreement into a measurement. It formalizes the turn **once**, runs every
enrolled member on that same formalization, scores each candidate with the **no-LLM metrics that
already judge the system** (`eval/metrics/index.mjs`), and returns the winner's `chat.reply`
verbatim. Membership, priority order, metric weights, the strict-answer rule, the brevity rule,
the tie-break — all of it is data in `knowledge/rules/ensemble/`. The strategy composes no text
and holds no member list.

It is also the demo CLI's default strategy: bare `npm run chat` starts in ensemble mode,
`--strategy guided-synthesis` (or `/4`, `/guided`) still selects one engine.

## One turn

```
turn text
  → NLU + intent cues, ONCE                       src/index.mjs  (session.turn)
  → shared formalization: one Circuit             soplang-nlu → Circuit.fromSop
  → for each ensemble.member, in priority order:  src/strategies/ensemble.mjs
        fork the formalization, own session seat,
        run that engine's .run(circuit, ctx)      src/strategies/*.mjs
        candidate = {strategy, priority, circuit, session, text: replyText(circuit)}
  → score every candidate                         eval/metrics/index.mjs  createMetricScorer
        fluency (trigram KN LM), coherence (VSA), weird, repeat (same weights the eval uses)
  → rank by the active ensemble.policy wires      knowledge/rules/ensemble/policy.sop
        strict compliance → brevity compliance → composite naturalness → member priority → seeded tie
  → the winner's circuit is the turn              winner.circuit.recordTrace({phase:'ensemble', pick, reason})
  → the winner's session seat replaces the live session (losers' learnings are discarded)
```

`src/index.mjs` still runs the shared pipeline after the strategy returns (`interpret.intent`,
`applyStatePrefIntents`, the `reply1` read, `commitTurnToSession`), so an ensemble turn is a normal
turn with a normal `chat.reply` at the end.

## The data

`knowledge/rules/ensemble/members.sop` — one `ensemble.member` wire per engine:

| key | meaning |
| --- | --- |
| `strategy` | the member engine (the wire's identity). The schema's enum lists the five engines and **not** `ensemble`, so a self-membership wire is rejected at load time — the recursion guard is a schema violation, not a runtime check. |
| `priority` | the declarative tie-break: higher wins when the policy's own criteria cannot separate two candidates. |
| `enabled` | `false` keeps a member documented but out of the run. |
| `note` | for the supervisor; never read by the picker. |

`knowledge/rules/ensemble/policy.sop` — one `ensemble.policy` wire per selection rule. `kind` is
the policy family (closed vocabulary) and every number and reason code lives in that wire's
`param.*` slots:

| kind | active when | what it decides |
| --- | --- | --- |
| `strict` | the turn bound the `final_answer` cue ("answer with a single word", "just the number") | compliance = at most `param.max_sentences` sentences and at most `param.max_first_words` words in the first sentence; compliant candidates get `param.reward`, others `param.penalty` |
| `short` | the turn bound the `pref_brevity` cue ("keep it short") | compliance = within `param.max_sentences` / `param.max_words`; every candidate is scaled by `param.word_weight` x word count, so among compliant candidates the shortest wins |
| `scoring` | always | the composite: `param.weight.fluency` · fluency + `param.weight.coherence` · coherence − `param.penalty.weird` / `param.penalty.repeat`, minus `param.penalty.sentence` per sentence past `param.free_sentences` (padding has a price) |
| `priority` | always | the `ensemble.member` priority order |
| `tie_break` | always | a seeded draw, so even an exact tie is reproducible per seed |

The `reason` slot of the decisive wire is the short code the 💭 line and the turn meta report.

Compliance outranks naturalness on purpose. On a "answer with a single word" turn a padded reply
can easily beat the bare one on fluency and coherence; if the composite score were ranked first the
constraint would be a nudge instead of a constraint. Ranking `strict` first means a compliant
candidate wins even when its metrics are far worse — which is what the user asked for.

## Determinism

Same input + same seed → same pick. The picker reads no clock and calls no random source: the only
randomness is one `tie` key per candidate, drawn from the turn's seeded rng
(`createRng(ctx.rng.int(...))`), and each member gets its own derived seed so a member cannot
perturb the others. `test/ensemble-strategy.test.mjs` replays the same three turns twice and
asserts identical `{reply, pick, reason}`.

## NLU runs once

The members do not re-parse. They receive the circuit the host built from the single NLU parse, and
each one gets a **fork** of it (a member may rewrite its circuit in place — the decision table
does). The test wraps the NLU reader in a counter and asserts exactly one formalization per turn,
whichever entry point the host chose (`parse` for one sentence, `parseDiscourse` for a
multi-sentence turn).

## Preferences

Candidates already carry the preferences the `chat.reply` path applied (tone, rotation, sentence
budget, answer-first, follow-ups). The picker adds the turn-level layer: an explicit "keep it
short" from the user activates the `short` policy through its cue, so the pick moves to the
shortest compliant candidate. That is a wire, not a JavaScript branch.

## Cost

Measured on 2026-12-01, seed 101, memory storage, spaCy, warm process:

| turn | total | members | scoring |
| --- | --- | --- | --- |
| greet (first turn, includes spaCy warm-up) | 380 ms | 118.6 ms | 44.6 ms |
| thanks | 142 ms | 6.6 ms | 1.7 ms |
| "How many moons does Mars have? Answer with just the number." | 215 ms | 45.7 ms | 2.2 ms |
| "Can penguins fly? Answer with a single word: yes or no." | 393 ms | 64.5 ms | 6.0 ms |
| proofread request | 171 ms | 37.8 ms | 1.6 ms |
| "Who was Marie Curie?" | 129 ms | 7.9 ms | 3.3 ms |

Five sequential members plus scoring stay well under the 500 ms per-turn budget. The expensive
piece is not the ensemble: it is whichever member runs the widest synthesis (`guided-synthesis`
accounts for most of the member time), and running the five sequentially costs roughly one guided
synthesis plus a few milliseconds of the narrow engines.

## Diagnostics

The demo CLI's 💭 line reports the ensemble's own shape:

```
💭 ... · members 5 · pick beam-kernel (priority) · 212ms
```

and `/thinking` prints every candidate with its time, composite score and error (if any), with a
`*` on the winner. The turn meta carries the same record:

```js
{ strategy: 'ensemble', pick: 'beam-kernel', reason: 'priority',
  ensemble: { members: [{ strategy, priority, ms, text, metrics, quality, error }],
              membersMs, scoreMs, ms, activePolicies, pick: { strategy, reason, quality, sentences } } }
```

## Tests

`test/ensemble-strategy.test.mjs`:

- membership and priority order come from `members.sop` (a different data file yields a different
  membership), plus the `ens` / `6` aliases and `ensemble` first in `AVAILABLE_STRATEGIES`;
- the schema rejects `strategy=ensemble` on an `ensemble.member` wire (`kind: domain`) — the
  recursion guard;
- the strict policy activates only on its cue and makes the compliant candidate win, even when the
  padded candidate's metrics are far better; the seeded tie is reproducible;
- a real turn scores the members, returns a winner **verbatim** (the reply is one candidate's own
  text, and it is the candidate the meta names) and the winning circuit validates;
- NLU parses once per turn;
- the same turns pick the same candidates across two runs.

## Known edges

- Every member answers through the shared `chat.reply`, so on many turns the five candidates are
  near-identical. The ensemble then decides on small differences (padding, a follow-up sentence) and
  the `reason` reads `quality` or `priority` rather than a constraint. That is the honest signal: the
  engines did not disagree about the content, only about the shape.
- No member emits a bare token for "answer with a single word", so `strict` compliance is currently
  measured and reported but rarely decisive — the winner is the crispest non-compliant candidate.
  The fix belongs to the reply path (an instruction style), not to the picker.
- Scoring loads the fluency LM and the VSA index once per process (`createMetricScorer` is shared).
  A process that never runs an ensemble turn pays nothing; the first ensemble turn pays the load.
