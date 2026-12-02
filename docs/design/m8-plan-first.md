# M8 — Plan-first requests: goal → skeleton → capability-tagged expansion

The owner's architecture: a request initializes an intermediate GOAL; the goal emits a
plan skeleton; skeleton steps expand by matching capability tags against the op registry
(search, not switch); tools produce wires toward the common chat.reply. External review
(GLM 5.3, recorded in this design) established the load-bearing facts: the HTN engine
already existed from P1 (plan.emit_step, plan.refine_next, the g_refine spec) — this
milestone ACTIVATES it on the live request path, converges the three parallel routing
systems into one, and makes capability gaps machine-readable.

## The stages (visible live via /debug)

```
utterance → NLU cues (lexicon) → turn.intent (patterns, data)
          → goal.synthesize (pre_op on g_plan): intent + goal-maps.sop ⇒ plan.goal
            (kind, topic, artifact, constraints)
          → skeleton: plan.template wires (goal kind ⇒ ordered steps with `requires` tags)
          → g_refine (priority 85, maxWaves 24): plan.refine_next matches each step's
            requires against op.decl `provides` tags — EXACT set intersection, first
            match by declared priority; the chosen op NAME lands on the step's `cap`
          → execution: ops produce solve.finding / artifact wires
          → chat.reply realization (discourse patterns + preferences)
```

No satisfying op ⇒ the step is `blocked` and a `plan.gap` wire cites what was required
and which ops the registry scan found nearest; realization renders the enumeration from
data slots (`{capability}`, `{nearest}`, `{alternatives}`) — the sentence is never the
source of truth about what the system can do.

## The data (all of it; zero strategy-specific schemas)

- `provides` capability tags on every op in `knowledge/tools/ops.sop` (closed vocabulary
  in `schemas/w.s2a.op.schema.sop`) + `priority` for deterministic tie-breaking
- `knowledge/rules/plan/goal-maps.sop` — many-to-few intent→goal mapping keyed on task
  SHAPE (proofread|rewrite|outline|extract → one transform_text row); unmapped intent
  kinds are not silently dropped, they fail loudly (parity)
- `knowledge/rules/plan/templates.sop` — per-goal-kind skeletons; `unsatisfiable=<reason>`
  is the honest-capability DECLARATION for a whole template
- `knowledge/rules/discourse/patterns.sop` — the `capability_gap` realization family
- The intent patterns (`knowledge/rules/intent/patterns.sop`) say WHAT is asked, never
  HOW: no tool names in detection data (the goal map is the only place intents name tools)

## Startup loudness (the parity assertions)

Two parity checks crash the boot with precise instructions:
1. op.decl parity (pre-existing, extended): every declared op is registered, and now —
2. plan capability parity: every `requires` in goal maps/templates is provided by some op
   OR explicitly declared `unsatisfiable`; every op carries at least one `provides` tag.
   Without this, gaps go silent and you are back to canned declines.

## Ensemble integration (M6 update)

The plan is computed ONCE on the shared circuit BEFORE members fork — members consume the
same skeleton (their own plan glue is retired). A `blocked` plan is judged on COMPLIANCE
(does the candidate realize the enumeration?) not naturalness — the picker must never
reward the best-written dodge. The policy lives in `knowledge/rules/ensemble/policy.sop`.

## The five gates — all verified on the landing tree

1. **DATA-ONLY-DIFF**: `translate` (present in the intent enum, previously dead) lands
   end-to-end as pure data: cue → intent → goal map → skeleton → `unsatisfiable` →
   blocked enumeration with nearest ops. Live: "translate this to Romanian: ..." →
   "I don't have a tool for translate yet — no op in my catalog provides it. What I
   can do nearby: transform, summarize, proofread." — zero .mjs edits for the route.
2. **STARTUP LOUDNESS**: removing an op's tags crashes with
   "plan capability parity check failed: ops without any provides capability tag ...:
   lex.bind"; removing a template's unsatisfiable crashes with "goal map goal_translate
   requires translate_text (no op provides it; declare unsatisfiable=<reason> ...)".
3. **ENUMERATION IS DERIVED**: adding `provides=translate_text` to an existing op
   changes the answer (the gap disappears, the request dispatches) with the pattern
   untouched; removing the tag restores it.
4. **NO REGRESSION**: full suite green — 217 tests / 214 pass / 0 fail, including the
   QUD anaphora, WSD, span-masking and all 18 eval cases.
5. **LATENCY**: ensemble turns on the M6 benchmark: 28–52 ms (budget ~500 ms); the
   shared plan is computed once, members reuse it.

## Known edges (honest, next steps)

- A real `translate` op still does not exist: the gap answer is the truth. When one
  lands (needs a translation dictionary as knowledge), the enumeration disappears by
  itself — gate 3 is the proof.
- Topic resolution for multi-word topics ("the role of sun in ancient history") goes
  through goal.topic now, but head/phrase resolution remains shallow — the composition
  quality depends on it (see eval/intent/failure-cases.md, session #2).
- `planner.mjs` exceeds the 1000-line file budget; splitting it is queued.
