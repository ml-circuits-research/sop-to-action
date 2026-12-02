# M8 — cererile plan-first: obiectiv → schelet → expandare pe etichete de capabilitate

O cerere era înainte un caz special: o regulă de prioritate 97 în tabelul de decizie numea tool-ul
(`arg.cap=text.proofread`) și răspunsul era ce producea tool-ul respectiv. M8 transformă cererea în
cazul normal. O cerere inițializează un **obiectiv**; obiectivul emite un **schelet**; fiecare pas al
scheletului se **extinde** potrivind etichetele lui de capabilitate cu catalogul de op-uri — căutare,
nu switch; numele tool-ului ales este scris pe pas, iar `chat.reply` îl execută. Când niciun tool nu
oferă capabilitatea unui pas, planul devine **blocked** și răspunsul este o lipsă onestă care
enumeră ce acoperă catalogul, derivată din scanarea registrului.

Este o activare, nu un motor nou. `plan.emit_step`, `plan.refine_next`, grupul `g_refine` la
prioritatea 85 și opririle `refine_budget`/`max_depth` existau deja (docs/design/plan-refinement-agy.md),
dar erau cod mort pe drumul live. M8 le face drumul live și șterge router-ul paralel.

## Un tur de cerere

```
textul turului
  → bind + interpret.intent                          src/index.mjs planTurnShared
        lex.cue → turn.intent                       (legat O SINGURĂ DATĂ, pe circuitul partajat)
  → goal.synthesize                                  knowledge/rules/plan/goal-maps.sop
        un rând per tip de turn.intent → UN obiectiv (many-to-few: proofread|summarize|rewrite|
        kind/artifact + template de schelet +          outline|extract deschid toate transform_text)
        etichetele `requires` ale rândului
  → schelet                                          knowledge/rules/plan/templates.sop
        plan.step level=subgoal status=identified requires=<etichete de capabilitate>
  → expandare                                        plan.refine_next (g_refine, prioritatea 85)
        requires ⊆ provides → câștigă op-ul cu op.decl.priority cel mai mare;
        NUMELE lui se scrie pe pas; execuția rămâne o căutare exactă după nume
  → blocked (niciun op nu o oferă)                   firul plan.gap + discourse.pattern capability_gap
        op-urile cele mai apropiate după suprapunerea de etichete, `alternatives` derivate din ele
  → g_solve dispatchează op-urile numite              plan.execute_next_step
  → chat.reply                                        artefactul, răspunsul sau lipsa onestă
```

Planul se calculează **o dată**, pe circuitul partajat, înainte ca vreo strategie să se ramifice
din el (`planTurnShared` din `src/index.mjs`). Membrii ensemble moștenesc obiectivul, pașii și
numele de op-uri rezolvate; nimic nu replanifică peste ele. `bindCircuit` se fixează pe
`turn.meta.bound`, deci faza de bind a strategiei și grupul `g_bind` din tabelul de decizie văd
același circuit legat, nu îl leagă de două ori.

## Datele

| fișier | fire | ce decide |
| --- | --- | --- |
| `schemas/w.s2a.op.schema.sop` | `op.decl.provides`, `op.decl.priority` | **vocabularul închis** de capabilități (22 de etichete) și departajarea deterministă între doi op-i care oferă aceleași etichete |
| `knowledge/tools/ops.sop` | un `op.decl` per op din registru | ce oferă fiecare dintre cei 51 de op-i (21 de etichete folosite); `summary` rămâne pentru oameni |
| `knowledge/rules/plan/goal-maps.sop` | `goal.map` | maparea many-to-few tip de intenție → obiectiv: `kind`, `artifact`, `template`, `requires` suplimentar, `label`; sau `unsupported=<motiv>` când tipul aparține altui strat |
| `knowledge/rules/plan/templates.sop` | `plan.template` | scheletele: `level`/`order`/`requires` aliniate pozițional, plus declarația onestă `unsatisfiable=<motiv>` |
| `knowledge/rules/plan/refinement.sop` | `constraint.policy` | DETALIUL per tip (disciplina de output, layout, bugete de propoziții), deja cheiat pe `for_intent=` |
| `knowledge/rules/intent/patterns.sop` | `intent.pattern` | doar detecție: cue/formă → tip `turn.intent`. **Fără nume de tool-uri** (`arg.cap` a dispărut) |
| `knowledge/rules/discourse/patterns.sop` | `discourse.pattern` | formularea lipsurilor (`capability_gap`), hrănită cu sloturile scanării |

Fișierul de mapare este singurul loc unde un tip de intenție devine plan, și niciun nume de op nu
apare în el. Numele de tool-uri pentru cereri au dispărut din tabelul de decizie: `g_plan` acum
planifică doar tururile pe care stratul de obiective s-a retras (`f.has_plan=false`), iar
`intent.dispatch` execută pașii extinși ai planului și nimic altceva.

## Paritatea de la pornire — datele trebuie să fie totale

`src/index.mjs` rulează `assertPlanCapabilities()` lângă `assertOpDeclarations()` la construirea
motorului:

- **b1** — fiecare `op.decl` declară cel puțin o etichetă `provides`, iar fiecare etichetă este în
  vocabularul închis. Un op adăugat fără etichete pică la pornire, zgomotos.
- **b2** — fiecare etichetă `requires` cerută de o mapare sau un template este oferită de vreun op
  **sau** template-ul care o cere declară `unsatisfiable=<motiv>`. Declarația este datele oneste de
  capabilitate: `translate_task` o are pentru că niciun op nu oferă `translate_text`.
- **b3** — fiecare tip de intenție pe care schema îl poate emite are un rând `goal.map`, iar fiecare
  rând numește un template existent și un tip permis de schemă. Un typo în `for_intent=` pică la
  pornire, nu pierde o rută în silențiu.

Verificarea citește doar date (`checkPlanCapabilities`), deci testele o îndreaptă spre copii
temporare ale fișierelor (test/plan-capabilities.test.mjs) și demonstrează ambele moduri de eșec.

## Expandarea și lipsa onestă

`plan.refine_next` caută mai întâi etichetele `requires` ale unui pas. `matchOpsByTags` este
incluziune exactă de mulțimi (`requires ⊆ provides`), departajată de `op.decl.priority` declarat,
apoi de ordinea declarării: același plan se extinde mereu la același op. Un pas fără etichete cade
înapoi pe datele `refine.rule` din P1, neschimbate.

Niciun op potrivit nu este nici crash, nici o cădere silențioasă în serendipity: pasul devine
blocked, obiectivul devine `blocked`, iar un fir `plan.gap` reține `requires`, `capability`
(`label`-ul din mapare), `nearest` (op-ii pe care scanarea registrului îi găsește cei mai apropiați
după suprapunerea de cuvinte ale etichetelor) și `alternatives` (cuvintele de capabilitate pe care
acei op-i le oferă, minus cea lipsă). Propoziția este realizată din pattern-ul discourse
`capability_gap` cu aceste sloturi, deci este derivată, nu scrisă de mână. Pivoturile de replanificare
se retrag pentru un plan blocked (`not.plan_status=blocked`), iar `g_compose` răspunde lipsa exact
o dată (`not.has_reply=true`).

## Ensemble pe un tur planificat

Ensemble-ul citește planul de pe circuitul **partajat** (`planStateOf` / `planGapsOf`) înainte ca
membrii să se ramifice. `ensemble.policy` a primit un slot de activare `when.plan` și un criteriu
înaintea tuturor: **`kind=blocked`**. Un tur blocked se judecă pe CONFORMITATE — răspunsul numește
capabilitatea lipsă și cel puțin `param.min_items` dintre `alternatives`-urile firului `plan.gap`
(conținere exactă de cuvinte) — nu pe naturalitate. Cel mai bine scris ocol nu are voie să câștige
un tur al cărui răspuns onest este o lipsă de capabilitate.

## Porțile măsurate

Toate cifrele din acest arbore de lucru (seed 101, spaCy, storage în memorie, proces cald).

| poartă | dovadă |
| --- | --- |
| 1 — DOAR-DATE: `translate` cap-coadă, zero modificări `.mjs` | „translate this into French: good morning” → `turn.intent kind=translate` → obiectiv `kind=translate_text artifact=verbatim_artifact status=blocked` → pas `requires=translate_text status=blocked` → `plan.gap {capability=translate, nearest=[transform.summarize, text.proofread, text.spell_check], alternatives=[transform, summarize, proofread]}` → răspunsul numește lipsa și enumerarea. Tot ce ține de translate sunt date: cues.sop, pattern-ul de intenție, rândul din mapare, rândul din template (cu `unsatisfiable=`). `grep -rn translate src/` găsește un comentariu, nicio rută. |
| 2 — ZGOMOT LA PORNIRE | b1 pică pe un op decl fără etichete; b2 pică pe `translate_task` fără `unsatisfiable=` și trece cu el. Ambele în test/plan-capabilities.test.mjs, 6/6 verzi |
| 3 — ENUMERAREA E DERIVATĂ | adăugând un `op.decl ... provides=translate_text priority=70` într-o copie a `ops.sop`, lipsa dispare și `text.translate` se scrie pe pas; pattern-ul, maparea și template-ul rămân neatinse (același fișier de test) |
| 4 — FĂRĂ REGRESII | `npm test` … și `eval/run-eval.mjs` pe toate cele 18 cazuri × 6 strategii |
| 5 — LATENȚĂ | ensemble, tururile de benchmark M6: salut 226 ms, mulțumire 203 ms, „câți lunile are Marte” 385 ms, pinguini 366 ms, cerere de proofread 167 ms, „Cine a fost Marie Curie?” 121 ms — toate sub bugetul de ~500 ms, membrii 5–26 ms; expandarea este 1–2 valuri în `refine_budget` (8) cu `maxWaves` 24 |

## Limite cunoscute

- Binder-ul de entități păstrează „Roman” din „Roman emperors”, deci cererea de poveste este
  răspunsă despre orașul/poporul Roma. Cererea este răspunsă (eval/cases/story-request/expected.md
  notează limita în loc să o ascundă).
- `translate` nu are tool: cererea este răspunsă cu lipsa onestă până când un op declară
  `provides=translate_text`. Acesta este rostul porții 3.
- `text.corrections` este condus de reguli: un proofread întoarce ce acoperă datele de corectare,
  nu un model de gramatică.

## Unde se schimbă ce

- o capabilitate nouă de planificat → o etichetă în vocabularul din schema op-ului, `provides=` pe
  op, un pas de template cu `requires=` pe ea (și un rând în mapare dacă răspunde unui tip nou);
- o formă nouă de cerere → un cue, un `intent.pattern`, un rând `goal.map`, un template; fără cod;
- o disciplină nouă de răspuns pentru o cerere → `constraint.policy for_intent=` în refinement.sop.
