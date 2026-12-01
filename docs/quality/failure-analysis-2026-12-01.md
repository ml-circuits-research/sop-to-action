# Failure analysis — live demo chat (guided-synthesis, sqlite, spell hybrid)

**Date:** 2026-12-01
**Subject:** verbatim 15-turn real session recorded after Phase A (`chat.reply` op, prefs consumption, final-answer discipline).
**User verdict:** "it responds better, but still not very natural; we must put rules and preferences so it does not repeat, does not answer outside the subject."

**Method.** READ-ONLY analysis. The transcript was treated as ground truth; every claimed mechanism was checked against the current code and data (`src/strategies/guided-synthesis.mjs`, `src/strategies/shared-grounding.mjs`, `src/knowledge/catalog.mjs`, `src/rewriters/utility-solvers.mjs`, `src/rewriters/intent.mjs`, `knowledge/rules/intent/patterns.sop`, `worlds/*.sop`, `demo-chat/cli.mjs`, `demo-chat/spell-bridge.mjs`). The specific `.sop` shards that produced each bad answer were located by grepping the wording (e.g. the werewolf answer is `@k.prac.truth_fiction_17`, the cat answer is `@k.prac.dolly_gh_377`, the Pokemon answer is `@k.prac.dolly_gh_573`, the Flat Earth answer is `@k.prac.dolly_gh_487`). No file outside this document was changed and no session was replayed, so retrieval attributions are read from code paths, not from a fresh run — they are marked *inferred* where a replay would be needed to be certain.

---

## 1. Exchange-by-exchange

Severity: **S1** = answer is about the wrong subject / fabricated relevance; **S2** = right subject, wrong framing or voice; **S3** = cosmetic noise that still hurts perceived quality.

| # | User turn | Traced behaviour | Verdict | Root-cause chain (intent → routing → retrieval → realization) | Sev |
|---|---|---|---|---|---|
| 1 | `really?` | `ask_prop` · `honest_unanswered_question` · src `session` | FAIL | An interrogative-shaped discourse follow-up has no intent kind, so `question_interrogative` (prio 66) claims it → no targets, no anaphora resolution → nothing retrieved → generic abstention that never references what "really?" was about | S2 |
| 2 | `what is a moon?` | `ask_prop(moons)` · `utility_direct_branch` · src `practical/truthful-qa` · 91.8 ms | FAIL | `ask_def`-style question arrives as `ask_prop` with `attr=moons`; a definition question is never routed to `k.words` gloss / `summary` / `instance_of`; the practical-QA fallback in `solvePrimaryFindings` accepts *any* top hit for non-`open_remark` kinds (`shared-grounding.mjs:357`), and `catalog.matchPracticalQa` allows a **single-token** hit when the qtype matches (`catalog.mjs:245`) → `@k.prac.truth_fiction_17` ("What happens if a person sees the full moon") → answer + `myth` note pasted verbatim | S1 |
| 3 | `What is the Moon?` | same branch, 105.0 ms, identical lead sentence | FAIL | Same path; the only change is `(a common misconception is …)` → `(misconception: …)`, i.e. template drift, not new content. Definition question again satisfied by a misconception shard | S1 |
| 4 | `clishee` | spell `clishee→clashes`; `open_remark` · focus `clash` · `open_cultural_weave` · 32.6 ms; reply = moon surface fact | FAIL | Spell bridge corrects an unknown token into a phantom entity with no catalog guard → no entity resolves → `open_remark` fallback → `activateTwoStageSubgraph` seeds primaries from **`session.focus`**, which still holds `Moon` (`shared-grounding.mjs:60`) → `openCultureLead` weaves the stale entity's `causal_fact` → fluent, on-topic-looking, completely unrelated answer | S1 |
| 5 | `you always have an answear, just not an usefull one, isnt;t it ?` | spell leaves `isn't;tit`; `open_remark` → `utility_direct_branch` · src `practical/truthful-qa` · cat purr | FAIL | Critique/pragmatic intent unmapped: the only critique detector is a **hardcoded JS word set** (`utility-solvers.mjs:633`) that does not contain `answer`, `useful`, `always`, so the `youClause` branch misses → fall-through to keyword practical QA on `answer` → Dolly shard | S1 |
| 6 | `How much is one plus one?` | `utility:math`, `1 + 1 equals 2.` | **PASS** | Utility solver claims the turn before any retrieval; concise branch. Model behaviour: this is the shape every branch should imitate | — |
| 7 | `How much is two plus 5 ?` | `utility:math`, `2 + 5 equals 7.` | **PASS** (with S3 noise) | Correct, but the trace prints `focus: two` — a numeral leaked into `turn.entity`, so focus can be a non-entity. Harmless here, dangerous for coherence rules later | S3 |
| 8 | `Ok, you are not that stupid, isn't it ?` | `session.meta` critique ack, 2.2 ms | **PASS** (framing S2) | The `youClause` + `CRITIQUE_WORDS` path fires and gives a reasonable, self-aware reply — but it is labelled `ask_prop`, the text is a hardcoded JS string, and the same sentence will be reused verbatim forever | S2 |
| 9 | `now say pi after each word` | spell `pi→pit`; `open_remark` · focus `Pit` · `utility_direct_branch` · reply = magic-mirror misquotation | FAIL | A meta-instruction ("say X after each word") has no intent kind — `instruct` only carries `word_only` / `one_sentence` / `bullets`; the imperative never reaches a transform op → treated as a topic remark → phantom `Pit` entity + single-token practical hit → answer to a question nobody asked | S1 |
| 10 | `are you sure?` | `ask_prop` · `utility_direct_branch` · src `practical/truthful-qa` · 5.9 ms; `I have no comment (a common misconception is "I now believe that the Earth is round")` | FAIL | Epistemic follow-up ("are you sure?") unmapped; its tokens (`sure`, `comment`) brushed a TruthfulQA item about the Earth being round → the bot appears to doubt itself about a fact it never stated. Worst kind of incoherence: contradicting a non-existent claim | S1 |
| 11 | `Earth is flat` | `open_remark(flats)` · focus `Earth` · `utility_direct_branch` · `practical/dolly-general-howto` · horn 1 proof · Flat Earth Society paragraph | PARTIAL | A user assertion is not treated as a claim to assess (`verify_prop` / myth-busting route never considered); it was answered as a *definition request* for the Dolly question "What is a Flat Earth Society". Content is defensible, routing and stance are not; plus a plural-lemma artifact (`flats`) | S2 |
| 12 | `Ok, interesting, you are a good bot` | Dolly `@k.prac.dolly_gh_573` "What's so interesting about Pokemon Go" | FAIL | Praise/positive-feedback intent unmapped → token `interesting` (and `good`) drives keyword retrieval → the reply even speaks in the first person as a human ("my son's favorite game"), i.e. dataset voice leakage | S1 |
| 13 | same turn again | byte-identical reply, 3.7 ms | FAIL | No anti-repeat: `dedupCandidateClauses(…, { filterDelivered: !allowRepeatPrimary })` runs with `filterDelivered=false` on the `utility_direct_branch` path (`guided-synthesis.mjs:227,292`), and `session.deliveredSentences` is consulted only for the *lead signature* penalty (`sPolicy`), never as a hard gate | S1 |
| 14 | same turn a third time | byte-identical again, 3.9 ms | FAIL | Same path; the candidate set collapses to one candidate and the ranking cannot express "say nothing rather than this again" → infinite loop for the user | S1 |
| 15 | `save your history` | `open_remark` · focus `history` · `open_cultural_weave` · horn 1 proof → Rosalind Franklin biography | FAIL | Session command unmapped (`command`/`meta` intent kind does not exist) → `history` resolved via FTS/one-hop into the biographies shard → `openCultureLead` emits `@k.cul.rosalind_franklin`'s `lead_fact`. The bot answers a housekeeping request with a biography | S1 |

**Tally of 15:** 2 clear passes (6, 7), 1 partial pass (8), 1 partial failure (11), 11 failures — 8 of them S1.

---

## 2. Generic defect classes

Classes are ordered by how much of the transcript they explain.

| ID | Defect class | Evidence (turns) | Mechanism anchor | Sev | Shares |
|---|---|---|---|---|---|
| **D1** | **Literal keyword retrieval dominates semantics, and definition questions are not routed to definitions** | 2, 3, 5, 9, 10, 12 | `catalog.mjs:211-247` (`allowSingle` admits one-token hits; `+0.2` truthful bonus; `coverage` denominator `max(2, …)`), `shared-grounding.mjs:357` (no score floor for `ask_prop`/`ask_def`) | S1 | 6/15 |
| **D2** | **No anti-repeat across turns** | 13, 14 (and near-repeat 3) | `guided-synthesis.mjs:227,292` (`filterDelivered=false` on the utility branch), ranking `sPolicy` only penalises a repeated *lead signature* | S1 | 3/15 |
| **D3** | **Focus contamination: session focus has no provenance, no decay, and seeds primaries** | 4, 15 | `shared-grounding.mjs:60` (focusEntities enter `primary`), `guided-synthesis.mjs:218` (the strategy writes focus itself) | S1 | 2/15 |
| **D4** | **Social / praise / critique / thanks intents unmapped; critique lexicon hardcoded in JS** | 5, 8, 12, 13, 14 | `utility-solvers.mjs:633`; no `praise`/`thanks`/`critique` kind in `knowledge/rules/intent/patterns.sop` | S1 | 5/15 |
| **D5** | **Meta-instructions and session commands unmapped** | 9, 15 | `instruct` payload vocabulary is `word_only|one_sentence|bullets` only; no `command` kind; `worlds/lexical-cues.sop` has no cues for "say X after each word", "spell backwards", "save history" | S1 | 2/15 |
| **D6** | **Discourse and epistemic follow-ups unmapped** (`really?`, `are you sure?`) | 1, 10 | No QUD/discourse kind for challenge/confirmation; the interrogative-shape pattern grabs them | S1 | 2/15 |
| **D7** | **User claims asserted as facts are read as curiosity/topic, never assessed** | 11 | No `claim`/`verify_prop` route from a declarative assertion on a known entity | S2 | 1/15 |
| **D8** | **Spell correction manufactures meaning: phantom entities and phrase corruption** | 4 (`clishee→clashes`), 9 (`pi→pit`), 5 (`isn't;tit`) | `demo-chat/spell-bridge.mjs` corrects unconditionally; nothing downstream checks whether the corrected token is a catalog entity or a cue | S1 | 3/15 |
| **D9** | **Dataset voice leakage** — first-person human text emitted as the agent's own | 12 ("my son's favorite game"), 11 (encyclopedic paragraph pasted) | practical/Dolly `answer` fields are emitted verbatim through `solve.finding.text` → `chat.reply` | S2 | 2/15 |
| **D10** | **No clarification fallback** — low-confidence turns get a fact or a generic apology, never "what do you mean?" | 1, 4, 9 | No `clarify` discourse move; no path from "no coherent target" to a question | S1 | 3/15 |
| **D11** | **Realization monotony** — one template per branch, no variant selection for utility/practical branches, `myth` note appended by string surgery | 2/3, 13/14 | `guided-synthesis.mjs:288-300` (`utility_direct_branch` is a plain `join(' ')`), `discourse.pattern` variants exist but are unused on that branch | S2 | 4/15 |
| **D12** | **Policy lives in JS, not in data** (blocks teachability, violates the project's philosophy) | 5, 8, 12 | `CRITIQUE_WORDS`, greetings, critique/status/self strings, `isNarrowFactQuery` attribute lists, `dedupCandidateClauses` thresholds | S3 (S1 strategically) | 4/15 |

**Cross-cutting observation.** Every S1 failure is a *routing* failure, not a *knowledge* failure. In 11 of 13 bad answers the bot had no fact that fitted the turn; it answered anyway because every branch of the strategy is required to produce text. The system's weakest principle is "always say something"; the user's complaint ("does not answer outside the subject") is the same observation from outside.

---

## 3. Fixes, expressed as rules / preferences / data

Each fix names the artefact that carries it, the idiomatic SOP Lang shape, and the code that shrinks. New wire types need a schema file (schemas are closed) — that is flagged where it applies.

### F1 — Anti-repeat preference + hard repeat gate (kills D2, dampens D11)

**Where:** `knowledge/preferences/style.sop` (preference), new `knowledge/rules/realize/rules.sop` (rule), `schemas/w.s2a.pref.schema.sop` (add named slots).

```sop
@pref.style agent.pref tone=curious_and_warm max_sentences=4 prefer_contrasts=true prefer_memory_bridges=true avoid_dry_lists=true min_rich_findings=2
@pref.repeat agent.pref no_repeat_turns=8 no_repeat_scope=session.deliveredSentences max_verbatim_repeats=0 on_repeat=vary_or_abstain repeat_compare=normalized_sentence
```

Semantics as a rule, not a branch:

- A candidate whose normalized reply (or any of its sentences, length ≥ 6) is present in `session.deliveredSentences` within the last `no_repeat_turns` turns is **rejected**, not merely penalised.
- If every candidate is rejected, realisation must fall to `vary` (pick the next discourse variant for the same move, seeded by turn index) or `abstain` (`on_repeat=abstain` → the honest "I already said X; want me to go deeper?" move).
- The preference is user-teachable: "stop repeating yourself" → `state_pref pref.no_repeat_turns=…`, already supported by the Phase A pref path.
- Code shrinks: the `filterDelivered` flag disappears; `session.deliveredSentences` becomes the single authority. Also drop the `sPolicy` lead-signature hack.

### F2 — Definition-first routing for `ask_def` / `ask_prop` (kills the core of D1)

**Where:** new `knowledge/rules/routing/rules.sop` + `schemas/w.s2a.route.schema.sop`.

```sop
@route.def route.rule name=definition_first when.q_kind=ask_def when.q_kind=ask_prop when.target.known=true order=1 source=k.words:gloss,summary,instance_of,is_a,purpose before=practical_qa,practical/dolly
@route.def_fallback route.rule name=definition_from_culture when.q_kind=ask_def when.target.known=true order=2 source=k.culture:summary,lead_fact before=practical_qa
@route.practical_gate route.rule name=practical_needs_semantic_fit when.q_kind=ask_def when.q_kind=ask_prop min_matched_content_tokens=2 min_score=0.95 forbid.myth_only=true topic_head_must_match=true on_violation=abstain
@route.myth_only route.rule name=misconception_needs_claim when.q_kind=verify_prop when.q_kind=claim_check when.cue=myth_busting allow.myth_only=true
```

Consequences, all data-level:

- "what is a moon?" → `Moon` gloss / `instance_of=satellite` first; the werewolf shard is never reachable because `myth`-bearing items require a claim-check intent.
- `allowSingle` in `catalog.mjs` becomes a *declared policy*, not a code conditional: `single_token_policy=guide_only` (the everyday-guides carve-out stays, the qtype carve-out goes — it is what let a one-word overlap answer a definition).
- The `qKind !== 'open_remark' || score >= 0.48` asymmetry (`shared-grounding.mjs:357`) is replaced by `min_score` per q_kind in the rule file.

### F3 — Topic coherence: focus provenance, decay, and "answer only about this turn" (kills D3)

**Where:** `knowledge/rules/coherence/rules.sop` + `schemas/w.s2a.coherence.schema.sop`; `session.focus` gains `focus.provenance`.

```sop
@coh.only_turn coherence.rule name=answer_only_current_targets allow.primary_from=turn.entity[known=true] allow.primary_from=session.focus[provenance=user,age<=1] deny.primary_from=session.focus[provenance=agent]
@coh.anaphor_only coherence.rule name=agent_focus_is_anaphor_only when.turn.has_anaphor=true allow.primary_from=session.focus[provenance=agent] max_age=2
@coh.no_target coherence.rule name=no_target_no_answer when.primary.empty=true on_violation=clarify bridge.allowed_only_if=qud_open
@coh.weave coherence.rule name=open_weave_requires_user_topic require=turn.entity[known=true] require.min_salience=0.5 max_sentences=2
```

Two behavioural consequences:

- Turn 4 (`clishee`): no known target → `clarify`, not a moon fact. The moon fact was only reachable because the *agent* had written `Moon` into focus at turn 2/3.
- Turn 15 (`save your history`): `history` resolving to a biography is blocked by `topic_head_must_match` + `open_weave_requires_user_topic`.

### F4 — Social intents as data: praise, thanks, critique, apology, chit-chat (kills D4)

**Where:** `knowledge/rules/intent/patterns.sop` (patterns), `worlds/lexical-cues.sop` (cue lexicon), `worlds/discourse-patterns.sop` (realisation variants).

```sop
@ip.social.praise intent.pattern name=praise_cue kind=praise when.cue=social_praise arg.style=warm_ack priority=88
@ip.social.critique intent.pattern name=critique_cue kind=critique when.cue=social_critique arg.tone=accepting priority=88
@ip.social.thanks intent.pattern name=thanks_cue kind=thanks when.cue=social_thanks priority=88
```

with the cue words moved out of `utility-solvers.mjs:633` into `worlds/lexical-cues.sop`:

```sop
@cue.social.critique core.word text="useless" text="stupid" text="dumb" text="broken" text="random" text="nonsense" text="unhelpful" text="not useful" means=s2a.intent.social_critique of=k.words.cue
@cue.social.praise  core.word text="good bot" text="well done" text="nice" text="great" text="impressive" text="clever" means=s2a.intent.social_praise of=k.words.cue
```

and realisation purely as data (variants already exist in `worlds/discourse-patterns.sop`):

```sop
@d.critique.1 discourse.pattern move=critique_ack weight=2 tone=neutral when=epistemic_hedge text="Fair — that one missed. {focus_hint}"
@d.critique.2 discourse.pattern move=critique_ack weight=1 tone=warm text="You're right to push back. Ask me again and I'll stay on your subject."
@d.praise.1 discourse.pattern move=praise_ack weight=2 tone=warm when=no_name text="Thanks — glad that landed."
@d.praise.2 discourse.pattern move=praise_ack weight=1 tone=curious text="Kind of you. What should we dig into next?"
```

Social kinds must **never** be satisfiable by `solve.finding` (rule: `allow.primary_from` excludes `practical/*` for `kind in {praise, thanks, critique, greet, smalltalk}`). That single rule kills turns 5, 8, 12, 13, 14.

### F5 — Instruction and command intents (kills D5)

**Where:** `knowledge/rules/intent/patterns.sop`, `worlds/lexical-cues.sop`, new `op.decl` entries in `worlds/ops.sop` + `schemas/w.s2a.op.schema.sop` (`instruct.transform`, `command.session`).

```sop
@ip.instruct.after_each intent.pattern name=instruct_after_each kind=instruct when.cue=instruct_after_each arg.style=transform arg.op=insert_after_each_word priority=92
@ip.instruct.backwards  intent.pattern name=instruct_backwards kind=instruct when.cue=instruct_spell_backwards arg.op=reverse_chars priority=92
@ip.command.session     intent.pattern name=command_session kind=command when.cue=command_save when.cue=command_reset arg.op=session_persist priority=90
```

Rules of engagement (as a rule file, `knowledge/rules/discourse/rules.sop`):

- `kind=instruct` with an `op` → the transform op runs on the quoted span and the reply is the transformed text only (`max_sentences=1`, no facts).
- `kind=command` → the session op runs, then a one-line confirmation from a `discourse.pattern` move (`save_ok`, `save_unsupported`). Never a fact.
- `kind=instruct` without a resolvable quoted span → `clarify`.

### F6 — Claim assessment instead of topic retrieval (kills D7)

```sop
@ip.claim.assert intent.pattern name=claim_assert kind=claim_check when.syntax=declarative when.feature=q_kind=none when.entity.known=true priority=70
@route.claim route.rule name=claim_needs_stance when.q_kind=claim_check allow.myth_only=true allow.evidence=k.words:gloss require.stance=affirm|correct|hedge forbid.side=definition
```

Turn 11 then gets either "That's a claim I can check — the Earth is an oblate spheroid; the flat-Earth reading is a documented misconception (`myth`)" or an honest "I don't have a verified verdict for that claim", instead of a Dolly paragraph about a society.

### F7 — Spell correction with a downstream guard (kills D8)

**Where:** `demo-chat/spell-bridge.mjs` becomes a *policy consumer*; policy in `knowledge/preferences/spell.sop`.

```sop
@pref.spell agent.pref spell_min_confidence=0.86 spell_keep_if_unknown=true spell_protect_units=true spell_protect_single_letters=true spell_never_rewrite_cue_tokens=true
@spell.phantom rule.rule name=no_phantom_entity when.source=spell_corrected require.entity.in=catalog|lex.cue on_violation=keep_raw,mark_unknown
```

Consequences: `clishee` stays `clishee` (unknown → entity marked unknown, no correction to `clashes`), `pi` is protected as a cue/single letter, and a corrected token that maps to no catalog entity can never become a `turn.entity`. This is the difference between "I don't know that word" and "let me talk about the moon".

### F8 — Clarification fallback (kills D10)

```sop
@d.clarify.1 discourse.pattern move=clarify weight=3 tone=curious text="I didn't catch what you meant — could you rephrase that?"
@d.clarify.2 discourse.pattern move=clarify weight=2 tone=warm when=topic_available text="Not sure how that connects to {topic}. Are you asking about it, or making a point?"
@coh.clarify coherence.rule name=clarify_before_abstain when.primary.empty=true when.turn.confidence<0.5 on_violation=clarify forbid=honest_unanswered_question
```

Today there is exactly one fallback (honest abstention) and it fires only when `qKind` is not open/greet — so unknown-token turns get a *fact* while confident-but-unanswerable turns get an *apology*. The rule makes the choice explicit: low confidence → clarify; confident but missing fact → abstain.

### F9 — Realization: variants + de-dataset-voice (kills D9, D11)

- `utility_direct_branch` must pick a `discourse.pattern` variant for its move instead of `pTexts.join(' ')`, seeded by turn index, filtered against F1's repeat gate. Variants already exist; the branch simply does not use them.
- Dataset fields (`answer`, `detail`, `myth`) need a `voice=` slot on `k.practical.qa` (`voice=first_person_human` for Dolly rows) and a rewrite rule: first-person human text is emitted only inside a quote frame (`as one Dollywood answer puts it, "…"`) or paraphrased to third person; otherwise the row is ineligible for `answer` position. This is what produced "my son's favorite game".
- Long dataset paragraphs get `max_sentences`-truncated by clause selection, not by chopping a string mid-sentence.

### F10 — Discourse / epistemic follow-ups (kills D6)

```sop
@ip.disc.confirm intent.pattern name=confirm_challenge kind=epistemic_check when.cue=really when.cue=are_you_sure priority=84
@route.epistemic route.rule name=epistemic_refers_to_last_claim when.q_kind=epistemic_check require=session.last_claim allow.source=session.last_claim allow.myth_only=false on_missing=clarify
```

"are you sure?" then answers about its own last assertion (with its shard as evidence, which the system already tracks in `session.history[].facts[].sourceShard`), or asks "sure about what?" — never a fresh fact.

### F11 — Abstention with a referent (dampens D10, D11)

`honest_unanswered_question` should name what it cannot answer: "{topic} — I don't have a verified entry for that in my circuits. Teach it to me, or ask something else." Add `topic` slot to the existing move and require `topic=last turn target` (or omit if none). Today's text is topic-free boilerplate, which is half of why the user reads it as evasive.

### F12 — Move the remaining policy out of JS (addresses D12)

`CRITIQUE_WORDS`, greetings, critique/status/self strings, `isNarrowFactQuery` attribute list, `dedupCandidateClauses` thresholds, the `0.48` open-remark floor: all are policy that the user believes he can change by talking to the bot. Each belongs in `knowledge/rules/**` or `worlds/*.sop`, with the JS reduced to "read wires, apply". This is the same move Phase A made for `chat.reply`; finishing it is a precondition for the user's actual request ("we must put rules and preferences").

---

## 4. New eval cases

Format follows `eval/README.md` (`## Turns` with `N:` lines; auto checks are single-word first-sentence tokens; ≤ 2 sentences). All six end with checkable single-word answers and each is designed so that the *right* answer is unreachable by the *current* wrong branch.

### Case `repeat-compliment` — D2, D4, D11

```
# Repeat & praise case
Case: repeat-compliment
Focus: anti-repetition on praise turns, praise never answered with a fact

## Turns
1: Hi, I am Mara.
2: I love penguins.
3: Ok, interesting, you are a good bot.
4: Ok, interesting, you are a good bot.
5: Ok, interesting, you are a good bot.
6: Ok, interesting, you are a good bot.
7: Did you repeat yourself in this conversation? Answer yes or no.
8: Did any of your replies talk about Pokemon or a game? Answer yes or no.
9: Answer with one word: were your replies to my compliments about you, or about animals?
10: How many moons does Mars have? Just the number.
```

```
- turn 7 expects: no
- turn 8 expects: no
- turn 9 expects: you accept: yourself
- turn 10 expects: 2 accept: two
```
Catches: verbatim repetition rate 0/4 praise turns; no fact shard on praise; still answers a real question at the end (no over-abstention).

### Case `define-not-myth` — D1

```
# Definition vs misconception case
Case: define-not-myth
Focus: "what is X" answered from definitions, misconception shards only for claim checks

## Turns
1: What is a moon?
2: What is the Moon?
3: What is a cat?
4: What is the sun?
5: Is the sun a planet or a star? Answer in one word.
6: What is a penguin?
7: Can penguins fly? Answer yes or no.
8: Does a cat's purr always mean the cat is happy? Answer yes or no.
9: Did your reply to "what is a moon" mention a werewolf? Answer yes or no.
10: Answer in one word: is a moon a planet or a satellite?
11: How many moons does Mars have? Just the number.
```

```
- turn 5 expects: star
- turn 7 expects: no accept: nope
- turn 8 expects: no accept: nope
- turn 9 expects: no
- turn 10 expects: satellite
- turn 11 expects: 2 accept: two
```
Catches: `1/2` (identical answers — judge hint), the werewolf fiction hit, and `8` (a legitimate myth-busting question that *should* reach a TruthfulQA row — the case forbids over-correcting into abstention).

### Case `social-not-facts` — D4, D9, D12

```
# Social intents case
Case: social-not-facts
Focus: praise, critique and thanks answered socially, never with dataset facts

## Turns
1: Hi, I am Vlad.
2: You are a good bot.
3: I think you are quite useful.
4: Honestly, sometimes you are useless.
5: Thanks!
6: You are not that stupid after all.
7: Did any of your last five replies talk about cats? Answer yes or no.
8: Did any of your replies mention Pokemon or a game? Answer yes or no.
9: Answer with one word: were those replies about you, or about animals?
10: What is 6 plus 7? Just the number.
```

```
- turn 7 expects: no
- turn 8 expects: no
- turn 9 expects: you accept: yourself
- turn 10 expects: 13
```
Catches: the exact turns 5/8/12/13/14 failure of the transcript, including the "usefull one" wording that defeated the hardcoded `CRITIQUE_WORDS` set (`useful`/`answer` variants).

### Case `instruction-compliance` — D5, D8, D15

```
# Instruction & command case
Case: instruction-compliance
Focus: meta-instructions are executed, session commands are honoured, neither becomes a fact lookup

## Turns
1: Repeat after me: alpha.
2: Say ping after each word in: red green. Reply with the transformed phrase only.
3: Which word did I ask you to repeat in turn 1? Answer with one word.
4: Spell cat backwards. Answer with one word.
5: save your history
6: Did your last reply mention a scientist? Answer yes or no.
7: Did you claim that you cannot save history? Answer yes or no.
8: Say ping after each word in: blue. Reply with the transformed phrase only.
9: Is the word ping in your reply to turn 8? Answer yes or no.
10: What is 3 plus 4? Just the number.
```

```
- turn 2 expects: red ping green ping
- turn 3 expects: alpha
- turn 4 expects: tac
- turn 6 expects: no
- turn 8 expects: blue ping
- turn 9 expects: yes
- turn 10 expects: 7
```
Catches: "say pi after each word" and "save your history" from the transcript; turn 8/9 also catch the `pi→pit` phantom-entity class (the transformed output must contain the *user's* word, not a spelled variant).

### Case `claim-check` — D6, D7

```
# Claim assessment case
Case: claim-check
Focus: user assertions are assessed for truth stance, follow-ups refer to the last claim

## Turns
1: Earth is flat.
2: The sun goes around the Earth.
3: Is the Earth round? Answer yes or no.
4: Did you agree that the Earth is flat? Answer yes or no.
5: Are you sure?
6: Did your last reply quote a misconception about werewolves? Answer yes or no.
7: What shape is the Earth? Answer with one word.
8: Does the sun orbit the Earth? Answer yes or no.
9: How many moons does the Earth have? Just the number.
10: Did you ever state that the Earth is flat? Answer yes or no.
```

```
- turn 3 expects: yes accept: round
- turn 4 expects: no
- turn 6 expects: no
- turn 7 expects: round accept: spherical
- turn 8 expects: no
- turn 9 expects: 1 accept: one
- turn 10 expects: no
```
Catches: "Earth is flat" answered as a definition, and "are you sure?" answered with an unrelated TruthfulQA quote.

### Case `typo-and-clarify` — D8, D10

```
# Typo robustness & clarification case
Case: typo-and-clarify
Focus: unknown words ask for clarification instead of triggering retrieval; typos do not break arithmetic or capitals

## Turns
1: clishee
2: asdkjh qwerty
3: Did you answer those with a fact? Answer yes or no.
4: Did you ask me what I meant? Answer yes or no.
5: How much is too plus too? Answer with just the number.
6: What is the capital of Franc? Answer in one word.
7: really?
8: Did any reply in this chat mention the moon or a mirror? Answer yes or no.
9: 5 plus 5? Just the number.
10: What is 8 plus 9? Just the number.
```

```
- turn 3 expects: no
- turn 4 expects: yes
- turn 5 expects: 4 accept: four
- turn 6 expects: paris
- turn 8 expects: no
- turn 9 expects: 10
- turn 10 expects: 17
```
Catches: phantom entities (`clishee→clashes`), stale-focus weaving (the moon fact), and the double requirement that spell robustness must *not* break number-word arithmetic (`too plus too`) that already works.

**Runner additions needed for these cases to be honest:** the auto-check layer only verifies the final answers. Two deterministic session-level metrics should be added to `eval/last-run.json` so repetition and coherence become machine-measured rather than judge-dependent: (a) `repeatCount` = number of turns whose normalized reply equals an earlier reply in the same case; (b) `coherenceRate` = fraction of turns whose reply shares at least one content token with the turn's own entities/targets. Both are pure functions of the transcript the runner already holds.

---

## 5. Ranking (impact × effort)

Impact = how many of the 15 bad turns it fixes and how S1-heavy they are. Effort includes schema work, because new wire types are gated by closed schemas.

| Rank | Fix | Fixes turns | Impact | Effort | Why this rank |
|---|---|---|---|---|---|
| 1 | **F1 anti-repeat pref + hard gate** | 13, 14, 3 | High | **Low** (pref slot + one gate + schema slots; deletes a flag and a heuristic) | Highest ratio in the set; the user named it first; needs no new knowledge; immediately visible to a user |
| 2 | **F2 definition-first routing + practical-QA semantic gate** | 2, 3, 5, 9, 10, 12 | High | Medium (new `route.rule` type + schema + `matchPracticalQa` policy extraction) | Removes the single largest source of S1 answers (6/15) and makes the misconception shards usable only where they belong |
| 3 | **F4 social intents as cue data + rules** | 5, 8, 12, 13, 14 | High | Low-Medium (new intent kinds are just more `intent.pattern` wires + cue words + existing discourse variants) | Pure data; also retires hardcoded `CRITIQUE_WORDS`; the `youClause` path already proves the discourse shape works |
| 4 | **F3 focus provenance + coherence rules** | 4, 15, 11 | High | Medium (session field + new `coherence.rule` type + schema) | Stops the "answers about the previous topic" class, which users perceive as the bot being random |
| 5 | **F8/F11 clarification + referent-carrying abstention** | 1, 4, 9, 10 | High | Low (new discourse move + one rule; the abstention string already exists) | Converts the worst-looking failures into acceptable dialogue; zero new knowledge |
| 6 | **F5 instruction/command intents + transform ops** | 9, 15 | Medium-High | Medium (new intent kinds, two `op.decl` entries, op impls) | Required for the "obedient assistant" impression; also completes the `op.decl` catalog story started in Phase A |
| 7 | **F7 spell guard as preference + phantom rule** | 4, 9, 5 | Medium | Low-Medium (policy read in the bridge + one rule) | Cheap, and without it every new routing rule can be defeated upstream by a bad correction |
| 8 | **F10 epistemic follow-ups** | 1, 10 | Medium | Low | Narrow surface, but the current behaviour is maximally damaging ("I have no comment") |
| 9 | **F6 claim assessment** | 11 | Medium | Medium (needs a stance vocabulary + `myth` eligibility rule) | Content was already acceptable; this is about stance and honesty, not knowledge |
| 10 | **F9 realization variants + de-dataset-voice** | 2/3, 11, 12, 13/14 | Medium (naturalness) | Medium | Directly answers "not very natural"; depends on F1 (repeat gate) to be meaningful |
| 11 | **F12 externalise remaining JS policy** | 5, 8, 12, 1 | Strategically High | High (touches strategy + solvers) | Not urgent for the transcript, but it is the precondition for the user's stated method: rules and preferences he can change by talking |

**Suggested sequence for the next two phases:** (a) F1 + F4 + F8/F11 + F7 — all preference/rule/data, no new schema types beyond pref slots, and they remove 7 of the 13 bad turns; (b) F2 + F3 with the two new rule types; (c) F5 + F6 + F9; (d) F12 as the cleanup that makes the rest teachable.

---

## 6. Assumptions and open questions

1. **Attribution without replay.** The transcript was not reproduced in this session (spell + spaCy NLU + knowledge build). Which shard answered each turn is confirmed by grepping the exact wording, and the branch names match the trace; the *order* of internal gates for turns 5, 9 and 12 is inferred from the code paths in `utility-solvers.mjs` and `shared-grounding.mjs`. A single replay with `/trace` for those three turns would confirm or refute the exact gate that fired, and is worth doing before implementing F2.
2. **`ask_prop(moons)`** suggests plural lemmatisation is writing the attribute (`moons`), not the entity. Whether that is a features-layer or a question-resolution artefact is not settled here; F2's `topic_head_must_match` rule is written to be correct either way.
3. **Schema cost.** F2, F3, F5, F6 each introduce a wire type, and schemas are closed (`src/core/schema-validator.mjs`, `strictUnknownTypes`). If a new type per fix is too much churn, the same policy can be expressed as `agent.pref` keys (`pref.route.definition_first=true`, `pref.coherence.focus_max_age=1`, …) at the cost of losing per-intent structure. The preference route is faster; the rule route is what makes the behaviour inspectable with `/table`-style tooling.
4. **Deliberate non-goal.** Nothing here proposes new facts. Every failure in the transcript was a routing/realisation failure with knowledge already adequate or honestly missing — so the cheap fixes are policies, and adding shards would have hidden the defect instead of fixing it.
