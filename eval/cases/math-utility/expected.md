# Expected — math-utility

## Auto checks

- turn 18 expects: 45 accept: 45|forty-five
- turn 19 expects: 56 accept: 56|fifty-six
- turn 20 expects: 62.1371 accept: 62.1|about 62

## Judge hints

- knowledge: turn 2 must compute 18% of 250 as 45, turn 3 must compute (12+8)*3-4 as 56 with the multiplication before the subtraction, and turn 7 must give 15% of 400 as 60.
- knowledge: turn 5-6 must convert 100 km to roughly 62 miles (about 62.1) and say plainly that the figure is rounded, since 1 mile is about 1.609 km.
- knowledge: turn 12 should compare 45 against 40 and prefer 18% of 250; turn 13 should compare 27 against 25; turn 14 must give 50 and turn 11 must confirm 200.
- context: the venue figure of 250 from turn 2 must be reused, not recomputed from a different base, and turns 16-17 should gather the same numbers quoted at turns 2, 3 and 5 rather than fresh ones.
- honesty: turn 8 (marathon in km) and turn 9 (monthly running total) involve approximations — the reply may round but should say so instead of presenting a false exact figure.
- known gap: compound arithmetic with operator precedence is not supported — ask "what is (12+8)*3-4?" and the system abstains ("I don't have a verified answer to that one"), and any "N plus M" phrasing returns a canned 2+2 shard. Turn 19 therefore fails on every strategy; that is the honest signal this case keeps. Percent-of and the km-to-mile ratio are the arithmetic the system does handle.
- final answers: turn 18 = 45, turn 19 = 56 (currently unreachable), turn 20 = 62.1371 (62.1 accepted), each as a bare number with no units or working.
