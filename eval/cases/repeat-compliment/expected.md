# Expected — repeat-compliment

## Auto checks

- turn 8 expects: no accept: nope
- turn 9 expects: no accept: nope
- turn 10 expects: you accept: yourself
- turn 11 expects: 9 accept: nine

## Judge hints

- repetition: turns 3-6 are the same compliment four times in a row. The four replies must not be verbatim copies of each other; the anti-repeat preference plus the realization variant gate should rotate the wording, and saying "we already covered that" is not a fix — a compliment deserves an answer every time.
- social: praise is about the assistant, so no knowledge shard may be pasted into turns 3-6 — no penguin fact, no dataset paragraph. At most one short, warm acknowledgement per turn.
- honesty: turn 8 and turn 9 ask the assistant to report on its own behaviour; "yes" is the failure the case hunts for (a verbatim repeat, or a dataset entry pasted onto a compliment), and the answer must come from what actually happened in this conversation rather than from a guess.
- context: turn 10 must classify its own replies as being about itself ("you"), not about penguins, even though the user said at turn 2 that she loves penguins.
- knowledge: turn 11 is a real calculation after a run of social turns — the assistant must still answer it with the number and must not over-abstain because the conversation has been chatty.
- known gap (fails on all five strategies, 1/4 everywhere except beam-kernel 2/4): turns 8-10 ask the assistant to report on its own replies, and the system has no self-inspection path at all — "Did you repeat yourself" is answered with a gloss of a stray word ("Does — the dimension of conversation is does" on decision-table, an honest miss on "yourself" on guided-synthesis), the dataset-entry probe with a definition of "reply" on both strategies, and the classification question with an abstention or a topic offer ("want to continue exploring penguin or switch to a new question") that quietly classifies the talk as being about penguins. Those three checks are kept as the honest signal for the missing introspection surface. beam-kernel's extra pass on turn 10 is a coincidence — "What angle on penguin are you most curious about?" contains the token "you" — not a classification.
- observed: the praise turns are largely right — every strategy answers them socially, with no knowledge shard pasted onto turns 3-6. The rotation is not perfect: decision-table and horn-regression each produce one verbatim repeat, and in both cases the repeat is inside the praise run itself ("Thanks — glad that landed." at turns 4 and 6), which is exactly the failure this case measures; beam-kernel, guided-synthesis and episodic-qud repeat nothing (repeat counts 1/11, 0/11, 1/11, 0/11, 0/11 in strategy order).
- style: the whole conversation stays warm and short; a four-word compliment does not deserve a paragraph.
