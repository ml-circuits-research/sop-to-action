# Open issues

- Lookup needs better label grounding. A reader can include articles in a label, so `What is a quasar?` misses the indexed title. An acceptance check should recover that title and preserve an article when it is part of a distinct title.
- Location questions depend on their admitted syntax. Both supported readers returned an unsupported outcome for `Where is Mount Rainier?` in the initial validation. Check the admitted syntax against a known coordinate record, then test a fresh place and a distinct label.
- Repeated labels can leave a question ambiguous. The current clarification indicates competing values. A follow-up does not narrow the candidates across turns.
- Refinement selects a lookup method by relation with a unique fallback. A tie currently produces no step or typed explanation. The only executable planning operation is indexed lookup. The independent dialogue corpus also requires editing, composition, arithmetic, and session memory. These need new typed methods and stage-level transfer tests.
- Syntax admission currently takes the first nonempty proposal accepted by the reader adapter, then validates it against the production schema. The engine exposes the candidate count. Contextual selection and recovery policies have yet to be validated on independent conversations.
- The store can traverse identified graph edges and resolve English labels. The current dialogue planner still needs an executable method for selecting a property, reconciling competing entity IDs, and returning a bounded, source-backed explanation across turns.
- Independent conversation tests include open-ended requests with no deterministic correctness oracle. Report their plan and evidence coverage separately from the checks that can grade an answer.
