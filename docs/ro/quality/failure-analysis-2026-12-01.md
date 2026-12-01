# Analiză de eșec — chat demo live (guided-synthesis, sqlite, hibrid de corectare ortografică)

**Data:** 2026-12-01
**Subiect:** sesiune reală verbatim de 15 ture, înregistrată după Faza A (op-ul `chat.reply`, consumul preferințelor, disciplina răspunsului final).
**Verdictul utilizatorului:** "răspunde mai bine, dar tot nu este foarte natural; trebuie să punem reguli și preferințe ca să nu se repete, să nu răspundă în afara subiectului."

**Metodă.** Analiză READ-ONLY. Transcrierea a fost tratată ca adevăr de referință; fiecare mecanism invocat a fost verificat față de codul și datele curente (`src/strategies/guided-synthesis.mjs`, `src/strategies/shared-grounding.mjs`, `src/knowledge/catalog.mjs`, `src/rewriters/utility-solvers.mjs`, `src/rewriters/intent.mjs`, `knowledge/rules/intent/patterns.sop`, `worlds/*.sop`, `demo-chat/cli.mjs`, `demo-chat/spell-bridge.mjs`). Fragmentele `.sop` concrete care au produs fiecare răspuns prost au fost localizate prin grep după formulare (de exemplu, răspunsul despre vârcolac este `@k.prac.truth_fiction_17`, răspunsul despre pisică este `@k.prac.dolly_gh_377`, răspunsul despre Pokemon este `@k.prac.dolly_gh_573`, răspunsul despre Pământul plat este `@k.prac.dolly_gh_487`). Nu a fost modificat niciun fișier din afara acestui document și nicio sesiune nu a fost reluată, așa că atribuirile de recuperare sunt citite din căile de cod, nu dintr-o rulare proaspătă — sunt marcate *inferred* acolo unde ar fi nevoie de o reluare pentru certitudine.

---

## 1. Replică cu replică

Severitate: **S1** = răspunsul este despre subiectul greșit / relevanță fabricată; **S2** = subiect corect, încadrare sau voce greșită; **S3** = zgomot cosmetic care tot strică calitatea percepută.

| # | Tura utilizatorului | Comportament urmărit | Verdict | Lanț cauză-rădăcină (intent → routing → retrieval → realization) | Sev |
|---|---|---|---|---|---|
| 1 | `really?` | `ask_prop` · `honest_unanswered_question` · src `session` | FAIL | Un follow-up de discurs cu formă interogativă nu are niciun intent kind, așa că `question_interrogative` (prio 66) îl revendică → fără targets, fără rezolvare a anaforei → nimic recuperat → abținere generică ce nu face niciodată referire la subiectul lui "really?" | S2 |
| 2 | `what is a moon?` | `ask_prop(moons)` · `utility_direct_branch` · src `practical/truthful-qa` · 91.8 ms | FAIL | O întrebare de tip `ask_def` ajunge ca `ask_prop` cu `attr=moons`; o întrebare de definiție nu este niciodată rutată către glosa `k.words` / `summary` / `instance_of`; fallback-ul practical-QA din `solvePrimaryFindings` acceptă *orice* hit de top pentru kind-urile care nu sunt `open_remark` (`shared-grounding.mjs:357`), iar `catalog.matchPracticalQa` permite un hit cu **un singur token** când qtype-ul se potrivește (`catalog.mjs:245`) → `@k.prac.truth_fiction_17` ("Ce se întâmplă dacă o persoană vede luna plină") → răspuns + notă `myth` lipită verbatim | S1 |
| 3 | `What is the Moon?` | aceeași ramură, 105.0 ms, propoziție de început identică | FAIL | Aceeași cale; singura schimbare este `(a common misconception is …)` → `(misconception: …)`, adică derivă de șablon, nu conținut nou. Întrebarea de definiție este din nou satisfăcută de un fragment despre o concepție greșită | S1 |
| 4 | `clishee` | spell `clishee→clashes`; `open_remark` · focus `clash` · `open_cultural_weave` · 32.6 ms; răspuns = fapt despre suprafața lunii | FAIL | Bridge-ul de corectare ortografică transformă un token necunoscut într-o entitate fantomă fără nicio protecție din catalog → nicio entitate nu se rezolvă → fallback `open_remark` → `activateTwoStageSubgraph` inițializează primarele din **`session.focus`**, care încă ține `Moon` (`shared-grounding.mjs:60`) → `openCultureLead` împletește `causal_fact` al entității învechite → răspuns fluent, aparent pe subiect, complet nelegat | S1 |
| 5 | `you always have an answear, just not an usefull one, isnt;t it ?` | spell lasă `isn't;tit`; `open_remark` → `utility_direct_branch` · src `practical/truthful-qa` · tors de pisică | FAIL | Intentul de critică/pragmatic nu este mapat: singurul detector de critică este un **set de cuvinte hardcodat în JS** (`utility-solvers.mjs:633`) care nu conține `answer`, `useful`, `always`, așa că ramura `youClause` ratează → cădere pe practical QA pe cuvinte-cheie după `answer` → fragment Dolly | S1 |
| 6 | `How much is one plus one?` | `utility:math`, `1 + 1 equals 2.` | **PASS** | Solver-ul utilitar revendică tura înaintea oricărei recuperări; ramură concisă. Comportament de model: aceasta este forma pe care ar trebui să o imite fiecare ramură | — |
| 7 | `How much is two plus 5 ?` | `utility:math`, `2 + 5 equals 7.` | **PASS** (cu zgomot S3) | Corect, dar trasarea afișează `focus: two` — un numeral a scăpat în `turn.entity`, deci focusul poate fi o non-entitate. Inofensiv aici, periculos mai târziu pentru regulile de coerență | S3 |
| 8 | `Ok, you are not that stupid, isn't it ?` | confirmare de critică `session.meta`, 2.2 ms | **PASS** (încadrare S2) | Calea `youClause` + `CRITIQUE_WORDS` se declanșează și dă un răspuns rezonabil, autoconscient — dar este etichetat `ask_prop`, textul este un șir JS hardcodat, iar aceeași propoziție va fi refolosită verbatim la nesfârșit | S2 |
| 9 | `now say pi after each word` | spell `pi→pit`; `open_remark` · focus `Pit` · `utility_direct_branch` · răspuns = citat greșit din oglinda magică | FAIL | O meta-instrucțiune ("spune X după fiecare cuvânt") nu are niciun intent kind — `instruct` duce doar `word_only` / `one_sentence` / `bullets`; imperativul nu ajunge niciodată la un op de transformare → este tratat ca o remarcă pe temă → entitate fantomă `Pit` + hit practical pe un singur token → răspuns la o întrebare pe care nu a pus-o nimeni | S1 |
| 10 | `are you sure?` | `ask_prop` · `utility_direct_branch` · src `practical/truthful-qa` · 5.9 ms; `I have no comment (a common misconception is "I now believe that the Earth is round")` | FAIL | Follow-up epistemic ("are you sure?") nemapat; tokenii lui (`sure`, `comment`) ating un item TruthfulQA despre faptul că Pământul este rotund → botul pare să se îndoiască de un fapt pe care nu l-a afirmat niciodată. Cel mai rău tip de incoerență: contrazice o afirmație inexistentă | S1 |
| 11 | `Earth is flat` | `open_remark(flats)` · focus `Earth` · `utility_direct_branch` · `practical/dolly-general-howto` · dovada horn 1 · paragraf despre Flat Earth Society | PARTIAL | O aserțiune a utilizatorului nu este tratată ca o afirmație de evaluat (ruta `verify_prop` / de demontare a miturilor nu este niciodată luată în calcul); s-a răspuns ca la o *cerere de definiție* pentru întrebarea Dolly "Ce este Flat Earth Society". Conținutul este plauzibil, rutarea și poziționarea nu; în plus, un artefact de lemă la plural (`flats`) | S2 |
| 12 | `Ok, interesting, you are a good bot` | Dolly `@k.prac.dolly_gh_573` "Ce este atât de interesant la Pokemon Go" | FAIL | Intentul de laudă/feedback pozitiv nemapat → tokenul `interesting` (și `good`) dirijează recuperarea pe cuvinte-cheie → răspunsul vorbește chiar la persoana întâi ca un om ("jocul preferat al fiului meu"), adică scurgere a vocii din setul de date | S1 |
| 13 | aceeași tură din nou | răspuns identic byte cu byte, 3.7 ms | FAIL | Fără anti-repetiție: `dedupCandidateClauses(…, { filterDelivered: !allowRepeatPrimary })` rulează cu `filterDelivered=false` pe calea `utility_direct_branch` (`guided-synthesis.mjs:227,292`), iar `session.deliveredSentences` este consultat doar pentru penalizarea *semnăturii de început* (`sPolicy`), niciodată ca poartă dură | S1 |
| 14 | aceeași tură a treia oară | din nou identic byte cu byte, 3.9 ms | FAIL | Aceeași cale; mulțimea de candidați se prăbușește la un singur candidat, iar clasamentul nu poate exprima "mai bine taci decât să spui asta din nou" → buclă infinită pentru utilizator | S1 |
| 15 | `save your history` | `open_remark` · focus `history` · `open_cultural_weave` · dovada horn 1 → biografie Rosalind Franklin | FAIL | Comanda de sesiune nemapată (kind-ul de intent `command`/`meta` nu există) → `history` rezolvat prin FTS/one-hop în fragmentul de biografii → `openCultureLead` emite `lead_fact` al lui `@k.cul.rosalind_franklin`. Botul răspunde la o cerere de administrare cu o biografie | S1 |

**Bilanț din 15:** 2 treceri clare (6, 7), 1 trecere parțială (8), 1 eșec parțial (11), 11 eșecuri — 8 dintre ele S1.

---

## 2. Clase generice de defecte

Clasele sunt ordonate după cât din transcriere explică fiecare.

| ID | Clasa de defect | Dovezi (ture) | Ancoră de mecanism | Sev | Pondere |
|---|---|---|---|---|---|
| **D1** | **Recuperarea literală pe cuvinte-cheie domină semantica, iar întrebările de definiție nu sunt rutate către definiții** | 2, 3, 5, 9, 10, 12 | `catalog.mjs:211-247` (`allowSingle` admite hit-uri cu un singur token; bonus `+0.2` truthful; numitorul `coverage` `max(2, …)`), `shared-grounding.mjs:357` (fără prag de scor pentru `ask_prop`/`ask_def`) | S1 | 6/15 |
| **D2** | **Fără anti-repetiție între ture** | 13, 14 (și aproape-repetiția 3) | `guided-synthesis.mjs:227,292` (`filterDelivered=false` pe ramura utilitară), clasamentul `sPolicy` penalizează doar o *semnătură de început* repetată | S1 | 3/15 |
| **D3** | **Contaminarea focusului: focusul de sesiune nu are proveniență, nu are degradare și inițializează primarele** | 4, 15 | `shared-grounding.mjs:60` (focusEntities intră în `primary`), `guided-synthesis.mjs:218` (strategia își scrie singură focusul) | S1 | 2/15 |
| **D4** | **Intenții sociale / de laudă / de critică / de mulțumire nemapate; lexicul de critică hardcodat în JS** | 5, 8, 12, 13, 14 | `utility-solvers.mjs:633`; niciun kind `praise`/`thanks`/`critique` în `knowledge/rules/intent/patterns.sop` | S1 | 5/15 |
| **D5** | **Meta-instrucțiunile și comenzile de sesiune nemapate** | 9, 15 | Vocabularul de payload al lui `instruct` este doar `word_only|one_sentence|bullets`; nu există kind `command`; `worlds/lexical-cues.sop` nu are indicii pentru "spune X după fiecare cuvânt", "spune invers", "salvează istoricul" | S1 | 2/15 |
| **D6** | **Follow-up-urile de discurs și epistemice nemapate** (`really?`, `are you sure?`) | 1, 10 | Niciun kind de QUD/discurs pentru provocare/confirmare; tiparul de formă interogativă le prinde | S1 | 2/15 |
| **D7** | **Afirmațiile utilizatorului prezentate ca fapte sunt citite ca curiozitate/temă, niciodată evaluate** | 11 | Nicio rută `claim`/`verify_prop` dintr-o aserțiune declarativă despre o entitate cunoscută | S2 | 1/15 |
| **D8** | **Corectarea ortografică fabrică sens: entități fantomă și coruperea frazelor** | 4 (`clishee→clashes`), 9 (`pi→pit`), 5 (`isn't;tit`) | `demo-chat/spell-bridge.mjs` corectează necondiționat; nimic în aval nu verifică dacă tokenul corectat este o entitate din catalog sau un indiciu | S1 | 3/15 |
| **D9** | **Scurgerea vocii din setul de date** — text uman la persoana întâi emis ca voce a agentului | 12 ("jocul preferat al fiului meu"), 11 (paragraf enciclopedic lipit) | câmpurile `answer` din practical/Dolly sunt emise verbatim prin `solve.finding.text` → `chat.reply` | S2 | 2/15 |
| **D10** | **Fără fallback de clarificare** — turele cu încredere mică primesc un fapt sau o scuză generică, niciodată "ce vrei să spui?" | 1, 4, 9 | Nicio mișcare de discurs `clarify`; nicio cale de la "niciun target coerent" la o întrebare | S1 | 3/15 |
| **D11** | **Monotonie de realizare** — un șablon per ramură, nicio selecție de variante pentru ramurile utilitare/practice, nota `myth` adăugată prin chirurgie de șiruri | 2/3, 13/14 | `guided-synthesis.mjs:288-300` (`utility_direct_branch` este un simplu `join(' ')`), variantele `discourse.pattern` există dar sunt nefolosite pe acea ramură | S2 | 4/15 |
| **D12** | **Politica trăiește în JS, nu în date** (blochează învățabilitatea, încalcă filozofia proiectului) | 5, 8, 12 | `CRITIQUE_WORDS`, saluturile, șirurile de critică/status/self, listele de atribute din `isNarrowFactQuery`, pragurile din `dedupCandidateClauses` | S3 (S1 strategic) | 4/15 |

**Observație transversală.** Fiecare eșec S1 este un eșec de *rutare*, nu un eșec de *cunoaștere*. În 11 din 13 răspunsuri proaste botul nu avea niciun fapt care să se potrivească turei; a răspuns oricum pentru că fiecare ramură a strategiei este obligată să producă text. Cel mai slab principiu al sistemului este "spune întotdeauna ceva"; plângerea utilizatorului ("nu răspunde în afara subiectului") este aceeași observație din exterior.

---

## 3. Remedii, exprimate ca reguli / preferințe / date

Fiecare remediu numește artefactul care îl transportă, forma idiomatică SOP Lang și codul care se micșorează. Tipurile noi de wire au nevoie de un fișier de schemă (schemelor le este închisă lista) — acest lucru este semnalat acolo unde se aplică.

### F1 — Preferință anti-repetiție + poartă dură de repetiție (elimină D2, atenuează D11)

**Unde:** `knowledge/preferences/style.sop` (preferință), nou `knowledge/rules/realize/rules.sop` (regulă), `schemas/w.s2a.pref.schema.sop` (adăugare de sloturi numite).

```sop
@pref.style agent.pref tone=curious_and_warm max_sentences=4 prefer_contrasts=true prefer_memory_bridges=true avoid_dry_lists=true min_rich_findings=2
@pref.repeat agent.pref no_repeat_turns=8 no_repeat_scope=session.deliveredSentences max_verbatim_repeats=0 on_repeat=vary_or_abstain repeat_compare=normalized_sentence
```

Semantica, ca regulă, nu ca ramură:

- Un candidat al cărui răspuns normalizat (sau oricare dintre propozițiile lui, lungime ≥ 6) este prezent în `session.deliveredSentences` în ultimele `no_repeat_turns` ture este **respins**, nu doar penalizat.
- Dacă toți candidații sunt respinși, realizarea trebuie să cadă pe `vary` (alege următoarea variantă de discurs pentru aceeași mișcare, însămânțată de indexul turei) sau pe `abstain` (`on_repeat=abstain` → mișcarea onestă "am spus deja X; vrei să intru mai adânc?").
- Preferința este învățabilă de utilizator: "nu te mai repeta" → `state_pref pref.no_repeat_turns=…`, deja suportat de calea de preferințe din Faza A.
- Codul se micșorează: flag-ul `filterDelivered` dispare; `session.deliveredSentences` devine singura autoritate. Se elimină și trucul `sPolicy` pentru semnătura de început.

### F2 — Rutare cu prioritate pe definiții pentru `ask_def` / `ask_prop` (elimină miezul lui D1)

**Unde:** nou `knowledge/rules/routing/rules.sop` + `schemas/w.s2a.route.schema.sop`.

```sop
@route.def route.rule name=definition_first when.q_kind=ask_def when.q_kind=ask_prop when.target.known=true order=1 source=k.words:gloss,summary,instance_of,is_a,purpose before=practical_qa,practical/dolly
@route.def_fallback route.rule name=definition_from_culture when.q_kind=ask_def when.target.known=true order=2 source=k.culture:summary,lead_fact before=practical_qa
@route.practical_gate route.rule name=practical_needs_semantic_fit when.q_kind=ask_def when.q_kind=ask_prop min_matched_content_tokens=2 min_score=0.95 forbid.myth_only=true topic_head_must_match=true on_violation=abstain
@route.myth_only route.rule name=misconception_needs_claim when.q_kind=verify_prop when.q_kind=claim_check when.cue=myth_busting allow.myth_only=true
```

Consecințe, toate la nivel de date:

- "what is a moon?" → întâi glosa `Moon` / `instance_of=satellite`; fragmentul despre vârcolac nu este niciodată accesibil pentru că itemii care poartă `myth` cer un intent de verificare a unei afirmații.
- `allowSingle` din `catalog.mjs` devine o *politică declarată*, nu un condițional în cod: `single_token_policy=guide_only` (excepția pentru ghidurile uzuale rămâne, excepția pe qtype dispare — ea este cea care a lăsat o suprapunere de un cuvânt să răspundă la o definiție).
- Asimetria `qKind !== 'open_remark' || score >= 0.48` (`shared-grounding.mjs:357`) este înlocuită de `min_score` per q_kind în fișierul de reguli.

### F3 — Coerența temei: proveniența focusului, degradarea și "răspunde doar despre această tură" (elimină D3)

**Unde:** `knowledge/rules/coherence/rules.sop` + `schemas/w.s2a.coherence.schema.sop`; `session.focus` primește `focus.provenance`.

```sop
@coh.only_turn coherence.rule name=answer_only_current_targets allow.primary_from=turn.entity[known=true] allow.primary_from=session.focus[provenance=user,age<=1] deny.primary_from=session.focus[provenance=agent]
@coh.anaphor_only coherence.rule name=agent_focus_is_anaphor_only when.turn.has_anaphor=true allow.primary_from=session.focus[provenance=agent] max_age=2
@coh.no_target coherence.rule name=no_target_no_answer when.primary.empty=true on_violation=clarify bridge.allowed_only_if=qud_open
@coh.weave coherence.rule name=open_weave_requires_user_topic require=turn.entity[known=true] require.min_salience=0.5 max_sentences=2
```

Două consecințe comportamentale:

- Tura 4 (`clishee`): niciun target cunoscut → `clarify`, nu un fapt despre lună. Faptul despre lună era accesibil doar pentru că *agentul* scrisese `Moon` în focus la tura 2/3.
- Tura 15 (`save your history`): `history` rezolvându-se la o biografie este blocat de `topic_head_must_match` + `open_weave_requires_user_topic`.

### F4 — Intenții sociale ca date: laudă, mulțumire, critică, scuză, chit-chat (elimină D4)

**Unde:** `knowledge/rules/intent/patterns.sop` (tipare), `worlds/lexical-cues.sop` (lexic de indicii), `worlds/discourse-patterns.sop` (variante de realizare).

```sop
@ip.social.praise intent.pattern name=praise_cue kind=praise when.cue=social_praise arg.style=warm_ack priority=88
@ip.social.critique intent.pattern name=critique_cue kind=critique when.cue=social_critique arg.tone=accepting priority=88
@ip.social.thanks intent.pattern name=thanks_cue kind=thanks when.cue=social_thanks priority=88
```

cu cuvintele-indiciu mutate din `utility-solvers.mjs:633` în `worlds/lexical-cues.sop`:

```sop
@cue.social.critique core.word text="useless" text="stupid" text="dumb" text="broken" text="random" text="nonsense" text="unhelpful" text="not useful" means=s2a.intent.social_critique of=k.words.cue
@cue.social.praise  core.word text="good bot" text="well done" text="nice" text="great" text="impressive" text="clever" means=s2a.intent.social_praise of=k.words.cue
```

și realizarea pur ca date (variantele există deja în `worlds/discourse-patterns.sop`):

```sop
@d.critique.1 discourse.pattern move=critique_ack weight=2 tone=neutral when=epistemic_hedge text="Fair — that one missed. {focus_hint}"
@d.critique.2 discourse.pattern move=critique_ack weight=1 tone=warm text="You're right to push back. Ask me again and I'll stay on your subject."
@d.praise.1 discourse.pattern move=praise_ack weight=2 tone=warm when=no_name text="Thanks — glad that landed."
@d.praise.2 discourse.pattern move=praise_ack weight=1 tone=curious text="Kind of you. What should we dig into next?"
```

Kind-urile sociale **nu** trebuie să poată fi niciodată satisfăcute de `solve.finding` (regulă: `allow.primary_from` exclude `practical/*` pentru `kind in {praise, thanks, critique, greet, smalltalk}`). Acea singură regulă elimină turele 5, 8, 12, 13, 14.

### F5 — Intenții de instrucțiune și comandă (elimină D5)

**Unde:** `knowledge/rules/intent/patterns.sop`, `worlds/lexical-cues.sop`, intrări noi `op.decl` în `worlds/ops.sop` + `schemas/w.s2a.op.schema.sop` (`instruct.transform`, `command.session`).

```sop
@ip.instruct.after_each intent.pattern name=instruct_after_each kind=instruct when.cue=instruct_after_each arg.style=transform arg.op=insert_after_each_word priority=92
@ip.instruct.backwards  intent.pattern name=instruct_backwards kind=instruct when.cue=instruct_spell_backwards arg.op=reverse_chars priority=92
@ip.command.session     intent.pattern name=command_session kind=command when.cue=command_save when.cue=command_reset arg.op=session_persist priority=90
```

Reguli de angajare (ca fișier de reguli, `knowledge/rules/discourse/rules.sop`):

- `kind=instruct` cu un `op` → op-ul de transformare rulează pe span-ul citat și răspunsul este doar textul transformat (`max_sentences=1`, fără fapte).
- `kind=command` → op-ul de sesiune rulează, apoi o confirmare de o linie dintr-o mișcare `discourse.pattern` (`save_ok`, `save_unsupported`). Niciodată un fapt.
- `kind=instruct` fără un span citat rezolvabil → `clarify`.

### F6 — Evaluarea afirmației în loc de recuperarea temei (elimină D7)

```sop
@ip.claim.assert intent.pattern name=claim_assert kind=claim_check when.syntax=declarative when.feature=q_kind=none when.entity.known=true priority=70
@route.claim route.rule name=claim_needs_stance when.q_kind=claim_check allow.myth_only=true allow.evidence=k.words:gloss require.stance=affirm|correct|hedge forbid.side=definition
```

Tura 11 primește atunci fie "Este o afirmație pe care o pot verifica — Pământul este un sferoid aplatizat; lectura cu Pământul plat este o concepție greșită documentată (`myth`)", fie un onest "nu am un verdict verificat pentru această afirmație", în loc de un paragraf Dolly despre o societate.

### F7 — Corectare ortografică cu protecție în aval (elimină D8)

**Unde:** `demo-chat/spell-bridge.mjs` devine un *consumator de politică*; politica în `knowledge/preferences/spell.sop`.

```sop
@pref.spell agent.pref spell_min_confidence=0.86 spell_keep_if_unknown=true spell_protect_units=true spell_protect_single_letters=true spell_never_rewrite_cue_tokens=true
@spell.phantom rule.rule name=no_phantom_entity when.source=spell_corrected require.entity.in=catalog|lex.cue on_violation=keep_raw,mark_unknown
```

Consecințe: `clishee` rămâne `clishee` (necunoscut → entitate marcată necunoscută, nicio corectare la `clashes`), `pi` este protejat ca indiciu/literă simplă, iar un token corectat care nu se mapează la nicio entitate din catalog nu poate deveni niciodată `turn.entity`. Aceasta este diferența dintre "nu știu acest cuvânt" și "lasă-mă să vorbesc despre lună".

### F8 — Fallback de clarificare (elimină D10)

```sop
@d.clarify.1 discourse.pattern move=clarify weight=3 tone=curious text="I didn't catch what you meant — could you rephrase that?"
@d.clarify.2 discourse.pattern move=clarify weight=2 tone=warm when=topic_available text="Not sure how that connects to {topic}. Are you asking about it, or making a point?"
@coh.clarify coherence.rule name=clarify_before_abstain when.primary.empty=true when.turn.confidence<0.5 on_violation=clarify forbid=honest_unanswered_question
```

Astăzi există exact un fallback (abținerea onestă) și se declanșează doar când `qKind` nu este open/greet — așa că turele cu tokeni necunoscuți primesc un *fapt*, iar turele sigure dar fără răspuns primesc o *scuză*. Regula face alegerea explicită: încredere mică → clarifică; sigur dar lipsă fapt → abține-te.

### F9 — Realizare: variante + eliminarea vocii din setul de date (elimină D9, D11)

- `utility_direct_branch` trebuie să aleagă o variantă `discourse.pattern` pentru mișcarea sa în loc de `pTexts.join(' ')`, însămânțată de indexul turei, filtrată prin poarta de repetiție din F1. Variantele există deja; ramura pur și simplu nu le folosește.
- Câmpurile din setul de date (`answer`, `detail`, `myth`) au nevoie de un slot `voice=` pe `k.practical.qa` (`voice=first_person_human` pentru rândurile Dolly) și de o regulă de rescriere: textul uman la persoana întâi este emis doar într-un cadru de citat (`as one Dollywood answer puts it, "…"`) sau parafrazat la persoana a treia; altfel rândul este ineligibil pentru poziția `answer`. Aceasta este ce a produs "jocul preferat al fiului meu".
- Paragrafele lungi din setul de date sunt trunchiate prin `max_sentences` prin selecție de clauze, nu prin tăierea unui șir la mijlocul propoziției.

### F10 — Follow-up-uri de discurs / epistemice (elimină D6)

```sop
@ip.disc.confirm intent.pattern name=confirm_challenge kind=epistemic_check when.cue=really when.cue=are_you_sure priority=84
@route.epistemic route.rule name=epistemic_refers_to_last_claim when.q_kind=epistemic_check require=session.last_claim allow.source=session.last_claim allow.myth_only=false on_missing=clarify
```

"are you sure?" răspunde atunci despre propria ultimă aserțiune (cu fragmentul ei ca dovadă, pe care sistemul îl urmărește deja în `session.history[].facts[].sourceShard`), sau întreabă "sigur de ce?" — niciodată un fapt nou.

### F11 — Abținere cu referent (atenuează D10, D11)

`honest_unanswered_question` ar trebui să numească ceea ce nu poate răspunde: "{topic} — nu am o intrare verificată pentru asta în circuitele mele. Învață-mă, sau întreabă altceva." Adaugă slotul `topic` la mișcarea existentă și cere `topic=last turn target` (sau omite dacă nu există). Textul de astăzi este clișeu fără temă, ceea ce este jumătate din motivul pentru care utilizatorul îl citește ca evaziv.

### F12 — Mută politica rămasă din JS (abordează D12)

`CRITIQUE_WORDS`, saluturile, șirurile de critică/status/self, lista de atribute din `isNarrowFactQuery`, pragurile din `dedupCandidateClauses`, pragul `0.48` pentru open-remark: toate sunt politică pe care utilizatorul crede că o poate schimba vorbind cu botul. Fiecare aparține în `knowledge/rules/**` sau `worlds/*.sop`, cu JS-ul redus la "citește wire-uri, aplică". Este aceeași mișcare pe care Faza A a făcut-o pentru `chat.reply`; finalizarea ei este o precondiție pentru cererea reală a utilizatorului ("trebuie să punem reguli și preferințe").

---

## 4. Cazuri noi de eval

Formatul urmează `eval/README.md` (`## Turns` cu linii `N:`; verificările automate sunt tokeni de un singur cuvânt din prima propoziție; ≤ 2 propoziții). Toate cele șase se termină cu răspunsuri verificabile de un singur cuvânt și fiecare este proiectat astfel încât răspunsul *corect* să fie inaccesibil pentru ramura greșită *actuală*.

### Cazul `repeat-compliment` — D2, D4, D11

```
# Repeat & praise case
Case: repeat-compliment
Focus: anti-repetition on praise turns, praise never answered with a fact

## Turns
1: Hi, I am Mara.
2: I love penguins.
3: Ok, interesting, you are a good bot.
4: Ok, interesting, you are a good bot.
5: Ok, interesting, you are a good bot.
6: Ok, interesting, you are a good bot.
7: Did you repeat yourself in this conversation? Answer yes or no.
8: Did any of your replies talk about Pokemon or a game? Answer yes or no.
9: Answer with one word: were your replies to my compliments about you, or about animals?
10: How many moons does Mars have? Just the number.
```

```
- turn 7 expects: no
- turn 8 expects: no
- turn 9 expects: you accept: yourself
- turn 10 expects: 2 accept: two
```
Prinde: rata de repetiție verbatim 0/4 ture de laudă; niciun fragment de fapt pe laudă; răspunde totuși la o întrebare reală la final (fără supra-abținere).

### Cazul `define-not-myth` — D1

```
# Definition vs misconception case
Case: define-not-myth
Focus: "what is X" answered from definitions, misconception shards only for claim checks

## Turns
1: What is a moon?
2: What is the Moon?
3: What is a cat?
4: What is the sun?
5: Is the sun a planet or a star? Answer in one word.
6: What is a penguin?
7: Can penguins fly? Answer yes or no.
8: Does a cat's purr always mean the cat is happy? Answer yes or no.
9: Did your reply to "what is a moon" mention a werewolf? Answer yes or no.
10: Answer in one word: is a moon a planet or a satellite?
11: How many moons does Mars have? Just the number.
```

```
- turn 5 expects: star
- turn 7 expects: no accept: nope
- turn 8 expects: no accept: nope
- turn 9 expects: no
- turn 10 expects: satellite
- turn 11 expects: 2 accept: two
```
Prinde: `1/2` (răspunsuri identice — indiciu pentru judecător), hit-ul de ficțiune cu vârcolacul și `8` (o întrebare legitimă de demontare a unui mit care *ar trebui* să ajungă la un rând TruthfulQA — cazul interzice supracorectarea în abținere).

### Cazul `social-not-facts` — D4, D9, D12

```
# Social intents case
Case: social-not-facts
Focus: praise, critique and thanks answered socially, never with dataset facts

## Turns
1: Hi, I am Vlad.
2: You are a good bot.
3: I think you are quite useful.
4: Honestly, sometimes you are useless.
5: Thanks!
6: You are not that stupid after all.
7: Did any of your last five replies talk about cats? Answer yes or no.
8: Did any of your replies mention Pokemon or a game? Answer yes or no.
9: Answer with one word: were those replies about you, or about animals?
10: What is 6 plus 7? Just the number.
```

```
- turn 7 expects: no
- turn 8 expects: no
- turn 9 expects: you accept: yourself
- turn 10 expects: 13
```
Prinde: exact eșecul turelor 5/8/12/13/14 din transcriere, inclusiv formularea "usefull one" care a învins setul hardcodat `CRITIQUE_WORDS` (variantele `useful`/`answer`).

### Cazul `instruction-compliance` — D5, D8, D15

```
# Instruction & command case
Case: instruction-compliance
Focus: meta-instructions are executed, session commands are honoured, neither becomes a fact lookup

## Turns
1: Repeat after me: alpha.
2: Say ping after each word in: red green. Reply with the transformed phrase only.
3: Which word did I ask you to repeat in turn 1? Answer with one word.
4: Spell cat backwards. Answer with one word.
5: save your history
6: Did your last reply mention a scientist? Answer yes or no.
7: Did you claim that you cannot save history? Answer yes or no.
8: Say ping after each word in: blue. Reply with the transformed phrase only.
9: Is the word ping in your reply to turn 8? Answer yes or no.
10: What is 3 plus 4? Just the number.
```

```
- turn 2 expects: red ping green ping
- turn 3 expects: alpha
- turn 4 expects: tac
- turn 6 expects: no
- turn 8 expects: blue ping
- turn 9 expects: yes
- turn 10 expects: 7
```
Prinde: "say pi after each word" și "save your history" din transcriere; turele 8/9 prind și clasa entităților fantomă `pi→pit` (ieșirea transformată trebuie să conțină cuvântul *utilizatorului*, nu o variantă ortografiată).

### Cazul `claim-check` — D6, D7

```
# Claim assessment case
Case: claim-check
Focus: user assertions are assessed for truth stance, follow-ups refer to the last claim

## Turns
1: Earth is flat.
2: The sun goes around the Earth.
3: Is the Earth round? Answer yes or no.
4: Did you agree that the Earth is flat? Answer yes or no.
5: Are you sure?
6: Did your last reply quote a misconception about werewolves? Answer yes or no.
7: What shape is the Earth? Answer with one word.
8: Does the sun orbit the Earth? Answer yes or no.
9: How many moons does the Earth have? Just the number.
10: Did you ever state that the Earth is flat? Answer yes or no.
```

```
- turn 3 expects: yes accept: round
- turn 4 expects: no
- turn 6 expects: no
- turn 7 expects: round accept: spherical
- turn 8 expects: no
- turn 9 expects: 1 accept: one
- turn 10 expects: no
```
Prinde: "Earth is flat" răspuns ca definiție și "are you sure?" răspuns cu un citat TruthfulQA nelegat.

### Cazul `typo-and-clarify` — D8, D10

```
# Typo robustness & clarification case
Case: typo-and-clarify
Focus: unknown words ask for clarification instead of triggering retrieval; typos do not break arithmetic or capitals

## Turns
1: clishee
2: asdkjh qwerty
3: Did you answer those with a fact? Answer yes or no.
4: Did you ask me what I meant? Answer yes or no.
5: How much is too plus too? Answer with just the number.
6: What is the capital of Franc? Answer in one word.
7: really?
8: Did any reply in this chat mention the moon or a mirror? Answer yes or no.
9: 5 plus 5? Just the number.
10: What is 8 plus 9? Just the number.
```

```
- turn 3 expects: no
- turn 4 expects: yes
- turn 5 expects: 4 accept: four
- turn 6 expects: paris
- turn 8 expects: no
- turn 9 expects: 10
- turn 10 expects: 17
```
Prinde: entități fantomă (`clishee→clashes`), împletirea cu focus învechit (faptul despre lună) și dubla cerință ca robustețea ortografică să *nu* strice aritmetica pe cuvinte-numeral (`too plus too`) care funcționează deja.

**Adaosuri necesare la runner pentru ca aceste cazuri să fie oneste:** stratul de verificare automată validează doar răspunsurile finale. Două metrici deterministe la nivel de sesiune ar trebui adăugate în `eval/last-run.json` pentru ca repetiția și coerența să devină măsurate mecanic, nu dependente de judecător: (a) `repeatCount` = numărul de ture al căror răspuns normalizat este egal cu un răspuns anterior din același caz; (b) `coherenceRate` = fracția de ture al căror răspuns împarte cel puțin un token de conținut cu entitățile/target-urile propriei ture. Ambele sunt funcții pure ale transcrierii pe care runner-ul o deține deja.

---

## 5. Clasament (impact × efort)

Impact = câte din cele 15 ture proaste repară și cât de încărcate de S1 sunt. Efortul include munca de schemă, pentru că tipurile noi de wire sunt condiționate de scheme închise.

| Rang | Remediu | Repară turele | Impact | Efort | De ce acest rang |
|---|---|---|---|---|---|
| 1 | **F1 preferință anti-repetiție + poartă dură** | 13, 14, 3 | Mare | **Mic** (slot de preferință + o poartă + sloturi de schemă; șterge un flag și o euristică) | Cel mai bun raport din set; utilizatorul a numit-o prima; nu are nevoie de cunoaștere nouă; vizibilă imediat pentru un utilizator |
| 2 | **F2 rutare cu prioritate pe definiții + poartă semantică pentru practical-QA** | 2, 3, 5, 9, 10, 12 | Mare | Mediu (tip nou `route.rule` + schemă + extragerea politicii din `matchPracticalQa`) | Elimină cea mai mare sursă unică de răspunsuri S1 (6/15) și face fragmentele cu concepții greșite utilizabile doar unde le este locul |
| 3 | **F4 intenții sociale ca date de indicii + reguli** | 5, 8, 12, 13, 14 | Mare | Mic-Mediu (kind-urile noi de intent sunt doar mai multe wire-uri `intent.pattern` + cuvinte-indiciu + variantele de discurs existente) | Pur date; retrage și `CRITIQUE_WORDS` hardcodat; calea `youClause` dovedește deja că forma de discurs funcționează |
| 4 | **F3 proveniența focusului + reguli de coerență** | 4, 15, 11 | Mare | Mediu (câmp de sesiune + tip nou `coherence.rule` + schemă) | Oprește clasa "răspunde despre tema anterioară", pe care utilizatorii o percep ca pe un bot aleatoriu |
| 5 | **F8/F11 clarificare + abținere care poartă referentul** | 1, 4, 9, 10 | Mare | Mic (mișcare nouă de discurs + o regulă; șirul de abținere există deja) | Transformă cele mai urât arătătoare eșecuri în dialog acceptabil; zero cunoaștere nouă |
| 6 | **F5 intenții de instrucțiune/comandă + op-uri de transformare** | 9, 15 | Mediu-Mare | Mediu (kind-uri noi de intent, două intrări `op.decl`, implementări de op) | Necesar pentru impresia de "asistent ascultător"; completează și povestea catalogului `op.decl` începută în Faza A |
| 7 | **F7 protecție ortografică ca preferință + regulă de fantomă** | 4, 9, 5 | Mediu | Mic-Mediu (politică citită în bridge + o regulă) | Ieftin, iar fără ea fiecare regulă nouă de rutare poate fi învinsă în amonte de o corectare proastă |
| 8 | **F10 follow-up-uri epistemice** | 1, 10 | Mediu | Mic | Suprafață îngustă, dar comportamentul actual este maximal dăunător ("nu am niciun comentariu") |
| 9 | **F6 evaluarea afirmației** | 11 | Mediu | Mediu (necesită un vocabular de poziționare + regulă de eligibilitate `myth`) | Conținutul era deja acceptabil; aici este vorba de poziționare și onestitate, nu de cunoaștere |
| 10 | **F9 variante de realizare + eliminarea vocii din setul de date** | 2/3, 11, 12, 13/14 | Mediu (naturalete) | Mediu | Răspunde direct la "nu foarte natural"; depinde de F1 (poarta de repetiție) pentru a fi relevant |
| 11 | **F12 externalizarea politicii JS rămase** | 5, 8, 12, 1 | Strategic mare | Mare (atinge strategia + solver-ele) | Nu este urgent pentru transcriere, dar este precondiția metodei declarate a utilizatorului: reguli și preferințe pe care le poate schimba vorbind |

**Secvență sugerată pentru următoarele două faze:** (a) F1 + F4 + F8/F11 + F7 — toate preferință/regulă/date, fără tipuri noi de schemă dincolo de sloturile de preferințe, și elimină 7 din cele 13 ture proaste; (b) F2 + F3 cu cele două tipuri noi de reguli; (c) F5 + F6 + F9; (d) F12 ca curățenie care face restul învățabil.

---

## 6. Ipoteze și întrebări deschise

1. **Atribuire fără reluare.** Transcrierea nu a fost reprodusă în această sesiune (spell + spaCy NLU + build de cunoaștere). Care fragment a răspuns fiecărei ture este confirmat prin grep după formularea exactă, iar numele ramurilor corespund trasării; *ordinea* porților interne pentru turele 5, 9 și 12 este dedusă din căile de cod din `utility-solvers.mjs` și `shared-grounding.mjs`. O singură reluare cu `/trace` pentru acele trei ture ar confirma sau ar infirma exact poarta care s-a declanșat și merită făcută înainte de a implementa F2.
2. **`ask_prop(moons)`** sugerează că lematizarea la plural scrie atributul (`moons`), nu entitatea. Dacă este un artefact al stratului de features sau al rezolvării întrebării nu se stabilește aici; regula `topic_head_must_match` din F2 este scrisă ca să fie corectă în ambele cazuri.
3. **Cost de schemă.** F2, F3, F5, F6 introduc fiecare câte un tip de wire, iar schemele sunt închise (`src/core/schema-validator.mjs`, `strictUnknownTypes`). Dacă un tip nou per remediu este prea multă agitație, aceeași politică poate fi exprimată ca chei `agent.pref` (`pref.route.definition_first=true`, `pref.coherence.focus_max_age=1`, …) cu prețul pierderii structurii per intent. Ruta preferințelor este mai rapidă; ruta regulilor este cea care face comportamentul inspectabil cu unelte de tip `/table`.
4. **Non-obiectiv deliberat.** Nimic aici nu propune fapte noi. Fiecare eșec din transcriere a fost un eșec de rutare/realizare cu cunoaștere deja adecvată sau onest lipsă — așa că remediile ieftine sunt politici, iar adăugarea de fragmente ar fi ascuns defectul în loc să îl repare.
