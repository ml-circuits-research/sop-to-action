# instructions — format/final-answer discipline, alone and combined with a question

Case: instructions
## Utterances
1: Answer with just the number.
2: Answer with one word.
3: Explain it in one sentence.
4: List them as bullets.
5: Can penguins fly? Answer with one word.
6: How many moons does Mars have? Answer with just the number.

## Expected
- 1: instruct arg.style=word_only
- 2: instruct arg.style=word_only
- 3: instruct arg.style=one_sentence, ask_question arg.q_kind=ask_def
- 4: instruct arg.style=bullets
- 5: ask_question, instruct arg.style=word_only
- 6: ask_question, instruct arg.style=word_only
