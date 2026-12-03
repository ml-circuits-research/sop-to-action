---
title: Proposed source regions before semantic interpretation
---

# Proposed source regions before semantic interpretation

This is the next architectural experiment, not an implemented stage. Production currently has eleven stages. The [quoted-data evaluation](literal-ownership.md) shows why the next iteration should establish literal identity before action matching: requiring an interior nominal first rejects valid requests, and quoted instructions can propose unrelated semantic roles before their scope is known.

## Source evidence first

Add a `source_analysis` stage before `syntax_to_semantics`. It would read the unchanged turn, original syntax, lexical occurrences and an SOP delimiter policy. A native scanning primitive would know delimiters, nesting, escapes and resource bounds, with no English verbs or tool meanings.

Its proposed outputs are:

| Evidence | Contract |
| --- | --- |
| Scan result | Full original text, policy, status and ordered inventory. |
| Literal region | Original turn/query/policy, container and body UTF-16 bounds, exact bytes. Its identity is the turn plus verified container interval. |
| Command tape | Ordered outside words/punctuation and opaque literal-region references. Interior words do not become action candidates. |
| Occurrence snapshot | Exact original lexical tuple and owner-field inventory, classified as outside, wholly in one literal, crossing or unverified. |

Do not rewrite or fabricate `syntax.clause` or nominal wires. The original parse remains context with explicit source-scope diagnostics. A body without a noun, a coordinated body, or an empty reader result must not force invention of a nominal merely to identify a quoted value.

Malformed or unsupported delimiters prevent this source method from claiming a complete request. A quote around an entire command cannot supply an outside governing action.

## A declared SOP source method

Reuse action frames, role specifications and capability port maps. Declare source forms as ordered slots: a frame verb class, a literal-role slot, a marked-relation class, an optional declared wrapper, and punctuation or presentation boundaries. These are data-driven grammar forms rather than one whole-sentence regular expression per verb.

For example, the same one-literal form can serve declared repetition and reversal capabilities. A two-literal form can bind object and marked roles for counting; its port map still orders haystack before needle. Vocabulary belongs to the existing declarations. Optional polite words can be a shared declared class rather than separate copies of every command.

A monotone SOP fold would track form, turn, next tape position, remaining slots and accumulated role evidence. Each transition consumes the exact adjacent tape item. Success requires start-to-end coverage and an unambiguous capability/role mapping. Unconsumed outside atoms become residuals. Equivalent successful methods may share a plan with distinct provenance; conflicting complete mappings require abstention.

This would be a genuinely alternative source-backed authority, not a fictitious `ground.expression` or an imaginary syntax owner. Downstream goal and projection contracts must explicitly accept it. The NLU-backed method remains available where its original port evidence is complete.

## Semantic scope and preservation

Only a governing occurrence proved outside quoted regions may nominate an action or answer-format instruction. An interior `Reply` or `Count` is data. A field crossing a delimiter is not wholly outside merely because part of it looks instructional; any independent suffix interpretation needs its own exact boundary and owner evidence.

A supplied-passage envelope requires separate treatment. The current runtime can align only the directive and preserve the body in `turn.passage`. That body must not be rescanned as outside command text or gain a source-only action unless an explicit policy licenses it.

Literal data may have rich or incomplete parser structure. A complete source grammar establishes the operation over its exact opaque bytes; it does not certify the linguistic truth of every interior parse edge. Aligned extra instructions outside the data remain obligations and cannot disappear under an ownership label.

## Validation and experiment gate

Recheck nominated source applications in analysis, preserving the original turn and occurrence inventory. Validation compares typed region/tape/snapshot tuples before sealing them. Planning rejoins current source bytes, the ordered slot proof, role values and read-only seals. Receipt IDs alone cannot attest source bytes.

Initially bound the physical scan to 64 regions and 512 outside atoms or supplied occurrence inputs. Keep the original payload opaque and resource limits explicit. Measure physical scanning, SOP matching and complete turn cost separately.

Before default migration, compare the unchanged legacy path, masked NLU-backed path and source-form path on identical original turns. Required tests include noun/coordination/fragment/empty-reader variants over the same tape; instructions inside versus outside quotes; mismatched and whole-command quotes; extra operations; equal repeated payloads; competing complete maps; changed source snapshots; plain arithmetic; and supplied-passage controls.

Preserve all frozen prior successes under the same output gold, verify no new false actions on broad controls, and use a fresh independent panel for transfer claims. The current failed-transfer receipts remain part of the record.
