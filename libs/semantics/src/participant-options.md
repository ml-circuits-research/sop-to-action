# Participant reference options

The default syntax-only `interpretSemanticGoals(input, { priorFrames })` can expose contextual grammatical mentions as options for a participant in a current user goal. Provide a current `dialogue.current` wire with a conversation position and speaker. Previous native readings take this shape.

```js
{ id: 'history.2', position: 2, speaker: 'assistant', syntax: priorNativeWires }
```

Use an array of frames with unique keys and positions earlier than the current turn, or a synchronous function returning that array. The function is called only if the current reading yields a supported participant site. The syntax array contains native SOP wires with references scoped to its own frame. Repeated local addresses across readings are supported.

The SOP catalog licenses specific reference forms at the head of a nominal directly filling a subject or complement slot of a user-owned goal. A `sem.participant_site` records the goal, current speaker record, clause, nominal, slot and licensing policies. Historical options use the subject or complement of an independent declarative, interrogative or imperative clause in a prior frame from either speaker. Each `sem.participant_option` records its source, grammatical slot and applicable slot and context policies. Its frame provides the original key, position and speaker. A frame can supply multiple independent clauses, with each eligible nominal occurrence remaining separately addressable.

An independent statement in the current reading can provide local topic options when it is the only such statement outside the goal. They cite the current speaker record and their grammatical owner. Native wire order does not provide evidence that the local statement preceded the goal. The `local_context` tier therefore has no chronological score and no preference relation to historical candidates.

SOP rules emit `sem.participant_preference` wires for the available options. A historical preference records its frame position and the newest frame with an eligible option. Options from that frame share the `most_recent_history` tier. Other historical options carry the `earlier_history` tier and remain ordered by their own frame position. A later frame with only excluded forms contributes no options and does not affect the tier. Equal positions give equal chronological preference. The result exposes `participantSites`, `participantOptions` and `participantPreferences`. The options list presents the historical group in descending position, followed by the separate local group. Goal circuits follow typed ownership to include each goal's options, preferences and policy evidence.

Interrogative operators, pronoun heads, generic quantified heads and declared nonspecific modifiers are filtered. Copular complements, coordinated participants and nominal dependents remain outside the supported slots. Subordinate clauses and unowned nominals cannot supply options. The native schema cannot identify quotation when its structure fails to distinguish the quoted material. Chronology gives a preference among observations. Identity, agreement, animacy and coreference remain unresolved. An empty option list leaves the site open.

Replay an enriched circuit with independently supplied prior frames. The library rederives and checks the previous projection, including the policy and preference wires. Archived frame wires in an enriched result require independent history on replay.
