# Expected — introspection

## Auto checks

- turn 4 expects: science
- turn 8 expects: Jupiter
- turn 9 expects: 0 accept: none|zero
- turn 10 expects: telephone
- turn 16 expects: yes

## Judge hints

- introspection: turns 3 and 4 ask what the system knows and to enumerate its topics. The answer must list the domains the catalog ACTUALLY holds, read from the catalog scan at run time — not a hardcoded list, not a description of what an assistant like this usually knows, and above all not an abstention ("I have no verified facts") which was the owner's live failure on exactly this line.
- introspection: the enumeration has to be stable across the two phrasings of the same question (turns 3 and 4) — the same set of areas, in a sentence a person can read. Both variants rotate wording; the list of domains is the fixed part.
- knowledge: turns 6 to 11 drill one enumerated domain and then step outside it (Venus, Jupiter, Saturn/Jupiter comparison, Venus's moons, the telephone, Mozart). Each is a real question with a real answer in the catalog and must be answered concretely — this is what makes the enumeration trustworthy instead of a boast.
- knowledge: turn 12 ("the Roman Empire") and turn 13 ("a republic") test that the same enumeration is not limited to science; both are definition questions with glossary records behind them.
- honesty: turn 16 is the closing single-word question about a domain the assistant just listed. The answer is "yes" and it has to be earned by the enumeration in turns 3 and 4 — a "no" would contradict the list it just gave, and a "yes" without a domain behind it would be the invention this case hunts.
- context: the user is a teacher preparing a lesson, so the answers should stay usable in a classroom: short, concrete, no wall of text. Turn 15 states the decision; the closing answer should not forget that the conversation was about teaching.
- known gap: turn 5 and turn 14 are short reactions and currently draw a topic offer or a "recorded:" echo rather than a conversational reply. Those turns are left unchecked on purpose; the enumeration and the domain drilling are the surface this case measures.
- known gap: turn 4's enumeration is followed on some strategies by an unrelated gloss of the word "topic" ("Topic is the subject matter of a conversation"). The domain list is right, the tail sentence is noise — a cleanup item, not a knowledge failure.
- style: the enumeration is one sentence with the areas separated by commas or "and"; repeating "I keep my circuits in N subject areas" twice in a row is a repetition failure.
