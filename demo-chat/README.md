# `demo-chat` — CLI Interactiv cu `symbolic-spell` + `sop-to-action`

Acest folder oferă un CLI interactiv pentru conversații cu **Olivaw** și testarea celor cinci motoare individuale sau a strategiei implicite **ensemble** și a celor **2 strategii de stocare pur `.sop`** (`sqlite` / `memory`), cu `symbolic-spell` integrat ca **Etapa 1** înainte de `soplang-nlu` și o linie discretă gri (`💭`) care arată ce a înțeles sistemul înainte de răspuns:

```text
raw text ──► symbolic-spell (hybrid) ──► cleanText ──► soplang-nlu (spacy) ──► sop-to-action (ensemble) ──► Olivaw
```

## Pornire rapidă

Din `/home/salboaie/work/sopworlds/sop-to-action`:

```bash
npm run chat
```

Exemple cu flag-uri:

```bash
node demo-chat/cli.mjs --strategy guided-synthesis --storage sqlite
node demo-chat/cli.mjs --strategy episodic-qud --trace --once "Elena moved from Cluj to Vienna in 2022 to study quantum optics. Where did Elena live before Vienna?"
node demo-chat/cli.mjs --spell world-symspell --seed 42
```

Opțiuni CLI:
- `--strategy <nume>` (`--st`) — `ensemble` (implicit), `guided-synthesis`, `episodic-qud`, `beam-kernel`, `horn-regression`, `decision-table` (sau aliasuri `guided`, `episodic`, `qud`, `beam`, `horn`, `dt`, `ens`, `1`..`6`)
- `--storage <mod>` — `sqlite` (implicit în CLI, cache local `.cache/sop-store.sqlite`, auto-sincronizat SHA-256 cu `.sop`-urile) sau `memory` (RAM pur, zero scrieri disc)
- `--spell <strategie>` — `hybrid` (implicit), `world-symspell`, `trained-model`, `naive`, `prolog`, `z3`, `off`
- `--nlu <strategie>` — `spacy` (implicit, `en_core_web_trf`), `rvss`, `brainvss` sau `hmm-rules`
- `--seed <număr>` — seed PRNG pentru varierea răspunsurilor
- `--trace` / `-t` — afișează firele `syntax.*`, pașii, replanificările și faptele ancorate
- `--once "<text>"` — rulează o singură replică și iese curat

## Comenzi rapide în sesiune (schimbare live fără pierderea memoriei)

- `/st` sau `/strategy` — listează toate cele 6 strategii cu `*` pe cea activă
- `/st <nume|1..6>` — comută instant strategia (ex.: `/st beam`, `/st 5`, `/st episodic`) păstrând memoria conversației
- `/dt`, `/beam`, `/horn`, `/guided`, `/episodic`, `/qud`, `/ens` (sau `/1`..`/6`) — scurtături directe de 1 cuvânt
- `/compare [text]` (sau `/cmp [text]`) — rulează toate cele 6 strategii side-by-side pe `text` (sau pe ultima ta replică dacă nu scrii argument)
- `/facts` / `/forget` — afișează sau curăță regulile/faptele predate episodic în sesiune și corecțiile QUD
- `/thinking` — pornește/oprește linia discretă gri (`💭`) care arată ce a înțeles sistemul înainte de răspuns
- `/storage [memory|sqlite]` — afișează statisticile store-ului sau comută stocarea păstrând memoria sesiunii
- `/nlu [spacy|rvss|brainvss|hmm-rules]` — afișează sau schimbă parserul `soplang-nlu`
- `/spell [strategie]` — afișează sau schimbă strategia de spellcheck
- `/debug` — afișează circuitele SOP Lang capturate în ultima tură, de la sintaxă și legare până la plan, apelurile toolurilor și răspunsul selectat. `/debug list` enumeră etapele tuturor strategiilor, `/debug <număr>` arată circuitul integral al unei etape, iar `/debug all` include toate ramurile. `/debug beam-kernel`, de exemplu, afișează doar ramura corespunzătoare.
- `/trace`, `/circuit`, `/memory`, `/table`, `/seed <n>`, `/reset`, `/help`, `/quit`
