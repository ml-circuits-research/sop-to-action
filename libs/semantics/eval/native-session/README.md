# Native semantic session replay

Run `node libs/semantics/eval/native-session/run.mjs` from the repository root. The input is a sequence of saved native user circuits for each of 631 conversations. Earlier assistant messages in this pack lack native syntax and cannot supply antecedents in this replay. Unit tests separately exercise a typed assistant antecedent after closing and reopening a SQLite database.

The test compares the semantic circuits produced with an in-memory store, an on-disk SQLite database, and a zero-frame retrieval window. It checks parity of all wires across storage backends, the source position of each proposed antecedent, and the unchanged current goal and site inventory under the zero-frame control. Counts measure possible bindings. Selecting an actual referent requires additional evidence.

`createNativeSemanticSession({history, sessionId})` accepts an `openConversationHistory` store. Give each message its expected position, its speaker and its native syntax wires. Positions start at one and include both speakers. Reopening the same session can retrieve the earlier frames. Separate session identifiers isolate the history. Writes take place after interpretation, with the store enforcing the expected position. The caller owns the store lifetime.

An open participant site triggers a read of previous frames. The installed SOP window selects up to four most recent messages; pass a validated `windowPolicy` wire to change the budget. The result records the exact positions read. It also links retained candidate mentions to their source frame. This local conversation history is distinct from the general factual knowledge pack. [Window preference](../../../../knowledge/preferences/defaults/semantic-context-window.sop) · [Participant rules and limitations](../../src/participant-options.md) · [Session tests](../../test/native-session.test.mjs)

At revision `95a4089`, 63 open participant sites occurred on 58 turns. Nine sites gained earlier candidate mentions in the four-frame window. Eight had a single option and one had two. On all 1,358 turns, in-memory and SQLite output wires were identical. Eight of the nine turns with options came from the fixed benchmark. [Structural receipt](receipt.json)

The circuit-only Sol panel selected 12 different fixed-benchmark conversations after the structural checks passed. Ten projections were graded partial and two inadequate for planning. Three supplied an older historical candidate judged implausible to use alone. Three others represented possible response constraints or a topic transition as separate goal hypotheses. One suspected type error from the subjective review was disproved by resolving the historical SOP addresses. Generate the private packet locally with `node libs/semantics/eval/native-session/review.mjs`. It includes only structured circuits. [Review scores and checked findings](review-sol.json)

## Local candidates and recency preferences

In the same 631 conversations, 37 of 63 open sites acquired candidates. The earlier policy supplied candidates at nine. There are 97 historical and three local options under the new policy. On 26 sites the most recent eligible frame contributed one option. Ten other sites had multiple equally recent options. Recency establishes which candidates have that preference; it leaves actual reference open. The memory and SQLite session backends produced the same complete circuit on all 1,358 turns. [Ranked replay](ranked-receipt.json)

A masked paired Sol review reused all 12 reference cases and their exact native circuits. Four changed. The reviewer preferred the ranked output on three, including two where a most-preferred nominal directly matched the likely referent. The third supplied an indirect clue. One new top-ranked candidate was judged misleading, and the reviewer preferred the earlier empty result. Recreate the original private packet by running the reference review generator at revision `28ad196` before running `node libs/semantics/eval/native-session/pair-review.mjs`. The latter verifies the reference packet checksum and writes the anonymized pair labels and key to separate local files. The scripts require no model calls. [Paired scores](ranked-review-sol.json)

## Composed A2 replay

```sh
node libs/semantics/eval/native-session/semantic-turn.mjs > /tmp/semantic-turn-receipt.json
diff -u libs/semantics/eval/native-session/semantic-turn-receipt.json /tmp/semantic-turn-receipt.json
```

The runner verifies the installed SQLite SHA-256
`857177c04dfcb13c54c1696679ebf5cf8f66ced990bb748ce96f6722d2b54755`
before opening it read-only. If the installed pack has since changed, give
`--pack-directory` a directory containing that release as `browser.sqlite`
and run the same command. To measure a different release, additionally pass
`--pack-sha256` with its digest. `--timings` adds local accumulated runtime
per arm and is omitted from the deterministic receipt.

Both arms receive the same frozen native syntax and structured prior frames
within the installed SOP context window. The natural bank contains captured
user syntax only, with the saved positions. The official bank retains its
captured speaker and position metadata. The baseline is the public relation
projector with its default strategy. The composed public entry calls that
strategy and appends the event, role preference, and record projections.

All 480 official and 1,358 natural turns preserved their roots, outcome and
relation-projector wires. The composed path added evidence to 353 roots.
The membership audit assigns each event, role, port, preference, record scope,
request, receipt and evidence row to its owning goal through declared
references. It checks all 1,166 added memberships for absent or borrowed
evidence, including each row’s supporting references. There were zero
composition, preservation, ownership or context errors. The 39 record
evidence rows preserve unresolved relevance. The replay measures structural
coverage and evidence ownership, and does not score whether that evidence
answers the user’s request.

The final receipt includes the SOP context-window and record-budget digests.
One local run accumulated about 13.0 seconds for the baseline and 20.3 seconds
for the composition across the 1,838 paired turns. These measurements exclude
input loading and the evaluator’s checks. The baseline ran first for each pair.
