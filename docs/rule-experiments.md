# Measured rule transformation experiments

This page records completed experiments and their limits. The sole future implementation plan is [refactory_plan.md](https://github.com/ml-circuits-research/sop-to-action/blob/main/refactory_plan.md).

## Executable experiments with compact guards

Two offline experiments emit candidate SOP selectors and run them through the production graph matcher. They search a declared family of possible guards. Every positive training observation must be covered, and every training counterexample must be rejected. The data alone can leave several consistent guards. A probe on which they disagree can distinguish them. [Examples, snapshots and commands](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/guard-induction)

* **Named set and integer interval.** On a synthetic two-field request, the positive endpoints suggested an inclusive interval. The interval alone also admitted three ineligible inputs. Two equally compact conjunctions of a named set and that interval fit all six training cases. They agreed on eight of nine held-out decisions. A separately labeled probe distinguished the two hypotheses. The chosen guard scored 9/9 on the original holdout, compared with 6/9 for memorized pairs. The available classes were prior knowledge and the cost counts field constraints.
* **Grammatical roles in real reader circuits.** A second experiment used 12 development and 16 held-out English turns with independently specified labels for one syntactic decision. BrainVSS produced the circuits. Two of 32 candidates fit all 12 development examples. The smallest retained four constraints. It accepted all six eligible held-out inputs and rejected nine of ten ineligible inputs. In the one false positive, “both” modified “you” through a separate relation. A guard that only inspected the nominal could not see that attachment. The production chat never loaded the learned candidate.

These examples distinguish learning the condition of a rewrite from learning what output graph to construct. The consequence and candidate vocabulary are supplied in both experiments. Learning those from raw dialogue and resolving the resulting competing hypotheses remain open.

## Learning the output fields of a rewrite

A separate experiment starts with the typed roles and guards for a sourced property lookup and the output type `cnl.property_statement`. It infers which inputs supply the output fields. Three annotated circuit pairs distinguish explanations that a single pair cannot resolve. In one pair, the entity and answer have identical text. In another, the goal, step and returned labels differ. Preserving these contrasts makes it possible to identify the correct source role.

The inferred emit copies the result reference, property noun, returned entity label and value. It matched the installed emitter and all six held-out expectations: three exact outputs with the correct provenance references, and three cases where the supplied guards required no output. The search can choose literals and typed copies from the supplied roles. It cannot invent joins, missing role names, arithmetic, new wire types or a new execution primitive. [Executable experiment and paired circuits](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/emit-induction)

## Discovering a guard based on a graph property

Suppose a plan needs to bind a human actor. A rule per occupation grows with the vocabulary. Instead, a declared path can describe the property that licenses a binding. The portable WordNet policy follows a noun's senses to their synsets and lexical domains. One SOP declaration maps a successful consensus on the person class to the planning domain.

```sop
@lexical.person_story ground.path_role policy=lexical.wordnet_noun_class terminal="urn:wordnet:3.1:lexname:noun.person" domain=named_character
```

An offline experiment compared exact positive labels with two quantified guards over the classes observed in six development cases. “Coach” distinguished *any sense* from *every sense*. Both memorization and the universal guard matched all six labels. The universal guard stored one class key and correctly classified 11/11 previously uninspected nouns. Exact labels scored 6/11 and the existential guard scored 10/11. The experiment emitted the selected mapping as a schema-validated SOP declaration. The production binder using only that mapping reproduced the 11 decisions and retained the path evidence when binding a named geologist. The graph path, target domain and available quantifiers were supplied in advance. This small authored panel tests one binding decision. Story delivery and prose quality have their own evaluation. [Reproduce the induction](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/property-guard-induction) · [Conversation results](evaluation/fiction.md)

To read a trace, distinguish three uses of “template”. A wire schema checks field types, ranges, and cardinalities. A rewrite pattern joins typed wires, tests a set, interval or evidence-backed property, and emits a circuit with bound references. A CNL template converts a verified result into text. For “What is the capital of Portugal?”, the knowledge graph supplies Lisbon and one CNL template can render any supported singular property with the same three bound fields. [Capital example](architecture.md#from-a-capital-question-to-controlled-english)

## Object-port factoring result

In the four rules for direct and prepositional document objects, factoring introduced one internal typed object port and kept four rewrite rules. The two syntactic producers prove their respective grammatical shapes. The two consumers handle a bare object and a source-grounded qualified object. In the isolated factoring comparison the total number of positive and negative selectors fell from 42 to 25, and selector field tests fell from 124 to 76. On 52 pinned document turns, object-rule candidate probes fell from 4,190 to 3,958, while firings rose from 14 to 29 because the new port is an observable intermediate. On a 1,021-turn mixed replay, paired before/after runs averaged 13.46 and 13.53 seconds. The measured benefit was reduced duplication and a shared place to check object ownership. Runtime improvement on the mixed sample was not established.

The promoted port also requires the grammatical governor and role. They disambiguate the subject, complement and prepositional uses of the same source words. The planner checks equality with the semantic phrase. The 24 structural regression cases were written after the design. Two more cases expose ambiguous purpose and object edges. All 26 run through the real interpreter and check the intermediate or delivered outcome. No independent structural holdout was run. [Installed port and consumers](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/syntax-to-plan/document-act.sop) · [Structural cases](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/document-object-port.test.mjs)
