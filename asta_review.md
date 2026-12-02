# Open issues

- Lookup needs better label grounding. A reader can include articles in a label, so `What is a quasar?` misses the indexed title. An acceptance check should recover that title and preserve an article when it is part of a distinct title.
- Location questions depend on their admitted syntax. Both supported readers returned an unsupported outcome for `Where is Mount Rainier?` in the initial validation. Check the admitted syntax against a known coordinate record, then test a fresh place and a distinct label.
- Repeated labels can leave a question ambiguous. The current clarification indicates competing values. A follow-up does not narrow the candidates across turns.
- The first implementation compiles one indexed lookup method. The independent dialogue corpus also requires editing, composition, arithmetic, and session memory. These need new typed methods and stage-level transfer tests.
- Syntax admission currently takes the first valid proposal. The engine exposes the candidate count. Contextual selection and recovery policies have yet to be validated on independent conversations.
- Imported assertions have source identity but the generic record schema stores the object as text. Richer cross-source joins and reasoning over WordNet senses require typed target identifiers and alignment rules.
