---
title: Source-backed action arguments
---

# Source-backed action arguments

The subsequent [quoted-data ownership iteration](literal-ownership.md) extends this contract to one-port repetition and reversal, adds native execution-time anchor snapshots and exposes new admission regressions. The measurements below record the original argument-role release.

A parsed number or quoted string does not identify its role in a request. In an imperative subtraction request, the written object is the subtrahend, while the argument introduced by `from` is the minuend. In a literal counting request, the fragment being counted and the text being searched must remain distinct. The application contract represents those roles before constructing a plan.

The interpreter has no JavaScript dispatch on those verbs. SOP frame declarations select syntactic ports, source codecs and capability port order. A native verifier checks source geometry. SOP rules decide whether the entire request is supported and bind its roles to an executable capability.

## Declarations and evidence

| Wire | Purpose |
| --- | --- |
| `sem.action_role_spec` | A named semantic role, its syntactic port, its source codec and allowed marker/governor policy. |
| `sem.action_frame` | A declared verb family and its required object and marked roles. |
| `sem.action_port_map` | The capability family and operation, with roles mapped to its ordered input ports. |
| `ground.application_role` | A proposed role retaining the original clause, nominal, lexical occurrence and owned relation. |
| `tool.action_argument_source` | An opaque source descriptor: role, original owner, lexical anchors and codec. |
| `tool.verify_action_layout` | An invocation containing the original turn, declared punctuation policy and complete source inventory. |
| `tool.action_layout_result` | A typed source-layout outcome: `verified`, `invalid` or `limit`. |
| `tool.action_source_value` | Exact raw value text, UTF-16 value/container intervals and original source references. |
| `ground.application_verified` | A validated complete turn text, layout and ordered role assignment, read-only to planning. |
| `ground.application_value_proof` | An exact copy of each validated source-value tuple, with its original record reference. |
| `ground.application_anchor_proof` | The complete lexical occurrence and ordered original owner-field values used by the source check. |
| `ground.application_authority` | Planner evidence that the complete supported application, roles and input order agree. |

These are local semantic and execution schemas. The upstream syntax schema remains owned by `soplang-nlu`.

## One role engine, different capabilities

The default subtraction map connects the marked minuend to the first tool input and the object subtrahend to the second. Division connects the object dividend first and the marked divisor second. Literal counting connects the marked haystack first and the object needle second. Word order and tool input order are separate relations.

A wrapper such as `occurrences of` is declared in the role specification. Its original noun and owned marker remain evidence; they do not become part of the searched fragment. A marker governor may be the action, direct object or wrapper only when the declaration permits it. An unrelated same-spelling marker cannot supply a missing argument.

[Role and frame declarations](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/preferences/defaults/action-application.sop) · [Shared SOP role interpreter](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/action-application/roles.sop)

## Source geometry is separate from meaning

The `field` codec verifies original syntax-field bytes against lexical occurrences. It can retain source punctuation omitted by lexical tokenization, including an original negative sign, only when the original field itself contains those bytes. It cannot infer a sign or manufacture a numeric expression.

The `quoted` codec finds one declared paired container enclosing the argument anchors and returns its untouched interior. Unicode characters, whitespace, punctuation and mentioned operation words remain literal data. The native verifier does not unescape or rewrite them. An operation word inside a quotation cannot act as the unquoted command header.

Header, marker and argument intervals must not overlap. Their ordered union must cover the content region using only the gaps and terminal punctuation declared in the SOP layout policy. A trailing unknown instruction, omitted word, mismatched quote or a quotation around the whole command prevents verification. Geometric coverage is necessary but does not replace syntactic role ownership and semantic closure.

The current source verifier is bounded to 16,000 UTF-16 code units, 256 input wires, 64 source anchors and bounded quote inventories. Text transformation primitives retain their own smaller payload limits. A source-layout success does not override a tool's input contract.

[Native source verifier](https://github.com/ml-circuits-research/sop-to-action/blob/main/src/runtime/action-layout.mjs) · [Source codec schema](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/schema/execution/action-layout.sop)

## Validation boundaries

The running pipeline retains its eleven named stages. Each stage has one SOP graph invocation followed by any native activations it schedules. A rule cannot consume a native result that will only be produced after its invocation.

| Boundary | Work and published evidence |
| --- | --- |
| `syntax_to_semantics` | Reconstruct source-owned roles and schedule the first exact layout check. Publish raw source values. |
| `expression_analysis` | Reconstruct roles, schedule an independent layout check and separately parse numeric argument intervals. No synthetic infix string is assembled. |
| `expression_validation` | Compare the first and second layout checks, seal complete role/value tuples, and validate neutral numeric trees. |
| `syntax_to_plan` | Reconstruct roles again and compare current records with read-only seals. Authorize the complete application before publishing arithmetic nodes or a text-transform goal. |
| `plan_refinement` and `plan_to_tool` | Reuse existing method refinement and ordered capability inputs. |
| Execution and realization | Run the existing primitive and render its exact result through CNL. |

A changed value cannot inherit authority merely by keeping its old ID. Planning must rejoin its exact text, bounds, role, owner, lexical anchors, source query and container bounds to the sealed tuple. The seals belong to the preceding validation stage; the planner cannot mint replacements.

The validated application also retains the complete original turn text. Planning requires an exact match, so appending an instruction after validation cannot reuse an older complete-source proof.

Each header and argument anchor also has a separate seal. It retains source, field, occurrence, token positions, offsets, raw text, optional geometry and the original ordered field inventory. Keeping an anchor ID while moving it to an equal-spelling occurrence or changing its owner's field invalidates the proof. A correct final number alone would miss that provenance error.

Source verification, complete semantic authority, ordered lowering, exact primitive results and final response format are separate assertions. Tests should report which boundary fails rather than infer success from a plausible final string. Independent live-reader and controlled-syntax panels distinguish upstream representation losses from local interpreter failures.

## Scope and open limits

Arithmetic and count use two required roles. Quoted repeat and reverse now use one role in the same contract. This is not a general variable-arity application language or a complete English argument parser. Unsupported attachment structures, coordinated argument roots, additional constraints and missing source occurrences can still prevent admission. Adding a verb declaration does not by itself prove that a new capability or interpretation is correct.

The installed numeric role accepts a literal or one supported signed literal. Compound operand trees are not yet admitted by this application profile. A quoted role still needs an aligned nominal seed; additional interior syntax can now be accounted by the shared literal ledger. Punctuation-only strings and unsuitable argument roots remain limitations. Polite/modal requests and presentation fused into the action's modifiers remain unsupported by this frame. A separate, owned imperative presentation clause can use the existing request-region and answer-projection contracts.

This contract addresses argument binding. It does not solve unrestricted composition, implicit discourse requests or factual knowledge selection. Those require their own typed evidence and independently validated transformations.

## Attempts and corrections

- Rechecking a layout natively during planning would produce its result after the planner's SOP invocation. A draft using that result could not form a goal. The second check now runs in analysis, and validation seals its agreement with the first check before planning begins.
- Treating an independently parsed operand as a whole arithmetic request would give partial input authority. Numeric arguments instead retain a source-value reference, and their trees receive compilation permission only after the complete application is authorized.
- The former literal-count producer used a whole-input text pattern without the shared argument-role contract. It is removed when the shared path replaces it; count failures cannot fall through to that weaker producer.
- Wrapper nouns and their literal contents must not compete as two candidates for the same required role. The role policy and source proof must identify which constituent supplies the actual tool value.
- Sealing value tuples and anchor references initially missed changes to the anchors themselves. Independent mutation tests moved a repeated numeric occurrence, changed its field index and edited its owner's head while preserving IDs. Separate complete anchor and owner-field seals now make those changes observable to planning.
- Exact argument intervals alone did not detect an instruction appended to the turn after validation. The complete source text is now sealed and compared before authorization; the regression produces no arithmetic nodes.

## Independent measurements

On 27 independently frozen English turns, exact positive delivery rises from **4/18 to 7/18**, and all **9/9** negative controls remain safe. Arithmetic rises from **1/10 to 4/10**. Literal count remains **3/8**, with one gain and one lost earlier delivery: the reader places a word from the quoted payload in a command modifier, which the current role profile rejects. This is a measured regression, not evidence that the original request was invalid.

Among formatted pairs, the baseline-proven group remains **0/1**. The two pairs without a working plain baseline remain a separate group and rise **0/2 to 1/2**. This preserves the original denominators and does not attribute the new delivery solely to formatting. Six of the seven delivered positives have complete shared source/anchor seals and ordered lowering; the seventh retains an earlier arithmetic path.

On the independent 13-circuit panel, exact positive delivery rises **4/8 to 6/8**, with **5/5** controls safe. All six delivered positives have the complete shared proof. No LLM judge supplies these scores.

The full suite passes **423 tests**, and the deterministic corpus passes **1,522 intermediate cases**, including twelve new cases across seven boundaries. The corpus also supplies a new declared frame and reversed subtraction map without a JavaScript change. Renaming syntax addresses and reversing wire listing each preserve all **83** semantic fixture expectations. These are finite tests of the declared contracts, not a proof of arbitrary dialogue competence.

All 138 earlier supplied-text/effect cases retain their delivery/control identities and statuses. The mixed 1,368-turn replay retains every public response/status and its 46 complete paths. That broad sample shows preservation and no observed broad delivery gain.

The older operator panel's expression-only rubric still reports 13/16 in both versions. A supplementary replay of all 26 original turns verifies three additional arithmetic deliveries through the new application authority, against the same ordered operands, public values and presentation obligations. The original rubric and supplementary source-contract results are retained separately.

Local reader-free p50/p95 turn times were 70.2/119.9 ms before and 89.3/217.5 ms after the change. The candidate ran alongside other tests; these measurements exclude startup, reader capture and oracle scoring and do not isolate a causal performance cost.

[Frozen gold, original reads, exact proof receipts and replay commands](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/action-role-transfer)
