# Tooluri de text pentru cereri (proofread, summarize, rewrite, outline, extract)

Un tur de tip *request* predă sistemului un **payload** de transformat („Proofread this: …",
„Summarize this in 2 sentences: …"). Răspunsul e un **artifact**, nu proză conversațională:
tura se termină cu textul transformat și nimic în jurul lui. Tot ce e aici e extractiv sau
pe reguli — niciun model nu generează vreun cuvânt.

## Pipeline

`text` → cues de intenție (date) → regula de routing `g_plan` → `plan.step(cap=text.*)` →
op-ul publică findings → `planDiscourseMoves` emite o singură mutare `emit_artifact` →
`chat.reply` o realizează verbatim.

- **Cues** — `worlds/lexical-cues.sop` (`@s2a.w.request_proofread` …) leagă fire `lex.cue`;
  `knowledge/rules/intent/patterns.sop` (`@ip.request.*`) le mapează pe tipuri `turn.intent`
  `proofread | summarize | rewrite | outline | extract` (arg.register/arg.format/arg.extract).
- **Routing** — `knowledge/rules/decision-table/tables.sop` `@r.plan.*` (prioritate 97,
  `op=plan.emit_step`). Regulile `utility`/`transform.summarize` cedează pentru aceste intenții,
  ca o cerere cu payload să nu fie confundată cu o întrebare de cunoaștere sau un rezumat al
  conversației.
- **Op-uri** — `src/rewriters/text-tools.mjs`, declarate în `worlds/ops.sop`, înregistrate în
  `src/rewriters/index.mjs`: `text.proofread` (+ etapele `spell_check`/`grammar_check`/
  `lm_rank_edits`), `text.summarize`, `text.rewrite`, `text.outline`, `text.extract`
  (+ alias-ul `extract_items`).

## Date (knowledge/rules/plan/text-corrections.sop, schemă închisă, validată la încărcare)

- 24 de reguli `text.correction`, fiecare cu id `rule=`: `double_space`, `space_before_punct`,
  `lowercase_i`, `doubled_word`, `sentence_capital`, `sentence_period`, `article_aan` plus
  perechi de ortografie (`teh`, `recieve`, `seperate`, `definately`, `occured`, `thier`, `alot`,
  `wich`, `dont`, `doesnt`, `cant`, `wont`) și perechi de gramatică (`your_welcome`, `should_of`,
  `could_of`, `would_of`, `their_is`). Există doar detectorii listați; un finding înregistrează
  id-urile regulilor care s-au declanșat.
- 22 de perechi `text.rewrite_pattern`, `formal_*` / `casual_*` (`don't`↔`do not`,
  `it's`↔`it is`, `gonna`↔`going to`, …). Un rewrite aplică doar direcția cerută.
- 5 detectori `text.extract_type`: `items` (propoziție), `numbers` (cifre), `years`, `names`
  (cu majusculă), `dates` (listă de nume de luni).
- Valorile `text.request_cue` permit `text.extract_payload` să desprindă antetul cererii
  („Proofread this:") dintr-un payload fără două puncte.

## Realizare (cele patru puncte generalizate)

1. `resolveReplyStyle(prefs, circuit)` citește întâi `constraint.resolved`: `output_discipline`
   (`final_token | verbatim_artifact | normal`), `max_sentences`, `preserve_layout`.
2. `planDiscourseMoves` returnează o singură mutare `emit_artifact` când tura e un răspuns
   artifact verbatim — fără salut, fără serendipity, fără bridge, fără follow-up, fără
   wrapper-ul `"{answer} — {clause}"`.
3. `realizer.realize` respectă `preserveLayout`: liniile artifact sunt emise ca atare (newlines
   și bullet-uri supraviețuiesc, fără re-majusculizare, fără punct adăugat).
4. `commitTurnToSession` ține findings-urile artifact în afara tripletelor KB `session.said`,
   dar stochează textul ca `session.lastArtifact`, astfel „now make it formal" îl reutilizează
   drept payload.

## Degradări

- Fără indexul VSA opțional, `text.summarize` ordonează propozițiile printr-o euristică
  deterministă (lungime/poziție/overlap de cues) în loc de salience de context; forma și
  grounding-ul răspunsului rămân neschimbate.
- `knowledge/rules/plan/refinement.sop` are politici de constrainți pentru proofread/summarize/
  outline/extract, dar nu încă pentru rewrite; `verbatimArtifactReply` acoperă golul (o intenție
  de request al cărei tool a publicat un artifact primar se realizează verbatim).

## Teste

`test/request-tools.test.mjs` — circuite construite de mână (`syntaxSopOverride`), fără boot
NLU: regulile de proofread și referințele lor, răspuns doar-artifact, summarize extractiv
(ordin, buget, layout), formalizare/casualizare, numerotare outline, follow-up din
`lastArtifact`, grounding (fiecare token din output vine din payload), determinism și
commit-ul de sesiune.
