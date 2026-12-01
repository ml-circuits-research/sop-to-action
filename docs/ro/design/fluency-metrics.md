# Metrica de fluență (LM trigram KN offline + scorer în JS pur)

Fluență în stil perplexitate, fără LLM, pentru propozițiile răspunsului. Doar **măsoară**; nu generează niciodată text.
Fără dependență npm (`node:sqlite`), fără LM neural, fără rețea.

## Componente

| Componentă | Fișier | Rol |
| --- | --- | --- |
| Trainer | `tools/build-ngram-lm.py` | Python din stdlib; antrenează un trigram Modified Kneser-Ney interpolat + un LM de dialog pentru răspunsuri scurte + bucketuri de lungime a răspunsului într-un singur fișier sqlite |
| Scorer | `eval/metrics/fluency.mjs` | citește sqlite-ul, `createFluencyScorer({ lmPath }).scoreReply(text, policy)` -> `{ flu, ppl, lenZ, flags }` |
| Politică | `knowledge/rules/eval/metrics-fluency.sop` | fiecare prag (fire `eval.fluency_policy` + `eval.penalty`), strict după SchemaValidator |
| Schemă | `schemas/w.s2a.eval-metrics.schema.sop` | partajată cu workerul de coerență; `eval.fluency_policy` este închisă |
| Fixture | `test/fixtures/fluency-lm-tiny.sqlite` | LM mic determinist construit de `test/fixtures/build-fluency-tiny.sh` |

## Model și formulă (text identic în ambele fișiere sursă)

Tokeni: ASCII minuscul, se păstrează `[a-z0-9]` și literele non-ASCII, se separă pe orice altceva
(punctuație Unicode 0x2000-0x206f, nbsp, ghilemele separă); tokenii doar cu cifre -> `<num>`;
tipurile din afara vocabularului plafonat sau sub `rare_fold_count` -> `<unk>`. Propozițiile sunt
completate cu două `<s>` la stânga; scorarea prezice fiecare cuvânt plus `</s>`.

Cu numărătorile de continuare `cc1`/`cc2`, numărătorile brute `c1`/`c2`, `C2(w1)=Σ cc2`, `CT(w1,w2)=Σ c3`,
disconturile modified-KN `D_k` și numărătorile de numărători `N_k`:

```
p1(w)       = cc1(w) / Σ_v cc1(v)
p2(w2|w1)   = (max(cc2(w1,w2) - D(cc2), 0) + G2(w1) * p1(w2)) / C2(w1)      G2 = D1*N1+D2*N2+D3*N3
p3(w3|w1w2) = (max(c3 - D(c3), 0) + G3(w1,w2) * p2(w3|w2)) / CT(w1,w2)      G3 = D1*N1+D2*N2+D3*N3
p(w)        = w3*p3 + w2*p2 + w1*p1        (fixed 0.1/0.3/0.6 order mixing)
```

`G` este o **masă de numărători** (nedivizată la totalul contextului). `C2(w1)==0` / `CT==0` -> se
retrogradează un ordin. Pentru `w1 == <s>` nimic nu precedă, deci `cc2` degenerează în numărătoarea
brută de bigrame. În contextul de început de propoziție masa de escape rămâne astfel semnificativă.

Scor: `ppl = exp(-Σ log p / Σ n_predicted)` (ponderat cu lungimea pe propozițiile răspunsului);
`flu = 10 - clamp(ppl_scale * ln(ppl / ppl_ok), 0, 10)`; răspunsurile cu `<= short_cutoff` tokeni
folosesc LM-ul scurt de dialog și sunt ridicate la `short_floor` (un „Nu.” onest nu este pedepsit);
`lenZ = (tokens - bucket mean) / bucket sd`; penalizările de igienă se scad din firele `eval.penalty`
ale politicii. Flaguri, în ordine: `HIGH-PPL`, `OVER-LEN`, `SHORT-OK`, `REPEAT`, `HYGIENE`.

## De ce ancorele sunt rapoarte

Trainerul stochează `lm_meta.train_ppl` (propriul eșantion de corpus) lângă disconturi, deci politica
exprimă `ppl_ok_ratio` / `ppl_high_ratio` / `short_ppl_max_ratio` ca multipli ai acestei ancore.
Reantrenarea LM-ului rescalează automat pragurile; un index de 73k propoziții și un fixture de test
de 1600 de rânduri se calibrează cu același fișier de politică. Un `ppl_ok` absolut câștigă în
continuare dacă o politică îl furnizează. `rare_fold_count` pliază tipurile rare în `<unk>`, astfel
încât un singur nume propriu nu poate decide scorul unei propoziții.

## Limite cunoscute

- Un LM 3-gram peste câteva milioane de tokeni clasează propozițiile cu vocabular rar ca surprinzătoare;
  de aceea există plierea tipurilor rare și rapoartele. Discriminarea între fluent-dar-ciudat și salată
  de cuvinte este reală, dar slabă (≈8.0 vs ≈5.0 pe seturile de calibrare).
- Fluența nu spune nimic despre adevăr sau subiect: răspunsul cu concepția greșită despre vârcolac
  are scor mare intenționat — asta este treaba metricii de coerență.
- Scorerul are nevoie de `build/fluency-lm.sqlite`; fără el (sau fără politică) returnează null.
- În JS stau doar garduri structurale (fără numere de calibrare): un `window` sub 2 este ridicat la 2,
  penalizarea pentru clauze repetate este plafonată la 3 apariții suplimentare, iar un sd de bucket are
  prag minim 0.5 (trainerul aplică același prag când scrie `lm_len_stats`).
