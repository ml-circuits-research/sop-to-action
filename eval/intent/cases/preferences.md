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

## Expected
- 1: state_pref arg.pref=max_sentences arg.val=2
- 2: state_pref arg.pref=max_sentences arg.val=2
- 3: state_pref arg.pref=max_sentences arg.val=2
- 4: state_pref arg.pref=max_sentences arg.val=6
- 5: state_pref arg.pref=pref.followups arg.val=false
- 6: state_pref arg.pref=pref.followups arg.val=false
- 7: state_pref arg.pref=max_sentences arg.val=2
