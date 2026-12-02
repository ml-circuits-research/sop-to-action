# `demo-chat` — CLI Interactiv cu `symbolic-spell` + `sop-to-action`

CLI-ul pornește cu `wire`. Etapele declarate în SOP transformă textul și sintaxa în cereri, planuri, invocări cu intrări legate explicit și un răspuns `chat.reply`. Cele șase strategii anterioare rămân referințe pentru comparații.

```text
text brut → admitere lexicală → soplang-nlu → cerere → plan → invocare → rezultat → chat.reply
```

Versiunea inițială poate corecta, rezuma, reformula, extrage date sau numere și structura text. Acceptă o singură operație sau două operații legate printr-o ordine explicită. Textul poate fi oferit după două puncte ori preluat din ultimul rezultat reutilizabil printr-o referire explicită. Întrebările factuale sunt limitate la descrierile din setul SOP de repere geografice. Cererile fără reguli aplicabile primesc un răspuns de abținere.

## Pornire rapidă

Din `/home/salboaie/work/sopworlds/sop-to-action`:

```bash
npm run chat
```

Exemple cu flag-uri:

```bash
node demo-chat/cli.mjs --storage memory --once "Summarize this, then outline it: Rain fell. The roof leaked. A worker fixed the drain."
node demo-chat/cli.mjs --storage memory --once "What is the Danube?"
node demo-chat/cli.mjs --strategy legacy --storage sqlite
node demo-chat/cli.mjs --strategy episodic-qud --trace --once "Elena moved from Cluj to Vienna in 2022 to study quantum optics. Where did Elena live before Vienna?"
node demo-chat/cli.mjs --spell world-symspell --seed 42
```

Opțiuni CLI:
- `--strategy <nume>` (`--st`) — `wire` (implicit). Referințe selectate explicit: `legacy` (`ensemble`), `guided-synthesis`, `episodic-qud`, `beam-kernel`, `horn-regression`, `decision-table` (sau aliasuri `guided`, `episodic`, `qud`, `beam`, `horn`, `dt`, `ens`, `1`..`6`)
- `--storage <mode>` selects the legacy catalog store. SQLite is the CLI default and maintains an incremental index at `.cache/sop-store.sqlite`. The default `wire` engine reads the eight local files pinned in [its factual projection](../knowledge/rules/wire/factual/projection.sop). An explicit legacy comparison or catalog access can open the SQLite index. Spelling on the default Wire path starts off. Explicit `/spell hybrid` enables the external spell vocabulary.
- `--spell <strategie>` — `off` în `wire` și `hybrid` în modurile de referință, dacă nu se specifică altfel. Alte opțiuni: `world-symspell`, `trained-model`, `naive`, `prolog`, `z3`, `off`
- `--nlu <strategie>` — `spacy` (implicit, `en_core_web_trf`), `rvss`, `brainvss` sau `hmm-rules`
- `--seed <număr>` — seed PRNG pentru varierea răspunsurilor
- `--trace` / `-t` — afișează firele `syntax.*`, pașii, replanificările și faptele ancorate
- `--once "<text>"` — rulează o singură replică și iese curat

## Comenzi rapide în sesiune (schimbare live fără pierderea memoriei)

- `/st` sau `/strategy` — listează `wire` și cele șase strategii de referință cu `*` pe cea activă
- `/st <nume|1..6>` — comută instant strategia (ex.: `/st beam`, `/st 5`, `/st episodic`) păstrând memoria conversației
- `/wire` și `/legacy` aleg strategia implicită sau referința `ensemble`.
- `/dt`, `/beam`, `/horn`, `/guided`, `/episodic`, `/qud`, `/ens` (sau `/1`..`/6`) — scurtături directe de 1 cuvânt
- `/compare [text]` (sau `/cmp [text]`) — compară cele șase strategii de referință pe `text` (sau pe ultima ta replică dacă nu scrii argument)
- `/facts` / `/forget` — afișează sau curăță regulile/faptele predate episodic în sesiune și corecțiile QUD
- `/thinking` — pornește/oprește linia discretă gri (`💭`) care arată ce a înțeles sistemul înainte de răspuns
- `/storage [memory|sqlite]` — afișează statisticile store-ului sau comută stocarea păstrând memoria sesiunii
- `/nlu [spacy|rvss|brainvss|hmm-rules]` — afișează sau schimbă parserul `soplang-nlu`
- `/spell [strategie]` — afișează sau schimbă strategia de spellcheck
- `/debug` — afișează circuitele SOP Lang capturate în ultima tură. `/debug short` arată ordinea etapelor, invocările executate și regulile aplicate, de la sintaxă și legare până la plan, apelurile toolurilor și răspunsul selectat. `/debug list` enumeră etapele tuturor strategiilor, `/debug <număr>` arată circuitul integral al unei etape, iar `/debug all` include toate ramurile. `/debug beam-kernel`, de exemplu, afișează doar ramura corespunzătoare. În modul `wire`, `/debug` rezumă doar sursele de date imutabile mari. `/debug full` păstrează toate firele și valorile sursă în forma SOP înregistrată.
- `/trace`, `/circuit`, `/memory`, `/table`, `/seed <n>`, `/reset`, `/help`, `/quit`
