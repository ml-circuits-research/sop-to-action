# Stratul de intenții

Stratul de intenții transformă „ce face utilizatorul cu acest turn?” în **fire**, astfel încât strategiile și
hostul să citească aceleași dovezi standardizate în loc să le re-derive din engleză.

## Taxonomie

`turn.intent` (`schemas/w.s2a.intent.schema.sop`) este un tip închis cu un fir per intenție, pentru că
un turn poate face mai multe lucruri („Pot pinguinii să zboare? Răspunde cu un singur cuvânt.”).

| tip | semnificație | payload |
| --- | --- | --- |
| `state_pref` | cum ar trebui să răspundă agentul de acum înainte | `arg.pref`, `arg.val` (`max_sentences=2`, `pref.followups=false`) |
| `state_rule` | o regulă permanentă pe care utilizatorul vrea să fie ținută minte | `arg.rule` |
| `add_knowledge` | utilizatorul adaugă un fapt (autodezvăluire sau indiciu explicit) | `arg.fact` |
| `ask_question` | utilizatorul întreabă ceva | `arg.q_kind` (vocabularul existent de q-kind) |
| `instruct` | disciplină de format / răspuns final | `arg.style` (`word_only`, `one_sentence`, `bullets`) |
| `correct` | utilizatorul repară un răspuns anterior | `arg.note` |
| `greet` | turn social de deschidere | — |
| `smalltalk` | fallback: nimic mai specific nu se aplică | — |

Fiecare fir poartă și `target`, `polarity` și `source` opționale — id-ul firului de indiciu declanșator,
astfel încât o detecție rămâne trasabilă la dovezile lexicale care au produs-o.

## Gramatica condițiilor (date, nu cod)

Nu există logică per tip în `src/rewriters/intent.mjs`: `interpret.intent` este un matcher generic,
modelele stau în `knowledge/rules/intent/patterns.sop`, frazele în `worlds/lexical-cues.sop` ca
indicii `means=s2a.intent.<value>`, iar substituenții de payload (`%text`, `%first_entity`,
`%primary_entity`, `%clause_slot`, `%q_kind`) sunt rezolvați de motor.

| condiție | potrivește |
| --- | --- |
| `when.cue=<value\|phrase>` | un `lex.cue` legat a cărui `value` sau `token` potrivit este egal cu el (mai multe trebuie să potrivească TOATE) |
| `when.syntax=<shape>` | o formă de clauză (`interrogative`, `declarative`, `imperative`, `fragment`) sau un sufix de tip de fir (`conditional_clause`) |
| `when.feature=<key>=<value>` | harta de caracteristici extrase; `*` înseamnă „prezent și nu none” |
| `not.cue` / `not.syntax` / `not.feature` | aceleași trei familii ca excluderi |
| `priority=<n>`, `fallback=true` | ordonare; fallback-urile (`smalltalk`) rulează doar când nimic altceva nu s-a potrivit |

Repararea unei detecții este deci o editare de date — adaugi indiciul, strângi condiția — niciodată un
caz special în JS. `eval/intent/` și `test/intent-layer.test.mjs` fixează acest lucru.

## Unde rulează

Declarat în `worlds/ops.sop` (verificat la paritate cu registrul la pornire) și idempotent, deci
rulează de două ori pe turn: o dată ca `post_op=interpret.intent` în faza bind a tabelei de decizie
(regulile de planificare pot potrivi `f.intent=<kind>` în timp ce rulează strategia), și o dată din
host după ce strategia se termină (`src/index.mjs`), când există `turn.question` rezolvat — pentru
fiecare strategie. `src/features/extract.mjs` expune `f.intent=<kind>` și `f.intent_pref_<key>=<value>`.

## Ce consumă intențiile astăzi

- **Preferințele de sesiune** (consumatorul principal): `applyStatePrefIntents` contopește fiecare
  payload `state_pref` în `session.prefs`; `effectivePrefs(catalog.prefs, session)` îl suprapune peste
  depozitul global `agent.pref` și e transmis ca `ctx.prefs` la fiecare op, deci turnurile îl respectă.
- **Tabela de decizie**: `f.intent=add_knowledge` rutează o adăugare de cunoaștere către extragerea
  de afirmații (claim) chiar și când nu este legat niciun indiciu `self`.

## Lacune cunoscute

- **Fără confirmare rostită**: o preferință enunțată intră în vigoare, dar răspunsul la acel turn este
  realizat înainte ca firele de intenție să fie finale, deci utilizatorului nu i se spune „am înțeles —
  răspunsuri scurte de acum înainte”. Asta cere un model de discurs condiționat de `state_pref`.
- **Preferințele sunt impuse doar de `chat.reply`**: `decision-table` scurtează răspunsurile cum s-a
  cerut (3 -> 2 propoziții), în timp ce `guided-synthesis` își construiește firul `reply1` și nu citește `ctx.prefs`.
- `state_rule` și `correct` sunt detectate, dar nu au încă o rută în aval; învățarea de reguli și
  repararea de sens își citesc încă propriile indicii.
- Stilurile `instruct` nu sunt impuse pe răspunsul realizat — doar indiciul `final_answer` este.
- Detecția cere dovezi explicite: o regulă formulată fără marcaj („ora de culcare este la zece”)
  rămâne smalltalk, iar `turn.question` dă fiecărui turn un fir ale cărui tipuri sociale
  (`open_remark`, `greet`, `thanks`) trebuie excluse manual de modelele de intenție.
