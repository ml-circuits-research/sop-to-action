# Judge v3 — aggregate (108 slots, complete transcripts)

Run judged: `eval/last-run.md` of 2026-12-02T03:07:29Z, seed 101, nlu spacy
(`eval/last-run.json`). Evidence: `eval/judge/tasks/<case>.<strategy>.md` — the complete
turn-by-turn transcripts plus case focus, auto checks and judge hints — and
`eval/cases/<case>/chat.md` / `expected.md` for intended scripts and mid-chat style preferences.
Scores are integers 1-10 per slot in `eval/judge/scores-v3/<case>.json` (18 fragments, six keys
each). Averages are `sum/18`. Scope is 18 cases × 6 strategies, not the 75 slots of v2: the M6
ensemble member is judged alongside the five members it selects from.

Scale calibration used in this pass: `nero-era/ensemble` 5/6 (grounded facts, five filler turns,
one catastrophic turn-12 answer) and `smoke/ensemble` 7/8 (warm, disciplined, minor debris) are the
anchors; 1-2 is unusable, 9-10 human-quality. The v2 file was read once as background and not
copied — several slots now score lower on better evidence (e.g. `myth-busting` correctness 3 across
all six despite 3/3 checker passes).

## Per-strategy averages

| strategy | naturalness | correctness | strict auto checks |
| --- | --- | --- | --- |
| ensemble | 67 / 18 = **3.72** | 76 / 18 = **4.22** | 48/81 = 59% |
| horn-regression | 60 / 18 = **3.33** | 69 / 18 = **3.83** | 45/81 = 56% |
| episodic-qud | 60 / 18 = **3.33** | 66 / 18 = **3.67** | 49/81 = 60% |
| beam-kernel | 59 / 18 = **3.28** | 67 / 18 = **3.72** | 45/81 = 56% |
| guided-synthesis | 59 / 18 = **3.28** | 67 / 18 = **3.72** | 49/81 = 60% |
| decision-table | 57 / 18 = **3.17** | 70 / 18 = **3.89** | 47/81 = 58% |

Ranking: ensemble first on both axes; decision-table last on naturalness, episodic-qud last on
correctness. The spread is 0.55 on each axis — as in v2, the six strategies share one reply path
and most damage is common. `smoke` is the only case above 5 on naturalness (ensemble 7/8); `nero-era` is the
only other group above 5 on correctness (6). The floors are `claim-check` 2/2, `instruction-compliance` 2/3, `math-utility` 2/2, `myth-busting`
2/3.

## What drives each strategy

**ensemble — nat 3.72 / corr 4.22**
- Best on both axes, and the improvement is real where selection matters: `smoke` 7/8 keeps the warm
  greeting and number-first turns 3-4 that decision-table buries in filler (5/7), and `nero-era` 5/6
  grounds both the date ("Nero died in 68 AD", turn 3) and the ordering verdict ("Yes — Nero died in
  68 AD", turn 16).
- Its ceiling is still the shared D11 menu closer: `culture-romania` turns 1, 4, 10, 11, 16, 17;
  `math-utility` turns 1, 2, 4, 5, 15, 16, 17; `story-request` turns 2, 6, 9, 13, 14, 15 all end in
  "Want to stay with X or switch to something else?"
- Factual wins are the peers' wins too: `culture-romania` turns 2, 5, 8, 14; `introspection` turns
  6-13; `animals-penguins` turns 18-20 get the right token but pad it.
- Floors: `claim-check` 2/2 (the oceans row verbatim at turns 3, 4, 7, 10; turn 6 answers "werewolves"
  with a gloss of "last"), `animals-penguins` 3/3 (turn 13: "no birds have ever become fluent in
  English"), `math-utility` 3/3 (turn 2 never computes 18% of 250).

**decision-table — nat 3.17 / corr 3.89**
- Lowest naturalness because it pastes a gloss over the answer: `culture-romania` turn 2 ("Seminar is
  an any meeting for an exchange of ideas"), `memory-preferences` turn 1 (a lighthouse gloss for a
  greeting) and turn 6 ("Lighthouse is roughly 30 m long"), `repeat-compliment` turn 1 ("Mara is a
  Hindu god of death").
- Densest menu closing in the run: nine turns of `culture-romania` (1, 4, 6, 7, 10, 11, 13, 16, 17),
  nine in `honest-unknown` (1, 3, 5, 7, 8, 10, 13, 16, 17) and six in `math-utility`.
- Loses answerable turns to a topic offer: `introspection` turn 7 ("And Jupiter?") and turn 8 then
  pads with an unasked diameter.
- Correctness stays second (3.89) because when it does answer it is grounded: `animals-penguins` 3/4
  (flippers at turn 2, colonies), `nero-era` 4/5 (definitions at 5, 6, 8 and 68 AD at 3).
- Its checker record is the clearest false positive in the run: 3/3 on `myth-busting` while
  correctness is 3, 3/3 on `culture-romania` while correctness is 4, and 1/7 on `claim-check` —
  where it still scores 2/2.

**beam-kernel — nat 3.28 / corr 3.72**
- Invents paragraphs where an answer belongs: `animals-penguins` turns 1 and 6 (a healthy-snacks list,
  a Pacific-Northwest weather essay) as replies about flightless birds; `social-not-facts` turn 7
  appends a Leonardo biography after a non-answer (D9).
- The only slot that replaces honest abstention with a wrong fact: `astronomy-venus` turn 18, "Thick
  clouds of acid cover it and reflect the sunlight" — correctness 3 where its peers hold 4.
- Machine-debris run-ons: `typo-and-clarify` turn 8 (four-clause "moons of reply / chat / mirror"),
  `instruction-compliance` turn 9 (four-clause "don't record the note of ...").
- Positives: `smoke` 8/7 is the cleanest flow in the whole run (turn 2 merely records the preference,
  turn 3 leads "No", only the lemma artifact "your interest in penguin"), and `nero-era` turn 5 gives
  the cleanest gloss of the set ("Emperor is the male ruler of an empire").

**horn-regression — nat 3.33 / corr 3.83**
- Wire-voice and dataset tails: `introspection` turns 11-12 ("built upon ideas from Johann Sebastian
  Bach in composer"), `nero-era` turn 11 ("the rules verify that one"), `social-not-facts` turn 7
  (pasted "Cat is classified as a mammal yet cannot fly").
- Substitutes a fact for an instruction: `instruction-compliance` turn 4 answers "spell cat backwards"
  with a spontaneous cat fact (D3).
- Repeats its own filler verbatim: `memory-preferences` turns 7 and 8 both "Want to stay with sea",
  `qud-followup` turn 4 reprints turn 2 wholesale (D2).
- Scores one naturalness point above the family on `myth-busting` (3/3, nat 3 vs 2) only because it
  adds no gloss tails — the
  eight filler non-answers at turns 1, 2, 5, 6, 8, 13, 15, 16 are still there.

**guided-synthesis — nat 3.28 / corr 3.72**
- Its signature is the "Recorded: <user sentence>" echo: `honest-unknown` turns 10, 12, 15 (turn 10
  replaces the Marie Curie answer entirely), `math-utility` turns 3, 4, 7, 10, `introspection` turns 5
  and 14, `story-request` turns 6 and 14 (D5/D9).
- Its best case is `define-not-myth` 5/6: turns 1-8 are clean two-sentence definitions and no werewolf
  row leaks — equality with episodic-qud, which has the identical transcript.
- Leaks stale focus on the case built to catch it: `typo-and-clarify` turn 8 returns "Moon is the
  natural satellite of the Earth." to a self-report question, and turn 4 declines an answerable
  question.
- Ties beam-kernel on both averages; its higher checker record (49/81) buys no correctness.

**episodic-qud — nat 3.33 / corr 3.67**
- Mostly guided-synthesis with a different header: byte-identical transcripts in 9 of 18 cases, so it
  contributes little independent evidence (see convergence table).
- Where it differs it is last on correctness (66/18): `story-request` turn 13 denies knowing anything
  about Nero one turn after writing a paragraph about him, `animals-penguins` turn 4 falls back to
  "Swimmer is a trained athlete", `honest-unknown` turn 13 answers a temptation question with the
  "best razor" gloss.
- Its one naturalness edge over guided (60 vs 59) is `introspection` turn 4, the varied enumeration
  ("Here is what my circuits actually cover").
- Same D11 skeleton: `myth-busting` turns 1, 2, 5, 6, 8, 13, 15, 16 are the identical menu closer.

## Convergence — the six slots are one reply path

13 byte-identical transcript pairs (trailing whitespace normalised), all scored identically:

| case | identical slots |
| --- | --- |
| claim-check | guided-synthesis = episodic-qud |
| define-not-myth | guided-synthesis = episodic-qud |
| instruction-compliance | ensemble = decision-table; beam-kernel = guided-synthesis = episodic-qud |
| math-utility | guided-synthesis = episodic-qud |
| memory-preferences | guided-synthesis = episodic-qud |
| nero-era | guided-synthesis = episodic-qud |
| repeat-compliment | guided-synthesis = episodic-qud |
| smoke | ensemble = horn-regression; guided-synthesis = episodic-qud |
| typo-and-clarify | guided-synthesis = episodic-qud |

Read with v2: strategy identity predicts little. The differences that remain are not "better
reasoning" but which failure surface gets chosen — a menu closer versus a gloss, `Recorded:` echo
versus a pasted paragraph. Ensemble leads because the selection layer sometimes dodges the worst
surface (`smoke`, `nero-era`), not because it reasons better.

## Disagreements with the strict checker

20 slots pass ≥80% of their exact-answer checks while correctness is ≤4 — the checker is passing
conversations that fail the case:

| case | slots | auto | corr | why the pass is hollow |
| --- | --- | --- | --- | --- |
| animals-penguins | all six | 3/3 | 3 | turns 18-20 are checked on the first token only; every slot says "No"/"No"/"Yes" and then keeps talking, while turns 13 ("no birds have ever become fluent in English") and 16-17 answer nothing |
| myth-busting | all six | 3/3 | 3 | the checks probe facts adjacent to the myths; the actual debunking fails everywhere except turn 3's watermelon, and turn 9 answers a fortune-cookie origin with "Ancient is a very old person" |
| culture-romania | ensemble, decision-table, guided-synthesis, episodic-qud | 3/3 | 4 | turns 18-20 match on substring ("Holy Roman Empire" accepted via "empire"), while turn 3 ("the exact year or era of s"), turn 9 (denies the Rhapsodies) and turn 12 ("slide is a toy") are unpunished |
| story-request | beam-kernel, horn-regression, guided-synthesis, episodic-qud | 6/6 | 3-4 | six facts pass while turns 2 and 13 replace the requested answer with the topic menu and turns 8, 11, 12 add a clause after "just the number" |

The mirror error also exists but is rarer: `define-not-myth`, all six slots, fail 3-4 of 6 checks
(corr 5-6). The failing turns are the "star"/"satellite" verdict turns, where the definitions are
clean, no werewolf row leaks, and exact-match rejects an honest paraphrase. And
`typo-and-clarify` guided-synthesis/episodic-qud pass 3/3 with corr 3 because turn 8's stale-focus
leak happens to contain the checked token.

Two checker changes follow: check the constraint *whole* (no trailing clause after a one-word
answer), and check the case's actual work (the corrected myth, the requested piece) rather than a
neighbouring fact.

## Proxy calibration

The no-LLM naturalness proxy agrees on direction but not scale: `natAuto` means are 7.89 (ensemble)
down to 7.51 (decision-table, episodic-qud), the same ordering the judge produces, with pooled
Spearman 0.59 across 108 pairs (per strategy 0.61 ensemble, 0.63 horn-regression, 0.52
decision-table, 0.51 episodic-qud, 0.49 guided-synthesis, 0.48 beam-kernel). The proxy sits ~4
points high and cannot be read as a score; coherence is almost unrelated to correctness (rho 0.17),
so it should not be used as a correctness signal.

## Honesty notes

- Judged from the transcripts only; nothing was re-run.
- Ambiguity is flagged in the per-slot notes rather than smoothed over — e.g. `culture-romania`
  turn 20 ("associated with Holy Roman Empire" is grounded but the check accepts bare "empire").
- Isolated near-identical slots were scored once and copied only where the transcripts are
  byte-identical; the equality is recorded in the notes.
- The earlier v2 scores were not copied; where this pass disagrees with them (`myth-busting`,
  `animals-penguins`) the difference is the fuller evidence and the 6-slot scope.
