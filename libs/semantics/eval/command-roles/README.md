# Command goal and role evaluation

Run from the repository root.

```sh
node libs/semantics/eval/command-roles/run.mjs --controlled-only
node libs/semantics/eval/command-roles/run.mjs
node libs/semantics/eval/command-roles/run.mjs --private-evidence
```

The runner commits saved readings through `createDialogueSemantics` and applies `projectCommandCandidates` followed by `projectCommandRoles`. The portable replay uses the same checked BrainVSS readings and attributed history as the command-candidate evaluation. The structural audit verifies a request goal for every current command candidate. Its ports, frames, role hypotheses, open requirements, qualifier attachments, preferences and context options must refer to the original evidence. Each role must cite an exact current source span, and prepositional roles must cite the clause-owned marker. The audit checks preservation of the input wires and rejects projected planning or execution wires.

The controlled panel derives 150 requests from 15 English Markdown families and ten vocabulary sets. The cases cover custom frames, new verbs with no applicable frame, moved arguments, two readings for one role, two roles sharing a marker, open requirements, history isolation, nominal-owned relations, opaque tails, missing and negative readings, and typed head classes in the default catalog. The seven intervention variants keep the lexical evidence fixed while toggling the typed frame preference, presenting an ineligible constraint as a preference, adding an unrelated capability declaration, and restricting dialogue scope. Two frame hypotheses survive the preference. The same retrieval role has two, one and zero prior-context options as the allowed scope is narrowed.

| Portable replay pool | Conversations | Turns | Goals | Framed goals | Role hypotheses | Open requirements |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Fixed benchmark | 27 | 340 | 16 | 2 | 2 | 0 |
| WildBench | 10 | 16 | 0 | 0 | 0 | 0 |
| WildChat | 594 | 1,002 | 101 | 42 | 51 | 4 |
| Combined | 631 | 1,358 | 117 | 44 | 53 | 4 |

Among the 117 goals, 73 had no applicable frame, including 16 with opaque tails. Ten requirements had multiple role hypotheses. Fifty-eight goals were follow-ups. No natural turn exposed a projected context option or typed preference. The controlled interventions exercise those behaviors. The receipt reports structural exposure and preserves the replay and stage checksums. [Aggregate receipt](receipt.json)

The optional review packet keeps source excerpts in an ignored owner-only directory. It uses the earlier privacy screen, selects distinct conversations, and prioritizes a frameless goal, an opaque goal when eligible, a framed ambiguity and frame and verb diversity. The paired excerpt presents command-only and goal-role evidence in deterministically assigned A/B variants. An independent reviewer judges both variants for request fidelity, role and constraint coverage, and unresolved context. Eight pairs were selected. Seven had an applicable frame, one was frameless, and the privacy screen admitted no opaque example.

The controlled readings are authored. Natural replay records exposure on saved syntax, and the excerpt review assesses only the screened pairs. Neither yields precision or recall over natural requests. Turns without an upstream command candidate, unavailable dialogue context, and full-text qualifier interpretation remain unscored.

## Paired Sol judgment

The paired receipt and packet refer to the original role projection. The later default groups only context-backed role hypotheses. Its separate replay checks the default and grammatical baseline on the same inputs, retaining the grouping policy as provenance. [Reviewed implementation](https://github.com/ml-circuits-research/sop-to-action/tree/6a7852a/knowledge/stages/command-roles) · [Default strategy replay](../interpret-goals/README.md)

| Variant | Adequate | Partial | Inadequate | Preferred |
| --- | ---: | ---: | ---: | ---: |
| Command candidate | 3 | 5 | 0 | 4 |
| Request goal and roles | 1 | 6 | 1 | 3 |

Five ratings stayed the same and three declined after role projection. One pair had no preference. Sol preferred some goal variants that made the deliverable explicit while assigning the same rating to both versions. The main errors were unsupported open requirements, a missed language binding despite a marked port, and a modifier promoted to a competing deliverable. Recipients, audiences and missing antecedents could remain implicit. [Scrubbed judgments](review-sol.json)
