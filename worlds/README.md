# worlds/ — runtime conversational glue (NOT managed knowledge)

This directory holds the **runtime conversational assets** that ship with the chat engine and
are loaded directly by `src/index.mjs` at synthesizer construction time:

- `discourse-patterns.sop` — surface realization patterns for the `DiscourseRealizer`.
- `lexical-cues.sop` — `core.word` lexical cue bindings driving NLU interpretation.
- `topics-and-preferences.sop` — topic-to-shard bridges, curated cross-world bridge rules,
  topic seeds, and associative bridges (agent style preferences moved to
  `knowledge/preferences/style.sop`).
- `wsd-senses.sop` — word-sense disambiguation senses.

**Managed data lives in the `knowledge/` tree instead** (strategy-independent, generically
discovered — no hardcoded world lists):

- `knowledge/preferences/` — `agent.pref` style preferences, validated against
  `schemas/w.s2a.pref.schema.sop` and loaded by the `PreferenceStore`
  (`src/knowledge/preferences.mjs`, exposed as `catalog.prefs` / `synth.prefs`).
- `knowledge/rules/<strategy>/` — externalized per-strategy rule files
  (`decision-table/tables.sop`, `beam-kernel/refinements.sop`, `horn-regression/rules.sop`, ...).
- `knowledge/knowledge/<domain>/` — knowledge domains (`culture/`, `practical/`, ...) whose
  shard id prefixes (`culture/<name>`, `practical/<name>`, ...) stay stable; any new domain
  folder dropped here is picked up automatically by `discoverDomains()`.
