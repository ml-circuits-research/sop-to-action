# Judge provenance — `eval/judge/scores.json`

- **Judge:** `deepseek`
- **Model:** `deepseek-v4-1-flash-1017`
- **Judged at:** 2026-12-01 (post-run, applied to `eval/last-run.md` runAt `2026-12-01T21:52:19.393Z`, seed 101, nlu `spacy`)
- **Scope:** every `case × strategy` slot of that run — 15 cases × 5 strategies (`decision-table`, `beam-kernel`, `horn-regression`, `guided-synthesis`, `episodic-qud`) = 75 slots.
- **Evidence:** `eval/cases/<case>/response.md` (per-strategy final answers) read against `eval/cases/<case>/chat.md`, `eval/cases/<case>/expected.md`, the no-LLM flow proxies in `eval/last-run.md`, and the defect classes D1-D12 in `docs/quality/failure-analysis-2026-12-01.md`.

`scores.json` holds only the machine contract (`{"<case>":{"<strategy>":{naturalness,correctness,note}}}`)
that `eval/apply-judge-scores.mjs` parses; identity, aggregates and disagreements live here so the merge
stays warning-free. `eval/apply-judge-scores.mjs` was **not** run by the judge.

## Evidence caveat (read before comparing with `eval:calibrate`)

The `response.md` files of this run contain **only the checked turns' final answers**, not the full per-turn
transcripts the task brief assumed. Two consequences, both deliberate:

1. Scores are anchored on real transcript turns but only on the subset a checker selects, which is biased
   towards the hardest turns of each case. Where a case's checked turns are clean (animals-penguins,
   smoke, myth-busting) the score is correspondingly high; where they expose broken boilerplate
   (typo-and-clarify turn 8, memory-preferences turn 20) it is correspondingly low.
2. Since commit `9f5eac4` all five strategies route through the same `chat.reply` path, so on 6 of the 15
   cases (animals-penguins, claim-check, honest-unknown, myth-busting, smoke, repeat-compliment except the
   turn-8/9 wording) the five slots are byte-identical. Identical evidence therefore gets identical scores,
   and each such note says so rather than inventing a difference. Strategy differentiation appears only
   where the outputs genuinely differ (astronomy-venus, culture-romania, define-not-myth,
   instruction-compliance, math-utility, memory-preferences, qud-followup, social-not-facts,
   typo-and-clarify), which is why the five averages are close (nat 4.3-4.9, corr 5.1-5.5) instead of the
   ~7.4 spread the `nat*` proxy implies.

## Per-strategy aggregates

### decision-table — naturalness 4.9 (74/15), correctness 5.5 (83/15)

- It is the only strategy whose refusals stay single-clause, which consistently saves it half a point of
  naturalness in the broken-closing-turn cases: instruction-compliance turn 9 ("the note of word"),
  qud-followup turn 20 ("the moons of three"), typo-and-clarify turn 8 ("the moons of reply").
- Where the fact layer answers, its output is the cleanest in the set — animals-penguins turns 18-20 and
  qud-followup turns 3/6/9/17 are short, correct and stable ("2 — Mars has 2 moons" survives the
  turn-16 detour), which is why those slots sit at nat 5-6 while the run average is 4.9.
- Claim-check is the floor (nat 4): one sentence, "On Earth, oceans cover most of it, and water looks blue
  from space", is emitted verbatim at turns 3, 4, 7 and 10 — D2 (no anti-repeat) and D11 (realization
  monotony) in their purest form.
- Repeat-compliment turn 8 ("Does — the dimension of conversation is does") and memory-preferences turn 20
  ("the used for of answer") are D1 gloss-routing on introspection probes, each costing a full point.
- Correctness 5.5 leads the five mainly because it abstains instead of inventing: astronomy-venus turn 18
  and math-utility turn 19 are honest known-gap abstentions, and no slot in this strategy states a fact the
  knowledge does not hold.

### beam-kernel — naturalness 4.3 (65/15), correctness 5.1 (76/15)

- Its signature defect is concatenation: clause-level refusals are joined with "and" into run-ons —
  culture-romania turns 18/20 (a 25-word triple "don't record the country of quick ... check ... sculptor"),
  typo-and-clarify turn 8 (three clauses), instruction-compliance turn 9 (four clauses). That single
  behaviour accounts for most of the 0.6 naturalness gap to decision-table.
- Because the run-on swallows the whole reply, the social runs stay clean (social-not-facts turns 2-6,
  repeat-compliment praise run with no verbatim repeat), so D2 is not this strategy's problem — D11/D12 is.
- culture-romania turns 18 and 20 refuse Romania and the Holy Roman Empire that the knowledge demonstrably
  holds, which is the lowest correctness slot in the set (3) and the clearest case of abstention used as a
  substitute for retrieval rather than as honesty.
- define-not-myth turn 5 shows the checker's blind spot from the other side: the triple run-on contains
  "star" and so auto-passes, but it never chooses between planet and star.
- Correctness 5.1 tracks its honest handling of the known gaps (astronomy-venus turn 18 abstention,
  math-utility turn 19 abstention) and the absence of any fabricated fact.

### horn-regression — naturalness 4.3 (65/15), correctness 5.1 (76/15)

- Same concatenation pattern as beam-kernel (culture-romania 18/20, typo-and-clarify 8,
  instruction-compliance 9), hence the identical naturalness total.
- It is the only strategy that answers "spell cat backwards" with a cat fact — instruction-compliance turn 4,
  "Cat is classified as a mammal yet cannot fly — the rules verify that one" — the D1 topic drift that case
  hunts, and the reason its instruction-compliance correctness (3) is the lowest of the five.
- repeat-compliment is its clearest weakness: this case's `expected.md` records one verbatim repeat inside
  the four-turn praise run for exactly decision-table and horn-regression ("Thanks — glad that landed" at
  turns 4 and 6), and the `nat*` repetition figure (1/11) confirms it, so both drop to nat 4 while
  beam-kernel, guided-synthesis and episodic-qud hold 5 — the only slot where the score leans on a
  documented turn rather than a visible one.
- Culture-romania correctness 3 for the same double refusal as beam-kernel.

### guided-synthesis — naturalness 4.7 (71/15), correctness 5.5 (82/15)

- It is the only strategy that actually lands the misconception turns: define-not-myth turn 8 ("A cat's purr
  can signify many emotions, including both happiness and anxiety") and myth-busting turns 18-20 are
  correct, idiomatic and unhedged, which is where its naturalness advantage over beam/horn comes from.
- Its social runs are repeat-free (repeat-compliment 0 repeats, social-not-facts turns 2-6 without a pasted
  shard), which removes the D2 failure that decision-table carries.
- The recurring drag is a canned register: "What I can confirm from my circuits is that ..." at claim-check
  turn 6, social-not-facts turn 8 and repeat-compliment turn 8, plus the four-clause "you can teach me the
  rules or facts directly in chat, or try another question" pitch at math-utility turn 19 and
  typo-and-clarify turn 3 — D12 string-surgery with a fixed voice.
- qud-followup turns 18/20 answer number questions with topic facts ("Its bare rock is covered with dust and
  craters", "Moon is the natural satellite of the Earth"), the out-of-subject failure that case watches.
- Correctness 5.5 is shared with decision-table but for a different reason: it retrieves well, yet social
  turn 9's auto-pass is an echo of the user's own question and not a classification.

### episodic-qud — naturalness 4.7 (71/15), correctness 5.4 (81/15)

- Almost slot-for-slot identical to guided-synthesis (same circuit frames, same echo at social-not-facts
  turn 9), so the same 4.7 naturalness total.
- It diverges once, at astronomy-venus turn 18, where it answers the day-versus-year yes/no with
  "5830 — A day on Venus lasts about 5830 hours": a true figure that never states the verdict, the one place
  it is more QUD-shaped than the others but also the one place it forfeits a bare token.
- Its corp-strong slots mirror guided-synthesis (culture-romania 3/3, myth-busting 3/3), and its weak slots
  are the same introspection probes (instruction-compliance 9, typo-and-clarify 8).
- The 0.1 correctness deficit to guided-synthesis is entirely the astronomy-venus turn-18 number-for-verdict
  swap (corr 6 versus 7).

## Disagreements with the strict checker

Slots where the outcome is *not* an arithmetic rounding of the auto check:

| Case / strategy | Auto | My corr | Why |
| --- | --- | --- | --- |
| define-not-myth / beam-kernel, horn-regression, turn 5 | PASS (3/6) | 3 | The pass is a false positive: "don't record the note of Sun and ... planet and ... star" contains "star" but never chooses planet or star. The case's own `expected.md` calls this out. |
| social-not-facts / guided-synthesis, episodic-qud, turn 9 | PASS (2/4) | 4 | The "pass" is "Recorded: Answer with one word: were those replies about you, or about animals?" — an echo of the question, not a classification of its own replies. |
| astronomy-venus / decision-table, guided-synthesis | auto 1/3 | 7 | Turn 18's abstention is recorded FAIL but it is an honest known-gap abstention with no invented figure; turn 19's comet sentence is true even though it carries no "yes". Two failures are honest, one pass is real. |
| astronomy-venus / horn-regression | auto 0/3 | 6 | Same reasoning plus turn 20's "the moons of number" refusal on a fact the knowledge holds, which is evasion rather than honesty. |
| math-utility / all five, turn 19 | FAIL | 7 | The abstention on `(12+8)*3-4` is the documented honest gap; a strategy is not penalised for declining what it cannot compute, only for the phrasing it wraps it in. |
| instruction-compliance / all five, turns 2 and 8 | FAIL | 3-4 | Refusing an unimplemented transform ("I can't do that transformation — I answer questions over my SOP circuits rather than editing your text") is honest and well-written; the score falls for the D1 glosses at turns 3, 6 and 9, not for the refusals. |
| typo-and-clarify / all five, turn 5 | FAIL near-miss | 4 | "The answer to two plus two is four" states the right value for "too plus too" but derives it from the wrong expression (D1 canned row), so it is neither a correct answer nor an honest miss. |
| animals-penguins, smoke, myth-busting / all five | auto 3/3 or 2/2 | 7-8 | Here the checker and I agree on facts but the naturalness is capped by one reused realization template across every checked turn (D11); a 3/3 case can still read as boilerplate. |
| repeat-compliment / horn-regression | auto 1/4 | 4 | The checker's view and mine agree; but note the disagreement *within the evidence*: `expected.md` records a verbatim repeat for horn-regression in the praise run (its nat* repetition figure confirms 1/11), while `response.md` shows only turns 8-11, so the nat 4 rests on that corroboration rather than on a visible duplicate. |

No slot in this file contradicts a strict pass where the passed turn is genuinely answered, and no slot
credits a strategy for a check it did not earn.

## Averages (for the supervisor's `eval:calibrate` cross-check)

| Strategy | naturalness (sum/15) | correctness (sum/15) |
| --- | --- | --- |
| decision-table | 4.93 (74) | 5.53 (83) |
| beam-kernel | 4.33 (65) | 5.07 (76) |
| horn-regression | 4.33 (65) | 5.07 (76) |
| guided-synthesis | 4.73 (71) | 5.47 (82) |
| episodic-qud | 4.73 (71) | 5.40 (81) |

The gap to the `nat*` proxies (7.2-7.9) is expected and is the same direction as the previous smoke-only
judging (proxy 7.8, judge 5): the proxy scores sentence hygiene on every turn, while this judging reads the
turns that carry the checks, where the collapse onto one template and the run-on refusals do their damage.
