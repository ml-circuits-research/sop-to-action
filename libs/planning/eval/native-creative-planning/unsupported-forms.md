# Unsupported artifact forms in the A4 creative replay

The [paired replay](receipt.json) yielded 201 eligible artifact preparations from 1,838 frozen turns. The installed forms covered 41 preparations and produced 162 paths. The other 160 preparations had a folded `syntax.nominal.head` absent from the installed form catalog. These are preparation counts, so repeated requests in a conversation count separately.

The audit collected only unsupported preparations during a replay with the receipt's pinned SQLite pack. Review followed each preparation's artifact, event, and obligation references to the saved syntax. The head inventory is mechanical. The disposition labels are a manual reading of attachment, dependent, and event evidence, and indicate what A4 could justify from the circuit. Generic or competing readings count as open. The instrumented replay reproduced the checked-in receipt byte for byte.


## Head inventory

The 160 preparations span 75 distinct folded heads. All 160 preparations cite an event with frame `command.create`. That frame by itself leaves the requested form and its evidence requirements open.

| Count per head | Folded heads |
| ---: | --- |
| 11 | post |
| 10 | song |
| 9 | script |
| 7 | code |
| 6 | plan, riddle |
| 5 | essay, joke |
| 4 | letter, lyrics, season |
| 3 | advertisement, email, program, resume, text |
| 2 | ad, article, dialogue, function, haiku, jokes, proposals, quiz, review, rubric, scene, something, suggestion, tweet, word |
| 1 | advertisements, appearances, bunch, chapter, character, checkmate, complaining, copy, expression, fantasy, faq, fiction, file, grammar, guide, introduction, limerick, message, one, paragraph, pitch, plot, points, prequel, prompt, questions, rant, rap, recipe, report, reviews, section, sentence, solutions, solving, statement, summary, task, title, tldr, version, versions, warriors, way |

## Circuit dispositions

| Disposition | Official | Natural | Total | Circuit evidence |
| --- | ---: | ---: | ---: | --- |
| Verse and song | 15 | 2 | 17 | Ten `song`, three `lyrics`, two `haiku`, one `rap`, one `limerick`. Verse-specific heads license composition shape. An `about` edge such as lyrics → girl supplies a topic mention. |
| Jokes and riddles | 10 | 3 | 13 | Six `riddle`, five `joke`, two `jokes`. Saved qualifiers include `about` → rockets and `for` → wife, with an explicit romantic dependent on the latter. |
| Dialogue and narrative | 3 | 6 | 9 | Two `dialogue`, two `script`, one each of `character`, `fantasy`, `fiction`, `prequel`, `scene`. The dialogue attaches `between` → people (IFEval 0006). Positive script evidence includes `sitcom` as a dependent and a `for` relation to a nominal headed `Characters` with named dependents. |
| Expressive documents or proposals | 5 | 4 | 9 | Two `post`, two `proposals`, one each of `ad`, `advertisement`, `guide`, `rant`, `tweet`. Examples include funny post with distinct `for` (audience) and `about` (topic) edges (IFEval 0089), a satirical guide, and imaginative proposals whose `for` edge targets comedy. |
| Evidence-dependent or functional artifact | 34 | 39 | 73 | Includes six `plan`, six `post`, five `essay`, six `code`, three `program`, four `letter`, and three `resume`. The same `script` head occurs with `roblox`, `Perl`, training employees, and a presentation. An essay's `on` edge points to a dated election nominal (IFEval 0200). |
| Source-dependent rendering or transformation | 4 | 4 | 8 | One each of `lyrics`, `code`, `scene`, `summary`, `title`, `tldr`, `version`, `versions`. Examples include `lyrics` → `to` → hit song (IFEval 0007), `summary` → `of` → maternity leave policy (IFEval 0176), and `version` → `of` → battle. This is a review disposition within the create cohort. |
| Fragmentary or displaced head | 2 | 6 | 8 | Two `word` and one each of `bunch`, `complaining`, `grammar`, `solving`, `warriors`, `way`. In IFEval 0099 the preparation points to `word` and an edge targets `riddle`. IFEval 0185 puts `letter` in the dependents of `complaining`. Those cases call for attachment review upstream. |
| Form or intent open | 6 | 17 | 23 | Includes three `post`, three `script`, four `season`, two `text`, and two `something`. A dated NBA season has insufficient evidence to choose reporting or simulation. A generic `post` or `script` may need more evidence about purpose or subject. |
| **Total** | **79** | **81** | **160** | |

**48 of 160 preparations (30%) are candidates for a creative grammar.** Keep the remaining **112 (70%)** outside creative admission on the saved evidence. This includes 89 preparations with functional, source-dependent or displaced-head evidence, plus 23 that should stay open. The high-volume `post` and `script` heads each have only two creative candidates. The head strings alone would license 16 additional preparations across those two forms.

## Candidate SOP experiments

1. **Verse and song composition.** Try extending the verse graph with stanza or verse/refrain options via SOP form declarations for song, lyric, and short-verse forms. Keep meter, rhyme, and language as open obligations unless independently bound. Preserve the distinction between composing lyrics and requesting existing lyrics, including a test that removes a licensing source relation and a test for an unseen verse-form declaration.
2. **Clue and payoff composition.** Try a shared graph with setup or clue, expectation or inference, and punchline or reveal paths for joke and riddle forms. Keep the target answer, clue validity, humor framing, and requested item count separate. Hold out another form in the same family and verify it can be introduced by data. Compare singular and plural cases without inferring count from the form alone.
3. **Scenes and character interaction.** Try paths with participants, scene premise, and turn or conflict development. Use typed participant evidence from the owned relations and leave missing roles open. Test a dialogue, a sitcom script, a software script, and a scene with a source attachment. A head-only script declaration would conflate software with dramatic writing, and a source relation can require adaptation or retrieval.
4. **Framing for expressive documents.** Test a separate, qualifier-licensed structure on the subset with explicit satire, fiction, or humorous style. Keep audience, topic, and endorsed factual content in distinct typed roles. Hold out ordinary posts and ads, then remove or relocate the expressive dependent to verify that the same head no longer licenses this grammar.

Use SOP catalog entries, typed evidence, and graph rules for admission, transitions, and operations. Use the existing paired replay to measure preparation counts by family and exclusions, preserve blockers and ambiguous roles, validate ordered provenance, and compare the complete ordinary A5 output. New paths remain advisory with `authority=none` and open constraints.
