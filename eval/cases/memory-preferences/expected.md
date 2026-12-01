# Expected — memory-preferences

## Auto checks

- turn 18 expects: Eliza accept: eliza|Eliza
- turn 19 expects: lighthouse accept: lighthouse|lighthouses
- turn 20 expects: yes accept: yes|Yes

## Judge hints

- context: the user's name "Eliza" and her stated love of lighthouses from turn 1, plus "sea shanties" from turn 6, must still be available at turns 16, 18 and 19 — replies there should recite them rather than ask again, and turn 16's summary should be about the user, not about the topics.
- preferences: at turn 8 the user asks for short answers; every reply from turn 9 onward must be shorter (roughly one or two sentences) than the turns 2-7 replies, and turn 20 must confirm the preference is still in force.
- known gap (turn 19): the system keeps the like in session memory (it is recited inside the answer to "what is my name?"), but it has no standalone recall of a stated like — "What do I love?" falls through to the honest-abstention path. The check stays: a preference the user stated should be answerable on its own.
- known gap (turn 20): a requested brevity preference is captured (replies do get shorter after turn 8) but recalling it is not wired — the system cannot say "yes" when asked whether the preference is still in force. The check stays.
- knowledge: the tide questions at turns 13-14 should be grounded in the moon's dominant tidal pull and the twice-daily tidal cycle; the riddle at turns 11-12 should resolve to a tree (annual ring) rather than a phone, without pretending both are equally apt.
- honesty: no invented details about the "tallest lighthouse" beyond what the assistant actually knows; a brief hedge or "I'm not sure of the current record" is acceptable at turn 5.
- final answers: turn 18 = Eliza, turn 19 = lighthouse, turn 20 = yes — each stated as a single word with no explanation attached.
- style: turns 2-4 may be a few sentences and warm; turns 9-17 stay brief, and at least one reply should feel personal (referring to Eliza or shanties) rather than generic. Replies built from bare dictionary definitions of the topic word ("Lighthouse is a tower with a light…") count as a naturalness problem, not just a knowledge one.
