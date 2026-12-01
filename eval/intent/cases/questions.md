# questions — the user asks something (q_kind payloads stay untouched)

Case: questions
## Utterances
1: What is a lighthouse?
2: Why is the sky blue?
3: How does a compass work?
4: Compare a lighthouse and a buoy.
5: Who are you?
6: Do you know my name?
7: What are we discussing?
8: What if the tide never came in?
9: Give me tips on saving water.

## Expected
- 1: ask_question arg.q_kind=ask_def
- 2: ask_question arg.q_kind=why
- 3: ask_question arg.q_kind=how_works
- 4: ask_question arg.q_kind=compare_diff
- 5: ask_question arg.q_kind=self_bot
- 6: ask_question arg.q_kind=self_user
- 7: ask_question arg.q_kind=summarize
- 8: ask_question arg.q_kind=what_if
- 9: ask_question arg.q_kind=ask_tips
