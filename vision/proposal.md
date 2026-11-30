# `sop-to-action` — Analiză Workspace, Arhitectură Action Synthesizer și Plan Experiment `casual-chat`

> Document de viziune și design (Pasul 0, actualizat la 2026-11-30). Toate convențiile SOP Lang respectă strict specificația normativă din `soplang-words-lib/docs/language.md` (SOP Lang v1.1) și schema `syntax` v3 din `soplang-nlu/schemas/syntax/schema.sop`.

## Cuprins

1. [Analiza Ecosistemului din Workspace și Scope-ul Strict al `sop-to-action`](#1-analiza-ecosistemului-din-workspace-%C8%99i-scope-ul-strict-al-sop-to-action)
2. [Contractul Exact SOP Lang v1.1 și al Firelor `syntax` v3 din `soplang-nlu`](#2-contractul-exact-sop-lang-v11-%C8%99i-al-firelor-syntax-v3-din-soplang-nlu)
3. [Arhitectura `sop-to-action` (Action Synthesizer) și Experimentul `casual-chat`](#3-arhitectura-sop-to-action-action-synthesizer-%C8%99i-experimentul-casual-chat)
4. [Strategii Interschimbabile prin Transpilare](#4-strategii-interschimbabile-prin-transpilare)
5. [Micro-Datasetul Open-Source `casual-chat` și Metrica de Benchmark](#5-micro-datasetul-open-source-casual-chat-%C8%99i-metrica-de-benchmark)
6. [Puncte de Confirmare înainte de Implementare](#6-puncte-de-confirmare-%C3%AEnainte-de-implementare)

---

## 1. Analiza Ecosistemului din Workspace și Scope-ul Strict al `sop-to-action`

### 1.1 Dependințe directe ale `sop-to-action` vs. repouri din afara scope-ului

`sop-to-action` este proiectat să fie **complet autonom în propriul repo** (regulile, tool-urile, adaptoarele și micro-datasetul `casual-chat` trăiesc aici), consumând din workspace **exclusiv cele 3 repouri runtime**:

| Repo din workspace | Rol pentru `sop-to-action` | Status & referințe cheie |
| --- | --- | --- |
| **`soplang-words-lib`** (`sopworld` v0.250.0) | **Motorul și specificația normativă SOP Lang v1.1**. Librărie Node.js ES modules cu zero dependențe runtime. Oferă parserul, matricea de consistență (`core.type`, `core.slot`, `core.rule`, `core.deny`, `core.calc`, `core.check`, `core.action`), deducție/abducție/inducție, modulele standard (`std.acts`, `std.fill`, `std.focus`, `std.know`, `std.decide`, `std.dialogue`, `std.request`, `std.compile`, `std.capability`), realizare de text (`say.mjs`, `realise.mjs`) și adaptoare de solvere (`node/solvers.mjs`, `docs/z3-translate.mjs`). | **Folosit direct** (`SPEC.md`, `docs/language.md`, `docs/reference.md`, `docs/modules.md`). |
| **`soplang-nlu`** (commit `18c470e`, 2026-11-30) | **Stagiul de înțelegere sintactică**: transformă un mesaj în engleză (izolat, fără context conversațional și fără lumi de cunoaștere) într-un circuit sintactic validat în schema `syntax` v3. Strategia activă recomandată este **`spacy`** (86.8% Official GOAL), cu opțiune de dual-reading **`spacy+rvss`** (90.5% Official GOAL). | **Folosit direct** (`README.md`, `schemas/syntax/schema.sop`, `lib/syntax.mjs`, `strategies/spacy/index.mjs`). |
| **`sop-knowledge-worlds`** | **Cunoaștere generală și scheme de limbă/dialog**: 43 lumi de cunoaștere (`k.*`) și 19 scheme (`w.*`). Regulă structurală: *modulele (`schema.sop`) țin tipuri și reguli; shard-urile (`shards/*.sop`) țin doar fapte*, încărcate leneș via `vocab.json` și `index.json`. `sop-to-action` încarcă de aici cunoașterea generală (`k.animals`, `k.food`, `k.geo`, `k.space`, `k.objects`, `k.attributes`, `k.parts`, `k.people`, `k.feelings`, `k.commonsense`, `k.interest`) plus `w.lang.en`, `w.person` și `w.dialogue` pentru a răspunde natural și informat. | **Folosit direct** (`README.md`, `docs/worlds/index.json`, `docs/worlds/vocab.json`). |
| **`symbolic-spell`** | **Opțional (Stagiul 1 pre-procesare)**: normalizare ortografică zero-dependency în Node.js (`hybrid` 1.02 ms/mesaj) înaintea lui `soplang-nlu` pentru mesaje reale cu greșeli de tastare. | **Opțional la intrare** (`README.md`). |

**Repouri din workspace ignorate de `sop-to-action` (în afara scope-ului):**
- **`prolog-formaliser`**, **`z3-formaliser`**, **`vsa-semantic-space`**, **`vss-vs-bert`**: repouri de cercetare și experimentare ale formalizatoarelor anterioare / VSA. `sop-to-action` nu depinde de codul, binarele sau metricile lor — adaptoarele Prolog și Z3 ale `sop-to-action` sunt construite izolat în propriul repo.
- **`webmeet-dataset`** (inclusiv `syntax-1pct-OFuOk8or`): este exclusiv corpusul de antrenare și benchmark al `soplang-nlu` (a ajuns la **1,142,155 mesaje** la 2026-11-30, commit `ff9274c2a`: **1,125,892** în `syntactic/` — 179,584 din WebMeet + 946,308 în `syntactic/general/` peste 18 corpusuri publice permisive și texte lungi, din care `pick` 564,050 provizorii, `judge` 153,753, `written` 93,027, `agreement` 87,422, `codex` 47,394, `plausible` 623 — și **16,263** held-out în `nlu/` — 16,000 mesaje scurte din 8 corpusuri + 263 rânduri din 100 texte lungi: 95 paragrafe și 5 documente întregi, etichetate cu Codex pentru benchmark-ul oficial; plus `legacy/semantic/` înghețat). `sop-to-action` nu citește și nu depinde de `webmeet-dataset`; propriul micro-dataset `casual-chat` trăiește în `sop-to-action/datasets/`.

### 1.2 Cum comunică modulele în pipeline (fluxul de date)

Toată comunicarea dintre etape se face prin **text SOP Lang canonic** și interfețe ES module uniforme:

```mermaid
flowchart LR
    U["Mesaj utilizator"] -->|"optional: symbolic-spell"| NLU["soplang-nlu (spacy / spacy+rvss)"]
    NLU -->|"1-2 circuite syntax v3 (fara context)"| ACT["sop-to-action (Action Synthesizer)"]
    CTX["Context sesiune (w.dialogue, w.person, std.focus)"] --> ACT
    KW["Cunostinte generale (sop-knowledge-worlds via vocab.json) + circuite externe .sop"] --> ACT
    RULES["Reguli & pattern-uri .sop (sop-to-action)"] --> TR["Transpilator IR"]
    TR -->|"sopworld-native / decision-table / prolog / z3"| ACT
    ACT -->|"Apeluri ordonate (w.chat.call) + raspuns realizat (w.lang.en)"| W["sopworld World.act + Host"]
    W -->|"Actualizare stare & istoric"| CTX
```

Principiul fundamental:
- **Cititorul sintactic (`soplang-nlu`)** nu cunoaște domeniul, utilizatorul sau istoricul conversației.
- **Sintetizatorul de acțiuni (`sop-to-action`)** unește structura sintactică cu contextul sesiunii, cunoașterea generală din `sop-knowledge-worlds` și eventuale circuite externe ad-hoc — prin reguli și pattern-uri declarate integral în SOP Lang.

---

## 2. Contractul Exact SOP Lang v1.1 și al Firelor `syntax` v3 din `soplang-nlu`

### 2.1 Convențiile normative SOP Lang v1.1 (`soplang-words-lib/docs/language.md`)

1. **Structura unui fir:** `@id type key=value key=value ...` (comentarii cu `#`). O cheie repetată pe același fir produce o listă ordonată (`many=true`). Nu există liste imbricate, paranteze sau operatori în sintaxă.
2. **Cele trei sigilii:**
   - `@id` — declară un fir (doar la începutul declarației; faptele și matricea au spații de ID separate).
   - `$id` — referință către alt fir (în reguli, `$?x` referă firul al cărui ID a fost legat în `?x`).
   - `?var` — variabilă de unificare, permisă **exclusiv în matrice** (`core.rule`, `core.deny`, `core.calc`, `core.check`, `core.action`) și în interogări (`world.ask`), **niciodată în fapte** (`world.tell` refuză orice fapt cu `?var` prin eroarea `variable`).
3. **Cele 4 tipuri de valori:**
   - `atom` (`dolphin`, `10`, `true`, `w.chat.call`) — token fără spații care nu începe cu `$`, `?`, `@`, `#`;
   - `string` (`"next to"`, `"penguins"`) — text cu escape JSON canonic;
   - `reference` (`$n1`);
   - `variable` (`?v`).
   - **Detaliu critic la unificare:** stringul `"dolphin"` și atomul `dolphin` sunt tokeni distincți în `sopworld`. De aceea este necesar un pas explicit de împământare lexicală între stringurile din `syntax` și atomii din `k.*`.
4. **Fapte vs. Matrice:**
   - Declarațiile de schemă și logică folosesc tipurile matricei: `core.module`, `core.type`, `core.slot`, `core.rule` (`when=`, `not=`, `with=`, `if=`, `then=`, `lazy=`), `core.deny` (`soft=true`, `priority=`, `why=`), `core.calc`, `core.check`, `core.action`, `std.decide.criterion`.
   - Modificatori pe pattern-uri și template-uri în reguli: doar `core.absent=<key>`, `core.select=latest|first` și `core.on=$pattern`.
5. **Convenția de compilare a acțiunilor (`std.compile`):**
   - `soplang-words-lib/src/rule-circuit-contract.mjs` și `test/rule-circuit.test.mjs` definesc contractul `std.compile.call`: un subtip închis cu `extends=std.compile.call`, sloturi `arg.<nume>`, `action=<atom>` și `order=<1..k>`, executabil tranzacțional prin `World.act(calls)` și reversibil prin `World.undo()`.

### 2.2 Formatul exact al „firelor de citire” produse de `soplang-nlu`

Apelul public (`soplang-nlu/docs/reference/library.md`, `strategies/spacy/index.mjs`):

```js
import { createReader } from 'soplang-nlu'
import { spacy } from 'soplang-nlu/strategies/spacy'

const reader = await createReader({ strategy: spacy })
const result = await reader.propose('Can a penguin fly?')
// result = { engine: 'spacy', schema: 'syntax', text, candidates: [{ sop, check }], rejected, error }
```

Un circuit validat (`validateSyntax`) conține exclusiv **4 tipuri închise** (`closed=true`) și **18 chei** (`soplang-nlu/schemas/syntax/schema.sop`):

| Tip fir | Chei | Rol și constrângeri |
| --- | --- | --- |
| `syntax.clause` | `form` (*required*: `imperative` \| `declarative` \| `interrogative` \| `fragment` \| `nonfinite`), `verb` (string), `auxiliary` (string, *many*), `negation` (string, *many*), `subject` (ref → `nominal`\|`coordination`), `complement` (ref → `nominal`\|`coordination`, *many*), `modifier` (string, *many*), `discourse` (string, *many*), `ellipsis` (ref → `clause`, doar pe `fragment`) | O propoziție/clauză. `complement` unește obiectul direct, indirect și numele predicativ. Un `fragment` nu are `verb`. |
| `syntax.nominal` | `head` (*required*, string), `dependent` (string, *many*) | Un grup nominal, pronume (`"it"`, `"they"`), nume propriu sau numeral. `dependent` reunește determinanți, adjective, numerale și modificatori nominali. |
| `syntax.relation` | `from` (*required*, ref), `to` (*required*, ref), `marker` (string, *many*), `negation` (string, *many*), `attachment=ambiguous` | Relație între două fire (`clause`, `nominal` sau `coordination`). `marker` este prepoziția, conjuncția subordonatoare, `"'s"` sau `"to"` infinitival. |
| `syntax.coordination` | `conjunct` (*required*, ref, *many*, min 2 de același tip), `conjunction` (string, *many*) | Coordonare între nominale, clauze sau relații (`"and"`, `"or"`, `"but"`, `"then"`). |

#### Exemplu concret de intrare `syntax` v3:

```sop
# Mesaj: "Hi! Do penguins live in the sea, or on ice?"
@c1 syntax.clause form=interrogative auxiliary="Do" verb="live" discourse="Hi" subject=$n1
@n1 syntax.nominal head="penguins"
@r1 syntax.relation marker="in" from=$c1 to=$n2
@n2 syntax.nominal dependent="the" head="sea"
@r2 syntax.relation marker="on" from=$c1 to=$n3
@n3 syntax.nominal head="ice"
@k1 syntax.coordination conjunction="or" conjunct=$r1 conjunct=$r2
```

#### Invariantele de intrare pe care se sprijină `sop-to-action`:
- **Regula 1 (Aliniere):** fiecare cuvânt din `wordsOf(text)` (fără punctuație; cliticele `"n't"`, `"'s"` sunt cuvinte separate) apare exact o dată într-o valoare string, în ordinea mesajului.
- **Regula 2 (`attachment=ambiguous`):** dacă sintaxa nu decide atașarea unui PP (`on the table`, `of a spider`), `spacy` (când parse-urile din beam nu cad de acord ≥ 25%) pune `attachment=ambiguous` pe relația pornită din clauză — dezambiguizarea revine lui `sop-to-action` cu ajutorul cunoașterii din `sop-knowledge-worlds`.
- **Regula 3 (`ellipsis`):** un fragment cu `ellipsis=$c1` moștenește verbul, auxiliarele și negația clauzei `$c1`.
- **Lipsa interpretării:** `syntax` nu oferă leme, tipuri din catalog, rezolvare anaforică (`"it"`, `"they"`) sau roluri semantice — acestea sunt responsabilitatea `sop-to-action`.

### 2.3 Starea actuală a strategiilor `soplang-nlu` (2026-11-30, commit `18c470e`)

Pe **Official Benchmark** (`soplang-nlu/eval-results/2026-11-30-official-1/`, eșantion proaspăt 10% = 1,600 mesaje held-out din `nlu/` + texte concatenate + 100 texte lungi held-out; țintă 98% GOAL):

| Strategie `soplang-nlu` | Stare (2026-11-30) | Official GOAL | Rol recomandat pentru `sop-to-action` |
| --- | --- | ---: | --- |
| **`spacy`** (`strategies/spacy`: `en_core_web_trf` 3.8.0 + reparații `spacy-direct` + beam `spacy-beam`) | **Activă** | **86.8%** *(81.9% texte concatenate)* | **Strategia principală implicită** pentru `sop-to-action` (via `SOP_NLU_SYNTAX_PYTHON` / `SOP_NLU_SYNTAX_MODEL`, ex. `~/models/sop-nlu-trf`). Emite și `attachment=ambiguous` din beam. |
| **`rvss`** (`strategies/rvss`: cititor vector-simbolic antrenat) | **Activă** | **73.8%** *(combinat **`spacy+rvss`**: **90.5%**)* | **Opțiune dual-reading (`spacy+rvss`)**: când cele două diferă, oferă 2 citiri candidate (reducând eroarea pe single-reading de la 13.2% la 3.3%), iar `sop-to-action` le poate arbitra prin consistența semantică în `sopworld`. |
| **`brainvss`** (`strategies/brainvss`: cititorul recursiv din carte) | **Activă (prioritate cercetare)** | **60.5%** *(model `e2-k5`; `spacy+rvss+brainvss`: 91.0%)* | Momentan cod Python de cercetare, încă neexpus în API-ul JS `createReader`. |
| **`hmm-rules`** (fostul `vss`) | **Înghețată ca cititor** (din 2026-11-28) | *(ne-măsurat pe official; 79.0% vechi)* | Nu mai e strategie activă; utilă doar ca fallback pur Node.js în teste rapide fără Python (`--nlu hmm-rules`). |
| **`distilbert`**, **`prolog`**, **`z3`** | **On hold** (din 2026-11-27) | — | Neutilizate de `sop-to-action`. |
| **`spacy-direct`**, **`spacy-beam`**, **`neural-dependencies`**, **`neuro-*`**, **`selector-distilbert`**, **`prolog-example-transfer`** | **Retired** | — | Neutilizate. |

---

## 3. Arhitectura `sop-to-action` (Action Synthesizer) și Experimentul `casual-chat`

### 3.1 Principiul de design: Totul este circuit SOP Lang + Punți lexicale explicite

Pentru ca **exact aceleași fișiere `.sop` de reguli** să poată fi rulate nativ în `sopworld` și transpuse fără pierderi către Tabele de Decizie, Prolog și Z3:

1. **Împământare lexicală înaintea raționamentului (`w.chat.ground`):**
   - Deoarece în `syntax` cuvintele sunt stringuri flexionare (`head="penguins"`, `verb="lives"`), iar în `sop-knowledge-worlds` identificatorii sunt atomi lemmatizați (`name=penguin`, `can=fly`), un loader subțire consultă tabelele morfologice din `w.lang.en` și indexul `vocab.json`, încarcă **leneș doar shard-urile relevante** din `sop-knowledge-worlds` (0–1 hop de la entitățile detectate și din `std.focus`) și emite fapte pure `w.chat.ground` în World.
   - Astfel, regulile `core.rule` **nu apelează funcții JS opace** pentru lemmatizare sau string matching — ele operează exclusiv prin unificare simbolică peste atomi și referințe, ceea ce le face direct transpilabile în Prolog, Z3 și Tabele de Decizie.
2. **Cunoaștere generală + context conversațional ca fapte SOP:**
   - **Cunoaștere generală (`sop-knowledge-worlds`):** `k.animals`, `k.food`, `k.geo`, `k.space`, `k.objects`, `k.attributes`, `k.parts`, `k.people`, `k.feelings`, `k.commonsense`, `k.interest` (încărcate la cerere prin `vocab.json`) permit chatbotului să poarte discuții casual coerente și naturale fără cunoștințe hardcodate în JS.
   - **Context conversațional:** tipurile standard din `w.dialogue` (`turn`, `result`), `w.person` (`person`, `taste`, `relative`) și `std.focus` (`mention`, `last`), plus marcajele de non-repetiție pentru faptele deja spuse (`w.chat.said`).
   - **Circuite externe ad-hoc:** orice circuit `.sop` extern furnizat în context (ex. fapte despre o persoană, un pasaj sau o situație curentă) este ingerat uniform și combinat cu cunoașterea generală.

### 3.2 Designul modulului și tool-urilor `casual-chat` (`w.chat`)

Propunem un set de **5 tool-uri ortogonale** declarate ca acțiuni SOP Lang (`core.action` + subtip `w.chat.call` ce extinde `std.compile.call`):

| Tool (`core.action`) | Parametri (`arg.*`) | Rol în conversația casual |
| --- | --- | --- |
| **`chat.remember`** | `person`, `key`, `val`, `stance` | Salvează în contextul sesiunii (`w.person`, `std.focus`) afirmații despre utilizator sau schimbarea de topic (*"I'm Ana and I love penguins"*). |
| **`chat.recall`** | `entity`, `key` (opțional), `source` | Recuperează fapte directe din circuitele externe / `sop-knowledge-worlds` sau din context (*"What do dolphins eat?"*, *"How many legs does it have?"*). |
| **`chat.link`** | `entity`, `other`, `key` (opțional), `mode` | Leagă și compară două entități sau leagă entitatea curentă de preferințele utilizatorului (*"Which is bigger, an elephant or a horse?"*, *"What do penguins and dolphins have in common?"*). |
| **`chat.infer`** | `entity`, `key`, `val`, `verdict` | Execută inferențe multi-hop peste `k.commonsense`, ierarhii (`class` / `is_a`) și excepții (`cannot`) (*"Can a penguin fly?"* → `no` ca excepție a clasei `bird`; *"Does a dolphin live in water?"* → `yes` via `habitat=sea` + `k.commonsense.lives`). |
| **`chat.say`** | `move`, `entity`, `other`, `key`, `val`, `verdict`, `curiosity_key`, `curiosity_val` | Selectează un pattern de răspuns `w.chat.pattern` și realizează propoziția dinamică folosind `w.lang.en.phrasing` (`say.mjs`: `phraseOf`), articole `a/an` și plural `{kind:num=pl}`, evitând repetarea faptelor deja spuse (`core.deny soft=true`) și alegând un follow-up interesant (`k.interest`). |

#### Schema SOP Lang completă pentru `w.chat` (fără sintaxă inventată):

```sop
@w.chat core.module name=w.chat version=1 imports=std.compile

# 1. Fapte de împământare lexicală (produse de pre-loader din w.lang.en + vocab.json)
@w.chat.ground core.type of=w.chat.ground closed=true
@w.chat.ground.wire core.slot of=w.chat.ground key=wire kind=ref required=true
@w.chat.ground.key core.slot of=w.chat.ground key=key kind=atom required=true
@w.chat.ground.lemma core.slot of=w.chat.ground key=lemma kind=atom required=true
@w.chat.ground.pos core.slot of=w.chat.ground key=pos enum=noun enum=verb enum=adj enum=prep enum=pron enum=wh enum=aux enum=adv

# 2. Fapte intermediare de intenție și stare conversațională
@w.chat.intent core.type of=w.chat.intent closed=true
@w.chat.intent.clause core.slot of=w.chat.intent key=clause kind=ref type=syntax.clause required=true
@w.chat.intent.kind core.slot of=w.chat.intent key=kind enum=greet enum=share_self enum=ask_fact enum=ask_def enum=verify_ability enum=verify_prop enum=compare enum=unknown required=true
@w.chat.intent.entity core.slot of=w.chat.intent key=entity kind=atom
@w.chat.intent.other core.slot of=w.chat.intent key=other kind=atom
@w.chat.intent.key core.slot of=w.chat.intent key=key kind=atom
@w.chat.intent.val core.slot of=w.chat.intent key=val kind=atom kind=string kind=number

@w.chat.said core.type of=w.chat.said closed=true
@w.chat.said.entity core.slot of=w.chat.said key=entity kind=atom id=true required=true
@w.chat.said.key core.slot of=w.chat.said key=key kind=atom id=true required=true
@w.chat.said.val core.slot of=w.chat.said key=val kind=atom kind=string kind=number id=true required=true

# 3. Subtipul de apel de tool (extinde std.compile.call din soplang-words-lib)
@w.chat.call core.type of=w.chat.call extends=std.compile.call closed=true
@w.chat.call.entity core.slot of=w.chat.call key=arg.entity kind=atom
@w.chat.call.other core.slot of=w.chat.call key=arg.other kind=atom
@w.chat.call.key core.slot of=w.chat.call key=arg.key kind=atom
@w.chat.call.val core.slot of=w.chat.call key=arg.val kind=atom kind=string kind=number
@w.chat.call.stance core.slot of=w.chat.call key=arg.stance enum=likes enum=dislikes
@w.chat.call.move core.slot of=w.chat.call key=arg.move enum=greet enum=acknowledge_taste enum=answer_fact enum=answer_def enum=verify_yes enum=verify_no_exception enum=compare_diff enum=compare_shared enum=unknown
@w.chat.call.verdict core.slot of=w.chat.call key=arg.verdict enum=yes enum=no enum=unknown
@w.chat.call.curiosity_key core.slot of=w.chat.call key=arg.curiosity_key kind=atom
@w.chat.call.curiosity_val core.slot of=w.chat.call key=arg.curiosity_val kind=atom kind=string kind=number

# 4. Declarațiile tool-urilor ca core.action
@w.chat.act.remember core.action name=chat.remember required=entity required=key required=val input=stance
@w.chat.act.recall core.action name=chat.recall required=entity input=key
@w.chat.act.link core.action name=chat.link required=entity required=other input=key
@w.chat.act.infer core.action name=chat.infer required=entity required=key input=val input=verdict
@w.chat.act.say core.action name=chat.say required=move input=entity input=other input=key input=val input=verdict input=curiosity_key input=curiosity_val

# 5. Pattern-uri declarative de răspuns (aceeași notație {slot} ca w.lang.en.discourse)
@w.chat.pattern core.type of=w.chat.pattern closed=true
@w.chat.pattern.name core.slot of=w.chat.pattern key=name id=true required=true kind=atom
@w.chat.pattern.move core.slot of=w.chat.pattern key=move required=true kind=atom
@w.chat.pattern.slot core.slot of=w.chat.pattern key=slot many=true kind=atom
@w.chat.pattern.priority core.slot of=w.chat.pattern key=priority kind=integer default=5
@w.chat.pattern.text core.slot of=w.chat.pattern key=text required=true kind=string

@w.chat.pat.greet w.chat.pattern name=greet.basic move=greet priority=5 text="Hello! What would you like to chat about?"
@w.chat.pat.taste w.chat.pattern name=taste.hook move=acknowledge_taste slot=entity slot=curiosity_fact priority=8 text="Nice, {entity}s are great — {curiosity_fact}."
@w.chat.pat.ans.hook w.chat.pattern name=answer.hook move=answer_fact slot=fact slot=curiosity_fact priority=8 text="{fact}. Also, {curiosity_fact}."
@w.chat.pat.ans.plain w.chat.pattern name=answer.plain move=answer_fact slot=fact priority=5 text="{fact}."
@w.chat.pat.exc w.chat.pattern name=verify.exception move=verify_no_exception slot=entity slot=kind slot=val slot=alt_fact priority=10 text="No — even though a {entity} is a {kind}, it cannot {val}. {alt_fact}."
@w.chat.pat.yes w.chat.pattern name=verify.yes move=verify_yes slot=fact priority=8 text="Yes, {fact}."
@w.chat.pat.cmp.shared w.chat.pattern name=compare.shared move=compare_shared slot=entity slot=other slot=shared_fact priority=9 text="Both {entity} and {other} share this: {shared_fact}."
@w.chat.pat.unk w.chat.pattern name=unknown.honest move=unknown slot=entity slot=key priority=5 text="I don't know the {key} of {entity} from my current knowledge circuits."
```

*Notă privind generarea dinamică:* sloturile `{fact}`, `{curiosity_fact}`, `{alt_fact}` și `{shared_fact}` sunt umplute dinamic prin `phraseOf` / `w.lang.en.phrasing` (deja existente în `soplang-words-lib/src/say.mjs` și `sop-knowledge-worlds/docs/worlds/w.lang.en/shards/templates-phrasing.sop`), astfel încât sistemul nu are nevoie de șabloane scrise manual per animal/obiect/atribut.

### 3.3 Structura stratificată a regulilor SOP Lang de mapare

Regulile `.sop` sunt organizate în **4 straturi stratificate** (DAG fără recursie prin negație, garantând compatibilitatea identică între `sopworld`, Decision Table, Prolog și Z3):

1. **`rules/01-grounding.sop` — Rezoluție de context, anaforă, elipsă și atașare:**
   - Leagă pronumele (`head="it"` / `"they"`) de ultimul `std.focus.mention` compatibil din context.
   - Propagă verbul/auxiliarele peste `syntax.clause` cu `ellipsis=$c1` (Regula 3).
   - Dezambiguizează `attachment=ambiguous` (emis de `spacy` când beam-ul are divergență) verificând în `k.kinds.relation` dacă prepoziția leagă un atribut al nominalului sau al verbului.
2. **`rules/02-intent.sop` — Clasificare intenție conversațională:**
   - Transformă tiparele `syntax.clause` + `w.chat.ground` + `syntax.relation` în fire `w.chat.intent`.
3. **`rules/03-reasoning.sop` — Interogare, Legare și Inferență:**
   - Derivă fapte candidate din `sop-knowledge-worlds` (`k.*`, `k.commonsense`), `w.person` și circuitele externe încărcate; deduce proprietăți implicite (ex. `habitat=sea` + `k.commonsense.lives` → `at=water`) și excepții de clasă (`cannot`).
4. **`rules/04-synthesis.sop` — Sinteză tool calls și Selecție răspuns:**
   - Emite secvența ordonată `w.chat.call` (`order=1..k`).
   - Penalizează prin `core.deny soft=true` alegerea unui fapt deja prezent în `w.chat.said` și folosește criterii `std.decide.criterion` (`consistent`, `coverage`, `specificity`, `priority`) pentru selecția unică a planului.

#### Exemplu concret de reguli (Straturile 2, 3 și 4):

```sop
# --- Stratul 2: Întrebare de abilitate ("Can a penguin fly?") -> intenție verify_ability ---
@r2.cap.c   syntax.clause form=interrogative auxiliary=?aux verb=?v subject=$r2.cap.s core.absent=negation
@r2.cap.s   syntax.nominal head=?h
@r2.cap.ga  w.chat.ground wire=$r2.cap.c key=auxiliary lemma=can
@r2.cap.gv  w.chat.ground wire=$r2.cap.c key=verb lemma=?act
@r2.cap.gs  w.chat.ground wire=$r2.cap.s key=head lemma=?ent
@r2.cap.out w.chat.intent clause=$r2.cap.c kind=verify_ability entity=?ent key=can val=?act
@r2.cap     core.rule when=$r2.cap.c when=$r2.cap.s when=$r2.cap.ga when=$r2.cap.gv when=$r2.cap.gs then=$r2.cap.out

# --- Stratul 3 + 4: Inferență cu excepție + sinteză apeluri ---
@r4.exc.i   w.chat.intent kind=verify_ability entity=?ent key=can val=?act
@r4.exc.an  k.animals.animal name=?ent class=?cls cannot=?act can=?alt_act
@r4.exc.c1  w.chat.call action=chat.infer order=1 arg.entity=?ent arg.key=can arg.val=?act arg.verdict=no
@r4.exc.c2  w.chat.call action=chat.say order=2 arg.move=verify_no_exception arg.entity=?ent arg.other=?cls arg.key=can arg.val=?act arg.verdict=no arg.curiosity_key=can arg.curiosity_val=?alt_act
@r4.exc     core.rule when=$r4.exc.i when=$r4.exc.an then=$r4.exc.c1 then=$r4.exc.c2

# --- Penalizare soft împotriva repetării aceluiași fapt secundar ---
@d.rep.c    w.chat.call action=chat.say arg.entity=?ent arg.curiosity_key=?ck arg.curiosity_val=?cv
@d.rep.s    w.chat.said entity=?ent key=?ck val=?cv
@d.rep      core.deny when=$d.rep.c when=$d.rep.s soft=true why="Fact ?ck=?cv for ?ent was already said."
```

#### Trasă completă multi-turn (exemplu end-to-end):
- **Turn 1:** *"Hi! I love penguins."*
  - `soplang-nlu` (`spacy`) produce: `syntax.clause` (`form=declarative`, `discourse="Hi"`, `verb="love"`, `subject`→`"I"`, `complement`→`"penguins"`).
  - `sop-to-action` împământează `"penguins"` → `penguin` via `w.lang.en`, încarcă leneș shard-urile `k.animals` + `k.commonsense` prin `vocab.json`, și sintetizează:
    1. `chat.remember` (`person=user`, `key=taste`, `val=penguin`, `stance=likes`)
    2. `chat.recall` (`entity=penguin`, `key=any`) → găsește `habitat=sea`, `eats=fish`
    3. `chat.say` (`move=acknowledge_taste`, `entity=penguin`, `curiosity_key=eats`, `curiosity_val=fish`)
  - Răspuns realizat: *"Nice, penguins are great — the penguin eats fish."* (`w.chat.said` marchează `penguin/eats/fish`, `std.focus` setează `penguin`).
- **Turn 2:** *"Can they fly?"*
  - `soplang-nlu` (`spacy`) produce: `syntax.clause` (`form=interrogative`, `auxiliary="Can"`, `verb="fly"`, `subject`→`head="they"`).
  - Stratul 1 rezolvă `"they"` → `penguin` din `std.focus`.
  - Stratul 3 + 4 găsesc `k.animals.animal name=penguin class=bird cannot=fly can=swim`, evită `eats=fish` (deja în `w.chat.said`), și emit:
    1. `chat.infer` (`entity=penguin`, `key=can`, `val=fly`, `verdict=no`)
    2. `chat.say` (`move=verify_no_exception`, `entity=penguin`, `other=bird`, `key=can`, `val=fly`, `verdict=no`, `curiosity_key=can`, `curiosity_val=swim`)
  - Răspuns realizat via `w.lang.en.phrasing`: *"No — even though a penguin is a bird, it cannot fly. The penguin can swim."*

---

## 4. Strategii Interschimbabile prin Transpilare

Toate strategiile împărtășesc o interfață unică în Node.js (`.mjs`), cu adaptoare complet izolate în `sop-to-action`:

```js
const synth = await createSynthesizer({ strategy: 'decision-table' }) // sau 'sopworld-native' | 'prolog' | 'z3'
const { calls, reply, trace, diagnostics } = await synth.synthesise({
  syntaxSop,
  contextSop,
  knowledgeSops,
})
```

Un compilator unic (`src/ir/from-sop.mjs`) folosește `parse()` din `sopworld` pentru a extrage un **IR declarativ neutru** din fișierele `.sop` de reguli (pattern-uri pozitive, pattern-uri negative stratificate `not=`/`core.absent=`, `core.check`, `core.deny` hard/soft, `std.decide.criterion`) și îl transpilează în fiecare backend:

| Strategie | Mecanism de transpilare & execuție (izolat în `sop-to-action`) | Avantaje & Rol |
| --- | --- | --- |
| **`sopworld-native`** *(Referință JS)* | Încarcă direct regulile și faptele într-un `World` (`sopworld`) → deducție fixpoint + `std.decide.choose`. | Zero subprocese, latență < 1 ms, **oracol de conformitate** pentru toate celelalte strategii. |
| **`decision-table`** *(Sistem Expert compilat)* | Transpilează regulile stratificate într-o matrice de condiții discrete (`form`, `aux`, `wh`, `neg`, `fact_shape`) cu indexare prin bitmask și rezolvare de conflicte prin ordinea lexicografică `std.decide`. | Executare instantanee, auditabilitate umană (export tabel Markdown/CSV), detecție statică de reguli contradictorii sau subsumate. |
| **`prolog`** *(Adaptor SWI-Prolog)* | Transpilează faptele (`wire/2`, `attr/3`) și regulile `core.rule` în clauze Horn stratificate cu `\+` pentru negație și sortare `std.decide`, rulate într-un worker persistent JSON-over-stdio folosind `swipl` din sistem (sau `process.env.SWIPL`). | Excelent pentru căutare relațională multi-hop (`chat.link`, lanțuri taxonomice/cauzale în `k.*`). |
| **`z3`** *(Adaptor MaxSMT `z3-solver`)* | Transpilează candidații de tool/fapt și constrângerile `core.deny` (hard + soft cu ponderi din `std.decide` / `k.interest`) într-un model `z3.Optimize` folosind dependința proprie `z3-solver` WASM (sau binarul `z3` în subproces). Aplică lecțiile din `soplang-words-lib/experiments/RESULTS-2.md`: sume construite pereche-cu-pereche, `timeout` explicit din buget, și un `z3.Solver` separat cu `addAndTrack` pentru *unsat core* la conflicte. | Optim pentru dezambiguizarea globală când există atașări ambigue (`attachment=ambiguous`), citiri duale (`spacy+rvss`) și preferințe concurente. |
| *(Opțional Etapa 2)* **`clingo`** *(ASP)* | Transpilare în Answer Set Programming (peste pattern-ul `clingoProcess` din `sopworld/node/solvers.mjs`) cu `#minimize` pe criterii `std.decide`. | Alternativă declarativă nativă pentru reguli stratificate + selecție. |

**Garanția de siguranță:** orice circuit de acțiuni produs de o strategie externă (`decision-table`, `prolog`, `z3`) este validat obligatoriu la întoarcere de `sopworld` (`World.tell` + `World.check`) înainte de execuția `World.act`.

---

## 5. Micro-Datasetul Open-Source `casual-chat` și Metrica de Benchmark

### 5.1 Micro-datasetul `casual-chat` (self-contained în `sop-to-action/datasets/casual-chat/`)

Construim în interiorul `sop-to-action` (fără dependență de `webmeet-dataset`) un micro-dataset curat de **150 de ture în ~45 mini-dialoguri (2–4 ture/dialog)**, împărțit strict la nivel de dialog:
- **`dev` (75 ture):** folosit pentru descoperirea și rafinarea regulilor `.sop` și a pattern-urilor `w.chat`.
- **`test` (75 ture, held-out înghețat):** folosit exclusiv pentru evaluarea comparativă a strategiilor.

**Surse open-source permisive propuse (aliniate cu domeniile `sop-knowledge-worlds`):**
1. **FaithDial** (*Apache-2.0*, Dziri et al., TACL 2022 — dialoguri conversaționale ancorate în fapte reale, versiunea verificată fără halucinații a *Wizard of Wikipedia*): dialoguri casual pe topicuri acoperite de `sop-knowledge-worlds` (`k.animals`, `k.food`, `k.space`, `k.geo`, `k.music`, `k.objects`), însoțite de micul circuit `.sop` al faptelor pasajului extern (pentru a testa legarea dintre contextul conversațional, cunoașterea generală și faptele externe ad-hoc).
2. **Commonsense-Dialogues** (*MIT*, Zhou et al., ACL 2021) / **Synthetic-Persona-Chat** (*CC-BY-4.0*): schimburi scurte casual despre preferințe personale (`w.person`: nume, hobby/likes, familie), reacții sociale și raționament de bun-simț (`k.commonsense`).

**Structură stratificată (6 categorii × 25 ture):**
1. *Social & Persona (`remember` + `say`)*: saluturi, nume, preferințe (`likes`/`dislikes`).
2. *Recall direct (`recall` + `say`)*: proprietăți, definiții, părți componente din `sop-knowledge-worlds` sau circuite externe.
3. *Context multi-turn (`focus` / anaforă / elipsă)*: rezolvare pronume (`"it"`, `"they"`) și continuări fără verb (`"What about dolphins?"`).
4. *Legare & Comparație (`link` + `say`)*: proprietăți comune, diferențe și legături cu preferințele utilizatorului.
5. *Inferență simbolică (`infer` + `say`)*: deducții multi-hop (`habitat -> water`, `drink -> liquid`) și excepții de clasă (`penguin` vs `bird`).
6. *Abstinență controlată (`unknown`)*: entități sau atribute absente din context și din circuitele încărcate → trebuie să refuze onest fără a inventa fapte.

Fiecare rând `.jsonl` va stoca `dialogue_id`, `turn_idx`, `text`, `syntax_sop` (pre-generat și validat cu **`spacy`** din `soplang-nlu` pentru comparația controlată între strategiile `sop-to-action`; runner-ul va suporta și modul `--end-to-end` invocând live `soplang-nlu` cu `spacy` sau `spacy+rvss`), `context_sop`, `external_knowledge_sop`, `gold_calls_sop` și `expected_facts`.

### 5.2 Metrica de benchmark comparativ

Runner-ul de benchmark (`bench/run.mjs`) va produce un tabel comparativ peste toate strategiile pe 4 axe:

| Axă | Metrici raportate | Descriere și țintă |
| --- | --- | --- |
| **1. Validitate mecanică** | `valid_sop %` | Procentul circuitelor `w.chat.call` care trec `parse` + `World.check()` în `sopworld` (țintă: **100%**). |
| **2. Echivalență și acuratețe acțiune** | `action_exact %`, `tool_f1`, `cross_strategy_agreement %` | Potrivirea canonică a secvenței `w.chat.call` față de gold și acordul între `decision-table` / `prolog` / `z3` față de `sopworld-native` pe exact aceleași reguli `.sop`. |
| **3. Fidelitate și calitate lingvistică** | `fact_recall %`, `hallucination_rate %`, `roundtrip_syntax %` | Prezența faptelor corecte și a abstinenței corecte (`unknown`); rata de afirmații halucinate/contradictorii față de circuite (țintă **0% – < 2%**); validitatea sintactică a răspunsului generat verificată cu `soplang-nlu` (`validateSyntax`). |
| **4. Cost și determinism** | `startupMs`, `medianMs`, `p95Ms`, `timeout %`, `deterministic` | Măsurat după protocolul `soplang-nlu/lib/measure-strategy.mjs`, separând explicit `timeout/budget` de `unsat/unknown`. |

---

## 6. Puncte de Confirmare înainte de Implementare

1. **Strategiile `sop-to-action` pentru MVP (Pasul 1):** pornim cu toate cele 4 strategii (`sopworld-native`, `decision-table`, `prolog` prin `swipl` din sistem, `z3` prin `z3-solver`) sub aceeași interfață `createSynthesizer({ strategy })`?
2. **Cititorul `soplang-nlu`:** confirmăm **`spacy`** ca default (86.8% Official GOAL) cu suport opțional pentru **`spacy+rvss`** (90.5% Official GOAL), și `hmm-rules` doar ca fallback fără Python pentru teste rapide de fum?
3. **Micro-datasetul `casual-chat` (self-contained în `sop-to-action`):** confirmăm structura de 150 ture (`75 dev / 75 test`) extrasă din *FaithDial* + *Commonsense-Dialogues / Synthetic-Persona-Chat* + cunoaștere generală din `sop-knowledge-worlds`?
