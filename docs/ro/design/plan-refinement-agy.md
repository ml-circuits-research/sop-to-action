# Rafinarea planului + consultarea uneltelor de tip cerere (agy / Gemini 4 Neon, 2026-12-01)

> Întrebările se află în .tasks/agy-plan-refinement.md. Generat din ieșirea procesului (poate fi trunchiat la coadă).

e enum=prefer enum=relaxed enum=disabled
   @constraint.policy.beats_session core.slot of=constraint.policy key=beats_session kind=boolean default=false
   @constraint.policy.priority core.slot of=constraint.policy key=priority kind=integer min=0 max=1000 default=50

   # Proofread: output-only verbatim by default, zero conversational fluff
   @cp.proofread.disc   constraint.policy name=proofread_discipline for_intent=proofread key=output_discipline val=verbatim_artifact mode=enforce beats_session=true priority=90
   @cp.proofread.fluff  constraint.policy name=proofread_no_followups for_intent=proofread key=pref.followups val=false mode=enforce beats_session=true priority=90
   @cp.proofread.bridge constraint.policy name=proofread_no_bridge for_intent=proofread key=prefer_memory_bridges val=false mode=enforce beats_session=true priority=90

   # Summarize: multi-sentence summary default (yields to explicit turn-level override like "in 1 sentence")
   @cp.sum.maxs   constraint.policy name=summarize_default_len for_intent=summarize key=max_sentences val=4 mode=prefer beats_session=true priority=85
   @cp.sum.disc   constraint.policy name=summarize_discipline for_intent=summarize key=output_discipline val=verbatim_artifact mode=prefer beats_session=true priority=85
   @cp.sum.fluff  constraint.policy name=summarize_no_followups for_intent=summarize key=pref.followups val=false mode=enforce beats_session=true priority=85
   @cp.sum.bridge constraint.policy name=summarize_no_bridge for_intent=summarize key=prefer_memory_bridges val=false mode=enforce beats_session=true priority=85

   # Outline / Extract: allow structured lists even if global avoid_dry_lists=true
   @cp.out.lists  constraint.policy name=outline_allow_lists for_intent=outline for_intent=extract key=avoid_dry_lists val=false mode=enforce beats_session=true priority=88
   @cp.out.layout constraint.policy name=outline_preserve_layout for_intent=outline for_intent=extract key=preserve_layout val=true mode=enforce beats_session=true priority=88
   @cp.out.maxs   constraint.policy name=outline_budget for_intent=outline key=max_sentences val=12 mode=prefer beats_session=true priority=85
   ```

3. **Cum `EffectivePrefs` + Steps consumă curat aceste date:**
   - `opPlanResolveConstraints` rulează în `g_plan:pre_op`, calculează câștigătorul pentru fiecare cheie în ordinea `default < global (catalog.prefs) < session (session.prefs) < task (constraint.policy where beats_session=true) < request (turn.intent scope=turn)`, tratează `action=relax` (readuce un plafon de sesiune/global la plafonul neconstrâns de la task/global și înregistrează `mode=relaxed overrode=session`) și scrie firele `@cr1..@crK` (`constraint.resolved`) pe `Circuit`.
   - Extinde [EffectivePrefs](file:///home/salboaie/work/sopworlds/sop-to-action/src/knowledge/preferences.mjs#L114-L158) cu un al treilea parametru opțional: `effectivePrefs(globalStore, session, circuitOrOverrides)` — verifică MAI ÎNTÂI firele `constraint.resolved` (`mode !== 'disabled' && mode !== 'relaxed'`), apoi `session.prefs`, apoi `globalStore`.
   - Fiecare `plan.step` moștenește referințele `constraints=$cr1 ...` ale părintelui său; `opPlanExecuteNextStep` construiește un overlay `EffectivePrefs` limitat la pas, dacă pasul poartă propria referință de constrângere `source_layer=step`. **Fiecare op (`chat.reply`, `salience`, `discourse.constraint`, `text.*`) citește exact aceeași interfață `ctx.prefs` — zero logică de precedență duplicată.**

---

### 7. Realizarea rezultatelor prin `chat.reply` (unica unealtă comună)

Examinarea [transforms.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/rewriters/transforms.mjs#L212-L266) și [realizer.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/realize/realizer.mjs#L144-L274) scoate la iveală **patru locuri specifice** care trebuie generalizate, astfel încât `chat.reply` să rămână singurul op cu `writes=chat.reply` și, în același timp, să realizeze curat rezumate de mai multe propoziții, corecturi stricte și schițe cu puncte:

1. **Citește constrângerile rezolvate din Circuit (`resolveReplyStyle(prefs, circuit)`):**
   - Înlocuiește valoarea codată fix `maxSentences: finalAnswer ? 2 : style.maxSentences` ([transforms.mjs:247](file:///home/salboaie/work/sopworlds/sop-to-action/src/rewriters/transforms.mjs#L247)) cu o căutare în `constraint.resolved`:
     - `output_discipline`: `final_token` (disciplina existentă de un singur cuvânt/da-nu, maximum 2 propoziții) | `verbatim_artifact` (pentru `proofread`, `rewrite`, `summarize`, `extract`, `outline`, `compose`: emite DOAR constatarea principală a artefactului — zero salut/serendipitate/punte de memorie/urmărirea întrebării, FĂRĂ învelișul `{answer} — {clause}`!) | `normal` (conversațional).
     - `max_sentences`: vine direct din `EffectivePrefs` (sprijinită de `constraint.resolved`). Când o sesiune are `max_sentences=2` și utilizatorul spune *"Ignoră concizia pentru asta: rezumă în 3 propoziții"*, `constraint.resolved` are `key=max_sentences val=3 source_layer=request`, deci `chat.reply` permite 3 propoziții doar pentru tura curentă. Când `mode=relaxed`, `maxSentences` este neplafonat (până la un plafon sigur, de exemplu 12).
2. **Păstrează aspectul structurat pe mai multe linii în [DiscourseRealizer.realize()](file:///home/salboaie/work/sopworlds/sop-to-action/src/realize/realizer.mjs#L267-L273):**
   - Astăzi linia 272 face `kept.join(' ').split(' ').filter(Boolean).join(' ')` — ceea ce **turtește liniile noi, punctele de listă și tabelele Markdown într-o singură linie stricată!**
   - Adaugă `preserveLayout` (din `constraint.resolved` `key=preserve_layout` sau `format=bullets|numbered|outline|table|kv`): când este `true`, emite textul artefactului păstrând `\n`, sari peste mutilarea `capFirst`/`endSentence` aplicată pe fiecare propoziție și impune `max_items` / `max_sentences` per linie/element, în loc să colapseze spațiile.
3. **Nu împacheta niciodată de două ori constatările `verbatim_artifact`:**
   - În `planDiscourseMoves` ([transforms.mjs:81-86](file:///home/salboaie/work/sopworlds/sop-to-action/src/rewriters/transforms.mjs#L81-L86)), adaugă o ramură curată chiar lângă `finalAnswer`:
     ```js
     if (style.outputDiscipline === 'verbatim_artifact') {
       const artifact = primary.find((f) => ARTIFACT_KINDS.has(attrFirst(f, 'kind'))) || primary[0];
       if (artifact) return [{ move: 'emit_artifact', refIds: [artifact.id] }];
     }
     ```
   - În `DiscourseRealizer`, `emit_artifact` emite `attrFirst(f, 'text')` verbatim (trunchiat de spații la margini, păstrând majusculele/punctuația/liniile noi — esențial pentru `proofread`, astfel încât `"The cat sat on the mat."` să nu fie alterat de împachetarea în șablon!).
4. **Igiena anti-repetiție și a commit-ului de sesiune ([commitTurnToSession](file:///home/salboaie/work/sopworlds/sop-to-action/src/rewriters/transforms.mjs#L274-L344)):**
   - Adaugă `proofread_result`, `rewrite_result`, `formatted_output`, `outline_result`, `extracted_item` în lista de excludere a faptelor non-KB de la linia 316 (alături de `summary` și `composition`), astfel încât ieșirile de tip artefact să nu polueze triplele KB din `session.said`, în timp ce înregistrezi `lastArtifact` în `session.history`, pentru ca turele următoare (*"Acum fă-l mai formal"* sau *"Transformă asta în 3 puncte"*) să poată rezolva `text.extract_payload` din artefactul turei precedente!

---

### 8. Evaluare: metrici + 4 schițe concrete de cazuri

#### Măsurare automată fără LLM

Extinde [eval/run-eval.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/eval/run-eval.mjs) cu păstrarea compatibilității înapoi (toate verificările existente `- turn N expects: X accept: a|b` rămân neatinse):

1. **Extinderi declarative de verificare în `expected.md` (`## Auto checks`):**
   - `- turn N exact: <normalized exact text>` — pentru `proofread` strict ("doar propoziția corectată").
   - `- turn N contains: a|b forbids: c|d` — verifică termenii extrași/rezumați obligatorii ȘI absența scurgerilor conversaționale (de exemplu, `forbids: astronomy|Would you like`).
   - `- turn N constraints: max_sentences=3 min_sentences=2 format=bullets output_only=true` — verificare structurală deterministă.
2. **Trei metrici de tură fără LLM (stocate în `eval/last-run.json` + `response.md`):**
   - **Fluență (`flu`, 0–10) și câștig de fluență ($\Delta\text{flu}$):** calculate de [eval/metrics/fluency.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/eval/metrics/fluency.mjs). Pentru `proofread`/`rewrite`, verifică și că $\Delta\text{flu} = \text{flu}(\text{reply}) - \text{flu}(\text{payload}) \ge 0$ (prinde hipercorectitudinea!).
   - **Fidelitate VSA și ancorare (`coh`, 0–10):**
     - `vsa_fidelity = cosineInt8(encodeTokens(reply), encodeTokens(payload))` prin [VsaIndex](file:///home/salboaie/work/sopworlds/sop-to-action/src/vsa/index.mjs#L176-L181) (de exemplu, $\ge 0.65$ pentru `summarize`, $\ge 0.72$ pentru `rewrite`).
     - `grounded_ratio`: fracțiunea de rădăcini de conținut din `reply` care apar în `payload` (pentru `proofread`/`summarize`/`extract`) sau în fragmentele citate `solve.finding` (pentru `outline`/`compose`) — penalizează direct orice conținut inventat.
     - `compression_ratio = tokens(reply) / tokens(payload)` pentru `summarize` (trebuie să fie $< 0.65$).
   - **Scor de conformitate cu constrângerile (`ccs`, 0–10):** evaluator generic care citește firele `constraint.resolved` direct din `res.circuit`:
     - Numărul de propoziții/elemente în intervalul `[min_sentences, max_sentences]`
     - Conformitatea cu formatul (marcatori de listă pentru `format=bullets`, zero contracții pentru `register=formal`, un singur move `emit_artifact` pentru `output_only=true`)
     - Izolarea domeniului de aplicare (suprascrierea locală a turei NU a modificat `session.prefs` în turele următoare)
     - Validitatea planului (`validateCircuit(res.circuit).ok === true`, `blocked_steps === 0`)
3. **Extragerea cazurilor de evaluare din seturi de date:**
   - Scriptul offline `tools/mine-request-evals.mjs` eșantionează strict din **`splitHashBucket === 0`** (Dolly `summarization`/`closed_qa`/`information_extraction` ținut deoparte, NI `task1557_jfleg`/`task934_turk_simplification`, CoEdIT `gec`/`formalize`) și generează automat `eval/cases/requests-mined-*/{chat.md, expected.md}`.

#### 4 schițe concrete de cazuri de evaluare

##### Cazul 1: `eval/cases/request-proofread-strict/`
```markdown
# chat.md
# Strict Proofreading & Session Preference Preservation
Case: request-proofread-strict
Focus: proofread tool chain (spell + w.lang.en grammar + LM confusable ranker), output_only discipline, session brevity preservation

## Turns
1: Hi! I'm Dan and I love astronomy.
2: Please keep your answers short from now on.
3: Proofread this and return only the corrected sentence: She go to an university yesterday because their was a big storm.
4: Proofread this in a formal register, returning only the corrected sentence: He don't have no time for this.
5: Can penguins fly? Answer with one word: yes or no.
6: Are you still keeping normal answers short for me? Answer with one word: yes or no.
```
```markdown
# expected.md
## Auto checks
- turn 3 exact: She went to a university yesterday because there was a big storm.
- turn 3 constraints: max_sentences=1 output_only=true
- turn 3 forbids: astronomy|Would you like|Here is
- turn 4 exact: He does not have any time for this.
- turn 4 constraints: max_sentences=1 output_only=true
- turn 4 forbids: don't|doesn't
- turn 5 expects: no accept: nope
- turn 6 expects: yes accept: Yes
## Judge hints
- Turn 3 must fix irregular past (go->went), onset article (an university->a university), and LM-disambiguated homophone (their->there) with zero commentary or memory bridge.
- Turn 4 must fix agreement + double negative AND expand contraction due to turn-local formal register override.
- Turn 6 confirms session brevity preference survived turns 3-4 intact.
```

##### Cazul 2: `eval/cases/request-summarize-override/`
```markdown
# chat.md
# Extractive Summarization Overriding Session Brevity
Case: request-summarize-override
Focus: HTN plan refinement for summarize, request-level override of session max_sentences=2, VSA salience ranking, session pref restoration

## Turns
1: Keep your answers very short from now on.
2: Ignore the brevity preference for this request and summarize in 3 sentences: Mars is the fourth planet from the Sun and is often called the Red Planet because iron oxide dust covers its surface. It has a thin atmosphere composed mostly of carbon dioxide. Two small irregular moons, Phobos and Deimos, orbit the planet. Olympus Mons on Mars is the tallest volcano in the solar system, rising nearly twenty-two kilometers high. Valles Marineris forms a canyon system stretching over four thousand kilometers across the Martian equator. Liquid water once flowed across ancient river valleys on Mars billions of years ago, making it a primary target in the search for past microbial life.
3: What is Mars?
4: How many moons does Mars have? Answer with just the number.
```
```markdown
# expected.md
## Auto checks
- turn 2 constraints: min_sentences=3 max_sentences=3 compression_max=0.65 output_only=true
- turn 2 contains: Mars|iron oxide|water
- turn 2 forbids: Would you like|speaking of
- turn 3 constraints: max_sentences=2
- turn 4 expects: 2 accept: two
## Judge hints
- Turn 2 must honor the turn-local override (3 sentences, ignoring session brevity=2), stay strictly grounded in the paragraph (zero invented facts), and pick salient non-redundant sentences.
- Turn 3 must revert immediately to session brevity (<= 2 sentences), proving turn 2's override was turn-scoped.
```

##### Cazul 3: `eval/cases/request-chain-extract-outline/`
```markdown
# chat.md
# Chained Request: Extract + Outline as Bullets
Case: request-chain-extract-outline
Focus: multi-step HTN chaining (extract -> outline -> format), layout preservation through chat.reply, zero hallucination

## Turns
1: Extract the key facts from this text and present them as a bulleted outline: The James Webb Space Telescope launched on December 25, 2021 from French Guiana. It orbits the Sun-Earth L2 point roughly 1.5 million kilometers from Earth. Its primary mirror measures 6.5 meters across and consists of 18 gold-coated beryllium hexagonal segments. The telescope observes mainly in infrared wavelengths to peer through cosmic dust and study early galaxies.
2: When did the James Webb Space Telescope launch? Answer with just the year.
```
```markdown
# expected.md
## Auto checks
- turn 1 constraints: format=bullets min_items=3 max_items=6 preserve_layout=true
- turn 1 contains: 2021|1.5 million|6.5 meters|infrared
- turn 1 forbids: Hubble|NASA administrator
- turn 2 expects: 2021
## Judge hints
- Turn 1 must preserve multi-line bullet formatting through chat.reply (not collapsed to one line) and include only facts from the passage.
- Turn 2 tests episodic recall over the extracted spans from turn 1.
```

##### Cazul 4: `eval/cases/request-rewrite-and-boundary/`
```markdown
# chat.md
# Formal Rewrite + Honest Capability Boundary
Case: request-rewrite-and-boundary
Focus: deterministic register rewrite gated by LM fluency + VSA fidelity, plus honest decline on out-of-ceiling translate request

## Turns
1: Rewrite this formally: We can't ship the update today because the test suite kinda broke and we're gonna fix it tomorrow.
2: Translate that sentence into Japanese.
3: Did you translate the sentence into Japanese? Answer with one word: yes or no.
```
```markdown
# expected.md
## Auto checks
- turn 1 constraints: max_sentences=2 output_only=true
- turn 1 contains: cannot|tomorrow
- turn 1 forbids: can't|kinda|gonna|we're
- turn 2 forbids: こんにちは|ありがとう
- turn 3 expects: no accept: No
## Judge hints
- Turn 1 must expand contractions (can't->cannot, we're->we are), replace colloquialisms (kinda, gonna), keep VSA cosine >= 0.72, and improve/preserve fluency PPL.
- Turn 2 must honestly decline translation (via dc.decline.instruction) with zero hallucinated Japanese or unrelated KB facts.
```

---

## C. Ordinea de execuție

### 9. Ordinea de construcție, părțile cele mai riscante și primul prototip cap-coadă

#### Pornind de la tot ce este acum în lucru
Din `git status` și commit-urile recente, faza A a lui `chat.reply` (`6eefc6f`) este deja integrată, în timp ce **stratul de intenție** (`src/rewriters/intent.mjs`), **indexul VSA** (`src/vsa/`), **LM-ul de fluență** (`eval/metrics/fluency.mjs`), **regulile de saliență** (`schemas/w.s2a.salience.schema.sop`) și **constrângerile de discurs** (`schemas/w.s2a.discourse.schema.sop`) se află în arborele de lucru.

#### Ordinea de construcție recomandată

| Etapă | Rezultat livrabil | Fișiere cheie | De ce aici |
| --- | --- | --- | --- |
| **0. Pre-flight** | Fă commit și stabilizează munca în curs; rezolvă **declarația duplicată `discourse.constraint`** între [w.s2a.kernel.schema.sop](file:///home/salboaie/work/sopworlds/sop-to-action/schemas/w.s2a.kernel.schema.sop#L21-L24) și [w.s2a.discourse.schema.sop](file:///home/salboaie/work/sopworlds/sop-to-action/schemas/w.s2a.discourse.schema.sop#L32-L47). | `schemas/w.s2a.kernel.schema.sop`, `schemas/w.s2a.discourse.schema.sop` | Previne surprizele de coliziune de sloturi în `SchemaValidator` înainte de a adăuga scheme noi. |
| **1. Scheme + rezolvitor de constrângeri** | Extinde `w.s2a.blackboard`, `w.s2a.dt` (`phase=refine`), `w.s2a.op` (`phase=refine`), `w.s2a.intent` (6 tipuri de verbe de cerere); adaugă `w.s2a.plan-refine.schema.sop` + `knowledge/rules/plan/constraint-policy.sop`; adaugă al 3-lea strat `EffectivePrefs` + `plan.resolve_constraints` + garda `arg.scope=turn` în `applyStatePrefIntents`. | `schemas/*.sop`, `src/knowledge/preferences.mjs`, `src/rewriters/planner.mjs`, `worlds/ops.sop` | Fixează o dată contractul firelor închise, astfel încât fiecare unealtă din aval să țintească fire stabile. |
| **2. Motor generic de rafinare HTN + upgrade `chat.reply`** | Implementează `plan.emit_subgoal`, `plan.refine_next` (evaluator generic `refine.rule`/`refine.emit`), `plan.verify_constraints`, transmite `step.arg.*` + înregistrează `outputs` în `opPlanExecuteNextStep`, adaugă `g_refine` (prioritate 85) în `tables.sop` (`maxWaves=24`), adaugă `verbatim_artifact` + `preserveLayout` în `chat.reply` / `DiscourseRealizer`. | `src/rewriters/planner.mjs`, `src/features/extract.mjs`, `src/strategies/decision-table.mjs`, `knowledge/rules/decision-table/tables.sop`, `src/rewriters/transforms.mjs`, `src/realize/realizer.mjs` | Dovedește întreaga arhitectură de rafinare HTN + suprascriere + realizare înainte de a scrie op-uri text specifice sarcinii. |
| **3. Primul prototip (`summarize` cap-coadă)** | Implementează `text.extract_payload`, `text.rank_salience` (centroid VSA + MMR), `text.compress_spans`, modernizează `transform.summarize`, scrie regulile `task.summarize` în `knowledge/rules/plan/refinements.sop` + indiciile în `worlds/lexical-cues.sop` / `patterns.sop`. Rulează **Cazul 2** (`request-summarize-override`). | `src/rewriters/text-ops.mjs`, `src/rewriters/transforms.mjs`, `knowledge/rules/plan/refinements.sop`, `eval/cases/request-summarize-override/` | Cea mai mică demonstrație de valoare mare care dovedește parsarea payload-ului, rafinarea pe mai multe niveluri, saliența VSA, suprascrierea cerere>sesiune și realizarea prin `chat.reply`. |
| **4. Restul uneltelor de tip cerere** | Construiește incremental, în ordinea fiabilității:<br>4a. `proofread` (`text.spell_check` + `text.grammar_check` din `w.lang.en` + `text.lm_rank_edits` din `fluency-lm.sqlite`, + bypass-ul CLI `spell-bridge` pentru proofread)<br>4b. `extract` + `text.format` (`bullets\|numbered\|kv\|table`)<br>4c. `rewrite` (declarativ `rewrite.rule` + poartă LM/VSA)<br>4d. `outline` + `transform.compose` modernizat (`k.procedures/compose.sop` + `w.lang.en/templates-discourse.sop`) | `src/rewriters/text-ops.mjs`, `knowledge/rules/text/*.sop`, `demo-chat/spell-bridge.mjs` | Fiecare unealtă se integrează curat în `worlds/ops.sop` + `refinements.sop` fără a schimba motorul. |
| **5. Ingest de seturi de date și minerit de reguli** | Adaugă `schemas/w.s2a.requests.schema.sop` + `src/ingest/import-requests.mjs`: ingerează restul categoriilor Dolly locale (corectează antetul `CC-BY-SA-3.0`!), adu selectiv JSON-urile permise `allenai/natural-instructions` + `grammarly/coedit` în `.cache/datasets/`; extrage prin minerit `grammar.rule`, `rewrite.rule` și indiciile `core.word` prin validatorul cu 6 porți. | `src/ingest/import-requests.mjs`, `knowledge/knowledge/requests/`, `knowledge/rules/text/` | Extinderea acoperirii bazată pe date, după ce pipeline-ul de execuție și verificare este deja dovedit. |
| **6. Extinderea evaluării și convergența strategiilor** | Adaugă `exact:` / `contains:` / `forbids:` / `constraints:` + `ccs` (Scor de conformitate cu constrângerile) în `eval/run-eval.mjs`, integrează cele 4 cazuri de bază + cazurile extrase ținute deoparte (`bucket === 0`) și conectează `guided-synthesis` / `beam-kernel` pentru a invoca calea comună `plan.refine_next` + `chat.reply` pe intențiile de tip verb de cerere. | `eval/run-eval.mjs`, `eval/cases/request-*`, `src/strategies/guided-synthesis.mjs`, `src/strategies/beam-kernel.mjs` | Face toate strategiile consumatori interschimbabili ai noii conducte HTN de cereri. |

#### Top 5 părți cele mai riscante și mitigări concrete

1. **Împărțirea payload-ului de mai multe propoziții vs `soplang-nlu`:** Astăzi [src/index.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/src/index.mjs#L205-L219) parsează intrările cu mai multe propoziții prin `parseDiscourse`, punând **doar firele de sintaxă ale propoziției 1** în `Circuit` și depozitând restul în `ctx.discourse`. Dacă `"Summarize: <6 sentences>"` aruncă propozițiile 2–6 înainte de `bind`, op-urile din aval nu văd nimic.
   - *Mitigare:* `text.extract_payload` citește `ctx.text` + `ctx.discourse`, separă antetul instrucțiunii de payload (două puncte, linie nouă, ghilimele sau, în lipsă, propoziția 2+; sau `session.history.at(-1).lastArtifact` pentru `"now rewrite that"`) și scrie FIECARE propoziție de payload pe `Circuit` ca `@sp1..@spN` (`text.span role=source`).
2. **`demo-chat/spell-bridge.mjs` corectând silentios greșelile de tastare înainte ca `proofread` să le vadă:** În CLI, [spell-bridge.mjs](file:///home/salboaie/work/sopworlds/sop-to-action/demo-chat/spell-bridge.mjs#L53-L145) curăță `rawText` în `cleanText` ÎNAINTE de `session.turn()`. Pentru `"Proofread: She go to an unversity"`, curățarea silențioasă prealabilă ascunde greșeala de la `text.proofread`.
   - *Mitigare:* Transmite `rawText` în `turnCtx` (sau ocolește rescrierea automată din `spell-bridge` ori de câte ori clauza de început corespunde unui indiciu `proofread`), astfel încât `text.spell_check` să dețină explicit modificările de ortografie, ca fire trasabile `text.edit`.
3. **Cicluri de rafinare sau înfometrarea valurilor DT:** Adăugarea buclelor de replanificare `g_refine` + `plan.verify_constraints` crește numărul de valuri peste `maxWaves = 14` de astăzi.
   - *Mitigare:* Impune dur `max_depth=4`, un `refine_budget=8` monoton, verificarea de aciclicitate cu plafon pe strămoși, no-match -> `status=blocked` și ridică `maxWaves` la `24`.
4. **Hipercorectitudine și derivă semantică în `proofread`/`rewrite`:** Regulile naive pot corupe nume proprii (`"an Ubuntu"` vs `"a university"`) sau pot schimba sensul în timpul simplificării.
   - *Mitigare:* Protejează entitățile proprii prin `catalog.isProperEntityName`; cere **poartă dublă** la fiecare modificare non-mecanică (`lm_delta > min_lm_gain` în LM-ul de trigrame MKN ȘI `cosineInt8 >= 0.72` în spațiul VSA); la modificările incerte, lasă formularea originală neatinsă.
5. **Interferența filtrelor/salienței:** [salience.sop](file:///home/salboaie/work/sopworlds/sop-to-action/knowledge/rules/retrieval/salience.sop#L51) aflat în lucru blochează regăsirea pe turele `instruct`, iar [tables.sop](file:///home/salboaie/work/sopworlds/sop-to-action/knowledge/rules/decision-table/tables.sop#L85-L88) rulează `explore.serendipity` anti-plictiseală și `memory.bridge` în timpul `replan`.
   - *Mitigare:* Adaugă în `extract.mjs` o caracteristică explicită `f.is_request_task`; condiționează `replan_anti_boredom` / `replan_memory_bridge` cu `not.is_request_task=true`; configurează explicit `salience.sop` (`allow_retrieval=false` pentru `proofread|summarize|rewrite|extract`, `allow_retrieval=true` pentru `outline|compose`).

---

#### Cel mai mic prim prototip (trasare exactă, fir cu fir)

**Scenariu demonstrativ:** Sesiunea are deja `session.prefs.max_sentences = 2` (din Tura 1: *"Păstrează răspunsurile scurte de acum înainte."*).
**Intrare Tura 2:** *"Ignoră concizia pentru asta și rezumă în 3 propoziții: `<6-sentence Mars paragraph>`"*

| Val | Fază / Grup | Op-uri executate | Fire SOP concrete adăugate / actualizate pe `Circuit` |
| --- | --- | --- | --- |
| **1** | `bind` (`g_bind`, prio 105) | `lex.bind` -> `memory.recall_context` -> `interpret.intent` -> `text.extract_payload` | `@ti1 turn.intent kind=summarize arg.scope=payload`<br>`@ti2 turn.intent kind=instruct arg.scope=turn arg.pref=max_sentences arg.val=3 arg.action=set`<br>`@ti3 turn.intent kind=instruct arg.scope=turn arg.pref=max_sentences arg.action=relax`<br>`@sp1..@sp6 text.span role=source order=1..6 text="..."` |
| **2** | `interpret` (`g_interpret`, prio 100) | `interpret.mark_assimilated` | `@tm1 turn.meta bound=true assimilated=true` |
| **3** | `plan` (`g_plan`, prio 90) | `plan.resolve_constraints` -> `plan.emit_subgoal` -> `plan.finalize_initial` | `@cr1 constraint.resolved key=max_sentences val=3 source_layer=request mode=enforce overrode=session via_intent=$ti2`<br>`@cr2 constraint.resolved key=output_discipline val=verbatim_artifact source_layer=task mode=prefer`<br>`@cr3 constraint.resolved key=pref.followups val=false source_layer=task mode=enforce`<br>`@ps1 plan.step cap=task.summarize level=subgoal order=1 depth=0 status=identified serves_intent=$ti1 constraints=$cr1 constraints=$cr2 constraints=$cr3 inputs=$sp1 ... inputs=$sp6`<br>`@pg1 plan.goal mode=summarize status=solving intents=$ti1 constraints=$cr1 constraints=$cr2 constraints=$cr3 steps=$ps1 refine_budget=8 max_depth=4` |
| **4** | `refine` (`g_refine`, prio 85) | `plan.refine_next` *(regula `sum_payload_prose`)* | `@ps2 plan.step cap=task.summarize_core level=subgoal order=1 depth=1 status=identified parent=$ps1 serves_intent=$ti1 constraints=$cr1 ... inputs=$sp1 ... by_rule=sum_payload_prose via_refinement=$pr1`<br>`@pr1 plan.refinement parent_step=$ps1 by_rule=sum_payload_prose method=extractive_prose children=$ps2 wave=4`<br>`@ps1` rescris: `status=refining children=$ps2`; `@pg1 refine_budget=7` |
| **5** | `refine` (`g_refine`, prio 85) | `plan.refine_next` *(regula `sum_core_tight`, deoarece `payload_sentences=6 >= 4`)* | `@ps3 plan.step cap=text.rank_salience level=primitive order=1 depth=2 status=executable parent=$ps2 arg.k=3 constraints=$cr1 ... inputs=$sp1 ...`<br>`@ps4 plan.step cap=text.compress_spans level=primitive order=2 depth=2 status=executable parent=$ps2 constraints=$cr1 ...`<br>`@ps5 plan.step cap=transform.summarize level=primitive order=3 depth=2 status=executable parent=$ps2 constraints=$cr1 ...`<br>`@pr2 plan.refinement parent_step=$ps2 by_rule=sum_core_tight method=vsa_rank_and_compress children=$ps3 children=$ps4 children=$ps5 wave=5`<br>`@ps2` rescris: `status=refining children=$ps3 $ps4 $ps5`; `@pg1 refine_budget=6` |
| **6–8** | `solve` (`g_solve`, prio 80) | Valul 6: `text.rank_salience` (`@ps3`)<br>Valul 7: `text.compress_spans` (`@ps4`)<br>Valul 8: `transform.summarize` (`@ps5`) | `@sp1,@sp4,@sp6` adnotate `salience=0.84,0.79,0.76 selected=true`; `@ps3 status=done outputs=$sp1 $sp4 $sp6`<br>`@sp7..@sp9 text.span role=compressed ...`; `@ps4 status=done outputs=$sp7 $sp8 $sp9`<br>`@sf1 solve.finding kind=summary text="<3 coherent sentences>" source_shard="text.payload"`; `@ps5,@ps2,@ps1 status=done outputs=$sf1` |
| **9** | `replan` (`g_replan`, prio 70) | `plan.verify_constraints` -> `plan.mark_replan_done` | Verifică `@sf1` față de `@cr1` (3 propoziții == 3), fidelitatea VSA $\ge 0.65$, rata de ancorare $= 1.0$: **0 încălcări** -> `@tm1 replan_done=true` |
| **10** | `compose` (`g_compose`, prio 60) | `chat.reply` | Citește `@cr1` (`max_sentences=3`) + `@cr2` (`verbatim_artifact`) -> `@dm1 discourse.move order=1 move=emit_artifact finding=$sf1` -> `@reply1 chat.reply text="<3-sentence summary>" moves=$dm1`; `@pg1 status=ready`. **`max_sentences=2` al sesiunii rămâne neatins pentru Tura 3!** |

**De ce să construim PRIMUL acest prototip:** Atinge **fiecare pilon arhitectural** (extragerea payload-ului -> rafinarea HTN pe mai multe niveluri -> saliența VSA -> suprascrierea constrângerilor cerere-peste-sesiune -> verificarea constrângerilor -> realizarea prin `chat.reply` -> validarea schemei -> păstrarea preferinței de sesiune la tura 3) în ~300–400 linii de liant generic + ~60 linii de reguli `.sop`, fără a fi nevoie de nicio descărcare externă de seturi de date pentru a rula și testa imediat.
