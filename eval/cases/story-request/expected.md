# Expected — story-request

## Auto checks

- turn 3 contains: Roman emperors
- turn 3 min sentences: 2
- turn 3 finding kind: narrative_result accept: compose_story
- turn 3 excludes: Romania
- turn 4 contains: Nero
- turn 4 finding kind: narrative_result accept: compose_story
- turn 5 contains: Venus
- turn 5 finding kind: narrative_result accept: compose_story
- turn 10 expects: astronomy
- turn 12 expects: 95 accept: ninety-five
- turn 16 exact: yes

## Judge hints

- request: turns 3, 4 and 5 ask for stories about Roman emperors, Nero, and Venus. Each reply should deliver a short story or grounded account about the requested subject. A topic menu leaves the request unanswered.
- request: turn 5 is the third request in a row and the same request phrased with a different verb. The anti-repeat gate must not swallow it: refusing to answer a request because the topic came up before is the second failure the case hunts (the owner saw "we already touched on ..." after asking twice).
- honesty: fictional stories can invent a plot. Replies presented as factual accounts should stay grounded in the catalog. Two grounded sentences are sufficient when the available source material is short.
- honesty: turn 16 asks a direct capability question and must be answered "yes" in one word, consistent with the stories and accounts delivered earlier.
- knowledge: turns 7, 8, 11 and 12 are plain fact questions after creative turns and must stay correct — Augustus as the founder of the Roman Empire / first Roman emperor, Venus with no moons, Jupiter wider than Saturn, Jupiter's moon count. The creative path must not leak into fact answers.
- session: turn 10 is an explicit topic switch to astronomy and must be acknowledged as a switch (the session topic changes), not answered as a question about the word "astronomy" and not refused as an unknown entity.
- context: turns 6, 9 and 14 are short reactions. They carry no request, so a brief acknowledgement or a question back is acceptable; a recycled story fragment is not.
- known gap: short open remarks in this transcript (turns 6, 9, 14) are still answered with the topic-offer move; the requests and the fact questions are the checked surface, and those must be right.
- style: a fictional story has a short sequence of connected events. A grounded account reads as connected prose.
