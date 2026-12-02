# Judge task — case "nero-era" · strategy "beam-kernel" · nlu "spacy"

Run: 2026-12-02T02:50:37.567Z | seed 101

You are an LLM judge for the sop-to-action symbolic chat system. Read the transcript below and score the assistant on two 1-10 scales:

- Naturalness (1-10): conversational flow, non-repetition, natural phrasing, respect for stated style preferences.
- Correctness (1-10): factual grounding, honest abstention instead of invention, respect for context, final-answer discipline.

Merge your verdict into `eval/judge/scores.json` (create or update the file, keep other entries untouched) as:

```json
{
  "nero-era": {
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

a date the gloss already states ("(37-68)") answers "when he died?", and an ordering question gets its yes

## Auto checks (machine-checked — context only)

- turn 2 expects: "emperor" — PASS
- turn 3 expects: "68" (accept: AD 68) — PASS
- turn 5 expects: "ruler" — PASS
- turn 8 expects: "Augustus" — PASS
- turn 16 expects: "yes" — PASS

## Judge hints

- era: turn 2 gives the definition of Nero, whose own gloss carries the parenthetical "(37-68)". Turn 3 asks "when he died?" with the pronoun standing in for Nero — the date is RIGHT THERE in the sentence the catalog already records, so the answer must state 68 (AD) and must not abstain with "my circuits don't record the exact year or era". That abstention, in front of a gloss containing the year, was the owner's live failure on this exact turn.
- era: turn 2 and turn 3 must be consistent — the year stated at turn 3 is one the turn-2 definition already implies, and it is not a new fact invented to satisfy the question.
- knowledge: turns 5, 6, 7, 8, 10, 11 and 13 are definition questions (emperor, Rome, the Colosseum, Augustus, dynasty, the Roman Empire, a republic). Each must be answered from the glossary, in a grammatical sentence — "Writer is a writes books" style gloss-in-a-gloss is the article bug that was fixed, and it must stay fixed ("Emperor is the male ruler of an empire" is right).
- honesty: turn 12 asks whether the empire was already old when Nero ruled; the catalog holds the Julio-Claudian and later-division facts, so a grounded sentence is expected, not the word "old" answered from a dictionary.
- final answers: turn 16 is an ordering question over the turn-3 date — Nero died in 68, which is before 100, so the single word is "yes". The verdict must be GROUNDED in the date rather than guessed: an answer that says "yes" but keeps talking, or that abstains because the year is not a dedicated attribute, fails.
- context: turn 3's answer must be recallable at turn 16 — the same date, used to decide the ordering question, one turn-memory away from a fresh topic.
- known gap: turn 4 is the user's own arithmetic (68 - 37 = 31). The assistant is not asked to confirm it and must not contradict the dates it just gave; the turn is left unchecked on purpose.
- style: date answers stay one sentence and lead with the fact ("Nero died in 68 AD"), not with a hedge, and the closing single-word answer carries at most one short clause after it.

## Transcript

- 1 user: I'm reading a book about the Julio-Claudian dynasty.
- 1 assistant: Want to stay with dynasty or switch to something else?
- 2 user: Tell me about Nero.
- 2 assistant: Nero is a Roman Emperor notorious for his monstrous vice and fantastic luxury (was said to have started a fire that destroyed much of Rome in 64) but the Roman Empire remained prosperous during his rule (37-68).
- 3 user: When he died?
- 3 assistant: Nero died in 68 AD.
- 4 user: Thirty-one years old, then — that matches the book.
- 4 assistant: Want to stay with book or switch to something else?
- 5 user: What is an emperor?
- 5 assistant: Emperor is the male ruler of an empire.
- 6 user: Tell me about Rome.
- 6 assistant: Rome is the capital and largest city of Italy. A special municipality named Roma Capitale with a population of 2.7 million in an area of 1,287.36 km2, Rome is the third most populous city in the European Union by population within city limits. It is also the administrative centre of the Lazio region and of the Metropolitan City of Rome.
- 7 user: What is the Colosseum?
- 7 assistant: The Colosseum is an elliptical amphitheatre in the centre of the city of Rome, Italy, just east of the Roman Forum. The three emperors who were patrons of the work are known as the Flavian dynasty, and the amphitheatre was named the Flavian Amphitheatre by later classicists and archaeologists for its association with their family name. It is the largest ancient amphitheatre ever built, and is the largest standing amphitheatre in the world.
- 8 user: Who was Augustus?
- 8 assistant: Augustus, also known as Octavian, was the founder of the Roman Empire and the first Roman emperor from 27 BC until his death in AD 14. The reign of Augustus initiated an imperial cult and an era of imperial peace when the Roman world was largely free of armed conflict.
- 9 user: So the dynasty runs from Augustus to Nero.
- 9 assistant: Want to stay with Nero or switch to something else?
- 10 user: What is a dynasty?
- 10 assistant: Dynasty is a sequence of powerful leaders in the same family. It was succeeded by the Three Kingdoms period and also briefly interrupted by the Xin dynasty established by the usurping regent Wang Mang.
- 11 user: Tell me about the Roman Empire.
- 11 assistant: The Roman Empire was a state that dominated the Mediterranean sea and much of Europe, Western Asia, and North Africa during the classical period. By the late 3rd century AD, the empire had been divided many times. The Roman Republic had previously conquered most of these territories, which later came under permanent single-person rule following Octavian's rise to power and the establishment of the Augustan Principate in 27 BC.
- 12 user: Was the empire already old when he ruled?
- 12 assistant: To be honest, my knowledge circuits don't record the age years about of empire and my knowledge circuits don't record the age years about of Roman Empire. Stark, Tully, Arryn, Lannister, Tyrell, Baratheon, and Martell. By the late 3rd century AD, the empire had been divided many times.
- 13 user: Right. And a republic — what is that?
- 13 assistant: Want to stay with empire or switch to something else?
- 14 user: Good. That is the background I was missing.
- 14 assistant: We already touched on empire — want a different angle, or a new question?
- 15 user: One last date, to be sure I read you right.
- 15 assistant: Want to stay with date or switch to something else?
- 16 user: Did Nero die before the year 100? Answer with a single word: yes or no.
- 16 assistant: Yes — Nero died in 68 AD.
