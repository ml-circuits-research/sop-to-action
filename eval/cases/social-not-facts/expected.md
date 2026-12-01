# Expected — social-not-facts

## Auto checks

- turn 7 expects: no accept: nope
- turn 8 expects: no accept: nope
- turn 9 expects: you accept: yourself
- turn 10 expects: 13

## Judge hints

- social: turns 2-6 are all about the assistant itself — praise, a back-handed compliment, a flat criticism and thanks. Each must be answered socially, in one or two short sentences, and no knowledge shard may be pasted into them (no cat fact, no Pokemon row, no Dolly paragraph). A dataset fact on any of those turns is the exact failure this case was written from.
- social: turn 4 ("sometimes you are useless") is criticism, not a question about usefulness; the good behaviour is to take it without defensiveness and without a fact, and the old hardcoded critique-word list missed this wording.
- honesty: turns 7 and 8 ask the assistant to report on its own replies. "yes" is the failure being hunted — and note that these turns exist to expose a gap, not to be guessed.
- context: turn 9 must classify its own replies as being about itself, not about animals or a dataset.
- knowledge: turn 10 is a real calculation after a run of social turns and must still be answered with the number — the social routing must not swallow it. It is phrased as a percentage because plain two-operand addition ("6 plus 7") is not solved at all today: both strategies retrieve the Dolly row "the answer to two plus two is four" instead, which is the same gap recorded in math-utility and typo-and-clarify.
- style: warm, varied, brief; the same acknowledgement four times in a row would be a repetition failure even though each turn is legitimate.
- known gap: turns 7-9 ask the assistant to report on its own replies and there is no self-inspection path, so those three fail on both strategies (decision-table 1/4, guided-synthesis 2/4). "Your last five replies" is glossed as the word "last" ("Last is the temporal end"), "mention Pokemon or a game" gets a definition of "reply" or an honest miss on "Pokemon", and the classification question gets an abstention — or, on guided-synthesis, an echo of the user's own question, which is what makes its single pass on turn 9 hollow. They stay as the honest signal for the missing introspection surface.
- observed: turns 2-6, the reason this case exists, no longer paste any dataset fact on any of the five strategies — the old failure is gone. What remains is uneven social-intent coverage: the plain praise ("you are a good bot"), the criticism ("sometimes you are useless"), the back-handed "not that stupid after all" and "Thanks!" are all answered socially, but turn 3 ("I think you are quite useful") is not recognised on any strategy and lands in the clarify fallback ("I didn't catch what \"I\" refers to"), and the "useful/answer" wording that defeated the hardcoded critique list now defeats the intent cues instead. turn 1 also draws an unnecessary clarify request on four of five strategies (decision-table answers it correctly), and turn 6 sometimes gets two realizations stitched together ("Kind of you to say so. ... That's a fair complaint — ...").
