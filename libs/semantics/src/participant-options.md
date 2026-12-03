# Participant reference options

The default syntax-only `interpretSemanticGoals(input, { priorFrames })` can expose earlier grammatical mentions as options for a participant in a current user goal. Provide a current `dialogue.current` wire with a conversation position and speaker, and supply previous native readings with this shape:

```js
{ id: 'history.2', position: 2, speaker: 'assistant', syntax: priorNativeWires }
```

Use an array of frames with unique keys and positions earlier than the current turn, or a synchronous function returning that array. The function is called only if the current reading yields a supported participant site. The syntax array contains native SOP wires with references scoped to its own frame. Repeated local addresses across readings are supported.

The SOP catalog licenses specific reference forms at the head of a nominal directly filling a subject or complement slot of a user-owned goal. Each `sem.participant_site` identifies that goal, current speaker record, clause, nominal and slot. A `sem.participant_option` links the site to one nominal and slot of a prior independent declarative clause, with the original frame key, position and speaker available through `sem.participant_frame`. An empty option list leaves the site open. Competing occurrences, including two occurrences with identical labels, remain independently addressable. The interpretation result exposes `participantSites` and `participantOptions` alongside its existing goal fields. The goal circuits follow site and option ownership back to their goal and include each option's prior evidence.

Only the declared forms and grammatical positions can produce sites. The catalog excludes some contexts where an apparent reference may be a dummy subject or the complement expresses a predicate. A prior question, a subordinate clause, and a nominal without a licensed owner cannot supply an option. The native schema cannot identify quotation when its structure fails to distinguish the quoted material. Options do not establish discourse salience, agreement, animacy, coreference or real-world identity. Coordination, possessive dependents, deixis, and domain knowledge are outside this projection.

Replay an enriched circuit with independently supplied prior frames. The library rederives and checks the previous projection. Archived frame wires in an enriched result do not authorize their own reuse as new history.
