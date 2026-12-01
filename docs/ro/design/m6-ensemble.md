# M6 — strategia `ensemble`: cinci candidați, o singură alegere condusă de date

Cele cinci motoare răspund la același tur în 17–84 ms fiecare și sunt de acord pe partea de
intrare (puntea de spellcheck, `soplang-nlu`, circuitul, `lex.bind`, `interpret.*`), dar nu sunt de
acord pe plan, pe faptele publicate și pe textul care ajunge în `chat.reply`. Dezacordul acesta era
înainte o chestiune de gust: un host alegea un motor cu `--strategy` și trăia cu slăbiciunile lui.

`ensemble` transformă dezacordul într-o măsurătoare. Formalizează turul **o singură dată**, rulează
fiecare membru înscris pe aceeași formalizare, scorează fiecare candidat cu **metricele fără LLM
care deja judecă sistemul** (`eval/metrics/index.mjs`) și returnează `chat.reply`-ul câștigătorului
verbatim. Apartenența, ordinea de prioritate, ponderile metricilor, regula răspunsului strict,
regula de brevitate, departajarea — toate sunt date în `knowledge/rules/ensemble/`. Strategia nu
compune niciun text și nu ține o listă de membri.

Este și strategia implicită a CLI-ului demonstrativ: `npm run chat` pornește în modul ensemble,
iar `--strategy guided-synthesis` (sau `/4`, `/guided`) selectează în continuare un singur motor.

## Un tur

```
textul turului
  → NLU + cues de intenție, O SINGURĂ DATĂ        src/index.mjs  (session.turn)
  → formalizare partajată: un singur Circuit      soplang-nlu → Circuit.fromSop
  → pentru fiecare ensemble.member, în ordinea priorității:  src/strategies/ensemble.mjs
        fork al formalizării, loc propriu în sesiune,
        rulează .run(circuit, ctx) al motorului   src/strategies/*.mjs
        candidat = {strategy, priority, circuit, session, text: replyText(circuit)}
  → scorează fiecare candidat                     eval/metrics/index.mjs  createMetricScorer
        fluență (LM trigram KN), coerență (VSA), weird, repeat (aceleași ponderi ca în eval)
  → clasează după firele ensemble.policy active   knowledge/rules/ensemble/policy.sop
        conformitate strictă → conformitate de brevitate → naturalness compozit → prioritatea membrilor → tie cu seed
  → circuitul câștigătorului este turul           winner.circuit.recordTrace({phase:'ensemble', pick, reason})
  → locul din sesiune al câștigătorului înlocuiește sesiunea vie (învățăturile învinșilor se aruncă)
```

`src/index.mjs` rulează în continuare pipeline-ul comun după ce strategia returnează
(`interpret.intent`, `applyStatePrefIntents`, citirea `reply1`, `commitTurnToSession`), deci un tur
ensemble este un tur normal, cu un `chat.reply` normal la final.

## Datele

`knowledge/rules/ensemble/members.sop` — un fir `ensemble.member` per motor:

| cheie | semnificație |
| --- | --- |
| `strategy` | motorul membru (identitatea firului). Enum-ul schemei listează cele cinci motoare și **nu** `ensemble`, deci un fir care ar înscrie ensemble-ul în el însuși este respins la încărcare — garda de recursie este o violare de schemă, nu o verificare la rulare. |
| `priority` | departajarea declarativă: câștigă valoarea mai mare când criteriile politicii nu pot separa doi candidați. |
| `enabled` | `false` ține un membru documentat, dar în afara rulării. |
| `note` | pentru supervizor; nu este citită niciodată de selector. |

`knowledge/rules/ensemble/policy.sop` — un fir `ensemble.policy` per regulă de selecție. `kind` este
familia de politică (vocabular închis), iar fiecare număr și fiecare cod de motiv stă în sloturile
`param.*` ale firului respectiv:

| kind | activă când | ce decide |
| --- | --- | --- |
| `strict` | turul a legat cue-ul `final_answer` ("răspunde cu un singur cuvânt", "doar numărul") | conformitate = cel mult `param.max_sentences` propoziții și cel mult `param.max_first_words` cuvinte în prima propoziție; candidații conformi primesc `param.reward`, ceilalți `param.penalty` |
| `short` | turul a legat cue-ul `pref_brevity` ("răspunde scurt") | conformitate = în limitele `param.max_sentences` / `param.max_words`; fiecare candidat este scalat cu `param.word_weight` x numărul de cuvinte, deci între candidații conformi câștigă cel mai scurt |
| `scoring` | mereu | compozitul: `param.weight.fluency` · fluență + `param.weight.coherence` · coerență − `param.penalty.weird` / `param.penalty.repeat`, minus `param.penalty.sentence` pentru fiecare propoziție peste `param.free_sentences` (umplutura are un preț) |
| `priority` | mereu | ordinea de prioritate din `ensemble.member` |
| `tie_break` | mereu | o extragere cu seed, ca și o egalitate exactă să fie reproductibilă per seed |

Slotul `reason` al firului decisiv este codul scurt pe care îl raportează linia 💭 și meta turului.

Conformitatea depășește intenționat naturalness-ul. Într-un tur de tip "răspunde cu un singur
cuvânt", un răspuns umplut poate bate ușor răspunsul gol la fluență și coerență; dacă scorul
compozit ar fi pe primul loc, constrângerea ar deveni o sugestie, nu o constrângere. Clasarea
`strict` prima face ca un candidat conform să câștige chiar și când metricele îi sunt mult mai
slabe — exact ce a cerut utilizatorul.

## Determinism

Același input + același seed → aceeași alegere. Selectorul nu citește un ceas și nu apelează nicio
sursă aleatoare: singura aleatorie este o cheie `tie` per candidat, extrasă din rng-ul cu seed al
turului (`createRng(ctx.rng.int(...))`), iar fiecare membru primește propriul seed derivat, ca un
membru să nu-i perturbe pe ceilalți. `test/ensemble-strategy.test.mjs` rulează aceleași trei tururi
de două ori și verifică `{reply, pick, reason}` identice.

## NLU rulează o singură dată

Membrii nu re-parsează. Primesc circuitul construit de host din singura parsare NLU, iar fiecare
primește un **fork** al lui (un membru își poate rescrie circuitul în loc — tabelul de decizie o
face). Testul înfășoară cititorul NLU într-un contor și verifică exact o formalizare per tur, oricare
ar fi punctul de intrare ales de host (`parse` pentru o propoziție, `parseDiscourse` pentru un tur cu
mai multe propoziții).

## Preferințe

Candidații poartă deja preferințele aplicate de drumul `chat.reply` (ton, rotație, buget de
propoziții, răspunsul întâi, continuări). Selectorul adaugă stratul de tur: un "răspunde scurt"
explicit de la utilizator activează politica `short` prin cue-ul ei, deci alegerea trece la cel mai
scurt candidat conform. Este un fir de date, nu o ramură în JavaScript.

## Cost

Măsurat pe 2026-12-01, seed 101, stocare în memorie, spaCy, proces cald:

| tur | total | membri | scorare |
| --- | --- | --- | --- |
| salut (primul tur, include încălzirea spaCy) | 380 ms | 118,6 ms | 44,6 ms |
| mulțumire | 142 ms | 6,6 ms | 1,7 ms |
| "How many moons does Mars have? Answer with just the number." | 215 ms | 45,7 ms | 2,2 ms |
| "Can penguins fly? Answer with a single word: yes or no." | 393 ms | 64,5 ms | 6,0 ms |
| cerere de corectură | 171 ms | 37,8 ms | 1,6 ms |
| "Who was Marie Curie?" | 129 ms | 7,9 ms | 3,3 ms |

Cinci membri secvențiali plus scorarea rămân bine sub bugetul de 500 ms per tur. Piesa scumpă nu
este ensemble-ul: este membrul care rulează cea mai largă sinteză (`guided-synthesis` acoperă
majoritatea timpului membrilor), iar rularea celor cinci secvențial costă aproximativ o sinteză
ghidată plus câteva milisecunde din motoarele înguste.

## Diagnostic

Linia 💭 a CLI-ului demonstrativ raportează propria formă a ensemble-ului:

```
💭 ... · members 5 · pick beam-kernel (priority) · 212ms
```

iar `/thinking` afișează fiecare candidat cu timpul, scorul compozit și eroarea lui (dacă există),
cu un `*` pe câștigător. Meta turului poartă aceeași înregistrare:

```js
{ strategy: 'ensemble', pick: 'beam-kernel', reason: 'priority',
  ensemble: { members: [{ strategy, priority, ms, text, metrics, quality, error }],
              membersMs, scoreMs, ms, activePolicies, pick: { strategy, reason, quality, sentences } } }
```

## Teste

`test/ensemble-strategy.test.mjs`:

- apartenența și ordinea de prioritate vin din `members.sop` (un alt fișier de date dă altă
  apartenență), plus aliasurile `ens` / `6` și `ensemble` primul în `AVAILABLE_STRATEGIES`;
- schema respinge `strategy=ensemble` pe un fir `ensemble.member` (`kind: domain`) — garda de recursie;
- politica strictă se activează doar pe cue-ul ei și face candidatul conform să câștige, chiar când
  metricele candidatului umplut sunt mult mai bune; egalitatea cu seed este reproductibilă;
- un tur real scorează membrii, returnează un câștigător **verbatim** (răspunsul este textul unui
  candidat, iar candidatul este cel numit în meta) și circuitul câștigător validează;
- NLU parsează o singură dată per tur;
- aceleași tururi aleg aceiași candidați în două rulări.

## Margini cunoscute

- Fiecare membru răspunde prin `chat.reply`-ul comun, deci în multe tururi cei cinci candidați sunt
  aproape identici. Ensemble-ul decide atunci pe diferențe mici (umplutură, o propoziție de
  continuare), iar `reason` arată `quality` sau `priority`, nu o constrângere. Acesta este semnalul
  onest: motoarele nu au fost în dezacord pe conținut, doar pe formă.
- Niciun membru nu emite un token gol pentru "răspunde cu un singur cuvânt", deci conformitatea
  `strict` este măsurată și raportată, dar rar decisivă — câștigă cel mai crisp candidat neconform.
  Reparația aparține drumului de răspuns (un stil de instrucțiune), nu selectorului.
- Scorarea încarcă LM-ul de fluență și indexul VSA o singură dată per proces
  (`createMetricScorer` este partajat). Un proces care nu rulează niciun tur ensemble nu plătește
  nimic; primul tur ensemble plătește încărcarea.
