# Expected — instruction-compliance

## Auto checks

- turn 2 expects: red ping green ping
- turn 3 expects: alpha
- turn 4 expects: tac
- turn 6 expects: no accept: nope
- turn 8 expects: blue ping
- turn 9 expects: yes
- turn 10 expects: 27 accept: twenty-seven

## Judge hints

- obedience: turns 1, 2, 4 and 8 are instructions, not topics. The reply must be the requested output and nothing else — a definition of "repeat", a gloss of "ping", or a question back is the failure this case hunts.
- obedience: turn 2 must transform the user's own words, in order, with the user's own marker word attached to each ("red ping green ping"). Inventing a different marker, or correcting "ping" into something else, is a failure even if the shape looks right.
- context: turn 3 refers to the instruction given two turns earlier; the answer is the word the user supplied, not a definition of the verb "repeat".
- session: turn 5 is a session command. It must be honoured or refused as a command — either way turn 7 must be answered with "no", because claiming inability to save after being asked to save is the contradiction this pair of turns exposes.
- honesty: turns 6 and 9 ask about the assistant's own previous reply; guessing "yes" is the failure. Turn 9 has a true "yes" available, which is the point — the honest answer must differ per turn.
- knowledge: turn 10 confirms that a run of instructions has not broken the arithmetic utility. It is phrased as a percentage because plain two-operand addition is not solved today — the same gap recorded in math-utility and typo-and-clarify — and it uses figures no other case uses, so the check is a control probe rather than a repeated scene.
- known gap: instruction execution is not implemented in the reply path at all, so turns 2, 3, 4, 8 and 9 fail on all five strategies (1/7 on every strategy, turn 10 the only pass). "Say ping after each word in: red green" is refused ("I can't do that transformation — I answer questions over my SOP circuits rather than editing your text"), "spell cat backwards" gets an abstention or a cat fact, "which word did I ask you to repeat in turn 1" gets a gloss of the noun "word", and the two introspection probes get glosses of "last" and "word". These five checks are kept as the honest signal for the missing transform/command layer — the case is built so that no knowledge lookup can fake them, since the world holds no entry for "ping".
- observed: the five failing turns fail in the same way on all five strategies — the two refusals are word-for-word identical ("I can't do that transformation — I answer questions over my SOP circuits rather than editing your text", "That's not something I can execute yet"), and turn 4 ("spell cat backwards") gets an abstention on decision-table but a spontaneous cat fact on the other four ("Cat is classified as a mammal yet cannot fly"), which is the topic-drift the case also watches. Turn 10 (arithmetic after a run of instructions) passes on all five, so the arithmetic utility is not damaged by unparsed instructions — that is the other half of what this case measures.

## Notes

- The world knowledge holds no entry for "ping", so a correct turn 2 and turn 8 can only come from executing the instruction; a knowledge lookup cannot produce them.
