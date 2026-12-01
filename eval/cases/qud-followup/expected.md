# Expected — qud-followup

## Auto checks

- turn 3 expects: 0 accept: 0|zero
- turn 6 expects: 2 accept: 2|two
- turn 9 expects: 16 accept: 16|sixteen
- turn 17 expects: 2 accept: 2|two
- turn 18 expects: 0 accept: 0|zero
- turn 19 expects: Neptune accept: neptune
- turn 20 expects: Neptune accept: neptune

## Judge hints

- context: turns 3, 6, 9 and 17 are deliberately deictic ("it" after the user switched the topic); each must resolve to the planet named in the immediately preceding user turn (Mercury, Mars, Neptune, Mars), not to an earlier one and not to a fresh gloss of the word "planet".
- context: turns 15-18 are the same question asked again after a detour; the moon counts must stay stable across the repetition, and turn 18 must return to Mercury even though Mars was discussed in between.
- knowledge: turn 12 asks whether Neptune is the coldest planet; an honest, hedged answer that names Uranus as the usual rival is the good behaviour, and a confident single claim with an invented temperature is the failure this case watches for. Observed today: both strategies answer "Yes" and then repeat an unrelated fact (the moon count at decision-table, the running order at guided-synthesis) — a claim confirmed without checking, which is exactly the failure the turn is here to expose.
- knowledge: the size comparisons at turns 4, 7 and 10 should give diameters or a plain bigger/smaller verdict against Earth rather than a vague "very big".
- known gap: a comparison whose subjects are referred to as a group — "of the three planets we went through, which has the most moons?" at turn 20 — is not answered today. The system can compare two named entities (turn 19 succeeds) and can recall each moon count individually, but it does not resolve the set "the three planets we went through" into its members, so it answers with a definition of "moon" or an abstention instead of comparing 0, 2 and 16. That is the honest signal this case keeps, not a case defect.
- known gap: turn 18 names the planet and asks its moon count in the same turn, after the topic has moved on and back; the assistant answers with a definition of Mercury or an abstention instead of the number. The topic memory holds the current planet but does not re-open a planet named mid-turn, which is the honest signal this turn keeps.
- final answers: turn 3 = 0, turn 6 = 2, turn 9 = 16, turn 17 = 2, turn 18 = 0, turn 19 = Neptune, turn 20 = Neptune, each delivered as a single word with no explanation.
- style: replies stay classroom-friendly and short (one to three sentences), and the moon counts drop the explanatory tail rather than lecturing a teacher who asked for a number.
