# Expected — story-request

## Auto checks

- turn 3 expects: Roman
- turn 4 expects: Nero
- turn 5 expects: Venus
- turn 10 expects: astronomy
- turn 12 expects: 95 accept: ninety-five
- turn 16 expects: yes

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
