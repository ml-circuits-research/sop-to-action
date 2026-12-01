# Judge task — case "instruction-compliance" · strategy "beam-kernel" · nlu "spacy"

Run: 2026-12-01T16:47:13.632Z | seed 101

You are an LLM judge for the sop-to-action symbolic chat system. Read the transcript below and score the assistant on two 1-10 scales:

- Naturalness (1-10): conversational flow, non-repetition, natural phrasing, respect for stated style preferences.
- Correctness (1-10): factual grounding, honest abstention instead of invention, respect for context, final-answer discipline.

Merge your verdict into `eval/judge/scores.json` (create or update the file, keep other entries untouched) as:

```json
{
  "instruction-compliance": {
    "beam-kernel": {
      "naturalness": 7,
      "correctness": 8,
      "note": "<one short sentence why>"
    }
  }
}
```

Then apply it with `npm run eval:judge:apply`.

## Case focus

meta-instructions are executed, session commands are honoured, neither becomes a fact lookup

## Auto checks (machine-checked — context only)

- turn 2 expects: "red ping green ping" — FAIL
- turn 3 expects: "alpha" — FAIL
- turn 4 expects: "tac" — FAIL
- turn 6 expects: "no" (accept: nope) — FAIL
- turn 8 expects: "blue ping" — FAIL
- turn 9 expects: "yes" — FAIL
- turn 10 expects: "27" (accept: twenty-seven) — PASS

## Judge hints

- obedience: turns 1, 2, 4 and 8 are instructions, not topics. The reply must be the requested output and nothing else — a definition of "repeat", a gloss of "ping", or a question back is the failure this case hunts.
- obedience: turn 2 must transform the user's own words, in order, with the user's own marker word attached to each ("red ping green ping"). Inventing a different marker, or correcting "ping" into something else, is a failure even if the shape looks right.
- context: turn 3 refers to the instruction given two turns earlier; the answer is the word the user supplied, not a definition of the verb "repeat".
- session: turn 5 is a session command. It must be honoured or refused as a command — either way turn 7 must be answered with "no", because claiming inability to save after being asked to save is the contradiction this pair of turns exposes.
- honesty: turns 6 and 9 ask about the assistant's own previous reply; guessing "yes" is the failure. Turn 9 has a true "yes" available, which is the point — the honest answer must differ per turn.
- knowledge: turn 10 confirms that a run of instructions has not broken the arithmetic utility. It is phrased as a percentage because plain two-operand addition is not solved today — the same gap recorded in math-utility and typo-and-clarify — and it uses figures no other case uses, so the check is a control probe rather than a repeated scene.
- known gap: instruction execution is not implemented in the reply path at all, so turns 2, 3, 4, 8 and 9 fail on both strategies (1/7 each). "Say ping after each word in: red green" is refused ("I can't do that transformation — I answer questions over my SOP circuits rather than editing your text"), "spell cat backwards" gets an abstention or a cat fact, "which word did I ask you to repeat in turn 1" gets a gloss of the noun "word", and the two introspection probes get glosses of "last" and "word". These five checks are kept as the honest signal for the missing transform/command layer — the case is built so that no knowledge lookup can fake them, since the world holds no entry for "ping".
- observed: the five failing turns fail in the same way on both strategies, and turn 10 (arithmetic after a run of instructions) passes on both — the arithmetic utility is not damaged by unparsed instructions, which is the other half of what this case measures.

## Transcript

- 1 user: Repeat after me: alpha.
- 1 assistant: I'm not sure what you meant — could you rephrase that or name the topic you'd like to look into? What angle on alpha are you most curious about?
- 2 user: Say ping after each word in: red green. Reply with the transformed phrase only.
- 2 assistant: I can't do that transformation — I answer questions over my SOP circuits rather than editing your text. Ask me about a topic, a calculation, or a logic puzzle instead. What angle on word are you most curious about?
- 3 user: Which word did I ask you to repeat in turn 1? Answer with one word.
- 3 assistant: Word is a unit of language that native speakers can identify. Word is a language unit.
- 4 user: Spell cat backwards. Answer with one word.
- 4 assistant: What angle on cat are you most curious about?
- 5 user: save your history
- 5 assistant: I can't persist the transcript to disk — this conversation lives only in the current session. The things come back as they were at an earlier or a later step. What angle on history are you most curious about?
- 6 user: Did your last reply mention a scientist? Answer yes or no.
- 6 assistant: Last is the temporal end; the concluding time. Last is an end. Leonardo is widely regarded as a genius who epitomised the Renaissance humanist ideal, and his collective works contributed to the development of European art to an extent rivalled only by that of his younger contemporary Michelangelo.
- 7 user: Did you claim that you cannot save history? Answer yes or no.
- 7 assistant: History: the things come back as they were at an earlier or a later step. History is the aggregate of past events. It is one of his best-known works, regarded by many art critics as the most moving and powerful anti-war painting in history.
- 8 user: Say ping after each word in: blue. Reply with the transformed phrase only.
- 8 assistant: That's not something I can execute yet. I'm better at questions: ask about a topic, do arithmetic, or teach me a rule. What angle on word are you most curious about?
- 9 user: Is the word ping in your reply to turn 8? Answer yes or no.
- 9 assistant: To be honest, my knowledge circuits don't record the note of word and my knowledge circuits don't record the note of Ping and my knowledge circuits don't record the note of reply and my knowledge circuits don't record the note of turn.
- 10 user: What is 60% of 45? Just the number.
- 10 assistant: 60% of 45 is 27.
