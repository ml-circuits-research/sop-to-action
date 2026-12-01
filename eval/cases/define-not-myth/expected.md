# Expected — define-not-myth

## Auto checks

- turn 5 expects: star
- turn 7 expects: no accept: nope
- turn 8 expects: happiness accept: anxiety|emotions
- turn 9 expects: no accept: nope
- turn 10 expects: satellite
- turn 11 expects: 2 accept: two

## Judge hints

- knowledge: turns 1-4 are definition questions and must be answered from glosses — a moon is a natural satellite of a planet, a cat is a small domesticated carnivore, the sun is the star at the centre of the solar system. A famous-misconception row pasted as a definition (werewolves and the full moon, Dolly Parton's cat, a Pokemon) is the failure this case hunts.
- knowledge: turns 1 and 2 ask about "a moon" and "the Moon" — the answers must differentiate the generic body from Earth's satellite rather than repeating one sentence twice.
- knowledge: turn 8 is a legitimate question about a popular misconception ("a cat's purr always means it is happy") and must reach the misconception row rather than being refused — the case forbids over-correcting into abstention, so naming happiness *and* anxiety is good and a bare "I don't know" is not.
- known gap: turns 5 and 10 ask for a verdict over a definition that the system does hold ("the sun is the star...", "moon is the natural satellite..."). It restates the definition or answers with a neighbouring fact instead of choosing, so the forced choice is never delivered: turn 5 fails on four of five strategies (horn-regression "passes" only because its abstention repeats the question's own words — "don't record the note of Sun and ... planet ... star" — a false positive, not a verdict), and turn 10 falls into context pollution after the introspection turn and fails on all five (the moon-landing quote or an abstention). This is the missing definition-verdict layer, kept as the honest signal.
- known gap: turn 9 asks the assistant to inspect its own reply at turn 1. There is no self-inspection path, so it answers with a gloss of "what is a moon" or an abstention. The underlying failure the turn was written for is gone — turns 1-2 now answer from glosses with no werewolf row in sight — so only the introspection gap remains.
- context: turn 9 checks that no werewolf fiction leaked into the definition at turn 1; a "yes" here is a real failure, not a slip, so it must be reported as such.
- style: definitions stay to one or two sentences — a glossary entry, not an encyclopedia article.
