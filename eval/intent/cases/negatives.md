# negatives — open remarks about the world carry NO actionable intent
#
# CONVENTION (documented in eval/intent/README.md): a general-world statement with no self marker
# and no knowledge cue ("did you know", "my name is", "I love ...") is smalltalk, NOT
# add_knowledge. `none` therefore passes when the turn emits no intent or only `smalltalk`.

Case: negatives
## Utterances
1: The sun is hot.
2: Water boils at 100 degrees Celsius.
3: Thanks!
4: Lighthouses are usually painted white.
5: The history of cartography is long.
6: It is raining again.
7: I think penguins are fascinating birds.
8: Goodbye.

## Expected
- 1: none
- 2: none
- 3: none
- 4: none
- 5: none
- 6: none
- 7: none
- 8: none
