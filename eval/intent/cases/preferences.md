# preferences — the user states how the agent should answer from now on

Case: preferences
## Utterances
1: Please keep your answers short from now on.
2: Keep it brief.
3: Be concise from now on.
4: Answer in more detail from now on.
5: No more questions, please.
6: Stop asking questions.
7: Going forward, keep your answers short.

8: From now on, answer in one word.
9: For this reply only, keep it brief.
10: You can ask follow-up questions again.
11: From now on, answer normally.

## Expected
- 1: state_pref arg.pref=max_sentences arg.val=2
- 2: state_pref arg.pref=max_sentences arg.val=2
- 3: state_pref arg.pref=max_sentences arg.val=2
- 4: state_pref arg.pref=max_sentences arg.val=6
- 5: state_pref arg.pref=pref.followups arg.val=false
- 6: state_pref arg.pref=pref.followups arg.val=false
- 7: state_pref arg.pref=max_sentences arg.val=2
- 8: state_pref arg.pref=pref.answer_format arg.val=one_word arg.scope=session
- 9: state_pref arg.pref=max_sentences arg.val=2 arg.scope=turn
- 10: state_pref arg.pref=pref.followups arg.val=true arg.scope=session
- 11: state_pref arg.pref=pref.answer_format arg.val=normal arg.scope=session
