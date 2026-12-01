# Judge v2 — aggregate (75 slots, complete transcripts)

Run judged: `eval/last-run.md` of 2026-12-01T21:52:19Z, seed 101, nlu spacy.
Evidence: `eval/judge/tasks/<case>.<strategy>.md` (full turn-by-turn transcripts + auto checks + case focus),
plus `eval/cases/<case>/chat.md`/`expected.md` for intended scripts and style preferences stated mid-chat.
Scores are integers 1-10 per slot, per `eval/judge/scores-v2/<case>.json`. Averages are `sum/15`.

## Per-strategy averages

| strategy | naturalness | correctness | auto checks |
| --- | --- | --- | --- |
| decision-table | 60 / 15 = **4.00** | 65 / 15 = **4.33** | 30/65 = 46% |
| beam-kernel | 55 / 15 = **3.67** | 60 / 15 = **4.00** | 28/65 = 43% |
| horn-regression | 54 / 15 = **3.60** | 58 / 15 = **3.87** | 28/65 = 43% |
| guided-synthesis | 62 / 15 = **4.13** | 60 / 15 = **4.00** | 32/65 = 49% |
| episodic-qud | 60 / 15 = **4.00** | 60 / 15 = **4.00** | 32/65 = 49% |

Ranking: guided-synthesis leads on naturalness (62), decision-table leads on correctness (65),
horn-regression is last on both. The spread is 0.53 on naturalness and 0.46 on correctness —
small, because after Phase B the five strategies share the reply path and most of the damage is
common, not strategy-specific.

## What drives each strategy

**decision-table — nat 4.00 / corr 4.33**
- Best correctness of the five: it resists the "paste a dataset paragraph" reflex that costs the others
  points, e.g. `repeat-compliment` turns 3-6 leave the praise run social while `beam-kernel`/`guided-synthesis`
  paste definitions nearby, and `social-not-facts` turns 2-6 stay fact-free.
- Its signature defect is *definitional drift on the pivot noun* (D1): `math-utility` turns 2/7/12/13 gloss
  "staff", "euro", "percent" and even "what money eats" instead of computing, and `qud-followup` turn 4 defines
  Mercury as "a heavy silvery toxic bivalent metallic element" where a size comparison was asked.
- Second signature defect: the same "I've said what I have on X without repeating myself" line recurs verbatim
  (`qud-followup` turns 11 and 15), which is D11 monotony generated *by* the anti-repeat guard.
- Weakest cases: `claim-check` and `instruction-compliance` at 2/2 and 3/3 — when a case is a constraint test the
  strategy stops answering altogether, so both scores collapse to the floor of the rubric.

**beam-kernel — nat 3.67 / corr 4.00**
- Strongest at plain factual turns: `smoke` 7/6 and `qud-followup` 5 correctness with the right moon counts at
  turns 3/6/9/17, the correct diameters at turn 7, and a correct Neptune-vs-Mars comparison at turn 19.
- Costs its naturalness by appending the *same* context clause to consecutive answers (D2): `qud-followup` turn 2's
  crater sentence reappears verbatim at turn 3, then the Mars soil sentence at turns 6, 17 and 19; `typo-and-clarify`
  turn 8 chains "don't record the moons of reply … chat … mirror".
- Also the slot that over-explains right after a one-token request (`typo-and-clarify` turn 5, four sentences for a
  number; `smoke` turn 4 appends the Mars soil clause after "2").
- Weakest cases: `claim-check` 2/2 and `instruction-compliance` 3/3, same collapse as decision-table.

**horn-regression — nat 3.60 / corr 3.87**
- Last on both axes, but not for a single dramatic reason: it inherits beam-kernel's clause repetition
  (`typo-and-clarify` byte-identical, `social-not-facts` turn 6 doubled realization) and adds a *fact-pasted-on-a-
  social-turn* failure the others avoid (`social-not-facts` turn 7 cats, `repeat-compliment` turn 2 penguins, `smoke`
  turn 2 "the rules verify that one").
- Its one genuinely better slot is `qud-followup` (nat 4), where it produces no stray clauses.
- The deadpan-but-wrong lines are its worst look: `memory-preferences` turn 6 answers "I also love sea shanties" with a
  pirate poem, turn 13 answers a tide question with Buzz Aldrin.

**guided-synthesis — nat 4.13 / corr 4.00**
- Highest naturalness: its clarify reprimand is the warmest of the five ("teach me the rule or the fact in chat",
  `typo-and-clarify` turns 3/4) and it is the only slot that rotates the compliment variants with no verbatim repeat
  (`repeat-compliment` turns 3-6 all distinct).
- Its own signature defect is the *"Recorded: <user sentence>"* echo (D11) where an answer belongs:
  `math-utility` turns 3/7, `memory-preferences` turns 6/8, `qud-followup` turn 12 ("Yes — recorded: So the running
  order is…"), `social-not-facts` turn 9.
- It is also the slot that answers a question with a different question's answer: `qud-followup` turn 4 replies to
  the size comparison with Mercury's crater sentence, and `math-utility` never computes before turn 18.
- Best case: `define-not-myth` 6/5 — with episodic-qud it is one of the two slots that reach the misconception row
  at turn 8 ("A cat's purr can signify many emotions, including both happiness and anxiety"), where decision-table
  abstains on the year of a penguin.

**episodic-qud — nat 4.00 / corr 4.00**
- In practice guided-synthesis's twin: identical transcripts on 9 of 15 cases (`claim-check`,
  `instruction-compliance`, `define-not-myth`, `math-utility`, `memory-preferences`, `repeat-compliment`, `smoke`,
  `social-not-facts`, `typo-and-clarify`); on the other six they differ by a clause or a word.
- Therefore its scores match guided-synthesis exactly on 13 of 15 cases and trail it by one on the other two —
  `astronomy-venus` (3/4 vs 4/4) and `culture-romania` (4/5 vs 5/5).
- Where it diverges from its twin it is slightly worse: `qud-followup` turn 4 gives Earth's diameter and an oceans
  aside, and `repeat-compliment`/`social-not-facts` fall back on the same "does" gloss.
- No distinct strength of its own is visible in these 15 transcripts; its value is not separable from the shared path.

## Convergence across strategies

Comparing transcript bodies (ignoring each task file's header) only 12 of the 75 slots are exact duplicates:

| case | identical slots | the rest |
| --- | --- | --- |
| claim-check | decision-table == horn-regression · guided-synthesis == episodic-qud | beam-kernel separate |
| instruction-compliance | beam-kernel == guided-synthesis == episodic-qud | decision-table, horn-regression |
| typo-and-clarify | beam-kernel == horn-regression · guided-synthesis == episodic-qud | decision-table |
| define-not-myth, math-utility, memory-preferences, repeat-compliment, smoke, social-not-facts | guided-synthesis == episodic-qud | the other three |
| the remaining 6 cases | none | — |

Guided-synthesis and episodic-qud share a transcript on 9 of 15 cases, so episodic-qud carries almost no
independent evidence. Everything else is "near-identical": the same branches, the same defects, one clause apart.
Roughly a third of the 75 slots therefore repeat each other. The post-Phase-B common `chat.reply` path is doing the
talking, and the strategy name predicts very little — any recalibration should attribute those losses to the shared
realization layer, not to individual strategies.

## Disagreements with the strict checker

The auto checks are exact-token checks on a few turns. They and the judge disagree systematically in both
directions; these are the slots that matter.

- **Auto full marks, correctness low — `myth-busting`, all five slots (auto 3/3, corr 3-4).** Turns 18/19/20 are
  answered correctly and contain "pass"/"blue"/"unclear", so the checker is satisfied; but turns 5-13 never correct
  a single myth (blue veins, fortune cookies, seven-year gum, goldfish memory); turns 5, 8 and 13 answer with a
deflection or pure filler instead.
  This is the clearest case of the checker measuring the wrong thing: 100% pass on a case the judge reads as failing.
- **Auto full marks, naturalness low — `animals-penguins` beam-kernel/horn-regression (auto 3/3, nat 3).** The three
  checked tokens are present but the surrounding turns are filler ("Want to stay with X or switch to something else?")
  and one stray context clause.
- **Auto 5/7, correctness only 4-5 — `qud-followup`.** The five numbers and "Neptune" are all produced, so the checker
  reads 71%; the judge still discounts because turn 12 confirms "Neptune is the coldest planet" with an unrelated moon
  count (D7, claim confirmed without checking — the failure the turn exists to expose) and turns 4/10/16 answer size
  questions with glosses or deflections.
- **Auto 3/3, correctness 5-6 — `culture-romania` decision-table/guided-synthesis/episodic-qud.** "Romania", "1938",
  "Holy Roman Empire" all land, but in the decision-table slot turns 4, 6 and 10 are fillers or hedges, so the graded
  case is weaker than the checker suggests.
- **Auto 1/7, correctness 2 — `claim-check` and `instruction-compliance`.** Here the checker and the judge agree on the
  fact that these slots fail; the disagreement is only in magnitude — the judge does not go below 2 because the replies
  are abstentions, not inventions. Worth noting that a 1/7 checker score is *not* evidence of hallucination.
- **Auto low, correctness moderate — `typo-and-clarify` (auto 2/7, corr 5).** The two passes are on the arithmetic turns
  9/10. The behaviour the case was written for — turns 1/2/7 asking "could you rephrase that?" instead of weaving
  "clishee"→"clashes" — earned credit from the judge but is invisible to the checker, which only looks at the
  self-report turns 3/4/8.
- **Auto low, social behaviour good — `social-not-facts` (auto 1-2/4, corr 4-5) and `repeat-compliment` (auto 1/4,
  nat 5).** Turns 2-6 in both cases are answered socially with no dataset fact pasted — the original defect is gone —
  while the three self-report turns fail for lack of any introspection path. The judge credits the fix; the checker
  only sees the gap.
- **Auto low, correctness fair — `astronomy-venus` (auto 0-1/3, corr 4-5).** Checker wants specific tokens; the slots
  mostly abstain honestly or hedge, which the judge reads as 4-5 rather than as failure.
- **Proxy divergence worth flagging.** The no-LLM `nat*` proxy scores `instruction-compliance` at 7.3-7.5 and
  `claim-check` at 5.7-5.8; the judge, reading whole transcripts, gives 3 and 2. Fluent, clean sentences wrapped in a
  non-answer pass every sentence-level proxy there is. Treat `nat*` as a ceiling on fluency, not on conversation.

## Honesty notes

- Several slots in `math-utility`, `myth-busting` and `typo-and-clarify` are ambiguous in the same way: the reply contains
  the right token inside a wrong answer ("The answer to two plus two is four" for "too plus too", "Chinese is an any of
  the Sino-Tibetan languages" for the cookie origin). I scored the transcript as written, crediting the token only when
  the surrounding sentence was also about the question.
- The known gaps documented in the task files (self-report/introspection at `repeat-compliment` 8-10 and
  `social-not-facts` 7-9; set-of-three comparison at `qud-followup` turn 20; two-operand addition) are scored as real
  correctness losses, but they are *honest* losses — abstention or a gloss, never an invented fact — which is why no
  slot falls below 2 on correctness.
- No transcript was inferred or reconstructed; every turn cited above is in the corresponding task file.
