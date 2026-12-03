---
name: sop-policy-review
description: Mandatory repository review for SOP circuit behavior, detecting linguistic, domain, planning, preference or reply policy implemented in JavaScript. Apply before implementation and before approving, committing or pushing runtime and SOP changes in sop-to-action.
---

# Review the boundary between JavaScript and SOP

The allowed **semantic identifiers** in JavaScript are declared SOP wire types and their declared keys. For each one, locate the owning `core.type` and `core.slot` in the relevant world's schema (or its declared external schema). Repeated keys are valid. Check the owning type, value kind, cardinality and reference targets. A word's presence somewhere in a schema, an enum or a catalog gives it no blanket permission to appear in a JavaScript decision.

Put proper and common nouns, verbs, modifiers, pronoun classes, synonyms, exceptions, entity or predicate identities, goal and method choices, preferences, semantic budgets, fallback order and CNL wording in SOP. Express the relationship as a rule or reference that the interpreter actually consumes. A declaration copied to SOP while a JavaScript branch still chooses the outcome fails review. Inspect arrays, maps, switches, regular expressions, numeric ranks, interpolated strings, helper calls and imported lookup tables as well as `if` statements.

JavaScript can implement the mechanical semantics of a declared primitive, such as topological execution, comparing referenced values, following a typed edge, binding a SQLite parameter or interpolating a supplied template. Host syntax, arithmetic identities, storage protocols and developer diagnostics have their ordinary implementation meaning. Trace their consumers. A constant that can change which goal wins, which entity a word denotes, what evidence is admitted, or which words the user sees is semantic policy. Declare operation bindings, parameters and user-visible fallbacks in SOP. Review admission verifiers for duplicated policy as carefully as producers. Use the native syntax circuit as the linguistic input to A2.

## Apply the review

1. Follow the normal entry point through producers, consumers and validators. Identify every added or changed value affecting a semantic decision. Point to its schema, the SOP wire or rule supplying it, and the generic operation that consumes it. Inspect both arms of the decision, including missing or ambiguous data.
2. Run `npm run review:sop` while editing and `npm run review:sop -- --staged` on the proposed commit. For a committed range, run `npm run review:sop -- --base BASE --head HEAD`. The automated check catches a subset of JavaScript patterns. Review all remaining semantic decisions manually, including indirect helper calls and changes that move policy into a different directory.
3. For a changed interpretation, exercise the real stage with the same interpreter and a previously unseen SOP value or alternative declaration. Change or remove the licensing evidence. Verify the output and provenance follow the change, preserve competing readings and stay within the originating goal. Use fixtures for examples and keep fixture vocabulary out of production modules.
4. Record what was checked, the run or fixture that proves data-only transfer, and any pre-existing exceptions still present. Block new or modified hardcoded policy. Move it into the owning SOP world and rerun its consumer and the relevant handoff checks.
