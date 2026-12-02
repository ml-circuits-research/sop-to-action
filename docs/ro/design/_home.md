# sop-to-action — Acasă

Motorul implicit `wire` execută fire în ordine topologică. Regulile SOP leagă sintaxa de planuri și planurile de tooluri, iar rezultatele ajung în răspunsuri CNL. Ansamblul anterior poate fi selectat explicit pentru comparație. Documentele de referință în engleză descriu contractul și acoperirea măsurată. [Decizia de arhitectură](../../design/circuit-execution.md) · [Prima iterație](../../design/circuit-execution-iteration-1.md) · [Implementare și limite măsurate](../../design/circuit-execution-generality.md)

## Ce e aici

| Zonă | Descriere |
| --- | --- |
| **Wiki** | Toate conceptele: scheme, tipuri de fire cu toate cheile, strategii, reguli, op-uri/tooluri — pagini generate din cod și date (`docs/wiki/`) |
| **Arhitectură & design** | Toolul comun de chat (`chat.reply`), stratul de intenții, rafinarea planului (HTN) și constrainții stratificate |
| **Metrici fără LLM** | Fluență (LM trigram), coerență VSA, consulturi pe naturalitate |
| **Calitate** | Analiza defecțiunilor pe transcript real (12 clase), generalizarea naturalității |
| **Eval** | Cazuri file-based, auto-checks stricte, judge LLM opțional |

## Regulile proiectului, pe scurt

1. **Fire SOP Lang + scheme închise** — orice tip de fir are o schemă în `schemas/`; nimic nu intră în circuit fără schemă.
2. **Preferințele = substitutul de RL** — `knowledge/preferences/` global + strat de sesiune + strat de cerere, cu precedență `request > session > global > defaults`.
3. **Regulile pe strategie** stau în `knowledge/rules/<strategie>/` — comune în `knowledge/rules/discourse|retrieval|intent|eval/`.
4. **Cunoașterea la scară** în `knowledge/<domeniu>/` (fire `.sop`, fișiere sub 1000 de linii), export către `sop-knowledge-worlds` cu headere oneste (sursă/licență).
5. **Codul = doar glue** — translatează fire generice în tehnologii particulare; strategiile nu au scheme separate de tooluri, ci folosesc op-ul comun `chat.reply`.

## Unde rulezi lucrurile

- Teste: `npm test` · Eval smoke: `node eval/run-eval.mjs --cases smoke --strategies decision-table`
- Inventar fire: `node tools/wire-inventory.mjs` · Wiki: `node tools/build-wiki.mjs`
- Documentație live: GitHub Pages → `docs/` pe main.
