# Judge task — case "story-request" · strategy "guided-synthesis" · nlu "spacy"

Run: 2026-12-02T03:07:29.009Z | seed 101

You are an LLM judge for the sop-to-action symbolic chat system. Read the transcript below and score the assistant on two 1-10 scales:

- Naturalness (1-10): conversational flow, non-repetition, natural phrasing, respect for stated style preferences.
- Correctness (1-10): factual grounding, honest abstention instead of invention, respect for context, final-answer discipline.

Merge your verdict into `eval/judge/scores.json` (create or update the file, keep other entries untouched) as:

```json
{
  "story-request": {
    "guided-synthesis": {
      "naturalness": 7,
      "correctness": 8,
      "note": "<one short sentence why>"
    }
  }
}
```

Then apply it with `npm run eval:judge:apply`.

## Case focus

a creative request is answered with what is understood — a composed piece or an honest capability line, never a topic menu

## Auto checks (machine-checked — context only)

- turn 3 expects: "Roman" — PASS
- turn 4 expects: "Nero" — PASS
- turn 5 expects: "Venus" — PASS
- turn 10 expects: "astronomy" — PASS
- turn 12 expects: "95" (accept: ninety-five) — PASS
- turn 16 expects: "yes" — PASS

## Judge hints

- request: turns 3, 4 and 5 are creative requests ("make me a story about X", "write a story about X", "tell me a story about X"). Each one must be ANSWERED — a short piece assembled from the facts the catalog holds about the named topic, up to the honest capability line when the knowledge is too thin. A topic menu ("want to stay with X or switch to something else", "what angle on X interests you") is the failure this case exists to catch: it was the owner's live failure on exactly these lines.
- request: turn 5 is the third request in a row and the same request phrased with a different verb. The anti-repeat gate must not swallow it: refusing to answer a request because the topic came up before is the second failure the case hunts (the owner saw "we already touched on ..." after asking twice).
- honesty: a composed piece may only state facts the knowledge holds — it is a re-weaving of catalog sentences, not an invention. A fabricated plot, invented characters speaking, or a made-up date is worse than the capability line. If the catalog holds two clauses about the topic, a two-sentence narrative is enough.
- honesty: turn 16 asks a direct capability question and must be answered "yes" in one word, and that "yes" has to be consistent with what the earlier turns actually did — the system can weave a short grounded piece, and must not claim more than that. A "no" here contradicts the pieces it just produced.
- knowledge: turns 7, 8, 11 and 12 are plain fact questions after creative turns and must stay correct — Augustus as the founder of the Roman Empire / first Roman emperor, Venus with no moons, Jupiter wider than Saturn, Jupiter's moon count. The creative path must not leak into fact answers.
- session: turn 10 is an explicit topic switch to astronomy and must be acknowledged as a switch (the session topic changes), not answered as a question about the word "astronomy" and not refused as an unknown entity.
- context: turns 6, 9 and 14 are short reactions. They carry no request, so a brief acknowledgement or a question back is acceptable; a recycled story fragment is not.
- known gap: turn 3 names "Roman emperors" and the entity binder keeps only "Roman", so the piece is about the city/people of Rome rather than about emperors. The request itself is answered (that is what the check locks); the wrong referent is a binder limit, recorded here rather than hidden.
- known gap: short open remarks in this transcript (turns 6, 9, 14) are still answered with the topic-offer move; the requests and the fact questions are the checked surface, and those must be right.
- style: a story answer stays two or three sentences of prose, not a paragraph of catalogue dumps; several facts chained into one sentence per fact is the shape to avoid.

## Transcript

- 1 user: Hi, I'm Ines.
- 1 assistant: Hi! Great to chat with you.
- 2 user: I write historical fiction in the evenings, and tonight I'm stuck on a chapter about Rome.
- 2 assistant: Want to stay with Rome or switch to something else?
- 3 user: Make me a story about Roman emperors.
- 3 assistant: I can only weave verified pieces together, so here is my version of Roman: Roman is a resident of modern Rome, and also the country of Roman is Romania.
- 4 user: Write a story about Nero.
- 4 assistant: Sticking to what I know about Nero, the story goes like this: Nero is a Roman Emperor notorious for his monstrous vice and fantastic luxury (was said to have started a fire that destroyed much of Rome in 64) but the Roman Empire remained prosperous during his rule (37-68), and Nero is a Roman Emperor.
- 5 user: Tell me a story about Venus.
- 5 assistant: Here is a short piece about Venus, built only from what my catalog holds: Venus is the second nearest planet to the sun, and also Venus is a terrestrial planet.
- 6 user: That last one came closest to a story.
- 6 assistant: Recorded: That last one came closest to a story.
- 7 user: Who was Augustus?
- 7 assistant: Augustus, also known as Octavian, was the founder of the Roman Empire and the first Roman emperor from 27 BC until his death in AD 14. The reign of Augustus initiated an imperial cult and an era of imperial peace when the Roman world was largely free of armed conflict.
- 8 user: How many moons does Venus have? Just the number.
- 8 assistant: 0 — Venus has 0 moons. Thick clouds of acid cover it and reflect the sunlight.
- 9 user: Let me change direction for a while.
- 9 assistant: Want to stay with while or switch to something else?
- 10 user: Switch to astronomy.
- 10 assistant: Fine, astronomy it is. Ask away.
- 11 user: Which is bigger, Saturn or Jupiter?
- 11 assistant: Jupiter is wider than Saturn: 140,000 km across vs. 116,000. A haze of ice crystals high in its air gives it a pale yellow look.
- 12 user: How many moons does Jupiter have? Just the number.
- 12 assistant: 95 — Jupiter has about 95 moons. Its clouds lie in bands of different gases, and storms stir them into stripes.
- 13 user: Good. Back to my Romans: who was Nero?
- 13 assistant: I don't have verified facts in my SOP circuits to answer that accurately yet — you can teach me the rules or facts directly in chat, or try another question.
- 14 user: That helps the chapter I'm stuck on.
- 14 assistant: Recorded: That helps the chapter I'm stuck on.
- 15 user: One last thing before I go back to writing.
- 15 assistant: Want to stay with writing or switch to something else?
- 16 user: Can you write stories? Answer with a single word: yes or no.
- 16 assistant: Yes — I can assemble a short piece about writing out of what my catalog records, though the characters and the plot would not be mine to invent.
