# Rafinarea planului + rezolvarea constrângerilor — note de implementare (P1)

Spec: [plan-refinement-agy.md](./plan-refinement-agy.md). Cod: `src/rewriters/planner.mjs`,
date: `knowledge/rules/plan/refinement.sop`, schemă: `schemas/w.s2a.blackboard.schema.sop`.

## Gramatica firelor așa cum este implementată

| Fir | Sloturi |
| --- | --- |
| `plan.goal` | `mode` (cerere), `level=goal`, `status` (`solving`/`ready`/`failed`/`blocked`), `steps`→`plan.step`, `intents`→`turn.intent`, `constraints`→`constraint.resolved`, `refine_budget`, `max_depth` |
| `plan.step` | `cap` (= op-ul odată primitiv), `order`, `level` (`subgoal`/`primitive`), `status` (`identified`→`refining`→`executable`→`done`, plus `blocked`, și valorile istorice `pending`/`superseded`/`cancelled`/`failed`), `serves_intent`→`turn.intent`, `constraints`→`constraint.resolved`, `parent`/`children`→`plan.step`, `depth`, `inputs`/`outputs` (orice fir), `by_rule`, `via_refinement`→`plan.refinement` |
| `plan.refinement` | `parent_step`, `by_rule`, `method`, `children`, `wave` |
| `constraint.policy` (date) | `name`, `for_intent`*, `key`, `val`, `mode` (`enforce`/`prefer`/`relaxed`/`disabled`), `beats_session`, `priority` |
| `constraint.resolved` (runtime) | `key`, `val`, `source_layer` (`default`/`global`/`task`/`session`/`request`/`step`), `mode`, `overrode`, `via_policy`, `via_intent`, `priority` |
| `refine.rule` (date) | `name`, `method`, `for_cap`*, `for_intent`*, `for_level`*, features `f.`/`not.`/`min.`/`max.`, `emit.cap`/`emit.level`/`emit.order` (aliniate), `arg.*` |

## Precedență (implementată o singură dată, în `opPlanResolveConstraints`)

`default < global (catalog.prefs) < task (beats_session=false) < session < task (beats_session=true) < request (turn.intent arg.scope=turn)`

- `mode=relaxed` nu stabilește un plafon: readuce cheia la plafonul ei maxim (`max_sentences`→12) și
  înregistrează `overrode=<displaced layer>`.
- `mode=disabled` rezolvă cheia ca dezactivată; `EffectivePrefs` nu cade niciodată sub un fir dezactivat.
- Cititorii: `resolvedConstraints()` + `EffectivePrefs(global, session, circuit)` (al 3-lea argument opțional,
  un Circuit / array de fire / Map / obiect simplu), și `resolveReplyStyle(prefs, circuit)`, care acum
  expune `outputDiscipline` (`final_token`/`verbatim_artifact`/`normal`) și `preserveLayout`.
- Un `state_pref` limitat la tură (`arg.scope=turn`) nu este niciodată comis în `session.prefs`.

## Rafinare (`opPlanRefineNext`)

Alege pasul `identified`/`refining` cel mai puțin adânc, fără copii, potrivește datele `refine.rule`
(ordinea din fișier, prima potrivire; condiții pe cap/intent/level/features), emite copiii `emit.*` ca
`subgoal` (încă `identified`) sau `primitive` (+ un cap din registry → `executable`), înregistrează un
fir `plan.refinement` și decrementează `refine_budget` (implicit 8, `max_depth` 4). Opriri oneste:
nicio regulă → `blocked`, buget/adâncime epuizate → `blocked`, cap de strămoș re-emis → `blocked`; toate
motivele ajung în `plan.step.reason`. `plan.execute_next_step` dispecerizează și pașii `executable`.

## Cablarea tabelului de decizie (verificată pe motorul real, încă nu în `tables.sop`)

```sop
@g.plan dt.group name=g_plan phase=plan policy=all_matches priority=90 f.assimilated=true f.has_plan=false post_op=plan.finalize_initial post_op=plan.resolve_constraints
@r.plan.request dt.rule group=g_plan name=plan_request_subgoal priority=95 f.intent=summarize op=plan.emit_step arg.cap=task.summarize arg.order=1 arg.level=subgoal arg.status=identified arg.serves_intent=ti1
@g.refine dt.group name=g_refine phase=plan policy=first_match priority=85 f.assimilated=true min.refinable_steps=1 f.plan_status=solving
@r.refine.next dt.rule group=g_refine name=refine_next_step priority=85 min.refinable_steps=1 op=plan.refine_next
@g.solve dt.group name=g_solve phase=solve policy=first_match priority=80 min.executable_steps=1
@r.solve.next dt.rule group=g_solve name=dispatch_executable_step priority=80 min.executable_steps=1 op=plan.execute_next_step
```

Cu aceste linii, bucla rulează `g_plan` (emite subgoal + goal + constrângeri) → `g_refine` ×2
(subgoal → subgoal de metodă → primitive) → `g_solve` (dispecerizează primitiva executabilă). De asemenea, ridică
`maxWaves` de la 14 la 24 în `src/strategies/decision-table.mjs` / în `ctx`-ul gazdă.

## Cablat vs. amânat

- Cablat: op-urile înregistrate (`src/rewriters/index.mjs`, `worlds/ops.sop`), `plan.emit_step` acceptă
  `arg.level`/`arg.status`/`arg.serves_intent` (astfel încât o regulă dt poate emite un subgoal rafinabil),
  `plan.execute_next_step` dispecerizează pașii `executable`, features noi
  `identified_steps`/`refinable_steps`/`executable_steps`/`blocked_steps`/`plan_levels` în
  `src/features/extract.mjs`.
- Amânat pentru orchestrator / P2: regulile de tabel de decizie care apelează cele două op-uri (vezi raportul
  P1), `phase=refine` în `w.s2a.dt`/`w.s2a.op` (ambele op-uri declară astăzi `phase=plan`), tipurile de
  intenție de tip verb de cerere în `w.s2a.intent` + `patterns.sop` (worker paralel), overlay-ul `EffectivePrefs`
  per pas în `plan.execute_next_step`, realizarea `verbatim_artifact`/`preserve_layout`
  în `DiscourseRealizer`, și primitivele `text.*` pe care `refine.rule` le numește deja
  (acestea rafinează la `identified` și se termină în `blocked` până atunci).
