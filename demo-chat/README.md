# `demo-chat` — CLI Interactiv cu `symbolic-spell` + `sop-to-action`

Acest folder oferă un CLI interactiv pentru testarea manuală a prototipului `sop-to-action`, având integrat `symbolic-spell` ca **Etapa 1** înainte de `soplang-nlu` și motorul de decizie simbolică:

```text
raw text ──► symbolic-spell (hybrid) ──► cleanText ──► soplang-nlu (spacy) ──► sop-to-action (decision-table)
```

Motorul de sinteză primește **exclusiv** `cleanText` rezultat din `symbolic-spell`, iar dacă s-au făcut corecții, CLI-ul afișează explicit înaintea răspunsului ce s-a modificat (`Raw`, `Clean`, corecțiile per cuvânt, încrederea și latența).

## Pornire rapidă

Din `/home/salboaie/work/sopworlds/sop-to-action`:

```bash
npm run chat
```

Sau o singură replică fără sesiune interactivă (`--once`) ori cu trace complet (`--trace`):

```bash
node demo-chat/cli.mjs --trace --once "cna pengiuns fly or wyh do tehy have wnigs?"
node demo-chat/cli.mjs --spell world-symspell --seed 42
```

Opțiuni CLI:
- `--spell <strategie>` — `hybrid` (implicit), `world-symspell`, `trained-model`, `naive`, `prolog`, `z3`, `off`
- `--nlu <strategie>` — `spacy` (implicit, `en_core_web_trf`) sau `hmm-rules`
- `--seed <număr>` — seed PRNG pentru varierea pattern-urilor de discurs și a serendipității
- `--trace` / `-t` — afișează firele `syntax.*`, pașii din `plan.step`, replanificările și faptele ancorate
- `--once "<text>"` — rulează o singură replică și iese curat

## Comenzi în sesiune

- `/help` — listează comenzile
- `/trace` — pornește/oprește afișarea detaliată sub capotă
- `/circuit` — tipărește întreg circuitul Blackboard în SOP Lang v1.1 și rezultatul validării pe schema închisă
- `/memory` — afișează memoria conversațională (`userName`, `likes`, `focus`, `said`)
- `/table` — afișează tabelul de decizie compilat din `worlds/decision-tables.sop`
- `/spell [strategie]` — afișează sau comută strategia de spellcheck în timp real (ex. `/spell off`, `/spell hybrid`)
- `/seed <n>` / `/reset` — schimbă seed-ul sau resetează sesiunea
- `/quit` sau `/exit` — ieșire

## Exemple distractive de încercat (cu typo-uri intenționate)

1. `hi my naem is Ana and i lvoe pengiuns and astrnomy`
2. `cna pengiuns fly or wyh do tehy have wnigs?`
3. `hwo deos jupter comapre to erath?`
4. `waht do zorgblats eat on mars?`
5. `wich countries boder rmania and wich are landlokced?`
6. `sumarize waht we talked abotu`
