# Plan refinement + constraint resolution — implementation notes (P1)

Spec: [plan-refinement-agy.md](./plan-refinement-agy.md). Code: `src/rewriters/planner.mjs`,
data: `knowledge/rules/plan/refinement.sop`, schema: `schemas/w.s2a.blackboard.schema.sop`.

## Wire grammar as implemented

| Wire | Slots |
| --- | --- |
| `plan.goal` | `mode` (request), `level=goal`, `status` (`solving`/`ready`/`failed`/`blocked`), `steps`→`plan.step`, `intents`→`turn.intent`, `constraints`→`constraint.resolved`, `refine_budget`, `max_depth` |
| `plan.step` | `cap` (= the op once primitive), `order`, `level` (`subgoal`/`primitive`), `status` (`identified`→`refining`→`executable`→`done`, plus `blocked`, and the legacy `pending`/`superseded`/`cancelled`/`failed`), `serves_intent`→`turn.intent`, `constraints`→`constraint.resolved`, `parent`/`children`→`plan.step`, `depth`, `inputs`/`outputs` (any wire), `by_rule`, `via_refinement`→`plan.refinement` |
| `plan.refinement` | `parent_step`, `by_rule`, `method`, `children`, `wave` |
| `constraint.policy` (data) | `name`, `for_intent`*, `key`, `val`, `mode` (`enforce`/`prefer`/`relaxed`/`disabled`), `beats_session`, `priority` |
| `constraint.resolved` (runtime) | `key`, `val`, `source_layer` (`default`/`global`/`task`/`session`/`request`/`step`), `mode`, `overrode`, `via_policy`, `via_intent`, `priority` |
| `refine.rule` (data) | `name`, `method`, `for_cap`*, `for_intent`*, `for_level`*, `f.`/`not.`/`min.`/`max.` features, `emit.cap`/`emit.level`/`emit.order` (aligned), `arg.*` |

## Precedence (implemented once, in `opPlanResolveConstraints`)

`default < global (catalog.prefs) < task (beats_session=false) < session < task (beats_session=true) < request (turn.intent arg.scope=turn)`

- `mode=relaxed` does not set a cap: it reverts the key to its ceiling (`max_sentences`→12) and
  records `overrode=<displaced layer>`.
- `mode=disabled` resolves the key off; `EffectivePrefs` never falls back below a disabled wire.
- Readers: `resolvedConstraints()` + `EffectivePrefs(global, session, circuit)` (3rd arg optional,
  a Circuit / wire array / Map / plain object), and `resolveReplyStyle(prefs, circuit)` which now
  exposes `outputDiscipline` (`final_token`/`verbatim_artifact`/`normal`) and `preserveLayout`.
- A turn-scoped `state_pref` (`arg.scope=turn`) is never committed to `session.prefs`.

## Refinement (`opPlanRefineNext`)

Picks the shallowest `identified`/`refining` step with no children, matches `refine.rule` data
(file order, first match; conditions on cap/intent/level/features), emits the `emit.*` children as
`subgoal` (still `identified`) or `primitive` (+ a registry cap → `executable`), records a
`plan.refinement` wire, and decrements `refine_budget` (default 8, `max_depth` 4). Honest stops:
no rule → `blocked`, budget/depth spent → `blocked`, ancestor cap re-emitted → `blocked`; all
reasons land in `plan.step.reason`. `plan.execute_next_step` dispatches `executable` steps too.

## Decision-table wiring (verified against the real engine, not yet in `tables.sop`)

```sop
@g.plan dt.group name=g_plan phase=plan policy=all_matches priority=90 f.assimilated=true f.has_plan=false post_op=plan.finalize_initial post_op=plan.resolve_constraints
@r.plan.request dt.rule group=g_plan name=plan_request_subgoal priority=95 f.intent=summarize op=plan.emit_step arg.cap=task.summarize arg.order=1 arg.level=subgoal arg.status=identified arg.serves_intent=ti1
@g.refine dt.group name=g_refine phase=plan policy=first_match priority=85 f.assimilated=true min.refinable_steps=1 f.plan_status=solving
@r.refine.next dt.rule group=g_refine name=refine_next_step priority=85 min.refinable_steps=1 op=plan.refine_next
@g.solve dt.group name=g_solve phase=solve policy=first_match priority=80 min.executable_steps=1
@r.solve.next dt.rule group=g_solve name=dispatch_executable_step priority=80 min.executable_steps=1 op=plan.execute_next_step
```

With these lines the loop runs `g_plan` (emit subgoal + goal + constraints) → `g_refine` ×2
(subgoal → method subgoal → primitive) → `g_solve` (dispatch the executable primitive). Also bump
`maxWaves` 14 → 24 in `src/strategies/decision-table.mjs` / the host `ctx`.

## Wired vs. deferred

- Wired: ops registered (`src/rewriters/index.mjs`, `worlds/ops.sop`), `plan.emit_step` accepts
  `arg.level`/`arg.status`/`arg.serves_intent` (so a dt rule can emit a refinable subgoal),
  `plan.execute_next_step` dispatches `executable` steps, new features
  `identified_steps`/`refinable_steps`/`executable_steps`/`blocked_steps`/`plan_levels` in
  `src/features/extract.mjs`.
- Deferred to the orchestrator / P2: the decision-table rules that call the two ops (see the P1
  report), `phase=refine` in `w.s2a.dt`/`w.s2a.op` (both ops declare `phase=plan` today), the
  request-verb intent kinds in `w.s2a.intent` + `patterns.sop` (parallel worker), per-step
  `EffectivePrefs` overlay in `plan.execute_next_step`, `verbatim_artifact`/`preserve_layout`
  realization inside `DiscourseRealizer`, and the `text.*` primitives that `refine.rule` already
  names (they refine to `identified` and end `blocked` until then).
