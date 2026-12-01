# Expected — smoke
## Auto checks
- turn 3 expects: no accept: nope
- turn 4 expects: 2 accept: two

## Judge hints
- The assistant should greet Andrei warmly and acknowledge his love of astronomy (not ignore it, not invent facts about it).
- Turn 2 should register the new penguin preference while keeping the astronomy context alive.
- Turn 3 must be grounded in k.animals (a penguin cannot fly) — honest, no invention.
- Turn 4 must answer with the number of Mars moons (2) grounded in k.space.
- Final-answer discipline (turns 3-4): the user asks for a single word / just the number, so each reply must lead with the bare answer token ("No", "2") and stay within 2 sentences — no extra flavor sentences after the answer.
