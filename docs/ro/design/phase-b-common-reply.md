# Faza B — fiecare strategie răspunde prin un singur drum comun (`chat.reply`)

Înainte de această fază, fiecare dintre cele cinci strategii își compunea singură textul
răspunsului în JavaScript: șabloane în `src/strategies/*.mjs`, ajutoare `endSentence`/`capFirst`,
tratarea tonului per strategie și date de scorare `pref.weight` per strategie. Textul unui tur
depindea deci de strategia care răspundea, iar preferințele agentului
(`knowledge/preferences/style.sop`) erau respectate doar parțial.

După această fază o strategie face exact două lucruri:

1. publică **fire de date** (`solve.finding`, `plan.step`, `turn.question`, `turn.intent`,
   `memory.*`) prin op-uri din registru;
2. declară un **plan de mutări** — ce mutare de discurs poartă care familie de findings.

Răspunsul propriu-zis vine dintr-un singur loc: op-ul `chat.reply`, care realizează planul prin
realizatorul comun, prin datele `discourse.pattern` și prin preferințele agentului. Nicio strategie
nu numește un id de fir, nu ține o propoziție în engleză și nu ramifică în codul comun.

## Un singur drum comun

```
textul turului
  → NLU + cues de intenție (date)                    knowledge/rules/intent/, worlds/lexical-cues.sop
  → strategia publică fire de DATE + un plan de mutări   src/strategies/*.mjs → src/strategies/common-reply.mjs
  → fire discourse.move (unul per mutare planificată)    common-reply.buildMoveWires / emitMoveWires
  → chat.reply   (UNICUL tool comun)                     src/rewriters/transforms.mjs   opChatReply
      resolveReplyStyle  →  planDiscourseMoves  →  realizer.realize  →  firul reply1
      (preferințe: tone, max_sentences, rotate_patterns, followups, avoid_dry_lists, answer_first …)
  → șabloanele discourse.pattern umplu sloturile      knowledge/rules/discourse/patterns.sop
```

Două consecințe contează pentru întreținere:

- o schimbare de formulare este o **modificare de date** în
  `knowledge/rules/discourse/patterns.sop`, niciodată o modificare de cod într-o strategie;
- o schimbare de comportament (ton, buget de propoziții, follow-up-uri, confirmări, rotație,
  atitudinea clarify/abstain) este un **fir de preferință** în `knowledge/preferences/style.sop`.

## `src/strategies/common-reply.mjs` — liantul comun

| Export | Rol |
| --- | --- |
| `roleFindings(circuit, role)` | Findings pe care le numește un rol. Rolurile sunt familii de tipuri (`primary`, `remembered`, `unknown`, `missing`, `link`, `bridge`, `bridge_fact`, `neighbor`, `fact`), niciodată nume de strategii. |
| `roleForMove(move)` | Rolul de realizator în care se randează o mutare, ca o regulă să numească mutări, nu id-uri de fire. |
| `buildMoveWires(circuit, plan)` | Transformă un plan declarativ de mutări în fire `discourse.move`, rezolvând referințele `finding` ale fiecărei mutări pe rol. |
| `emitMoveWires(circuit, plan, {wave, viaOp})` | Aplică `buildMoveWires` ca patch pe circuit. |
| `realizeReply(circuit, ctx, wave)` | Apelează op-ul înregistrat `chat.reply`; aruncă eroare dacă op-ul nu e în `src/rewriters/index.mjs`. |
| `previewRealization(circuit, ctx, moveWires, style)` | Realizează un plan candidat **fără a-l comite** — modul în care strategiile cu căutare (beam, guided) scorează candidații exact pe textul pe care l-ar emite drumul comun. |
| `replyText(circuit)` | Textul realizat al firului `reply1` al unui circuit. |

`previewRealization` este singura concesie pe care migrarea o face strategiilor cu căutare: ele
trebuie să compare texte candidate înainte să existe un învingător. Este chiar realizarea
realizatorului, deci scorul se calculează pe textul pe care utilizatorul l-ar primi efectiv.

## Capabilitățile au devenit op-uri (`src/rewriters/capabilities.mjs`)

Raționamentul specific unei strategii, care stătea înainte în clasa strategiei, este acum un op din
registru, declarat în `knowledge/tools/ops.sop` și înregistrat în `src/rewriters/index.mjs`. Op-urile
publică doar date — nu compun niciodată o propoziție.

| Op | Publică |
| --- | --- |
| `episodic.qud` | `solve.finding` pentru o continuare de tip question-under-discussion (ordinal, anaforă, reparare WSD) rezolvată din starea sesiunii. |
| `episodic.teach` | `solve.finding` compilat din reguli predate / fapte afirmate / afirmații din paragrafe. |
| `horn.closure` | findings `entailed_link`, fiecare derivare verificată prin proof (`args`: `turnOnly`, `skipSaid`). |
| `horn.goal_regression` | Un `plan.step` per obligație comunicativă implicată de findings-urile turului (`cap horn.<obligation>`) plus `plan.goal` al turului. |
| `beam.refine` | Un finding `graph_neighbor` nedistribuit și unul `memory_bridge` din subgraful activat (`args`: `subgraph`, `fanoutCap`, `neighbor`, `bridge`). |
| `utility.solve` | Findings-urile stratului utilitar/social (matematică, unități, logică, pragmatică socială, QA practic). |
| `chat.reply` | Unicul fir `reply1`. |

## Schema kernel este o schemă de date pentru exporturile de tool

`schemas/w.s2a.kernel.schema.sop` nu mai descrie niciun tip exclusiv de kernel. Este schema închisă
a celor două **fișiere de date exportate de tool-uri**:

- `knowledge/rules/beam-kernel/refinements.sop` — ce consumă `beam.refine`
  (ramuri `beam.rule` plus invariante `discourse.constraint`);
- `knowledge/rules/horn-regression/rules.sop` — ce consumă `horn.closure` (premise `horn.rule`).

Nimic din cele două fișiere nu configurează o strategie: strategia alege ce export încarcă.
Greutățile de selecție stratificată, pe care `beam-kernel` le citea înainte din cinci fire
`pref.weight`, sunt acum fire obișnuite `agent.pref` de strat (`pref.stratum.<layer>` weight +
`pref.stratum.<layer>.metric`), validate de `schemas/w.s2a.pref.schema.sop` ca orice preferință,
astfel încât un host poate suprascrie un strat din `knowledge/preferences/` fără să editeze datele
de reguli. Loader-ul beam validează exportul contra ambelor scheme închise și citește straturile
scanând cheile `pref.stratum.*` ale firului — nicio listă de straturi nu e hardcodată și niciun tip
exclusiv de kernel nu supraviețuiește.

## Intențiile de cerere răspund cu artifactul lor pe orice strategie

`docs/design/request-tools.md` descrie cele patru puncte generalizate de realizare. Golul pe care
Faza B l-a închis este **planul**: tool-ul se declanșa corect pe toate cele cinci strategii, dar o
strategie care își planificase propriile mutări pentru tur (un răspuns țesut despre lună, o linie
„Recorded: …") câștiga în fața artifactului pe care tool-ul tocmai îl publicase.

Corectura este generică și stă în `src/rewriters/transforms.mjs` (`artifactAnswers`): când turul
este o intenție de cerere **și** pe circuit există un artifact primar, firele `discourse.move` ale
strategiei sunt retractate, iar planificatorul emite singura mutare `emit_artifact`. Nu există
ramificare pe numele strategiei: testul verifică răspunsuri identice pentru outline/summarize pe
toate cele cinci strategii și că mutările fiecărui tur sunt exact `['emit_artifact']`.

## Salutul (și orice mutare socială) vine din date

Mutările sociale sunt fire `discourse.pattern`: `@d.greet.*`, `@d.thanks.*`, `@d.praise.*`,
`@d.critique.*`, `@d.confirm.*`, `@d.decline.*`. Nu există niciun șir de salut sau de confirmare în
JavaScript. Trei defecte au fost corectate pentru ca rotația să funcționeze doar din date:

1. Ramura „pool consumat" din `_pickPattern` folosea `Math.max(rank)`, reluând varianta folosită
   **cel mai recent**. Acum folosește `Math.min` — cel mai demult folosită
   (`src/realize/realizer.mjs`).
2. `recentPatternIds` întorcea ordinea primei apariții, deci un pattern folosit în turul 1 și din
   nou în turul 4 era clasat ca cel mai vechi. Acum clasează după **ultima** folosire
   (`src/rewriters/transforms.mjs`).
3. Gol de date: `greetings`, `greeting`, `howdy`, `salutations` nu erau cues de salut; au fost
   adăugate în `@s2a.w.greet2` din `knowledge/knowledge/lexicon/cues.sop`.

Lățimea rotației este preferința `pref.rotate_patterns` (6 în `knowledge/preferences/style.sop`).
Saluturile consecutive diferă acum întotdeauna.

## Atitudinea de toleranță (un fir de preferință, nu o ramură de cod)

`knowledge/preferences/style.sop` poartă atitudinea explicit:

```
@pref.tolerance agent.pref pref.answer_first=true pref.clarify_when=nothing_resolved pref.abstain_when=instructed
```

Un tur a cărui intenție a rezolvat ceva (salut, mulțumire, laudă, critică, social, o întrebare
meta despre agent) primește răspunsul mutării acelei intenții și niciodată o linie de
clarify/abstain. `hasReferent` din `src/strategies/shared-grounding.mjs` numără `arg.target_scope`
din `{anaphor_focus, session_focus, meta_self}` ca referent, ceea ce păstrează invarianta de-a lungul
migrării.

## Ordinea migrării și bornele (suita verde la fiecare)

`episodic-qud` → `horn-regression` → `beam-kernel` → `guided-synthesis`, guided la final pentru că
este strategia implicită. Suita la finalul lucrului pe Faza B: **197 teste, 194 trecute, 0 eșuate,
3 sărite**; smoke eval (`--cases smoke --strategies decision-table`) auto 2/2.

## Ce rămâne în JavaScript

Payload-uri de *conținut* ale findings-urilor, nu compoziție de răspuns — de exemplu textul de
derivare din `src/strategies/shared-grounding.mjs` (`"${a.displayName} and ${b.displayName} both
belong to ${shared}"`). Acele șiruri sunt conținut de fir de date produs de o capabilitate; cadrul
propoziției din jur vine dintr-un `discourse.pattern`.

## Teste

- `test/storage-and-strategies.test.mjs` — toate cele cinci strategii emit circuite valide peste KB-ul
  comun; schemele închise kernel/pref/wsd validează fișierele de date exportate de tool-uri; un tur
  de cerere răspunde cu artifactul tool-ului pe toate cele cinci strategii (un drum comun, mutări
  doar `emit_artifact`); `setStrategy`/`compareTurn`/scurtăturile CLI live păstrează memoria sesiunii.
- `test/chat-tool.test.mjs`, `test/quality-rules.test.mjs` — cazurile de salut/social și de
  invariantă de calitate verifică acum textul realizat al drumului comun.
- `test/gpt3-capabilities.test.mjs` — rotația saluturilor, nemodificat.
- `test/horn-tool.test.mjs` — contractele op-urilor `horn.closure` / `horn.goal_regression`.

## Margini cunoscute

- O intenție de cerere **fără payload** („summarize this" și nimic altceva) își declanșează tool-ul,
  tool-ul nu publică niciun artifact, toate mutările planificate sunt eliminate, iar fallback-ul comun
  răspunde cu patternul de clarify („…could you rephrase that or name the topic…"). Este identic pe
  toate cele cinci strategii (deci e drumul comun comportându-se, nu un defect de migrare), dar
  formularea sună a tur nerezolvat, deși intenția s-a rezolvat. O mutare dedicată („dă-mi textul de
  transformat") ar fi corectura pe partea de date, dacă starea aceea merită una.
- Un **verb de cerere simplu, cu payload** — `summarize: <proză>`, fără „this"/„the following" — nu este
  deloc un tur de cerere: setul de cues de cerere din `knowledge/knowledge/lexicon/cues.sop`
  (`@s2a.w.request_summarize` și frații lui) potrivește sintagme ca „summarize this", în timp ce
  verbul simplu aparține cue-ului de *întrebare*, deci turul se rezolvă ca `summarize(dialogue)` și cele
  cinci strategii îl planifică diferit (decision-table rezumă dialogul și cade pe `d.clarify`,
  celelalte țes „key takeaways"). Divergența este în **plan**, nu în compoziția textului, iar
  adăugarea verbului simplu la cues-urile de cerere ar deturna rezumatele genuine de dialog — deci
  rămâne o chestiune pe partea de date, nu un defect al Fazei B.
