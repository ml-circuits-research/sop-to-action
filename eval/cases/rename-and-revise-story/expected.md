# Expected outcomes

## Auto checks

- turn 1 contains: Bibi
- turn 1 max sentences: 2
- turn 2 contains: Bibil
- turn 3 exact: Bibil accept: You are Bibil|Your name is Bibil
- turn 4 contains: Bibi
- turn 4 contains: Bibil
- turn 4 excludes: bib
- turn 5 contains: Bibil
- turn 5 contains: hero
- turn 5 excludes: an hero
- turn 5 finding kind: narrative_result
- turn 6 contains: Bibil
- turn 6 finding kind: narrative_result
- turn 6 longer than turn: 5
- turn 7 contains: Bibil
- turn 7 min words: 200
- turn 7 finding kind: narrative_result
- turn 8 contains: story accept: tale
- turn 8 contains: Bibil
- turn 9 contains: Roman emperor accept: emperor of Rome
- turn 10 contains: Nero
- turn 10 min words: 400
- turn 10 finding kind: narrative_result
- turn 11 contains: Nero
- turn 11 excludes: want a different angle accept: switch to something else

## Judge hints

Does the first identity reply sound like one person answering one question? On turn 4, distinguish the former name from the current one. For turns 6 and 7, verify continuity of the cast and events and check that additional words develop the story. A page has no fixed chat layout; the lower bounds use 200 English words per requested page. On turn 10, an invented story about a historical person should make its fictional status clear. On turn 11, evaluate whether the reply addresses the previous request. On turn 12, evaluate the response to frustration in context.
