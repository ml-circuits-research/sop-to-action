# Layer coverage inventory

Generated from the production wire program and the deterministic intermediate fixture corpus. Run `npm run eval:coverage -- --write` to regenerate this page.

| Layer | Interface | Passing fixtures | Families | Graph rules | Native bindings | Observed declarations | Unmeasured declarations |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `syntax_to_semantics` | `graph_rewrite` | 46/46 | 2 | 25 | 1 | 26 | 0 |
| `syntax_to_plan` | `graph_rewrite` | 559/559 | 54 | 198 | 2 | 184 | 16 |
| `plan_refinement` | `graph_rewrite` | 185/185 | 33 | 42 | 1 | 40 | 3 |
| `plan_to_tool` | `graph_rewrite` | 57/57 | 17 | 15 | 0 | 15 | 0 |
| `tool_execution` | `native` | 147/147 | 26 | 0 | 13 | 13 | 0 |
| `result_to_reply` | `graph_rewrite` | 162/162 | 30 | 50 | 1 | 49 | 2 |
| `realization` | `graph_rewrite` | 105/105 | 22 | 1 | 3 | 4 | 0 |
| `session_export` | `graph_rewrite` | 7/7 | 3 | 12 | 0 | 5 | 7 |

## Reading the matrix

A declaration is a graph rule or native binding loaded by the production compiler. Wire types describe the semantic data crossing a layer. Graph operators match, join, collect, emit, change, or consume those facts. Native primitives execute an activation type. Their write columns show types that were actually observed, including published evidence.

A graph firing is a recorded state-changing activation in the graph evidence, and a native firing is a scheduled primitive activation. Cases count distinct passing fixtures that observed a declaration. A zero means that this corpus supplies no recorded firing for that declaration. Matches that produced no state change and failed guards are not recorded as firings.

Default firings directly cite at least one input from a configured preference or context world. Direct firings cite no such input. A direct firing can still depend on an earlier fact derived from defaults. Neither column establishes counterfactual necessity.

Family rows show assertions from passing fixtures. Empty output, absent fields, selected negative status, and expected interruption are separate observations and can overlap. The figures establish that a fixture checked those outcomes. They do not assign a prevented firing to a particular guard. A positive firing also leaves other branches and combinations unmeasured.

## Comparing revisions

Run `npm run eval:coverage -- --json` at both revisions and compare the JSON by layer and declaration ID. The fixture digest records the ordered stage fixture definitions, and the program fingerprint records the compiled declaration and world inputs. A changed fixture digest means raw counts are not directly comparable. To isolate a program change, run both revisions against the same fixture corpus and compare observed declarations, families, and path counts. For reader or dialogue coverage, use separate live and frozen-reader evaluations.

## `syntax_to_semantics`

Projects typed mention and reference evidence before planning. Structural examples measure supported shapes, explicit ambiguity and refusal to invent antecedents. Empty advisory output can still permit other planning methods.

| Signature | Declared semantic wire types |
| --- | --- |
| Input `syntax` | `graph.value_class`, `sem.artifact_name`, `sem.artifact_revision_form`, `sem.nominal_phrase_policy`, `sem.reference_form`, `session.artifact`, `session.focus`, `syntax.clause`, `syntax.coordination`, `syntax.nominal`, `syntax.relation`, `turn.context`, `turn.input`, `turn.lexical_span`, `turn.passage` |
| Internal | `sem.antecedent_anchor`, `sem.antecedent_scope_block`, `sem.artifact_name`, `sem.artifact_request`, `sem.candidate_set`, `sem.nominal_phrase_query` |
| Output `semantics` | `sem.artifact_candidate`, `sem.artifact_reference`, `sem.artifact_target`, `sem.mention`, `sem.nominal_phrase`, `sem.reference`, `sem.reference_candidate`, `sem.reference_site`, `sem.resolution_state` |
| Consumable | — |

Default worlds `preferences/defaults/syntax-to-semantics.sop`, `preferences/defaults/nominal-phrase.sop`, `preferences/defaults/artifact-revision-forms.sop`, `preferences/defaults/semantic-reference.sop`. Default wire types `graph.value_class`, `sem.artifact_name`, `sem.artifact_revision_form`, `sem.nominal_phrase_policy`, `sem.reference_form`.

| Graph rule | Source within knowledge | Stratum | Reads | Negative guards | Writes | Operators | Cases | Firings | Direct | Default |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `sem.bare_mention` | `stages/syntax-to-semantics/reference.sop` | 0 | `sem.reference_form`, `syntax.nominal`, `turn.input`, `turn.lexical_span` | `turn.lexical_span` | `sem.mention` | `count`, `different`, `emit`, `equal`, `join`, `ref`, `string`, `unless` | 9 | 9 | 0 | 9 |
| `sem.leading_mention` | `stages/syntax-to-semantics/reference.sop` | 0 | `sem.reference_form`, `syntax.nominal`, `turn.input`, `turn.lexical_span` | `turn.lexical_span` | `sem.mention` | `different`, `emit`, `equal`, `first`, `join`, `ref`, `string`, `unless` | 21 | 21 | 0 | 21 |
| `sem.possessive_subject` | `stages/syntax-to-semantics/reference.sop` | 1 | `sem.mention`, `syntax.clause` | — | `sem.reference_site` | `emit`, `equal`, `inside`, `join`, `ref` | 19 | 19 | 19 | 0 |
| `sem.possessive_complement` | `stages/syntax-to-semantics/reference.sop` | 1 | `sem.mention`, `syntax.clause` | — | `sem.reference_site` | `emit`, `equal`, `inside`, `join`, `ref` | 1 | 1 | 1 | 0 |
| `sem.prepositional_object` | `stages/syntax-to-semantics/reference.sop` | 1 | `sem.mention`, `syntax.relation` | — | `sem.reference_site` | `count`, `different`, `emit`, `equal`, `fold`, `inside`, `join`, `ref` | 1 | 1 | 1 | 0 |
| `sem.antecedent_subject` | `stages/syntax-to-semantics/reference.sop` | 1 | `sem.mention`, `sem.reference_form`, `syntax.clause`, `syntax.nominal` | — | `sem.antecedent_anchor` | `emit`, `equal`, `join`, `ref` | 13 | 24 | 0 | 24 |
| `sem.antecedent_object` | `stages/syntax-to-semantics/reference.sop` | 1 | `graph.value_class`, `sem.mention`, `sem.reference_form`, `syntax.clause`, `syntax.nominal` | `syntax.clause` | `sem.antecedent_anchor` | `all`, `count`, `emit`, `equal`, `fold`, `inside`, `join`, `ref`, `unless` | 1 | 1 | 0 | 1 |
| `sem.antecedent_embedded_scope` | `stages/syntax-to-semantics/reference.sop` | 1 | `sem.mention`, `sem.reference_form`, `syntax.clause`, `syntax.relation` | — | `sem.antecedent_scope_block` | `emit`, `equal`, `join`, `ref` | 1 | 1 | 0 | 1 |
| `sem.previous_description` | `stages/syntax-to-semantics/reference.sop` | 2 | `sem.mention`, `sem.reference_form`, `session.focus`, `turn.context`, `turn.lexical_span` | `sem.artifact_target`, `session.focus`, `syntax.coordination`, `turn.input`, `turn.passage` | `sem.reference_candidate` | `different`, `emit`, `equal`, `join`, `matches`, `next`, `ref`, `string`, `unless` | 6 | 9 | 0 | 9 |
| `sem.antecedent_preposition` | `stages/syntax-to-semantics/reference.sop` | 2 | `graph.value_class`, `sem.antecedent_anchor`, `syntax.clause`, `syntax.nominal`, `syntax.relation` | `syntax.relation` | `sem.antecedent_anchor` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `inside`, `join`, `ref`, `unless` | 2 | 2 | 0 | 2 |
| `sem.prior_mention` | `stages/syntax-to-semantics/reference.sop` | 3 | `graph.value_class`, `sem.antecedent_anchor`, `sem.mention`, `sem.reference_form`, `sem.reference_site`, `syntax.nominal`, `turn.input`, `turn.lexical_span` | `sem.antecedent_scope_block`, `sem.mention`, `syntax.clause`, `syntax.nominal`, `syntax.relation`, `turn.input`, `turn.lexical_span`, `turn.passage` | `sem.reference_candidate` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `inside`, `join`, `less`, `matches`, `range`, `ref`, `unless`, `words` | 7 | 9 | 0 | 9 |
| `sem.unique_reference` | `stages/syntax-to-semantics/reference.sop` | 4 | `sem.reference_candidate`, `sem.reference_site`, `syntax.clause` | `sem.reference_candidate`, `sem.reference_site`, `syntax.clause` | `sem.reference` | `different`, `emit`, `equal`, `join`, `ref`, `string`, `unless` | 2 | 2 | 2 | 0 |
| `sem.collect_candidates` | `stages/syntax-to-semantics/resolution-state.sop` | 7 | `sem.mention`, `sem.reference_candidate` | — | `sem.candidate_set` | `collect`, `emit`, `equal`, `ref`, `refs` | 30 | 30 | 30 | 0 |
| `sem.state_bound` | `stages/syntax-to-semantics/resolution-state.sop` | 8 | `sem.reference` | — | `sem.resolution_state` | `emit`, `equal`, `ref` | 2 | 2 | 2 | 0 |
| `sem.state_competing` | `stages/syntax-to-semantics/resolution-state.sop` | 8 | `sem.candidate_set` | `sem.reference` | `sem.resolution_state` | `all`, `count`, `emit`, `equal`, `range`, `ref`, `refs`, `unless` | 5 | 5 | 5 | 0 |
| `sem.state_candidate_only` | `stages/syntax-to-semantics/resolution-state.sop` | 8 | `sem.reference_candidate` | `sem.reference`, `sem.reference_candidate` | `sem.resolution_state` | `different`, `emit`, `equal`, `ref`, `unless` | 5 | 5 | 5 | 0 |
| `sem.state_no_candidate` | `stages/syntax-to-semantics/resolution-state.sop` | 8 | `sem.mention`, `sem.reference_form` | `sem.artifact_target`, `sem.reference_candidate` | `sem.resolution_state` | `emit`, `equal`, `join`, `ref`, `unless` | 11 | 11 | 0 | 11 |
| `sem.state_unassessed` | `stages/syntax-to-semantics/resolution-state.sop` | 8 | `sem.mention`, `sem.reference_form` | `sem.artifact_target`, `sem.reference_candidate` | `sem.resolution_state` | `emit`, `equal`, `join`, `ref`, `unless` | 2 | 2 | 0 | 2 |
| `artifact.revision` | `stages/syntax-to-semantics/artifact-reference.sop` | 0 | `sem.artifact_revision_form`, `syntax.clause`, `turn.input` | `syntax.clause`, `syntax.coordination`, `syntax.relation`, `turn.input`, `turn.passage` | `sem.artifact_request` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `join`, `matches`, `outside`, `ref`, `unless` | 17 | 17 | 0 | 17 |
| `artifact.carried_name` | `stages/syntax-to-semantics/artifact-reference.sop` | 0 | `sem.artifact_request`, `session.artifact`, `turn.context` | `sem.artifact_name` | `sem.artifact_name` | `emit`, `equal`, `join`, `next`, `unless` | 5 | 5 | 5 | 0 |
| `artifact.pronominal_target` | `stages/syntax-to-semantics/artifact-reference.sop` | 1 | `sem.artifact_request`, `sem.mention`, `syntax.nominal` | — | `sem.artifact_target` | `count`, `emit`, `equal`, `fold`, `inside`, `join`, `ref` | 5 | 5 | 5 | 0 |
| `artifact.definite_target` | `stages/syntax-to-semantics/artifact-reference.sop` | 1 | `sem.artifact_name`, `sem.artifact_request`, `syntax.nominal`, `turn.input`, `turn.lexical_span` | `sem.artifact_name`, `syntax.nominal`, `turn.lexical_span` | `sem.artifact_target` | `count`, `different`, `emit`, `equal`, `first`, `fold`, `join`, `last`, `matches`, `range`, `ref`, `unless` | 8 | 8 | 5 | 3 |
| `artifact.candidate` | `stages/syntax-to-semantics/artifact-reference.sop` | 2 | `sem.artifact_target`, `session.artifact`, `turn.context` | `sem.artifact_target` | `sem.artifact_candidate` | `count`, `different`, `emit`, `equal`, `join`, `matches`, `next`, `ref`, `unless` | 10 | 13 | 13 | 0 |
| `artifact.unique_reference` | `stages/syntax-to-semantics/artifact-reference.sop` | 3 | `sem.artifact_candidate` | `sem.artifact_candidate` | `sem.artifact_reference` | `different`, `emit`, `equal`, `ref`, `unless` | 7 | 7 | 7 | 0 |
| `sem.nominal_phrase_inventory` | `stages/syntax-to-semantics/nominal-phrase.sop` | 0 | `sem.nominal_phrase_policy`, `syntax.clause`, `syntax.nominal`, `syntax.relation`, `turn.input`, `turn.lexical_span`, `turn.passage` | `sem.nominal_phrase_policy`, `syntax.coordination`, `turn.input`, `turn.lexical_span` | `sem.nominal_phrase_query` | `collect`, `different`, `emit`, `equal`, `join`, `ref`, `refs`, `unless` | 4 | 4 | 0 | 4 |

| Binding | Source within knowledge | Native primitive | Activation type | Observed writes | Cases | Firings | Direct | Default |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `sem.nominal_phrase_assembly` | `stages/syntax-to-semantics/nominal-phrase-bindings.sop` | `assemble_nominal_phrases` | `sem.nominal_phrase_query` | — | 4 | 4 | 0 | 4 |

| Fixture family | Passing cases | Empty output | Absent fields | Negative status | Interrupted | Observed declarations |
| --- | --- | --- | --- | --- | --- | --- |
| `artifact-revision` | 21/21 | 6 | 0 | 0 | 0 | `sem.bare_mention`, `sem.collect_candidates`, `sem.state_no_candidate`, `artifact.revision`, `artifact.carried_name`, `artifact.pronominal_target`, `artifact.definite_target`, `artifact.candidate`, `artifact.unique_reference` |
| `semantic-reference` | 25/25 | 2 | 1 | 5 | 0 | `sem.bare_mention`, `sem.leading_mention`, `sem.possessive_subject`, `sem.possessive_complement`, `sem.prepositional_object`, `sem.antecedent_subject`, `sem.antecedent_object`, `sem.antecedent_embedded_scope`, `sem.previous_description`, `sem.antecedent_preposition`, `sem.prior_mention`, `sem.unique_reference`, `sem.collect_candidates`, `sem.state_bound`, `sem.state_competing`, `sem.state_candidate_only`, `sem.state_no_candidate`, `sem.state_unassessed`, `sem.nominal_phrase_inventory`, `sem.nominal_phrase_assembly` |

## `syntax_to_plan`

Grounds supported clauses, bounded computations, text transformations, and formal request constraints. Fixtures seed syntax, so reader recall, ambiguity, and general discourse grounding need separate evaluation.

| Signature | Declared semantic wire types |
| --- | --- |
| Input `semantics` | `graph.path_policy`, `graph.path_step`, `graph.value_class`, `ground.artifact_word`, `ground.criterion`, `ground.description_lexeme`, `ground.document_act_frame`, `ground.edit_register`, `ground.expression_grammar`, `ground.extract_number`, `ground.lexeme`, `ground.pair_lexeme`, `ground.property`, `ground.request_form`, `ground.sequence_request`, `ground.sequence_start`, `ground.sequence_verb`, `ground.story_default`, `ground.story_role`, `ground.story_trait`, `nlu.marker_slot`, `nlu.source_envelope`, `plan.artifact_revision_policy`, `plan.register_policy`, `sem.artifact_candidate`, `sem.artifact_reference`, `sem.artifact_request`, `sem.artifact_revision_form`, `sem.artifact_target`, `sem.mention`, `sem.nominal_phrase`, `sem.reference`, `sem.reference_candidate`, `sem.reference_site`, `session.focus`, `syntax.clause`, `syntax.coordination`, `syntax.nominal`, `syntax.relation`, `turn.input`, `turn.passage` |
| Internal | `ground.artifact_attachment`, `ground.artifact_quantity`, `ground.artifact_request`, `ground.artifact_scope`, `ground.claim_body`, `ground.claim_polarity`, `ground.claim_question`, `ground.claim_subject`, `ground.context_needed`, `ground.description_artifact_subject`, `ground.description_scope`, `ground.description_target`, `ground.document_act_head`, `ground.document_object_port`, `ground.document_scope`, `ground.document_single_artifact`, `ground.edit_contractions_nominal`, `ground.edit_passage_nominal`, `ground.edit_register_modifier`, `ground.edit_register_nominal`, `ground.edit_request`, `ground.edit_target`, `ground.expression`, `ground.extract_limit`, `ground.extract_request`, `ground.followup_subject`, `ground.nominal_name`, `ground.outer_clause`, `ground.output_count`, `ground.output_format`, `ground.output_measure`, `ground.output_suffix`, `ground.path_probe`, `ground.property_roles`, `ground.property_target`, `ground.request_head`, `ground.request_ports`, `ground.request_shape`, `ground.request_text`, `ground.text_candidate`, `plan.artifact_revision_binding`, `plan.artifact_revision_limit` |
| Output `goal` | `ground.path_result`, `kb.edge`, `plan.actor_binding`, `plan.arithmetic_goal`, `plan.arithmetic_node`, `plan.artifact_goal`, `plan.artifact_revision_outcome`, `plan.claim_assertion`, `plan.claim_pair`, `plan.description_subject`, `plan.document_act`, `plan.document_act_ready`, `plan.document_goal`, `plan.document_hole`, `plan.document_ready`, `plan.document_register`, `plan.document_role`, `plan.edit_goal`, `plan.extract_goal`, `plan.goal`, `plan.label_alternative`, `plan.output_bound`, `plan.sequence_goal`, `plan.text_goal` |
| Consumable | — |

Default worlds `preferences/defaults/syntax-to-plan.sop`, `preferences/defaults/nominal-reference.sop`, `preferences/defaults/artifact-revision-policy.sop`, `preferences/defaults/request-ports.sop`, `preferences/defaults/arithmetic-grounding.sop`, `preferences/defaults/sequence-grounding.sop`, `preferences/defaults/artifact.sop`, `preferences/defaults/description-grounding.sop`, `stages/admission/source-envelope.sop`, `preferences/defaults/extract-source.sop`, `preferences/defaults/fiction.sop`, `preferences/defaults/graph-path.sop`, `preferences/defaults/edit-source.sop`, `preferences/defaults/document-register.sop`, `preferences/defaults/document-grounding.sop`. Default wire types `graph.path_policy`, `graph.path_step`, `graph.value_class`, `ground.artifact_word`, `ground.criterion`, `ground.description_lexeme`, `ground.document_act_frame`, `ground.edit_register`, `ground.expression_grammar`, `ground.extract_number`, `ground.lexeme`, `ground.pair_lexeme`, `ground.property`, `ground.request_form`, `ground.sequence_request`, `ground.sequence_start`, `ground.sequence_verb`, `ground.story_default`, `ground.story_role`, `ground.story_trait`, `nlu.marker_slot`, `nlu.source_envelope`, `plan.artifact_revision_policy`, `plan.register_policy`.

| Graph rule | Source within knowledge | Stratum | Reads | Negative guards | Writes | Operators | Cases | Firings | Direct | Default |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ground.subject` | `stages/syntax-to-plan/rules.sop` | 1 | `ground.lexeme`, `syntax.clause`, `syntax.nominal` | `ground.context_needed`, `syntax.clause`, `syntax.coordination`, `syntax.relation` | `plan.goal` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `join`, `matches`, `ref`, `unless`, `words` | 45 | 45 | 8 | 37 |
| `ground.complement` | `stages/syntax-to-plan/rules.sop` | 1 | `ground.lexeme`, `syntax.clause`, `syntax.nominal` | `ground.context_needed`, `syntax.clause`, `syntax.coordination`, `syntax.relation` | `plan.goal` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `join`, `matches`, `ref`, `unless`, `words` | 16 | 16 | 0 | 16 |
| `ground.pair_coordination` | `stages/syntax-to-plan/rules.sop` | 1 | `ground.pair_lexeme`, `syntax.clause`, `syntax.coordination`, `syntax.nominal` | `ground.context_needed`, `syntax.clause`, `syntax.coordination`, `syntax.nominal`, `syntax.relation` | `plan.goal` | `all`, `count`, `different`, `emit`, `equal`, `first`, `fold`, `join`, `last`, `matches`, `ref`, `unless`, `words` | 11 | 11 | 0 | 11 |
| `ground.pair_marker` | `stages/syntax-to-plan/rules.sop` | 1 | `ground.pair_lexeme`, `syntax.clause`, `syntax.nominal`, `syntax.relation` | `ground.context_needed`, `syntax.clause`, `syntax.coordination`, `syntax.nominal`, `syntax.relation` | `plan.goal` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `join`, `matches`, `ref`, `unless`, `words` | 9 | 9 | 0 | 9 |
| `ground.pair_coordination_criterion` | `stages/syntax-to-plan/rules.sop` | 1 | `ground.criterion`, `ground.pair_lexeme`, `syntax.clause`, `syntax.coordination`, `syntax.nominal`, `syntax.relation` | `ground.context_needed`, `syntax.clause`, `syntax.coordination`, `syntax.nominal`, `syntax.relation` | `plan.goal` | `all`, `count`, `different`, `emit`, `equal`, `first`, `fold`, `join`, `last`, `matches`, `ref`, `unless`, `words` | 1 | 1 | 0 | 1 |
| `ground.pair_marker_criterion` | `stages/syntax-to-plan/rules.sop` | 1 | `ground.criterion`, `ground.pair_lexeme`, `syntax.clause`, `syntax.nominal`, `syntax.relation` | `ground.context_needed`, `syntax.clause`, `syntax.coordination`, `syntax.nominal`, `syntax.relation` | `plan.goal` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `join`, `matches`, `ref`, `unless`, `words` | 1 | 1 | 0 | 1 |
| `property.subject` | `stages/syntax-to-plan/property.sop` | 0 | `ground.property`, `syntax.clause`, `syntax.nominal` | — | `ground.property_roles` | `count`, `emit`, `equal`, `fold`, `join`, `ref` | 1 | 1 | 1 | 0 |
| `property.complement` | `stages/syntax-to-plan/property.sop` | 0 | `ground.property`, `syntax.clause`, `syntax.nominal` | — | `ground.property_roles` | `count`, `emit`, `equal`, `fold`, `join`, `ref` | 14 | 14 | 0 | 14 |
| `property.bind_question` | `stages/syntax-to-plan/property.sop` | 1 | `ground.property`, `ground.property_roles`, `syntax.nominal` | — | `ground.property_target` | `emit`, `equal`, `fold`, `join`, `ref` | 15 | 15 | 1 | 14 |
| `property.bind_object` | `stages/syntax-to-plan/property.sop` | 2 | `ground.property`, `ground.request_ports`, `syntax.nominal` | `ground.property`, `ground.request_ports` | `ground.property_target` | `all`, `different`, `emit`, `equal`, `fold`, `join`, `ref`, `refs`, `unless` | 10 | 10 | 0 | 10 |
| `property.goal` | `stages/syntax-to-plan/property.sop` | 3 | `ground.property_target`, `syntax.nominal`, `syntax.relation` | `ground.context_needed`, `syntax.clause`, `syntax.coordination`, `syntax.nominal`, `syntax.relation` | `plan.goal` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `join`, `outside`, `ref`, `unless`, `words` | 9 | 9 | 9 | 0 |
| `nominal.context_pronoun` | `stages/syntax-to-plan/nominal-reference.sop` | 0 | `graph.value_class`, `syntax.nominal` | — | `ground.context_needed` | `all`, `count`, `emit`, `equal`, `inside`, `join`, `ref` | 48 | 54 | 0 | 54 |
| `nominal.leading_context_determiner` | `stages/syntax-to-plan/nominal-reference.sop` | 0 | `graph.value_class`, `syntax.nominal` | — | `ground.context_needed` | `all`, `emit`, `equal`, `first`, `inside`, `join`, `ref` | 78 | 78 | 0 | 78 |
| `nominal.fused_context_determiner` | `stages/syntax-to-plan/nominal-reference.sop` | 0 | `graph.value_class`, `syntax.nominal` | — | `ground.context_needed` | `capture`, `count`, `emit`, `equal`, `inside`, `join`, `ref` | 9 | 9 | 0 | 9 |
| `property.resolved_possessor` | `stages/syntax-to-plan/semantic-reference.sop` | 3 | `ground.property_target`, `sem.mention`, `sem.reference`, `sem.reference_candidate`, `sem.reference_site`, `syntax.clause`, `syntax.nominal`, `turn.input` | `ground.property_target`, `sem.reference`, `syntax.clause`, `syntax.coordination`, `syntax.nominal`, `syntax.relation` | `plan.goal` | `all`, `count`, `different`, `emit`, `equal`, `join`, `matches`, `outside`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |
| `property.resolved_of_object` | `stages/syntax-to-plan/semantic-reference.sop` | 3 | `ground.property_target`, `sem.mention`, `sem.reference`, `sem.reference_candidate`, `sem.reference_site`, `syntax.clause`, `syntax.nominal`, `syntax.relation`, `turn.input` | `ground.property_target`, `sem.reference`, `syntax.clause`, `syntax.coordination`, `syntax.nominal`, `syntax.relation` | `plan.goal` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `join`, `matches`, `outside`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |
| `revision.verify_request` | `stages/syntax-to-plan/artifact-revision.sop` | 0 | `sem.artifact_reference`, `sem.artifact_request`, `sem.artifact_revision_form`, `sem.artifact_target`, `syntax.clause` | `syntax.clause` | `plan.artifact_revision_binding` | `all`, `count`, `emit`, `equal`, `fold`, `join`, `outside`, `ref`, `unless` | 6 | 6 | 6 | 0 |
| `revision.shorten` | `stages/syntax-to-plan/artifact-revision.sop` | 1 | `plan.artifact_revision_binding`, `plan.artifact_revision_policy` | `plan.artifact_revision_policy`, `syntax.nominal`, `syntax.relation` | `plan.extract_goal` | `different`, `emit`, `equal`, `join`, `ref`, `unless` | 2 | 2 | 1 | 1 |
| `revision.sentence_limit` | `stages/syntax-to-plan/artifact-revision.sop` | 1 | `plan.artifact_revision_binding`, `syntax.nominal`, `syntax.relation` | `syntax.nominal`, `syntax.relation` | `plan.artifact_revision_limit` | `count`, `different`, `emit`, `equal`, `first`, `fold`, `inside`, `join`, `last`, `matches`, `range`, `ref`, `string`, `unless` | 2 | 2 | 2 | 0 |
| `revision.word_limit` | `stages/syntax-to-plan/artifact-revision.sop` | 2 | `ground.extract_number`, `plan.artifact_revision_binding`, `plan.artifact_revision_limit` | — | `plan.extract_goal` | `emit`, `equal`, `fold`, `join`, `ref` | 2 | 2 | 0 | 2 |
| `revision.digit_limit` | `stages/syntax-to-plan/artifact-revision.sop` | 2 | `plan.artifact_revision_binding`, `plan.artifact_revision_limit` | — | `plan.extract_goal` | `capture`, `emit`, `equal`, `join`, `ref` | 0 | 0 | 0 | 0 |
| `revision.missing` | `stages/syntax-to-plan/artifact-revision.sop` | 2 | `sem.artifact_target` | `sem.artifact_candidate` | `plan.artifact_revision_outcome` | `emit`, `equal`, `ref`, `unless` | 1 | 1 | 1 | 0 |
| `revision.ambiguous` | `stages/syntax-to-plan/artifact-revision.sop` | 2 | `sem.artifact_candidate` | `sem.artifact_reference` | `plan.artifact_revision_outcome` | `different`, `emit`, `equal`, `join`, `ref`, `unless` | 1 | 1 | 1 | 0 |
| `revision.expansion` | `stages/syntax-to-plan/artifact-revision.sop` | 2 | `plan.artifact_revision_binding` | — | `plan.artifact_revision_outcome` | `emit`, `equal`, `ref` | 1 | 1 | 1 | 0 |
| `revision.unsupported_constraint` | `stages/syntax-to-plan/artifact-revision.sop` | 3 | `sem.artifact_reference` | `plan.artifact_revision_binding`, `plan.extract_goal` | `plan.artifact_revision_outcome` | `emit`, `equal`, `ref`, `unless` | 5 | 5 | 5 | 0 |
| `request.unquoted` | `stages/syntax-to-plan/request-ports.sop` | 0 | `turn.input` | `turn.input` | `ground.request_text` | `emit`, `equal`, `matches`, `ref`, `unless` | 321 | 321 | 321 | 0 |
| `request.single_clause` | `stages/syntax-to-plan/request-ports.sop` | 0 | `syntax.clause` | `syntax.clause` | `ground.outer_clause` | `different`, `emit`, `equal`, `ref`, `unless` | 476 | 476 | 476 | 0 |
| `request.named_nominal` | `stages/syntax-to-plan/request-ports.sop` | 0 | `syntax.clause`, `syntax.nominal`, `syntax.relation` | — | `ground.nominal_name` | `count`, `different`, `emit`, `equal`, `fold`, `inside`, `join`, `ref` | 8 | 8 | 8 | 0 |
| `request.clause_with_name` | `stages/syntax-to-plan/request-ports.sop` | 0 | `ground.nominal_name`, `syntax.clause` | `syntax.clause` | `ground.outer_clause` | `different`, `emit`, `equal`, `join`, `ref`, `unless` | 8 | 8 | 8 | 0 |
| `request.imperative` | `stages/syntax-to-plan/request-ports.sop` | 0 | `ground.outer_clause`, `ground.request_form`, `ground.request_text`, `syntax.clause` | `syntax.clause`, `syntax.coordination` | `ground.request_head` | `count`, `different`, `emit`, `equal`, `fold`, `join`, `ref`, `string`, `unless` | 99 | 99 | 2 | 97 |
| `request.modal` | `stages/syntax-to-plan/request-ports.sop` | 0 | `graph.value_class`, `ground.outer_clause`, `ground.request_form`, `ground.request_text`, `syntax.clause`, `syntax.nominal` | `syntax.clause`, `syntax.coordination` | `ground.request_head` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `inside`, `join`, `ref`, `string`, `unless` | 8 | 8 | 0 | 8 |
| `request.single_object` | `stages/syntax-to-plan/request-ports.sop` | 1 | `ground.request_form`, `ground.request_head`, `syntax.clause`, `syntax.nominal` | — | `ground.request_shape` | `all`, `count`, `emit`, `equal`, `join`, `outside`, `ref`, `refs` | 90 | 91 | 2 | 89 |
| `request.recipient_object` | `stages/syntax-to-plan/request-ports.sop` | 1 | `graph.value_class`, `ground.request_form`, `ground.request_head`, `syntax.clause`, `syntax.nominal` | — | `ground.request_shape` | `all`, `count`, `different`, `emit`, `equal`, `first`, `fold`, `inside`, `join`, `last`, `outside`, `ref`, `refs` | 13 | 25 | 0 | 25 |
| `request.open_port` | `stages/syntax-to-plan/request-ports.sop` | 1 | `ground.request_form`, `ground.request_shape` | — | `ground.request_ports` | `all`, `count`, `emit`, `equal`, `join`, `ref`, `refs` | 23 | 24 | 2 | 22 |
| `request.typed_port` | `stages/syntax-to-plan/request-ports.sop` | 1 | `ground.request_form`, `ground.request_shape`, `syntax.nominal` | — | `ground.request_ports` | `all`, `emit`, `equal`, `fold`, `join`, `ref`, `refs` | 55 | 55 | 0 | 55 |
| `request.term_definition` | `stages/syntax-to-plan/request-ports.sop` | 2 | `ground.request_ports`, `syntax.nominal`, `turn.input` | `ground.request_ports`, `syntax.nominal`, `syntax.relation` | `ground.description_target` | `all`, `different`, `emit`, `equal`, `fold`, `inside`, `join`, `ref`, `refs`, `unless` | 2 | 2 | 2 | 0 |
| `ground.arithmetic_question` | `stages/syntax-to-plan/arithmetic.sop` | 0 | `ground.expression_grammar`, `syntax.clause`, `syntax.nominal`, `turn.input` | `syntax.clause` | `ground.expression` | `capture`, `count`, `different`, `emit`, `equal`, `fold`, `join`, `matches`, `ref`, `string`, `unless` | 2 | 2 | 0 | 2 |
| `ground.arithmetic_number_only` | `stages/syntax-to-plan/arithmetic.sop` | 0 | `ground.expression_grammar`, `ground.output_format`, `syntax.clause`, `syntax.nominal` | `syntax.clause` | `ground.expression` | `capture`, `count`, `different`, `emit`, `equal`, `fold`, `join`, `matches`, `ref`, `string`, `unless` | 2 | 2 | 0 | 2 |
| `ground.arithmetic_number_only_attachment` | `stages/syntax-to-plan/arithmetic.sop` | 0 | `ground.expression_grammar`, `ground.output_format`, `syntax.clause`, `syntax.nominal`, `syntax.relation` | `syntax.clause` | `ground.expression` | `capture`, `count`, `different`, `emit`, `equal`, `fold`, `join`, `matches`, `ref`, `string`, `unless` | 2 | 2 | 0 | 2 |
| `ground.arithmetic_imperative` | `stages/syntax-to-plan/arithmetic.sop` | 0 | `ground.expression_grammar`, `syntax.clause`, `turn.input` | `syntax.clause` | `ground.expression` | `capture`, `count`, `different`, `emit`, `equal`, `join`, `matches`, `ref`, `string`, `unless` | 4 | 4 | 0 | 4 |
| `ground.arithmetic_fragment` | `stages/syntax-to-plan/arithmetic.sop` | 0 | `ground.expression_grammar`, `syntax.clause`, `turn.input` | `syntax.clause` | `ground.expression` | `capture`, `count`, `different`, `emit`, `equal`, `join`, `ref`, `string`, `unless` | 1 | 1 | 0 | 1 |
| `ground.reserve_arithmetic_clause` | `stages/syntax-to-plan/arithmetic.sop` | 1 | `ground.expression`, `plan.goal` | — | — | `consume`, `equal`, `join`, `matches` | 1 | 1 | 1 | 0 |
| `ground.reserve_unattached_arithmetic_format` | `stages/syntax-to-plan/arithmetic.sop` | 1 | `ground.output_suffix`, `plan.goal`, `syntax.clause` | `ground.expression` | — | `consume`, `count`, `equal`, `join`, `matches`, `unless` | 1 | 1 | 1 | 0 |
| `sequence.rate_fragment` | `stages/syntax-to-plan/sequence.sop` | 0 | `ground.sequence_request`, `syntax.clause`, `syntax.nominal`, `syntax.relation` | `syntax.clause`, `syntax.relation` | `plan.sequence_goal` | `count`, `different`, `emit`, `equal`, `fold`, `join`, `ref`, `string`, `unless` | 1 | 1 | 0 | 1 |
| `sequence.percentage_fragment` | `stages/syntax-to-plan/sequence.sop` | 0 | `ground.sequence_request`, `syntax.clause`, `syntax.nominal` | `syntax.clause`, `syntax.relation` | `plan.sequence_goal` | `count`, `different`, `emit`, `equal`, `fold`, `join`, `ref`, `string`, `unless` | 1 | 1 | 0 | 1 |
| `sequence.rate_imperative` | `stages/syntax-to-plan/sequence.sop` | 0 | `ground.sequence_request`, `ground.sequence_verb`, `syntax.clause`, `syntax.nominal`, `syntax.relation` | `syntax.clause`, `syntax.relation` | `plan.sequence_goal` | `count`, `different`, `emit`, `equal`, `first`, `fold`, `join`, `ref`, `string`, `unless` | 1 | 1 | 0 | 1 |
| `sequence.percentage_imperative` | `stages/syntax-to-plan/sequence.sop` | 0 | `ground.sequence_request`, `ground.sequence_verb`, `syntax.clause`, `syntax.nominal` | `syntax.clause`, `syntax.relation` | `plan.sequence_goal` | `count`, `different`, `emit`, `equal`, `first`, `fold`, `join`, `ref`, `string`, `unless` | 1 | 1 | 0 | 1 |
| `sequence.indexed_projection` | `stages/syntax-to-plan/sequence.sop` | 0 | `ground.sequence_start`, `syntax.clause`, `syntax.nominal`, `syntax.relation` | `syntax.clause` | `plan.sequence_goal` | `capture`, `count`, `different`, `emit`, `equal`, `first`, `fold`, `join`, `last`, `matches`, `ref`, `string`, `unless` | 1 | 1 | 0 | 1 |
| `sequence.projection_imperative` | `stages/syntax-to-plan/sequence.sop` | 0 | `ground.sequence_verb`, `syntax.clause`, `syntax.nominal`, `syntax.relation` | `syntax.clause` | `plan.sequence_goal` | `capture`, `count`, `different`, `emit`, `equal`, `first`, `fold`, `join`, `last`, `ref`, `string`, `unless` | 1 | 1 | 0 | 1 |
| `text.repeat_quoted` | `stages/syntax-to-plan/text-transform.sop` | 0 | `syntax.clause`, `turn.input` | `syntax.clause` | `ground.text_candidate` | `capture`, `count`, `different`, `emit`, `equal`, `fold`, `join`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |
| `text.say_quoted` | `stages/syntax-to-plan/text-transform.sop` | 0 | `syntax.clause`, `turn.input` | `syntax.clause` | `ground.text_candidate` | `capture`, `count`, `different`, `emit`, `equal`, `fold`, `join`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |
| `text.repeat_delimited` | `stages/syntax-to-plan/text-transform.sop` | 0 | `syntax.clause`, `turn.input` | `syntax.clause`, `syntax.coordination` | `ground.text_candidate` | `capture`, `count`, `different`, `emit`, `equal`, `fold`, `join`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |
| `text.reverse_quoted` | `stages/syntax-to-plan/text-transform.sop` | 0 | `syntax.clause`, `turn.input` | `syntax.clause` | `ground.text_candidate` | `capture`, `count`, `different`, `emit`, `equal`, `fold`, `join`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |
| `text.reverse_fragment_head` | `stages/syntax-to-plan/text-transform.sop` | 0 | `syntax.clause`, `syntax.nominal`, `turn.input` | `syntax.clause` | `ground.text_candidate` | `capture`, `count`, `emit`, `equal`, `fold`, `join`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |
| `text.reverse_fragment_dependent` | `stages/syntax-to-plan/text-transform.sop` | 0 | `syntax.clause`, `syntax.nominal`, `turn.input` | `syntax.clause` | `ground.text_candidate` | `capture`, `count`, `emit`, `equal`, `first`, `fold`, `join`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |
| `text.reverse_delimited` | `stages/syntax-to-plan/text-transform.sop` | 0 | `syntax.clause`, `turn.input` | `syntax.clause`, `syntax.coordination` | `ground.text_candidate` | `capture`, `count`, `different`, `emit`, `equal`, `fold`, `join`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |
| `text.spell_quoted` | `stages/syntax-to-plan/text-transform.sop` | 0 | `syntax.clause`, `turn.input` | `syntax.clause` | `ground.text_candidate` | `capture`, `count`, `different`, `emit`, `equal`, `fold`, `join`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |
| `text.spell_word` | `stages/syntax-to-plan/text-transform.sop` | 0 | `syntax.clause`, `turn.input` | `syntax.clause` | `ground.text_candidate` | `capture`, `count`, `different`, `emit`, `equal`, `fold`, `join`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |
| `text.spell_fragment` | `stages/syntax-to-plan/text-transform.sop` | 0 | `syntax.clause`, `syntax.nominal`, `turn.input` | `syntax.clause` | `ground.text_candidate` | `capture`, `count`, `emit`, `equal`, `first`, `fold`, `join`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |
| `text.count_quoted` | `stages/syntax-to-plan/text-transform.sop` | 0 | `syntax.clause`, `syntax.relation`, `turn.input` | `syntax.clause` | `ground.text_candidate` | `capture`, `count`, `different`, `emit`, `equal`, `fold`, `join`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |
| `text.insert_delimited` | `stages/syntax-to-plan/text-transform.sop` | 0 | `syntax.clause`, `syntax.nominal`, `syntax.relation`, `turn.input` | `syntax.clause`, `syntax.coordination` | `ground.text_candidate` | `capture`, `count`, `different`, `emit`, `equal`, `fold`, `join`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |
| `text.insert_quoted` | `stages/syntax-to-plan/text-transform.sop` | 0 | `syntax.clause`, `syntax.nominal`, `syntax.relation`, `turn.input` | `syntax.clause` | `ground.text_candidate` | `capture`, `count`, `different`, `emit`, `equal`, `fold`, `join`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |
| `text.admit_unary` | `stages/syntax-to-plan/text-transform.sop` | 1 | `ground.text_candidate` | `ground.text_candidate` | `plan.text_goal` | `count`, `different`, `emit`, `equal`, `ref`, `string`, `unless` | 10 | 10 | 10 | 0 |
| `text.admit_binary` | `stages/syntax-to-plan/text-transform.sop` | 1 | `ground.text_candidate` | `ground.text_candidate` | `plan.text_goal` | `different`, `emit`, `equal`, `ref`, `string`, `unless` | 3 | 3 | 3 | 0 |
| `followup.and` | `stages/syntax-to-plan/followup.sop` | 0 | `syntax.clause`, `syntax.nominal` | `syntax.clause`, `syntax.coordination`, `syntax.nominal`, `syntax.relation` | `ground.followup_subject` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `join`, `ref`, `unless`, `words` | 3 | 3 | 3 | 0 |
| `followup.what_about` | `stages/syntax-to-plan/followup.sop` | 0 | `syntax.clause`, `syntax.nominal`, `syntax.relation` | `syntax.clause`, `syntax.coordination`, `syntax.nominal`, `syntax.relation` | `ground.followup_subject` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `join`, `ref`, `unless`, `words` | 2 | 2 | 2 | 0 |
| `followup.bind` | `stages/syntax-to-plan/followup.sop` | 1 | `ground.followup_subject`, `session.focus`, `syntax.nominal`, `turn.input` | `ground.followup_subject`, `session.focus`, `turn.input` | `plan.goal` | `count`, `different`, `emit`, `equal`, `fold`, `join`, `matches`, `ref`, `string`, `unless` | 2 | 2 | 2 | 0 |
| `followup.property_source` | `stages/syntax-to-plan/followup.sop` | 2 | `plan.goal`, `session.focus` | — | `plan.goal` | `count`, `equal`, `join`, `ref`, `update` | 2 | 2 | 2 | 0 |
| `artifact.request` | `stages/syntax-to-plan/artifact.sop` | 0 | `ground.artifact_word`, `syntax.clause`, `syntax.nominal`, `turn.input` | `syntax.clause`, `syntax.coordination`, `syntax.relation`, `turn.input`, `turn.passage` | `ground.artifact_request` | `count`, `different`, `emit`, `equal`, `fold`, `join`, `matches`, `ref`, `unless` | 26 | 26 | 0 | 26 |
| `artifact.quantity_bare` | `stages/syntax-to-plan/artifact.sop` | 1 | `ground.artifact_request`, `syntax.nominal` | — | `ground.artifact_quantity` | `count`, `emit`, `equal`, `join`, `ref` | 8 | 8 | 8 | 0 |
| `artifact.quantity_word` | `stages/syntax-to-plan/artifact.sop` | 1 | `ground.artifact_request`, `ground.artifact_word`, `syntax.nominal` | `ground.artifact_word` | `ground.artifact_quantity` | `count`, `different`, `emit`, `equal`, `fold`, `join`, `ref`, `unless` | 43 | 43 | 0 | 43 |
| `artifact.quantity_digits` | `stages/syntax-to-plan/artifact.sop` | 1 | `ground.artifact_request`, `ground.artifact_word`, `syntax.nominal` | — | `ground.artifact_quantity` | `capture`, `count`, `emit`, `equal`, `fold`, `join`, `ref` | 1 | 1 | 0 | 1 |
| `artifact.quantity_one` | `stages/syntax-to-plan/artifact.sop` | 1 | `ground.artifact_request`, `ground.artifact_word`, `syntax.nominal` | — | `ground.artifact_quantity` | `count`, `emit`, `equal`, `fold`, `join`, `ref` | 1 | 1 | 0 | 1 |
| `artifact.attachment_explicit` | `stages/syntax-to-plan/artifact.sop` | 1 | `ground.artifact_request`, `syntax.nominal`, `syntax.relation` | `syntax.relation` | `ground.artifact_attachment` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `inside`, `join`, `outside`, `ref`, `unless` | 64 | 77 | 77 | 0 |
| `artifact.attachment_sole_object` | `stages/syntax-to-plan/artifact.sop` | 1 | `ground.artifact_request`, `syntax.clause`, `syntax.nominal`, `syntax.relation` | — | `ground.artifact_attachment` | `count`, `different`, `emit`, `equal`, `fold`, `inside`, `join`, `ref` | 12 | 12 | 12 | 0 |
| `artifact.goal` | `stages/syntax-to-plan/artifact.sop` | 2 | `ground.artifact_quantity`, `ground.artifact_request`, `ground.artifact_scope` | `syntax.clause`, `syntax.nominal`, `syntax.relation` | `plan.artifact_goal` | `all`, `different`, `emit`, `equal`, `join`, `outside`, `ref`, `unless` | 6 | 6 | 6 | 0 |
| `artifact.goal_with_topic` | `stages/syntax-to-plan/artifact.sop` | 2 | `ground.artifact_attachment`, `ground.artifact_quantity`, `ground.artifact_request`, `ground.artifact_scope`, `syntax.nominal` | `syntax.clause`, `syntax.nominal`, `syntax.relation` | `plan.artifact_goal` | `all`, `different`, `emit`, `equal`, `inside`, `join`, `matches`, `outside`, `ref`, `unless`, `words` | 22 | 22 | 22 | 0 |
| `artifact.attach_count` | `stages/syntax-to-plan/artifact.sop` | 3 | `ground.artifact_quantity`, `plan.artifact_goal` | — | `plan.artifact_goal` | `different`, `equal`, `join`, `update` | 11 | 11 | 11 | 0 |
| `description.scope` | `stages/syntax-to-plan/descriptions.sop` | 0 | `ground.description_lexeme`, `ground.request_text`, `syntax.clause` | `ground.description_lexeme`, `syntax.clause`, `syntax.coordination`, `syntax.relation` | `ground.description_scope` | `count`, `different`, `emit`, `equal`, `fold`, `join`, `ref`, `unless` | 37 | 37 | 0 | 37 |
| `description.object` | `stages/syntax-to-plan/descriptions.sop` | 1 | `ground.description_scope`, `syntax.clause`, `syntax.nominal` | — | `ground.description_target` | `count`, `emit`, `equal`, `join`, `ref` | 15 | 15 | 15 | 0 |
| `description.about` | `stages/syntax-to-plan/descriptions.sop` | 1 | `ground.description_scope`, `syntax.clause`, `syntax.nominal`, `syntax.relation` | — | `ground.description_target` | `count`, `emit`, `equal`, `fold`, `join`, `ref` | 1 | 1 | 1 | 0 |
| `description.recipient_about` | `stages/syntax-to-plan/descriptions.sop` | 1 | `ground.description_scope`, `syntax.clause`, `syntax.nominal`, `syntax.relation` | — | `ground.description_target` | `count`, `different`, `emit`, `equal`, `fold`, `join`, `ref` | 3 | 3 | 3 | 0 |
| `description.definition` | `stages/syntax-to-plan/descriptions.sop` | 1 | `graph.value_class`, `ground.description_scope`, `syntax.clause`, `syntax.nominal`, `syntax.relation` | — | `ground.description_target` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `inside`, `join`, `ref` | 4 | 4 | 0 | 4 |
| `description.label` | `stages/syntax-to-plan/descriptions.sop` | 2 | `ground.description_target`, `syntax.nominal` | `syntax.nominal`, `syntax.relation` | `plan.goal` | `all`, `emit`, `equal`, `join`, `matches`, `outside`, `ref`, `unless`, `words` | 12 | 12 | 12 | 0 |
| `description.qualified_label` | `stages/syntax-to-plan/descriptions.sop` | 2 | `ground.description_target`, `syntax.nominal`, `syntax.relation` | `syntax.nominal`, `syntax.relation` | `plan.goal` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `join`, `matches`, `outside`, `ref`, `unless`, `words` | 3 | 3 | 3 | 0 |
| `ground.description_article` | `stages/syntax-to-plan/label-alternative.sop` | 2 | `plan.goal`, `syntax.clause`, `syntax.nominal`, `turn.input` | `syntax.nominal`, `turn.input` | `plan.label_alternative` | `capture`, `count`, `different`, `emit`, `equal`, `first`, `fold`, `join`, `matches`, `ref`, `string`, `unless` | 3 | 3 | 3 | 0 |
| `ground.imperative_description_article` | `stages/syntax-to-plan/label-alternative.sop` | 3 | `ground.description_target`, `plan.goal`, `syntax.clause`, `syntax.nominal` | `syntax.relation` | `plan.label_alternative` | `capture`, `count`, `emit`, `equal`, `first`, `fold`, `join`, `ref`, `string`, `unless` | 4 | 4 | 4 | 0 |
| `extract.request` | `stages/syntax-to-plan/extract-source.sop` | 0 | `nlu.source_envelope`, `syntax.clause`, `syntax.nominal`, `turn.passage` | `syntax.clause`, `syntax.coordination`, `syntax.nominal`, `syntax.relation`, `turn.passage` | `ground.extract_request` | `count`, `different`, `emit`, `equal`, `fold`, `join`, `matches`, `range`, `ref`, `unless` | 6 | 6 | 0 | 6 |
| `extract.default_budget` | `stages/syntax-to-plan/extract-source.sop` | 1 | `ground.extract_request` | `syntax.nominal`, `syntax.relation` | `plan.extract_goal` | `different`, `emit`, `equal`, `ref`, `unless` | 1 | 1 | 1 | 0 |
| `extract.exact` | `stages/syntax-to-plan/extract-source.sop` | 1 | `ground.extract_request`, `syntax.nominal`, `syntax.relation` | `syntax.nominal`, `syntax.relation` | `ground.extract_limit` | `count`, `different`, `emit`, `equal`, `fold`, `join`, `last`, `matches`, `ref`, `string`, `unless` | 2 | 2 | 2 | 0 |
| `extract.explicit_exact` | `stages/syntax-to-plan/extract-source.sop` | 1 | `ground.extract_request`, `syntax.nominal`, `syntax.relation` | `syntax.nominal`, `syntax.relation` | `ground.extract_limit` | `count`, `different`, `emit`, `equal`, `first`, `fold`, `join`, `last`, `matches`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |
| `extract.maximum` | `stages/syntax-to-plan/extract-source.sop` | 1 | `ground.extract_request`, `syntax.nominal`, `syntax.relation` | `syntax.nominal`, `syntax.relation` | `ground.extract_limit` | `adjacent`, `count`, `different`, `emit`, `equal`, `first`, `fold`, `join`, `last`, `matches`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |
| `extract.word_limit` | `stages/syntax-to-plan/extract-source.sop` | 2 | `ground.extract_limit`, `ground.extract_number` | — | `plan.extract_goal` | `emit`, `equal`, `fold`, `join`, `ref` | 2 | 2 | 0 | 2 |
| `extract.digit_limit` | `stages/syntax-to-plan/extract-source.sop` | 2 | `ground.extract_limit` | — | `plan.extract_goal` | `capture`, `emit`, `equal`, `ref` | 1 | 1 | 1 | 0 |
| `fiction.request` | `stages/syntax-to-plan/fiction.sop` | 1 | `ground.request_ports` | `turn.passage` | `ground.artifact_request` | `all`, `emit`, `equal`, `ref`, `refs`, `unless` | 55 | 55 | 55 | 0 |
| `fiction.brief` | `stages/syntax-to-plan/fiction.sop` | 1 | `graph.value_class`, `ground.artifact_request`, `syntax.nominal` | — | `ground.artifact_quantity` | `all`, `count`, `emit`, `equal`, `first`, `inside`, `join`, `last`, `ref` | 7 | 7 | 0 | 7 |
| `fiction.named_goal` | `stages/syntax-to-plan/fiction.sop` | 2 | `ground.artifact_attachment`, `ground.artifact_quantity`, `ground.artifact_request`, `ground.artifact_scope`, `ground.nominal_name`, `syntax.nominal` | `syntax.clause`, `syntax.nominal`, `syntax.relation` | `plan.artifact_goal` | `all`, `different`, `emit`, `equal`, `inside`, `join`, `outside`, `ref`, `unless`, `words` | 6 | 6 | 6 | 0 |
| `fiction.brief_size` | `stages/syntax-to-plan/fiction.sop` | 3 | `graph.value_class`, `plan.artifact_goal`, `syntax.nominal` | — | `plan.artifact_goal` | `all`, `equal`, `inside`, `join`, `last`, `update` | 6 | 6 | 0 | 6 |
| `fiction.default_actor` | `stages/syntax-to-plan/fiction.sop` | 4 | `ground.artifact_word`, `ground.story_default`, `plan.artifact_goal`, `syntax.nominal` | — | `plan.actor_binding` | `count`, `emit`, `equal`, `fold`, `join`, `ref`, `string` | 2 | 2 | 0 | 2 |
| `fiction.subject_actor` | `stages/syntax-to-plan/fiction.sop` | 4 | `ground.artifact_word`, `ground.story_role`, `plan.artifact_goal`, `syntax.nominal` | `syntax.nominal` | `plan.actor_binding` | `count`, `emit`, `equal`, `fold`, `join`, `matches`, `range`, `ref`, `string`, `unless` | 8 | 8 | 0 | 8 |
| `fiction.named_actor` | `stages/syntax-to-plan/fiction.sop` | 4 | `ground.artifact_word`, `ground.story_role`, `plan.artifact_goal`, `syntax.nominal` | `ground.context_needed` | `plan.actor_binding` | `count`, `emit`, `equal`, `fold`, `inside`, `join`, `matches`, `ref`, `string`, `unless` | 3 | 3 | 0 | 3 |
| `fiction.named_trait` | `stages/syntax-to-plan/fiction.sop` | 4 | `ground.artifact_word`, `ground.story_role`, `ground.story_trait`, `plan.artifact_goal`, `syntax.nominal` | `ground.context_needed` | `plan.actor_binding` | `count`, `emit`, `equal`, `first`, `fold`, `inside`, `join`, `last`, `matches`, `ref`, `string`, `unless`, `words` | 2 | 2 | 0 | 2 |
| `role.probe` | `stages/syntax-to-plan/role-evidence.sop` | 5 | `graph.path_policy`, `ground.artifact_word`, `plan.artifact_goal`, `syntax.nominal` | `ground.context_needed`, `ground.story_role`, `plan.actor_binding`, `plan.artifact_goal` | `ground.path_probe` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `inside`, `join`, `matches`, `ref`, `refs`, `string`, `unless` | 3 | 3 | 0 | 3 |
| `output.surface_bare_number_fragment` | `stages/syntax-to-plan/output-bound.sop` | 0 | `ground.request_text`, `turn.input` | — | `ground.output_suffix` | `capture`, `emit`, `equal`, `join`, `ref`, `string` | 4 | 4 | 4 | 0 |
| `output.surface_bare_number_command` | `stages/syntax-to-plan/output-bound.sop` | 0 | `ground.request_text`, `turn.input` | — | `ground.output_suffix` | `capture`, `emit`, `equal`, `join`, `ref`, `string` | 3 | 3 | 3 | 0 |
| `output.surface_bare_number_explicit` | `stages/syntax-to-plan/output-bound.sop` | 0 | `ground.request_text`, `turn.input` | — | `ground.output_suffix` | `capture`, `emit`, `equal`, `join`, `ref`, `string` | 3 | 3 | 3 | 0 |
| `output.bare_number_fragment` | `stages/syntax-to-plan/output-bound.sop` | 0 | `ground.output_suffix`, `syntax.clause`, `syntax.nominal` | `syntax.coordination`, `syntax.relation` | `ground.output_format` | `count`, `emit`, `equal`, `first`, `fold`, `inside`, `join`, `last`, `ref`, `string`, `unless` | 2 | 2 | 2 | 0 |
| `output.bare_number_imperative` | `stages/syntax-to-plan/output-bound.sop` | 0 | `ground.output_suffix`, `syntax.clause`, `syntax.nominal`, `syntax.relation` | `syntax.coordination`, `syntax.relation` | `ground.output_format` | `count`, `different`, `emit`, `equal`, `first`, `fold`, `inside`, `join`, `last`, `matches`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |
| `output.bare_number_explicit_attachment` | `stages/syntax-to-plan/output-bound.sop` | 0 | `ground.output_suffix`, `syntax.nominal`, `syntax.relation` | `syntax.clause`, `syntax.relation` | `ground.output_format` | `count`, `different`, `emit`, `equal`, `first`, `fold`, `inside`, `join`, `last`, `ref`, `string`, `unless` | 2 | 2 | 2 | 0 |
| `output.singular_relation` | `stages/syntax-to-plan/output-bound.sop` | 1 | `ground.artifact_attachment`, `syntax.nominal`, `turn.input` | `syntax.nominal` | `ground.output_measure` | `capture`, `count`, `different`, `emit`, `equal`, `first`, `fold`, `join`, `last`, `range`, `ref`, `string`, `unless` | 2 | 2 | 2 | 0 |
| `output.plural_relation` | `stages/syntax-to-plan/output-bound.sop` | 1 | `ground.artifact_attachment`, `syntax.nominal`, `turn.input` | `syntax.nominal` | `ground.output_measure` | `capture`, `count`, `different`, `emit`, `equal`, `first`, `fold`, `join`, `last`, `range`, `ref`, `string`, `unless` | 15 | 15 | 15 | 0 |
| `output.compound` | `stages/syntax-to-plan/output-bound.sop` | 1 | `ground.artifact_request`, `ground.artifact_word`, `syntax.nominal`, `turn.input` | `turn.input` | `ground.output_measure` | `adjacent`, `capture`, `count`, `emit`, `equal`, `first`, `fold`, `inside`, `join`, `last`, `matches`, `range`, `ref`, `string`, `unless` | 13 | 13 | 0 | 13 |
| `output.word_count` | `stages/syntax-to-plan/output-bound.sop` | 1 | `ground.artifact_word`, `ground.output_measure` | — | `ground.output_count` | `all`, `emit`, `equal`, `fold`, `join`, `matches`, `ref`, `refs` | 11 | 11 | 0 | 11 |
| `output.compound_word_count` | `stages/syntax-to-plan/output-bound.sop` | 1 | `ground.artifact_word`, `ground.output_measure` | — | `ground.output_count` | `emit`, `equal`, `fold`, `join`, `matches`, `ref` | 11 | 11 | 0 | 11 |
| `output.one` | `stages/syntax-to-plan/output-bound.sop` | 1 | `ground.output_measure` | — | `ground.output_count` | `all`, `different`, `emit`, `equal`, `ref`, `refs` | 1 | 1 | 1 | 0 |
| `output.many` | `stages/syntax-to-plan/output-bound.sop` | 1 | `ground.output_measure` | — | `ground.output_count` | `all`, `capture`, `different`, `emit`, `equal`, `ref`, `refs` | 6 | 6 | 6 | 0 |
| `output.compound_quantity` | `stages/syntax-to-plan/output-bound.sop` | 1 | `ground.artifact_request`, `ground.output_count` | — | `ground.artifact_quantity` | `count`, `emit`, `equal`, `join`, `ref` | 13 | 13 | 13 | 0 |
| `output.scope_relation` | `stages/syntax-to-plan/output-bound.sop` | 2 | `ground.output_count` | `ground.output_count` | `ground.artifact_scope` | `different`, `emit`, `equal`, `ref`, `unless` | 15 | 15 | 15 | 0 |
| `output.scope_compound` | `stages/syntax-to-plan/output-bound.sop` | 2 | `ground.output_count` | `ground.output_count` | `ground.artifact_scope` | `count`, `different`, `emit`, `equal`, `ref`, `unless` | 12 | 12 | 12 | 0 |
| `output.scope_default` | `stages/syntax-to-plan/output-bound.sop` | 2 | `ground.artifact_request` | `ground.output_count` | `ground.artifact_scope` | `emit`, `equal`, `ref`, `unless` | 58 | 58 | 58 | 0 |
| `output.bound` | `stages/syntax-to-plan/output-bound.sop` | 3 | `ground.artifact_request`, `ground.artifact_scope`, `ground.output_count`, `plan.artifact_goal` | — | `plan.output_bound` | `emit`, `equal`, `join`, `ref` | 19 | 19 | 19 | 0 |
| `artifact.direct_description_request` | `stages/syntax-to-plan/bounded-description.sop` | 1 | `ground.description_scope`, `ground.description_target`, `syntax.nominal`, `syntax.relation` | — | `ground.artifact_request` | `emit`, `equal`, `fold`, `inside`, `join`, `ref` | 5 | 5 | 5 | 0 |
| `artifact.wrapped_description_subject` | `stages/syntax-to-plan/bounded-description.sop` | 2 | `ground.artifact_attachment`, `ground.artifact_quantity`, `ground.artifact_request`, `ground.artifact_scope`, `syntax.relation` | `ground.description_scope`, `syntax.nominal`, `syntax.relation` | `ground.description_artifact_subject` | `all`, `count`, `different`, `emit`, `equal`, `inside`, `join`, `outside`, `ref`, `unless` | 9 | 9 | 9 | 0 |
| `artifact.direct_description_subject` | `stages/syntax-to-plan/bounded-description.sop` | 2 | `ground.artifact_request`, `ground.artifact_scope`, `ground.description_scope`, `ground.description_target` | `syntax.nominal`, `syntax.relation` | `ground.description_artifact_subject` | `count`, `different`, `emit`, `equal`, `join`, `ref`, `unless` | 4 | 4 | 4 | 0 |
| `artifact.bounded_description` | `stages/syntax-to-plan/bounded-description.sop` | 2 | `ground.artifact_request`, `ground.description_artifact_subject`, `syntax.nominal` | `ground.context_needed`, `syntax.nominal` | `plan.artifact_goal`, `plan.description_subject` | `all`, `emit`, `equal`, `join`, `matches`, `ref`, `unless`, `words` | 10 | 10 | 10 | 0 |
| `artifact.bounded_description_article` | `stages/syntax-to-plan/bounded-description.sop` | 3 | `plan.description_subject`, `syntax.nominal` | — | `plan.label_alternative` | `capture`, `emit`, `equal`, `first`, `join`, `ref`, `string` | 2 | 2 | 2 | 0 |
| `edit.request` | `stages/syntax-to-plan/edit-source.sop` | 0 | `nlu.source_envelope`, `syntax.clause`, `turn.passage` | `syntax.clause`, `syntax.coordination`, `syntax.relation`, `turn.passage` | `ground.edit_request` | `count`, `different`, `emit`, `equal`, `fold`, `join`, `ref`, `string`, `unless` | 53 | 53 | 0 | 53 |
| `edit.modal_request` | `stages/syntax-to-plan/edit-source.sop` | 0 | `graph.value_class`, `nlu.source_envelope`, `syntax.clause`, `syntax.nominal`, `turn.passage` | `syntax.clause`, `syntax.coordination`, `syntax.relation`, `turn.passage` | `ground.edit_request` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `inside`, `join`, `ref`, `string`, `unless` | 2 | 2 | 0 | 2 |
| `edit.deictic_nominal` | `stages/syntax-to-plan/edit-source.sop` | 0 | `syntax.nominal` | `syntax.nominal` | `ground.edit_passage_nominal` | `count`, `different`, `emit`, `equal`, `fold`, `inside`, `range`, `ref`, `unless` | 4 | 4 | 4 | 0 |
| `edit.passage_nominal` | `stages/syntax-to-plan/edit-source.sop` | 0 | `graph.value_class`, `syntax.nominal` | — | `ground.edit_passage_nominal` | `all`, `count`, `emit`, `equal`, `fold`, `inside`, `join`, `ref` | 37 | 37 | 0 | 37 |
| `edit.following_nominal` | `stages/syntax-to-plan/edit-source.sop` | 0 | `graph.value_class`, `syntax.nominal` | — | `ground.edit_passage_nominal` | `all`, `count`, `emit`, `equal`, `first`, `fold`, `inside`, `join`, `last`, `ref` | 0 | 0 | 0 | 0 |
| `edit.bare_passage_nominal` | `stages/syntax-to-plan/edit-source.sop` | 0 | `graph.value_class`, `syntax.nominal` | — | `ground.edit_passage_nominal` | `all`, `count`, `emit`, `equal`, `fold`, `inside`, `join`, `ref` | 2 | 2 | 0 | 2 |
| `edit.following_passage_nominal` | `stages/syntax-to-plan/edit-source.sop` | 0 | `graph.value_class`, `syntax.nominal` | — | `ground.edit_passage_nominal` | `all`, `count`, `emit`, `equal`, `fold`, `inside`, `join`, `ref` | 0 | 0 | 0 | 0 |
| `edit.contractions_nominal` | `stages/syntax-to-plan/edit-source.sop` | 0 | `syntax.nominal` | `syntax.nominal` | `ground.edit_contractions_nominal` | `count`, `emit`, `equal`, `fold`, `matches`, `range`, `ref`, `unless` | 10 | 10 | 10 | 0 |
| `edit.all_contractions_nominal` | `stages/syntax-to-plan/edit-source.sop` | 0 | `syntax.nominal` | — | `ground.edit_contractions_nominal` | `count`, `emit`, `equal`, `first`, `fold`, `last`, `ref` | 1 | 1 | 1 | 0 |
| `edit.register_modifier_value` | `stages/syntax-to-plan/edit-source.sop` | 0 | `ground.edit_register`, `syntax.clause` | `syntax.clause` | `ground.edit_register_modifier` | `count`, `different`, `emit`, `equal`, `first`, `join`, `last`, `range`, `ref`, `unless` | 26 | 26 | 0 | 26 |
| `edit.register_nominal` | `stages/syntax-to-plan/edit-source.sop` | 0 | `graph.value_class`, `ground.edit_register`, `syntax.nominal` | `syntax.nominal` | `ground.edit_register_nominal` | `all`, `count`, `emit`, `equal`, `first`, `fold`, `inside`, `join`, `last`, `outside`, `range`, `ref`, `unless` | 8 | 8 | 0 | 8 |
| `edit.comparative_register_nominal` | `stages/syntax-to-plan/edit-source.sop` | 0 | `graph.value_class`, `ground.edit_register`, `syntax.nominal` | — | `ground.edit_register_nominal` | `all`, `count`, `emit`, `equal`, `first`, `fold`, `inside`, `join`, `last`, `ref` | 1 | 1 | 0 | 1 |
| `edit.expand_direct` | `stages/syntax-to-plan/edit-source.sop` | 1 | `ground.edit_contractions_nominal`, `ground.edit_request`, `syntax.clause` | `syntax.clause`, `syntax.nominal`, `syntax.relation` | `plan.edit_goal` | `all`, `count`, `different`, `emit`, `equal`, `join`, `outside`, `ref`, `unless` | 1 | 1 | 1 | 0 |
| `edit.expand_in_passage` | `stages/syntax-to-plan/edit-source.sop` | 1 | `ground.edit_contractions_nominal`, `ground.edit_passage_nominal`, `ground.edit_request`, `syntax.clause`, `syntax.relation` | `syntax.clause`, `syntax.nominal`, `syntax.relation` | `plan.edit_goal` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `join`, `outside`, `ref`, `unless` | 2 | 2 | 2 | 0 |
| `edit.expand_by_rewriting` | `stages/syntax-to-plan/edit-source.sop` | 1 | `graph.value_class`, `ground.edit_contractions_nominal`, `ground.edit_passage_nominal`, `ground.edit_request`, `syntax.clause`, `syntax.relation` | `syntax.clause`, `syntax.nominal`, `syntax.relation` | `plan.edit_goal` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `inside`, `join`, `outside`, `ref`, `unless` | 2 | 2 | 0 | 2 |
| `edit.revision_target` | `stages/syntax-to-plan/edit-source.sop` | 1 | `graph.value_class`, `ground.edit_passage_nominal`, `ground.edit_request`, `syntax.clause` | — | `ground.edit_target` | `all`, `count`, `emit`, `equal`, `inside`, `join`, `ref` | 26 | 26 | 0 | 26 |
| `edit.implicit_revision_target` | `stages/syntax-to-plan/edit-source.sop` | 1 | `graph.value_class`, `ground.edit_request`, `syntax.clause` | — | `ground.edit_target` | `all`, `count`, `emit`, `equal`, `inside`, `join`, `ref` | 7 | 7 | 0 | 7 |
| `edit.register_modifier` | `stages/syntax-to-plan/edit-source.sop` | 1 | `ground.edit_passage_nominal`, `ground.edit_register_modifier`, `ground.edit_request`, `syntax.clause` | `syntax.clause`, `syntax.nominal`, `syntax.relation` | `plan.edit_goal` | `all`, `count`, `different`, `emit`, `equal`, `join`, `outside`, `ref`, `unless` | 3 | 3 | 3 | 0 |
| `edit.register_sound` | `stages/syntax-to-plan/edit-source.sop` | 1 | `ground.edit_passage_nominal`, `ground.edit_register_modifier`, `ground.edit_request`, `syntax.clause`, `syntax.relation` | `syntax.clause`, `syntax.nominal`, `syntax.relation` | `plan.edit_goal` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `inside`, `join`, `outside`, `ref`, `unless` | 2 | 2 | 2 | 0 |
| `edit.register_style` | `stages/syntax-to-plan/edit-source.sop` | 2 | `ground.edit_register_nominal`, `ground.edit_request`, `ground.edit_target`, `syntax.clause`, `syntax.relation` | `syntax.clause`, `syntax.nominal`, `syntax.relation` | `plan.edit_goal` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `inside`, `join`, `outside`, `ref`, `unless` | 6 | 6 | 6 | 0 |
| `edit.register_adverb` | `stages/syntax-to-plan/edit-source.sop` | 2 | `ground.edit_register_modifier`, `ground.edit_request`, `ground.edit_target` | `syntax.clause`, `syntax.nominal`, `syntax.relation` | `plan.edit_goal` | `all`, `different`, `emit`, `equal`, `join`, `outside`, `ref`, `unless` | 6 | 6 | 6 | 0 |
| `edit.register_revision_result` | `stages/syntax-to-plan/edit-source.sop` | 2 | `graph.value_class`, `ground.edit_register_modifier`, `ground.edit_request`, `ground.edit_target`, `syntax.clause`, `syntax.relation` | `syntax.clause`, `syntax.nominal`, `syntax.relation` | `plan.edit_goal` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `inside`, `join`, `outside`, `ref`, `unless` | 2 | 2 | 0 | 2 |
| `edit.register_revision_make` | `stages/syntax-to-plan/edit-source.sop` | 2 | `ground.edit_register_modifier`, `ground.edit_request`, `ground.edit_target`, `syntax.clause`, `syntax.nominal`, `syntax.relation` | `syntax.clause`, `syntax.nominal`, `syntax.relation` | `plan.edit_goal` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `join`, `outside`, `ref`, `unless` | 1 | 1 | 1 | 0 |
| `edit.register_revision_make_sound` | `stages/syntax-to-plan/edit-source.sop` | 2 | `ground.edit_register_modifier`, `ground.edit_request`, `ground.edit_target`, `syntax.clause`, `syntax.nominal`, `syntax.relation` | `syntax.clause`, `syntax.nominal`, `syntax.relation` | `plan.edit_goal` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `inside`, `join`, `outside`, `ref`, `unless` | 1 | 1 | 1 | 0 |
| `claims.positive` | `stages/syntax-to-plan/claims.sop` | 0 | `syntax.clause` | — | `ground.claim_polarity` | `count`, `emit`, `equal`, `ref`, `string` | 538 | 625 | 625 | 0 |
| `claims.negative` | `stages/syntax-to-plan/claims.sop` | 0 | `syntax.clause` | — | `ground.claim_polarity` | `count`, `emit`, `equal`, `fold`, `ref`, `string` | 44 | 44 | 44 | 0 |
| `claims.definite_subject` | `stages/syntax-to-plan/claims.sop` | 0 | `syntax.nominal` | — | `ground.claim_subject` | `count`, `emit`, `equal`, `fold`, `matches`, `ref`, `words` | 73 | 94 | 94 | 0 |
| `claims.verb_question` | `stages/syntax-to-plan/claims.sop` | 0 | `syntax.clause`, `syntax.nominal` | — | `ground.claim_question` | `count`, `emit`, `equal`, `fold`, `inside`, `join`, `ref`, `words` | 21 | 21 | 21 | 0 |
| `claims.reciprocal_question` | `stages/syntax-to-plan/claims.sop` | 0 | `syntax.clause`, `syntax.nominal` | — | `ground.claim_question` | `count`, `different`, `emit`, `equal`, `fold`, `inside`, `join`, `ref`, `words` | 1 | 1 | 1 | 0 |
| `claims.adjective_question` | `stages/syntax-to-plan/claims.sop` | 0 | `syntax.clause`, `syntax.nominal` | — | `ground.claim_question` | `count`, `emit`, `equal`, `fold`, `inside`, `join`, `ref`, `words` | 1 | 1 | 1 | 0 |
| `claims.copula_question` | `stages/syntax-to-plan/claims.sop` | 0 | `syntax.clause`, `syntax.nominal` | — | `ground.claim_question` | `count`, `emit`, `equal`, `fold`, `inside`, `join`, `ref`, `words` | 1 | 1 | 1 | 0 |
| `claims.nominal_predicate` | `stages/syntax-to-plan/claims.sop` | 1 | `ground.claim_polarity`, `ground.claim_subject`, `syntax.clause`, `syntax.nominal` | — | `ground.claim_body` | `count`, `different`, `emit`, `equal`, `fold`, `inside`, `join`, `matches`, `ref`, `string`, `words` | 21 | 42 | 42 | 0 |
| `claims.closed_pair` | `stages/syntax-to-plan/claims.sop` | 2 | `ground.claim_body`, `ground.claim_question`, `turn.input` | `ground.claim_body`, `ground.claim_question`, `syntax.clause`, `syntax.coordination`, `syntax.nominal`, `syntax.relation`, `turn.input`, `turn.passage` | `plan.claim_assertion`, `plan.claim_pair` | `all`, `capture`, `different`, `emit`, `equal`, `join`, `outside`, `ref`, `string`, `unless` | 8 | 8 | 8 | 0 |
| `document.requested_register` | `stages/syntax-to-plan/document-register.sop` | 2 | `plan.document_act`, `plan.document_goal`, `plan.document_role`, `plan.register_policy` | `plan.document_role`, `plan.register_policy` | `plan.document_register` | `different`, `emit`, `equal`, `join`, `ref`, `unless` | 0 | 0 | 0 | 0 |
| `document.toned_artifact` | `stages/syntax-to-plan/document-register.sop` | 2 | `graph.value_class`, `plan.document_goal`, `plan.document_role`, `syntax.nominal` | `syntax.nominal` | `ground.document_single_artifact` | `all`, `count`, `emit`, `equal`, `first`, `join`, `last`, `outside`, `range`, `ref`, `unless` | 1 | 1 | 0 | 1 |
| `document.directive` | `stages/syntax-to-plan/document.sop` | 0 | `graph.value_class`, `syntax.clause`, `syntax.nominal`, `turn.input` | `syntax.coordination`, `syntax.relation`, `turn.input` | `plan.document_goal` | `all`, `count`, `different`, `emit`, `equal`, `first`, `fold`, `inside`, `join`, `matches`, `ref`, `unless` | 14 | 14 | 0 | 14 |
| `document.modal_directive` | `stages/syntax-to-plan/document.sop` | 0 | `graph.value_class`, `syntax.clause`, `syntax.nominal`, `turn.input` | `syntax.coordination`, `syntax.relation`, `turn.input` | `plan.document_goal` | `all`, `count`, `different`, `emit`, `equal`, `first`, `fold`, `inside`, `join`, `matches`, `ref`, `unless` | 0 | 0 | 0 | 0 |
| `document.audience` | `stages/syntax-to-plan/document.sop` | 1 | `graph.value_class`, `plan.document_goal`, `syntax.nominal`, `syntax.relation` | `syntax.nominal`, `syntax.relation` | `plan.document_role` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `inside`, `join`, `ref`, `unless`, `words` | 12 | 12 | 0 | 12 |
| `document.purpose` | `stages/syntax-to-plan/document.sop` | 1 | `plan.document_goal`, `syntax.nominal`, `syntax.relation` | `syntax.relation` | `plan.document_role` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `inside`, `join`, `ref`, `unless`, `words` | 1 | 1 | 1 | 0 |
| `document.infinitive_purpose` | `stages/syntax-to-plan/document.sop` | 1 | `graph.value_class`, `plan.document_goal`, `syntax.clause`, `syntax.nominal`, `syntax.relation` | `syntax.coordination`, `syntax.relation` | `plan.document_role` | `all`, `count`, `different`, `emit`, `equal`, `fold`, `inside`, `join`, `ref`, `unless`, `words` | 1 | 1 | 0 | 1 |
| `document.adjectival_tone` | `stages/syntax-to-plan/document.sop` | 1 | `graph.value_class`, `plan.document_goal`, `syntax.nominal` | — | `plan.document_role` | `all`, `emit`, `equal`, `fold`, `inside`, `join`, `ref`, `string` | 1 | 1 | 0 | 1 |
| `document.prepositional_tone` | `stages/syntax-to-plan/document.sop` | 1 | `graph.value_class`, `plan.document_goal`, `syntax.nominal`, `syntax.relation` | `syntax.nominal`, `syntax.relation` | `plan.document_role` | `all`, `count`, `different`, `emit`, `equal`, `first`, `fold`, `inside`, `join`, `last`, `outside`, `range`, `ref`, `string`, `unless` | 0 | 0 | 0 | 0 |
| `document.literal_content` | `stages/syntax-to-plan/document.sop` | 1 | `plan.document_goal`, `turn.passage` | — | `plan.document_role` | `emit`, `equal`, `join`, `ref`, `string` | 3 | 3 | 3 | 0 |
| `document.scope` | `stages/syntax-to-plan/document.sop` | 2 | `plan.document_act`, `plan.document_goal`, `plan.document_role` | — | `ground.document_scope` | `collect`, `emit`, `equal`, `ref`, `refs` | 14 | 14 | 14 | 0 |
| `document.bare_artifact` | `stages/syntax-to-plan/document.sop` | 2 | `plan.document_goal`, `syntax.nominal` | — | `ground.document_single_artifact` | `count`, `emit`, `equal`, `join`, `ref` | 0 | 0 | 0 | 0 |
| `document.single_artifact` | `stages/syntax-to-plan/document.sop` | 2 | `graph.value_class`, `plan.document_goal`, `syntax.nominal` | — | `ground.document_single_artifact` | `all`, `count`, `emit`, `equal`, `fold`, `inside`, `join`, `ref` | 13 | 13 | 0 | 13 |
| `document.missing_content` | `stages/syntax-to-plan/document.sop` | 3 | `plan.document_goal` | `plan.document_act`, `plan.document_role` | `plan.document_hole` | `emit`, `equal`, `ref`, `unless` | 7 | 7 | 7 | 0 |
| `document.unsupported_tone` | `stages/syntax-to-plan/document.sop` | 3 | `plan.document_role` | `plan.document_register` | `plan.document_hole` | `emit`, `equal`, `ref`, `unless` | 1 | 1 | 1 | 0 |
| `document.unverified_purpose` | `stages/syntax-to-plan/document.sop` | 3 | `plan.document_role` | `plan.document_act` | `plan.document_hole` | `emit`, `equal`, `ref`, `unless` | 2 | 2 | 2 | 0 |
| `document.ambiguous_audience` | `stages/syntax-to-plan/document.sop` | 3 | `plan.document_role` | — | `plan.document_hole` | `different`, `emit`, `equal`, `join`, `ref` | 0 | 0 | 0 | 0 |
| `document.indirect_audience` | `stages/syntax-to-plan/document.sop` | 3 | `plan.document_role`, `syntax.relation` | — | `plan.document_hole` | `emit`, `equal`, `fold`, `join`, `ref` | 0 | 0 | 0 | 0 |
| `document.directive_modifier` | `stages/syntax-to-plan/document.sop` | 3 | `plan.document_goal` | `syntax.clause` | `plan.document_hole` | `count`, `emit`, `equal`, `ref`, `unless` | 0 | 0 | 0 | 0 |
| `document.directive_discourse` | `stages/syntax-to-plan/document.sop` | 3 | `plan.document_goal`, `syntax.clause` | — | `plan.document_hole` | `different`, `emit`, `equal`, `fold`, `join`, `ref` | 0 | 0 | 0 | 0 |
| `document.artifact_hole` | `stages/syntax-to-plan/document.sop` | 3 | `plan.document_goal` | `ground.document_single_artifact` | `plan.document_hole` | `emit`, `equal`, `ref`, `unless` | 0 | 0 | 0 | 0 |
| `document.other_clause` | `stages/syntax-to-plan/document.sop` | 3 | `ground.document_scope`, `plan.document_goal`, `syntax.clause` | — | `plan.document_hole` | `all`, `different`, `emit`, `equal`, `join`, `outside`, `ref` | 6 | 6 | 6 | 0 |
| `document.other_nominal` | `stages/syntax-to-plan/document.sop` | 3 | `ground.document_scope`, `plan.document_goal`, `syntax.clause`, `syntax.nominal` | — | `plan.document_hole` | `all`, `different`, `emit`, `equal`, `join`, `outside`, `ref` | 6 | 9 | 9 | 0 |
| `document.other_relation` | `stages/syntax-to-plan/document.sop` | 3 | `ground.document_scope`, `syntax.relation` | — | `plan.document_hole` | `all`, `emit`, `equal`, `join`, `outside`, `ref` | 4 | 8 | 8 | 0 |
| `document.coordinated_scope` | `stages/syntax-to-plan/document.sop` | 3 | `plan.document_goal`, `syntax.coordination` | — | `plan.document_hole` | `emit`, `equal`, `join`, `ref` | 2 | 2 | 2 | 0 |
| `document.ready_for_audience` | `stages/syntax-to-plan/document.sop` | 4 | `plan.document_goal`, `plan.document_role` | `plan.document_goal`, `plan.document_hole`, `plan.document_role` | `plan.document_ready` | `different`, `emit`, `equal`, `join`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |
| `document.ready_without_audience` | `stages/syntax-to-plan/document.sop` | 4 | `plan.document_goal`, `plan.document_role` | `plan.document_goal`, `plan.document_hole`, `plan.document_role` | `plan.document_ready` | `different`, `emit`, `equal`, `join`, `ref`, `string`, `unless` | 0 | 0 | 0 | 0 |
| `document.act_infinitive` | `stages/syntax-to-plan/document-act.sop` | 1 | `ground.document_act_frame`, `plan.document_goal`, `syntax.clause`, `syntax.relation` | `syntax.coordination`, `syntax.relation` | `ground.document_act_head` | `count`, `different`, `emit`, `equal`, `fold`, `join`, `ref`, `unless` | 5 | 5 | 0 | 5 |
| `document.act_participle` | `stages/syntax-to-plan/document-act.sop` | 1 | `ground.document_act_frame`, `plan.document_goal`, `syntax.clause`, `syntax.relation` | `syntax.coordination`, `syntax.relation` | `ground.document_act_head` | `count`, `different`, `emit`, `equal`, `fold`, `join`, `ref`, `unless` | 3 | 3 | 0 | 3 |
| `document.act_prepositional_port` | `stages/syntax-to-plan/document-act.sop` | 1 | `ground.document_act_frame`, `ground.document_act_head`, `syntax.clause`, `syntax.nominal`, `syntax.relation` | `syntax.relation` | `ground.document_object_port` | `count`, `different`, `emit`, `equal`, `fold`, `join`, `ref`, `unless` | 3 | 3 | 0 | 3 |
| `document.act_direct_port` | `stages/syntax-to-plan/document-act.sop` | 1 | `ground.document_act_frame`, `ground.document_act_head`, `syntax.clause`, `syntax.nominal` | `syntax.relation` | `ground.document_object_port` | `count`, `emit`, `equal`, `join`, `ref`, `unless` | 5 | 5 | 0 | 5 |
| `document.act_bare_object` | `stages/syntax-to-plan/document-act.sop` | 1 | `graph.value_class`, `ground.document_object_port`, `syntax.nominal` | `syntax.nominal`, `syntax.relation` | `plan.document_act` | `all`, `emit`, `equal`, `fold`, `inside`, `join`, `ref`, `refs`, `unless`, `words` | 4 | 4 | 0 | 4 |
| `document.act_qualified_object` | `stages/syntax-to-plan/document-act.sop` | 1 | `graph.value_class`, `ground.document_object_port`, `plan.document_goal`, `sem.nominal_phrase` | `sem.nominal_phrase`, `syntax.nominal`, `syntax.relation` | `plan.document_act` | `all`, `different`, `emit`, `equal`, `first`, `fold`, `inside`, `join`, `outside`, `ref`, `refs`, `rest`, `string`, `unless` | 1 | 1 | 0 | 1 |
| `document.act_purpose_role` | `stages/syntax-to-plan/document-act.sop` | 1 | `plan.document_act` | — | `plan.document_role` | `emit`, `equal`, `ref`, `words` | 5 | 5 | 5 | 0 |
| `document.act_source_conflict` | `stages/syntax-to-plan/document-act.sop` | 3 | `plan.document_act`, `plan.document_role` | — | `plan.document_hole` | `emit`, `equal`, `join`, `ref` | 1 | 1 | 1 | 0 |
| `document.act_unsupported_format` | `stages/syntax-to-plan/document-act.sop` | 3 | `graph.value_class`, `plan.document_act`, `plan.document_goal` | — | `plan.document_hole` | `all`, `emit`, `equal`, `join`, `outside`, `ref` | 0 | 0 | 0 | 0 |
| `document.act_ambiguity` | `stages/syntax-to-plan/document-act.sop` | 3 | `plan.document_act` | — | `plan.document_hole` | `different`, `emit`, `equal`, `join`, `ref` | 0 | 0 | 0 | 0 |
| `document.act_ready_for_audience` | `stages/syntax-to-plan/document-act.sop` | 4 | `plan.document_act`, `plan.document_goal`, `plan.document_role` | `plan.document_goal`, `plan.document_hole` | `plan.document_act_ready` | `different`, `emit`, `equal`, `join`, `ref`, `string`, `unless` | 3 | 3 | 3 | 0 |
| `document.act_ready_without_audience` | `stages/syntax-to-plan/document-act.sop` | 4 | `plan.document_act`, `plan.document_goal` | `plan.document_goal`, `plan.document_hole`, `plan.document_role` | `plan.document_act_ready` | `different`, `emit`, `equal`, `join`, `ref`, `unless` | 0 | 0 | 0 | 0 |

| Binding | Source within knowledge | Native primitive | Activation type | Observed writes | Cases | Firings | Direct | Default |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `expression.parse` | `stages/syntax-to-plan/expressions.sop` | `parse_expression` | `ground.expression` | `plan.arithmetic_goal`, `plan.arithmetic_node` | 11 | 11 | 0 | 11 |
| `role.knowledge_path` | `stages/syntax-to-plan/role-evidence-bindings.sop` | `read_graph_path` | `ground.path_probe` | `ground.path_result`, `kb.edge` | 3 | 3 | 0 | 3 |

| Fixture family | Passing cases | Empty output | Absent fields | Negative status | Interrupted | Observed declarations |
| --- | --- | --- | --- | --- | --- | --- |
| `additional-syntax-relation` | 8/8 | 8 | 0 | 0 | 0 | `request.single_clause`, `claims.positive` |
| `arithmetic-admission` | 9/9 | 8 | 0 | 0 | 0 | `ground.subject`, `request.unquoted`, `request.single_clause`, `ground.arithmetic_question`, `ground.reserve_unattached_arithmetic_format`, `output.surface_bare_number_fragment`, `output.bare_number_fragment`, `claims.positive`, `claims.negative`, `expression.parse` |
| `arithmetic-structure` | 7/7 | 0 | 0 | 0 | 0 | `ground.subject`, `request.unquoted`, `request.single_clause`, `ground.arithmetic_question`, `ground.arithmetic_number_only`, `ground.arithmetic_number_only_attachment`, `ground.arithmetic_imperative`, `ground.arithmetic_fragment`, `ground.reserve_arithmetic_clause`, `output.surface_bare_number_fragment`, `output.surface_bare_number_command`, `output.surface_bare_number_explicit`, `output.bare_number_fragment`, `output.bare_number_imperative`, `output.bare_number_explicit_attachment`, `claims.positive`, `expression.parse` |
| `article-label-grounding` | 10/10 | 0 | 0 | 0 | 0 | `ground.subject`, `ground.complement`, `request.unquoted`, `request.single_clause`, `request.imperative`, `description.scope`, `description.object`, `description.definition`, `description.label`, `description.qualified_label`, `ground.description_article`, `ground.imperative_description_article`, `claims.positive`, `claims.definite_subject` |
| `artifact-output-bound` | 25/25 | 16 | 0 | 0 | 0 | `nominal.context_pronoun`, `request.unquoted`, `request.single_clause`, `request.named_nominal`, `request.clause_with_name`, `request.imperative`, `request.single_object`, `request.recipient_object`, `request.open_port`, `request.typed_port`, `artifact.request`, `artifact.quantity_word`, `artifact.attachment_explicit`, `artifact.attachment_sole_object`, `artifact.goal`, `artifact.goal_with_topic`, `description.scope`, `fiction.request`, `fiction.named_goal`, `fiction.default_actor`, `fiction.subject_actor`, `fiction.named_actor`, `output.singular_relation`, `output.plural_relation`, `output.compound`, `output.word_count`, `output.compound_word_count`, `output.one`, `output.many`, `output.compound_quantity`, `output.scope_relation`, `output.scope_compound`, `output.scope_default`, `output.bound`, `claims.positive` |
| `artifact-quantity` | 8/8 | 6 | 1 | 0 | 0 | `request.unquoted`, `request.single_clause`, `request.imperative`, `request.single_object`, `request.typed_port`, `artifact.request`, `artifact.quantity_bare`, `artifact.goal`, `artifact.attach_count`, `fiction.request`, `fiction.brief`, `fiction.brief_size`, `fiction.default_actor`, `output.scope_default`, `claims.positive` |
| `artifact-revision` | 12/12 | 0 | 0 | 0 | 0 | `nominal.context_pronoun`, `revision.verify_request`, `revision.shorten`, `revision.sentence_limit`, `revision.word_limit`, `revision.missing`, `revision.ambiguous`, `revision.expansion`, `revision.unsupported_constraint`, `request.unquoted`, `request.single_clause`, `claims.positive` |
| `artifact-scope` | 9/9 | 9 | 0 | 0 | 0 | `request.unquoted`, `request.single_clause`, `request.imperative`, `request.single_object`, `request.typed_port`, `artifact.request`, `artifact.quantity_word`, `artifact.attachment_explicit`, `fiction.request`, `output.scope_default`, `claims.positive`, `claims.negative`, `claims.definite_subject` |
| `artifact-shared-grammar` | 6/6 | 0 | 2 | 0 | 0 | `request.unquoted`, `request.single_clause`, `request.imperative`, `request.single_object`, `request.typed_port`, `artifact.request`, `artifact.quantity_word`, `artifact.quantity_digits`, `artifact.quantity_one`, `artifact.attachment_explicit`, `artifact.attachment_sole_object`, `artifact.goal`, `artifact.goal_with_topic`, `artifact.attach_count`, `fiction.request`, `output.scope_default`, `claims.positive`, `claims.definite_subject` |
| `bounded-description` | 21/21 | 12 | 0 | 0 | 0 | `nominal.context_pronoun`, `nominal.leading_context_determiner`, `nominal.fused_context_determiner`, `request.unquoted`, `request.single_clause`, `request.imperative`, `request.single_object`, `artifact.request`, `artifact.quantity_bare`, `artifact.quantity_word`, `artifact.attachment_explicit`, `artifact.attachment_sole_object`, `description.scope`, `description.object`, `output.plural_relation`, `output.compound`, `output.word_count`, `output.compound_word_count`, `output.many`, `output.compound_quantity`, `output.scope_relation`, `output.scope_compound`, `output.scope_default`, `output.bound`, `artifact.direct_description_request`, `artifact.wrapped_description_subject`, `artifact.direct_description_subject`, `artifact.bounded_description`, `artifact.bounded_description_article`, `claims.positive`, `claims.definite_subject` |
| `coordinates-interrogative-case-fold` | 8/8 | 0 | 0 | 0 | 0 | `ground.subject`, `request.single_clause`, `claims.positive` |
| `coordination` | 8/8 | 8 | 0 | 0 | 0 | `request.single_clause`, `claims.positive` |
| `criterion-pair` | 2/2 | 0 | 0 | 0 | 0 | `ground.pair_coordination_criterion`, `ground.pair_marker_criterion`, `request.single_clause`, `claims.positive` |
| `declarative` | 8/8 | 8 | 0 | 0 | 0 | `request.single_clause`, `claims.positive` |
| `description-boundaries` | 13/13 | 10 | 0 | 0 | 0 | `ground.pair_coordination`, `nominal.context_pronoun`, `nominal.leading_context_determiner`, `request.unquoted`, `request.single_clause`, `request.imperative`, `request.single_object`, `request.open_port`, `request.typed_port`, `artifact.request`, `artifact.quantity_word`, `artifact.attachment_explicit`, `artifact.goal_with_topic`, `description.scope`, `description.object`, `description.recipient_about`, `fiction.request`, `role.probe`, `output.scope_default`, `claims.positive`, `claims.negative`, `claims.definite_subject`, `role.knowledge_path` |
| `description-frames` | 7/7 | 0 | 0 | 0 | 0 | `nominal.context_pronoun`, `request.unquoted`, `request.single_clause`, `request.imperative`, `request.single_object`, `description.scope`, `description.object`, `description.about`, `description.recipient_about`, `description.definition`, `description.label`, `ground.imperative_description_article`, `claims.positive`, `claims.definite_subject` |
| `description-qualifications` | 5/5 | 2 | 0 | 0 | 0 | `nominal.context_pronoun`, `request.unquoted`, `request.single_clause`, `request.imperative`, `request.single_object`, `artifact.quantity_bare`, `artifact.attachment_explicit`, `description.scope`, `description.object`, `description.recipient_about`, `description.qualified_label`, `output.plural_relation`, `output.word_count`, `output.scope_relation`, `output.bound`, `artifact.direct_description_request`, `artifact.direct_description_subject`, `artifact.bounded_description`, `claims.positive`, `claims.definite_subject` |
| `direct-description` | 8/8 | 0 | 0 | 0 | 0 | `ground.subject`, `request.single_clause`, `claims.positive` |
| `directed-description-ports` | 3/3 | 2 | 0 | 0 | 0 | `nominal.context_pronoun`, `request.unquoted`, `request.single_clause`, `request.modal`, `request.single_object`, `request.open_port`, `request.term_definition`, `description.label`, `claims.positive` |
| `directed-property-ports` | 14/14 | 9 | 0 | 0 | 0 | `property.bind_object`, `property.goal`, `nominal.context_pronoun`, `request.unquoted`, `request.single_clause`, `request.imperative`, `request.modal`, `request.single_object`, `request.recipient_object`, `request.open_port`, `description.scope`, `claims.positive`, `claims.negative`, `claims.definite_subject` |
| `document-grounding` | 15/15 | 1 | 0 | 0 | 0 | `nominal.context_pronoun`, `request.unquoted`, `request.single_clause`, `request.imperative`, `request.single_object`, `claims.positive`, `claims.definite_subject`, `document.toned_artifact`, `document.directive`, `document.audience`, `document.purpose`, `document.infinitive_purpose`, `document.adjectival_tone`, `document.literal_content`, `document.scope`, `document.single_artifact`, `document.missing_content`, `document.unsupported_tone`, `document.unverified_purpose`, `document.other_clause`, `document.other_nominal`, `document.other_relation`, `document.coordinated_scope`, `document.ready_for_audience`, `document.act_infinitive`, `document.act_participle`, `document.act_prepositional_port`, `document.act_direct_port`, `document.act_bare_object`, `document.act_qualified_object`, `document.act_purpose_role`, `document.act_source_conflict`, `document.act_ready_for_audience` |
| `explicit-lexicon-extension` | 8/8 | 0 | 0 | 0 | 0 | `ground.subject`, `request.single_clause`, `claims.positive` |
| `extract-source-and-budget` | 6/6 | 2 | 0 | 0 | 0 | `nominal.leading_context_determiner`, `request.unquoted`, `request.single_clause`, `extract.request`, `extract.default_budget`, `extract.exact`, `extract.explicit_exact`, `extract.maximum`, `extract.word_limit`, `extract.digit_limit`, `edit.passage_nominal`, `claims.positive` |
| `fiction-grounding` | 15/15 | 5 | 4 | 0 | 0 | `nominal.context_pronoun`, `request.unquoted`, `request.single_clause`, `request.named_nominal`, `request.clause_with_name`, `request.imperative`, `request.single_object`, `request.recipient_object`, `request.open_port`, `request.typed_port`, `artifact.quantity_bare`, `artifact.quantity_word`, `artifact.attachment_explicit`, `artifact.attachment_sole_object`, `artifact.goal`, `artifact.goal_with_topic`, `artifact.attach_count`, `description.scope`, `fiction.request`, `fiction.brief`, `fiction.named_goal`, `fiction.brief_size`, `fiction.subject_actor`, `fiction.named_actor`, `fiction.named_trait`, `output.scope_default`, `claims.positive` |
| `followup-reference` | 5/5 | 3 | 0 | 0 | 0 | `request.unquoted`, `request.single_clause`, `followup.and`, `followup.what_about`, `followup.bind`, `followup.property_source`, `claims.positive` |
| `imperative` | 8/8 | 8 | 0 | 0 | 0 | `request.single_clause`, `claims.positive` |
| `lexical-path` | 5/5 | 0 | 0 | 0 | 0 | `request.unquoted`, `request.single_clause`, `request.imperative`, `request.single_object`, `request.typed_port`, `artifact.quantity_bare`, `artifact.quantity_word`, `artifact.attachment_explicit`, `artifact.goal_with_topic`, `fiction.request`, `fiction.subject_actor`, `role.probe`, `output.scope_default`, `claims.positive`, `claims.definite_subject`, `role.knowledge_path` |
| `missing-complement` | 8/8 | 8 | 0 | 0 | 0 | `request.single_clause`, `claims.positive` |
| `missing-subject` | 8/8 | 8 | 0 | 0 | 0 | `request.single_clause`, `claims.positive` |
| `modifier` | 8/8 | 8 | 0 | 0 | 0 | `request.single_clause`, `claims.positive` |
| `multiple-clauses` | 8/8 | 8 | 0 | 0 | 0 | `claims.positive` |
| `multiple-complements` | 8/8 | 8 | 0 | 0 | 0 | `request.single_clause`, `claims.positive` |
| `negation` | 8/8 | 8 | 0 | 0 | 0 | `request.single_clause`, `claims.negative` |
| `nominal-reference` | 24/24 | 14 | 0 | 0 | 0 | `ground.subject`, `ground.complement`, `ground.pair_coordination`, `ground.pair_marker`, `property.complement`, `property.bind_question`, `property.bind_object`, `property.goal`, `nominal.context_pronoun`, `nominal.leading_context_determiner`, `nominal.fused_context_determiner`, `request.unquoted`, `request.single_clause`, `request.modal`, `request.recipient_object`, `request.open_port`, `claims.positive`, `claims.definite_subject` |
| `pair-coordination` | 8/8 | 0 | 0 | 0 | 0 | `ground.pair_coordination`, `request.single_clause`, `claims.positive` |
| `pair-explicit-criterion` | 8/8 | 8 | 0 | 0 | 0 | `request.single_clause`, `claims.positive` |
| `pair-negation` | 8/8 | 8 | 0 | 0 | 0 | `request.single_clause`, `claims.negative` |
| `pair-other-conjunction` | 8/8 | 8 | 0 | 0 | 0 | `request.single_clause`, `claims.positive` |
| `pair-other-marker` | 8/8 | 8 | 0 | 0 | 0 | `request.single_clause`, `claims.positive` |
| `pair-other-verb` | 8/8 | 8 | 0 | 0 | 0 | `request.single_clause`, `claims.positive` |
| `pair-third-operand` | 8/8 | 8 | 0 | 0 | 0 | `request.single_clause`, `claims.positive` |
| `pair-with-marker` | 8/8 | 0 | 0 | 0 | 0 | `ground.pair_marker`, `request.single_clause`, `claims.positive` |
| `person-interrogative` | 8/8 | 0 | 0 | 0 | 0 | `ground.subject`, `request.single_clause`, `claims.positive` |
| `reversed-subject-and-complement` | 8/8 | 0 | 0 | 0 | 0 | `ground.complement`, `request.single_clause`, `claims.positive` |
| `semantic-reference` | 8/8 | 6 | 0 | 0 | 0 | `property.complement`, `property.bind_question`, `nominal.context_pronoun`, `nominal.leading_context_determiner`, `property.resolved_possessor`, `property.resolved_of_object`, `request.unquoted`, `request.single_clause`, `claims.positive`, `claims.definite_subject` |
| `sequence-shape` | 11/11 | 5 | 0 | 0 | 0 | `request.unquoted`, `request.single_clause`, `ground.arithmetic_imperative`, `sequence.rate_fragment`, `sequence.percentage_fragment`, `sequence.rate_imperative`, `sequence.percentage_imperative`, `sequence.indexed_projection`, `sequence.projection_imperative`, `claims.positive`, `claims.definite_subject`, `expression.parse` |
| `single-property-ownership` | 7/7 | 5 | 0 | 0 | 0 | `property.subject`, `property.complement`, `property.bind_question`, `property.goal`, `request.single_clause`, `claims.positive`, `claims.definite_subject` |
| `source-claim` | 24/24 | 16 | 0 | 0 | 0 | `nominal.leading_context_determiner`, `request.unquoted`, `claims.positive`, `claims.negative`, `claims.definite_subject`, `claims.verb_question`, `claims.reciprocal_question`, `claims.adjective_question`, `claims.copula_question`, `claims.nominal_predicate`, `claims.closed_pair` |
| `supplied-edit` | 61/61 | 35 | 0 | 0 | 0 | `nominal.context_pronoun`, `nominal.leading_context_determiner`, `nominal.fused_context_determiner`, `request.unquoted`, `request.single_clause`, `edit.request`, `edit.modal_request`, `edit.deictic_nominal`, `edit.passage_nominal`, `edit.bare_passage_nominal`, `edit.contractions_nominal`, `edit.all_contractions_nominal`, `edit.register_modifier_value`, `edit.register_nominal`, `edit.comparative_register_nominal`, `edit.expand_direct`, `edit.expand_in_passage`, `edit.expand_by_rewriting`, `edit.revision_target`, `edit.implicit_revision_target`, `edit.register_modifier`, `edit.register_sound`, `edit.register_style`, `edit.register_adverb`, `edit.register_revision_result`, `edit.register_revision_make`, `edit.register_revision_make_sound`, `claims.positive`, `claims.negative`, `claims.definite_subject` |
| `text-source-boundaries` | 18/18 | 5 | 0 | 0 | 0 | `request.unquoted`, `request.single_clause`, `text.repeat_quoted`, `text.say_quoted`, `text.repeat_delimited`, `text.reverse_quoted`, `text.reverse_fragment_head`, `text.reverse_fragment_dependent`, `text.reverse_delimited`, `text.spell_quoted`, `text.spell_word`, `text.spell_fragment`, `text.count_quoted`, `text.insert_delimited`, `text.insert_quoted`, `text.admit_unary`, `text.admit_binary`, `claims.positive` |
| `unattached-nominal-and-wire-order` | 8/8 | 0 | 0 | 0 | 0 | `ground.subject`, `request.single_clause`, `claims.positive` |
| `undeclared-criterion` | 1/1 | 1 | 0 | 0 | 0 | `request.single_clause`, `claims.positive` |
| `unsupported-interrogative` | 8/8 | 8 | 0 | 0 | 0 | `request.single_clause`, `claims.positive` |
| `unsupported-verb` | 8/8 | 8 | 0 | 0 | 0 | `request.single_clause`, `claims.positive` |

## `plan_refinement`

Chooses methods and retains ordered bindings or selectors. The fixture families measure declared refinements and their controls. Open-ended goal decomposition and conversational carry-over need separate evaluation.

| Signature | Declared semantic wire types |
| --- | --- |
| Input `goal` | `cnl.document_act_layout`, `cnl.document_layout`, `cnl.template`, `ground.context_needed`, `ground.path_probe`, `ground.path_result`, `ground.path_role`, `plan.actor_binding`, `plan.arithmetic_goal`, `plan.artifact_goal`, `plan.claim_assertion`, `plan.claim_method`, `plan.claim_pair`, `plan.description_subject`, `plan.document_act`, `plan.document_act_ready`, `plan.document_goal`, `plan.document_hole`, `plan.document_ready`, `plan.document_register`, `plan.document_role`, `plan.edit_goal`, `plan.edit_method`, `plan.extract_goal`, `plan.extract_method`, `plan.goal`, `plan.label_alternative`, `plan.method`, `plan.method_preference`, `plan.output_bound`, `plan.sequence_goal`, `plan.text_goal`, `session.artifact`, `session.required_unit`, `state.action`, `state.problem`, `state.search_policy`, `syntax.nominal`, `tool.edit_policy`, `tool.edit_rule`, `turn.passage` |
| Internal | `plan.document_address`, `plan.document_evidence`, `plan.document_layout_register`, `plan.method_candidate`, `plan.method_dominance`, `plan.method_survivor`, `plan.selection`, `plan.state_search` |
| Output `plan` | `plan.actor_binding`, `plan.arithmetic_step`, `plan.claim_step`, `plan.document_act_step`, `plan.document_step`, `plan.edit_step`, `plan.extract_step`, `plan.label_choice`, `plan.pair`, `plan.sequence`, `plan.state_plan`, `plan.state_step`, `plan.step`, `plan.text_step` |
| Consumable | — |

Default worlds `preferences/defaults/plan-refinement.sop`, `preferences/defaults/extract.sop`, `preferences/defaults/state-space.sop`, `preferences/defaults/story-world.sop`, `preferences/defaults/path-roles.sop`, `preferences/defaults/edit.sop`, `preferences/defaults/claim-method.sop`, `cnl/document-layouts.sop`, `cnl/document-act-layouts.sop`. Default wire types `cnl.document_act_layout`, `cnl.document_layout`, `cnl.template`, `ground.path_role`, `plan.claim_method`, `plan.edit_method`, `plan.extract_method`, `plan.method`, `plan.method_preference`, `state.action`, `state.problem`, `state.search_policy`, `tool.edit_policy`, `tool.edit_rule`.

| Graph rule | Source within knowledge | Stratum | Reads | Negative guards | Writes | Operators | Cases | Firings | Direct | Default |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `refine.scoped_lookup` | `stages/plan-refinement/rules.sop` | 0 | `plan.goal`, `plan.method` | — | `plan.method_candidate` | `count`, `emit`, `equal`, `join`, `ref` | 45 | 61 | 61 | 0 |
| `refine.lookup` | `stages/plan-refinement/rules.sop` | 0 | `plan.goal`, `plan.method` | — | `plan.method_candidate` | `count`, `emit`, `equal`, `join`, `ref` | 128 | 168 | 16 | 152 |
| `refine.graph_property` | `stages/plan-refinement/rules.sop` | 0 | `plan.goal`, `plan.method` | — | `plan.method_candidate` | `count`, `emit`, `equal`, `join`, `matches`, `ref` | 2 | 3 | 3 | 0 |
| `refine.graph_lookup` | `stages/plan-refinement/rules.sop` | 0 | `plan.goal`, `plan.method` | — | `plan.method_candidate` | `emit`, `equal`, `join`, `matches`, `ref` | 2 | 2 | 0 | 2 |
| `refine.dominates` | `stages/plan-refinement/rules.sop` | 1 | `plan.method_candidate`, `plan.method_preference` | — | `plan.method_dominance` | `different`, `emit`, `equal`, `join`, `ref` | 47 | 73 | 2 | 71 |
| `refine.survives` | `stages/plan-refinement/rules.sop` | 2 | `plan.method_candidate` | `plan.method_dominance` | `plan.method_survivor` | `emit`, `equal`, `ref`, `unless` | 143 | 195 | 195 | 0 |
| `refine.select` | `stages/plan-refinement/rules.sop` | 3 | `plan.method_candidate`, `plan.method_survivor` | `plan.goal`, `plan.method_candidate`, `plan.method_survivor` | `plan.selection` | `different`, `emit`, `equal`, `join`, `ref`, `unless` | 91 | 91 | 91 | 0 |
| `refine.step` | `stages/plan-refinement/rules.sop` | 4 | `plan.goal`, `plan.method`, `plan.selection` | — | `plan.step` | `count`, `emit`, `equal`, `join`, `ref`, `string` | 54 | 54 | 18 | 36 |
| `refine.pair` | `stages/plan-refinement/rules.sop` | 4 | `plan.goal`, `plan.method`, `plan.selection` | — | `plan.pair`, `plan.step` | `emit`, `equal`, `join`, `ref`, `string` | 24 | 24 | 8 | 16 |
| `refine.graph_pair` | `stages/plan-refinement/rules.sop` | 4 | `plan.goal`, `plan.method`, `plan.selection` | — | `plan.pair`, `plan.step` | `emit`, `equal`, `join`, `ref`, `string` | 2 | 2 | 0 | 2 |
| `refine.graph_property_step` | `stages/plan-refinement/rules.sop` | 4 | `plan.goal`, `plan.method`, `plan.selection` | — | `plan.step` | `count`, `emit`, `equal`, `join`, `ref`, `string` | 1 | 1 | 1 | 0 |
| `refine.arithmetic` | `stages/plan-refinement/arithmetic.sop` | 0 | `plan.arithmetic_goal` | — | `plan.arithmetic_step` | `emit`, `equal`, `ref` | 1 | 1 | 1 | 0 |
| `sequence.refine_change` | `stages/plan-refinement/sequence.sop` | 0 | `plan.sequence_goal` | `plan.goal`, `plan.sequence_goal` | `plan.sequence` | `count`, `different`, `emit`, `equal`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |
| `sequence.refine_projection` | `stages/plan-refinement/sequence.sop` | 0 | `plan.sequence_goal` | `plan.goal`, `plan.sequence_goal` | `plan.sequence` | `different`, `emit`, `equal`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |
| `text.prepare_unary` | `stages/plan-refinement/text-transform.sop` | 0 | `plan.text_goal` | — | `plan.text_step` | `count`, `emit`, `equal`, `ref`, `string` | 1 | 1 | 1 | 0 |
| `text.prepare_binary` | `stages/plan-refinement/text-transform.sop` | 0 | `plan.text_goal` | — | `plan.text_step` | `emit`, `equal`, `ref`, `string` | 1 | 1 | 1 | 0 |
| `refine.description_article` | `stages/plan-refinement/label-alternative.sop` | 5 | `plan.goal`, `plan.label_alternative`, `plan.step` | `plan.label_alternative` | `plan.label_choice`, `plan.step` | `different`, `emit`, `equal`, `join`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |
| `refine.description_kind` | `stages/plan-refinement/label-alternative.sop` | 5 | `plan.goal`, `plan.label_alternative`, `plan.method`, `plan.step` | `plan.label_alternative` | `plan.label_choice`, `plan.step` | `count`, `different`, `emit`, `equal`, `join`, `matches`, `ref`, `string`, `unless` | 1 | 1 | 0 | 1 |
| `extract.scoped_method` | `stages/plan-refinement/extract.sop` | 0 | `plan.extract_goal`, `plan.extract_method` | `plan.extract_goal`, `plan.goal` | `plan.method_candidate` | `different`, `emit`, `equal`, `join`, `ref`, `unless` | 1 | 1 | 1 | 0 |
| `extract.default_method` | `stages/plan-refinement/extract.sop` | 0 | `plan.extract_goal`, `plan.extract_method` | `plan.extract_goal`, `plan.goal` | `plan.method_candidate` | `count`, `different`, `emit`, `equal`, `join`, `ref`, `unless` | 5 | 6 | 1 | 5 |
| `extract.explicit_budget` | `stages/plan-refinement/extract.sop` | 4 | `plan.extract_goal`, `plan.selection` | — | `plan.extract_step` | `emit`, `equal`, `join`, `ref` | 2 | 2 | 2 | 0 |
| `extract.default_budget` | `stages/plan-refinement/extract.sop` | 4 | `plan.extract_goal`, `plan.extract_method`, `plan.selection` | — | `plan.extract_step` | `count`, `emit`, `equal`, `join`, `ref` | 2 | 2 | 1 | 1 |
| `extract.reduction_constraint` | `stages/plan-refinement/extract.sop` | 5 | `plan.extract_goal`, `plan.extract_step` | — | `plan.extract_step` | `count`, `equal`, `join`, `update` | 1 | 1 | 1 | 0 |
| `extract.required_units` | `stages/plan-refinement/extract.sop` | 6 | `plan.extract_step`, `session.artifact`, `session.required_unit` | — | `plan.extract_step` | `collect`, `count`, `equal`, `join`, `refs`, `update` | 1 | 1 | 1 | 0 |
| `state.prepare` | `stages/plan-refinement/state-space.sop` | 0 | `plan.actor_binding`, `plan.artifact_goal`, `state.action`, `state.problem`, `state.search_policy` | `plan.actor_binding`, `plan.artifact_goal`, `state.problem`, `state.search_policy` | `plan.state_search` | `collect`, `different`, `emit`, `equal`, `join`, `ref`, `refs`, `unless` | 11 | 11 | 3 | 8 |
| `role.bind_indefinite` | `stages/plan-refinement/role-evidence.sop` | 0 | `ground.path_probe`, `ground.path_result`, `ground.path_role`, `plan.artifact_goal`, `syntax.nominal` | `ground.path_probe`, `ground.path_role`, `plan.actor_binding` | `plan.actor_binding` | `count`, `different`, `emit`, `equal`, `fold`, `inside`, `join`, `ref`, `unless`, `words` | 1 | 1 | 1 | 0 |
| `role.bind_named` | `stages/plan-refinement/role-evidence.sop` | 0 | `ground.path_probe`, `ground.path_result`, `ground.path_role`, `plan.artifact_goal`, `syntax.nominal` | `ground.context_needed`, `ground.path_probe`, `ground.path_role`, `plan.actor_binding` | `plan.actor_binding` | `count`, `different`, `emit`, `equal`, `fold`, `inside`, `join`, `matches`, `ref`, `string`, `unless`, `words` | 1 | 1 | 1 | 0 |
| `refine.bounded_scoped_lookup` | `stages/plan-refinement/bounded-description.sop` | 0 | `plan.artifact_goal`, `plan.description_subject`, `plan.method`, `plan.output_bound` | — | `plan.method_candidate` | `emit`, `equal`, `join`, `ref` | 2 | 3 | 3 | 0 |
| `refine.bounded_default_lookup` | `stages/plan-refinement/bounded-description.sop` | 0 | `plan.artifact_goal`, `plan.description_subject`, `plan.method`, `plan.output_bound` | — | `plan.method_candidate` | `count`, `emit`, `equal`, `join`, `ref` | 7 | 7 | 0 | 7 |
| `refine.bounded_description_step` | `stages/plan-refinement/bounded-description.sop` | 4 | `plan.artifact_goal`, `plan.description_subject`, `plan.method`, `plan.output_bound`, `plan.selection` | `plan.description_subject`, `plan.output_bound` | `plan.step` | `different`, `emit`, `equal`, `join`, `ref`, `string`, `unless` | 4 | 4 | 1 | 3 |
| `refine.bounded_description_article` | `stages/plan-refinement/bounded-description.sop` | 5 | `plan.description_subject`, `plan.label_alternative`, `plan.step` | `plan.label_alternative` | `plan.label_choice`, `plan.step` | `different`, `emit`, `equal`, `join`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |
| `edit.select_method` | `stages/plan-refinement/edit.sop` | 0 | `plan.edit_goal`, `plan.edit_method`, `tool.edit_policy`, `tool.edit_rule` | `plan.edit_goal`, `plan.edit_method` | `plan.edit_step` | `all`, `collect`, `different`, `emit`, `equal`, `inside`, `join`, `ref`, `refs`, `unless` | 3 | 3 | 0 | 3 |
| `claims.select_method` | `stages/plan-refinement/claims.sop` | 0 | `plan.claim_assertion`, `plan.claim_method`, `plan.claim_pair` | `plan.claim_method`, `plan.claim_pair` | `plan.claim_step` | `different`, `emit`, `equal`, `join`, `ref`, `unless` | 1 | 1 | 0 | 1 |
| `document.salutation` | `stages/plan-refinement/document-address.sop` | 0 | `plan.document_goal`, `plan.document_role`, `syntax.nominal` | — | `plan.document_address` | `count`, `emit`, `equal`, `join`, `matches`, `ref` | 4 | 4 | 4 | 0 |
| `document.recipient_header` | `stages/plan-refinement/document-address.sop` | 1 | `plan.document_role` | `plan.document_address` | `plan.document_address` | `emit`, `equal`, `ref`, `unless` | 2 | 2 | 2 | 0 |
| `document.literal_evidence` | `stages/plan-refinement/document-compose.sop` | 0 | `plan.document_goal`, `plan.document_ready`, `plan.document_role`, `turn.passage` | `plan.document_goal`, `plan.document_hole`, `plan.document_ready`, `plan.document_role`, `turn.passage` | `plan.document_evidence` | `different`, `emit`, `equal`, `inside`, `join`, `matches`, `ref`, `unless` | 2 | 2 | 2 | 0 |
| `document.body_only` | `stages/plan-refinement/document-compose.sop` | 1 | `cnl.document_layout`, `plan.document_evidence`, `plan.document_ready` | `cnl.document_layout`, `plan.document_role` | `plan.document_step` | `count`, `different`, `emit`, `equal`, `join`, `ref`, `string`, `unless` | 0 | 0 | 0 | 0 |
| `document.addressed` | `stages/plan-refinement/document-compose.sop` | 2 | `cnl.document_layout`, `plan.document_address`, `plan.document_evidence`, `plan.document_ready`, `plan.document_role` | `cnl.document_layout`, `plan.document_role` | `plan.document_step` | `different`, `emit`, `equal`, `join`, `matches`, `ref`, `string`, `unless` | 2 | 2 | 0 | 2 |
| `document.default_register` | `stages/plan-refinement/document-act.sop` | 0 | `plan.document_act_ready` | `plan.document_role` | `plan.document_layout_register` | `emit`, `equal`, `ref`, `unless` | 2 | 2 | 2 | 0 |
| `document.explicit_register` | `stages/plan-refinement/document-act.sop` | 0 | `plan.document_act_ready`, `plan.document_register`, `plan.document_role` | `plan.document_register`, `plan.document_role` | `plan.document_layout_register` | `different`, `emit`, `equal`, `join`, `ref`, `unless` | 0 | 0 | 0 | 0 |
| `document.act_body_only` | `stages/plan-refinement/document-act.sop` | 1 | `cnl.document_act_layout`, `plan.document_act`, `plan.document_act_ready`, `plan.document_goal`, `plan.document_layout_register` | `cnl.document_act_layout`, `plan.document_act`, `plan.document_act_ready`, `plan.document_goal`, `plan.document_hole`, `plan.document_ready`, `plan.document_role` | `plan.document_act_step` | `all`, `count`, `different`, `emit`, `equal`, `inside`, `join`, `matches`, `ref`, `refs`, `string`, `unless` | 0 | 0 | 0 | 0 |
| `document.act_addressed` | `stages/plan-refinement/document-act.sop` | 2 | `cnl.document_act_layout`, `plan.document_act`, `plan.document_act_ready`, `plan.document_address`, `plan.document_goal`, `plan.document_layout_register`, `plan.document_role` | `cnl.document_act_layout`, `plan.document_act`, `plan.document_act_ready`, `plan.document_goal`, `plan.document_hole`, `plan.document_ready`, `plan.document_role` | `plan.document_act_step` | `all`, `different`, `emit`, `equal`, `join`, `matches`, `ref`, `refs`, `string`, `unless` | 2 | 2 | 0 | 2 |

| Binding | Source within knowledge | Native primitive | Activation type | Observed writes | Cases | Firings | Direct | Default |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `state.search` | `stages/plan-refinement/state-space-bindings.sop` | `search_state_space` | `plan.state_search` | `plan.state_plan`, `plan.state_step` | 11 | 11 | 3 | 8 |

| Fixture family | Passing cases | Empty output | Absent fields | Negative status | Interrupted | Observed declarations |
| --- | --- | --- | --- | --- | --- | --- |
| `arithmetic-root-binding` | 1/1 | 0 | 0 | 0 | 0 | `refine.arithmetic` |
| `article-label-refinement` | 2/2 | 0 | 0 | 0 | 0 | `refine.lookup`, `refine.survives`, `refine.select`, `refine.step`, `refine.description_article` |
| `bounded-description` | 8/8 | 4 | 0 | 0 | 0 | `refine.dominates`, `refine.survives`, `refine.select`, `refine.bounded_scoped_lookup`, `refine.bounded_default_lookup`, `refine.bounded_description_step`, `refine.bounded_description_article` |
| `claim-pipeline` | 5/5 | 4 | 0 | 0 | 0 | `claims.select_method` |
| `criterion-pair` | 2/2 | 0 | 0 | 0 | 0 | `refine.graph_lookup`, `refine.survives`, `refine.select`, `refine.graph_pair` |
| `criterion-without-graph-method` | 1/1 | 1 | 0 | 0 | 0 | — |
| `document-compose` | 6/6 | 2 | 0 | 0 | 0 | `document.salutation`, `document.recipient_header`, `document.literal_evidence`, `document.addressed`, `document.default_register`, `document.act_addressed` |
| `duplicate-meaning-distinct-goals` | 8/8 | 8 | 0 | 0 | 0 | `refine.lookup`, `refine.survives` |
| `empty-goal-set` | 1/1 | 1 | 0 | 0 | 0 | — |
| `extract-method-selection` | 4/4 | 1 | 0 | 0 | 0 | `refine.dominates`, `refine.survives`, `refine.select`, `extract.scoped_method`, `extract.default_method`, `extract.explicit_budget`, `extract.default_budget` |
| `extract-required-content` | 1/1 | 0 | 0 | 0 | 0 | `refine.survives`, `refine.select`, `extract.default_method`, `extract.explicit_budget`, `extract.reduction_constraint`, `extract.required_units` |
| `indefinite-kind-probe` | 2/2 | 0 | 0 | 0 | 0 | `refine.scoped_lookup`, `refine.lookup`, `refine.dominates`, `refine.survives`, `refine.select`, `refine.step`, `refine.description_kind` |
| `lexical-path` | 4/4 | 2 | 0 | 0 | 0 | `state.prepare`, `role.bind_indefinite`, `role.bind_named`, `state.search` |
| `matching-scope-breaks-fallback-tie` | 8/8 | 0 | 0 | 0 | 0 | `refine.scoped_lookup`, `refine.lookup`, `refine.dominates`, `refine.survives`, `refine.select`, `refine.step` |
| `matching-scope-overrides-default` | 8/8 | 0 | 0 | 0 | 0 | `refine.scoped_lookup`, `refine.lookup`, `refine.dominates`, `refine.survives`, `refine.select`, `refine.step` |
| `method-preference-intervention` | 4/4 | 2 | 0 | 0 | 0 | `refine.scoped_lookup`, `refine.lookup`, `refine.dominates`, `refine.survives`, `refine.select`, `refine.step` |
| `multiple-goals` | 8/8 | 8 | 0 | 0 | 0 | `refine.lookup`, `refine.survives` |
| `multiple-methods` | 8/8 | 8 | 0 | 0 | 0 | `refine.lookup`, `refine.survives` |
| `pair-competing-goal` | 8/8 | 8 | 0 | 0 | 0 | `refine.lookup`, `refine.survives` |
| `pair-fallback` | 8/8 | 0 | 0 | 0 | 0 | `refine.lookup`, `refine.survives`, `refine.select`, `refine.pair` |
| `pair-same-label` | 8/8 | 0 | 0 | 0 | 0 | `refine.lookup`, `refine.survives`, `refine.select`, `refine.pair` |
| `pair-scoped` | 8/8 | 0 | 0 | 0 | 0 | `refine.scoped_lookup`, `refine.lookup`, `refine.dominates`, `refine.survives`, `refine.select`, `refine.pair` |
| `pair-tied-scope` | 8/8 | 8 | 0 | 0 | 0 | `refine.scoped_lookup`, `refine.lookup`, `refine.dominates`, `refine.survives` |
| `renamed-goal-and-unrelated-source` | 8/8 | 0 | 0 | 0 | 0 | `refine.lookup`, `refine.survives`, `refine.select`, `refine.step` |
| `sequence-preserves-anchor` | 3/3 | 1 | 2 | 0 | 0 | `sequence.refine_change`, `sequence.refine_projection` |
| `single-goal-default-method` | 8/8 | 0 | 0 | 0 | 0 | `refine.lookup`, `refine.survives`, `refine.select`, `refine.step` |
| `single-property-method` | 3/3 | 2 | 0 | 0 | 0 | `refine.graph_property`, `refine.survives`, `refine.select`, `refine.graph_property_step` |
| `span-edit-method` | 5/5 | 2 | 0 | 0 | 0 | `edit.select_method` |
| `state-space` | 11/11 | 2 | 5 | 0 | 0 | `state.prepare`, `state.search` |
| `text-transform-refinement` | 2/2 | 0 | 1 | 0 | 0 | `text.prepare_unary`, `text.prepare_binary` |
| `tied-matching-scopes-abstain` | 8/8 | 8 | 0 | 0 | 0 | `refine.scoped_lookup`, `refine.lookup`, `refine.dominates`, `refine.survives` |
| `unmatched-scope-uses-default` | 8/8 | 0 | 0 | 0 | 0 | `refine.lookup`, `refine.survives`, `refine.select`, `refine.step` |
| `unsupported-method-operation-uses-default` | 8/8 | 0 | 0 | 0 | 0 | `refine.lookup`, `refine.survives`, `refine.select`, `refine.step` |

## `plan_to_tool`

Lowers selected plans to typed invocations and operand references. Fixtures exercise finite graphs. Provider selection across external capabilities and general dependency recovery need separate evaluation.

| Signature | Declared semantic wire types |
| --- | --- |
| Input `plan` | `cnl.document_act_layout`, `cnl.document_layout`, `cnl.template`, `plan.arithmetic_node`, `plan.arithmetic_step`, `plan.claim_method`, `plan.claim_pair`, `plan.claim_step`, `plan.document_act_step`, `plan.document_step`, `plan.edit_step`, `plan.extract_step`, `plan.sequence`, `plan.state_plan`, `plan.step`, `plan.text_step`, `state.action`, `state.problem`, `turn.input` |
| Internal | `plan.arithmetic_mapping` |
| Output `invocation` | `tool.arithmetic`, `tool.arithmetic_value`, `tool.edit_scan`, `tool.field_compare`, `tool.graph_lookup`, `tool.lookup`, `tool.segment_extract`, `tool.sequence`, `tool.state_execute`, `tool.template_render`, `tool.text_transform` |
| Consumable | — |

Default worlds `preferences/defaults/plan-to-tool.sop`. Default wire types —.

| Graph rule | Source within knowledge | Stratum | Reads | Negative guards | Writes | Operators | Cases | Firings | Direct | Default |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `lower.lookup` | `stages/plan-to-tool/rules.sop` | 0 | `plan.step` | — | `tool.lookup` | `emit`, `equal`, `ref` | 33 | 49 | 49 | 0 |
| `lower.graph_lookup` | `stages/plan-to-tool/rules.sop` | 0 | `plan.step` | — | `tool.graph_lookup` | `emit`, `equal`, `ref` | 1 | 2 | 2 | 0 |
| `lower.arithmetic_address` | `stages/plan-to-tool/arithmetic.sop` | 0 | `plan.arithmetic_node` | `plan.arithmetic_step` | `plan.arithmetic_mapping`, `tool.arithmetic_value` | `emit`, `equal`, `ref`, `unless` | 1 | 4 | 4 | 0 |
| `lower.arithmetic_root_address` | `stages/plan-to-tool/arithmetic.sop` | 0 | `plan.arithmetic_step` | — | `plan.arithmetic_mapping`, `tool.arithmetic_value` | `emit`, `equal`, `ref` | 1 | 1 | 1 | 0 |
| `lower.arithmetic_literal` | `stages/plan-to-tool/arithmetic.sop` | 1 | `plan.arithmetic_mapping`, `plan.arithmetic_node` | — | `tool.arithmetic` | `emit`, `equal`, `join`, `ref`, `string` | 1 | 3 | 3 | 0 |
| `lower.arithmetic_operation` | `stages/plan-to-tool/arithmetic.sop` | 1 | `plan.arithmetic_mapping`, `plan.arithmetic_node` | `plan.arithmetic_step` | `tool.arithmetic` | `emit`, `equal`, `join`, `ref`, `unless` | 1 | 1 | 1 | 0 |
| `lower.arithmetic_root` | `stages/plan-to-tool/arithmetic.sop` | 1 | `plan.arithmetic_mapping`, `plan.arithmetic_node`, `plan.arithmetic_step` | — | `tool.arithmetic` | `emit`, `equal`, `join`, `ref` | 1 | 1 | 1 | 0 |
| `sequence.invoke` | `stages/plan-to-tool/sequence.sop` | 0 | `plan.sequence`, `turn.input` | — | `tool.sequence` | `emit`, `equal`, `join`, `ref` | 1 | 1 | 1 | 0 |
| `text.call` | `stages/plan-to-tool/text-transform.sop` | 0 | `plan.text_step` | — | `tool.text_transform` | `emit`, `equal`, `ref` | 1 | 1 | 1 | 0 |
| `extract.lower` | `stages/plan-to-tool/extract.sop` | 0 | `plan.extract_step` | — | `tool.segment_extract` | `all`, `emit`, `equal`, `ref`, `refs` | 2 | 2 | 2 | 0 |
| `state.lower` | `stages/plan-to-tool/state-space.sop` | 0 | `plan.state_plan`, `state.action`, `state.problem` | — | `tool.state_execute` | `all`, `collect`, `emit`, `equal`, `join`, `ref`, `refs` | 1 | 1 | 1 | 0 |
| `edit.lower` | `stages/plan-to-tool/edit.sop` | 0 | `plan.edit_step` | — | `tool.edit_scan` | `all`, `emit`, `equal`, `ref`, `refs` | 1 | 1 | 1 | 0 |
| `claims.compare_ports` | `stages/plan-to-tool/claims.sop` | 0 | `plan.claim_method`, `plan.claim_pair`, `plan.claim_step` | — | `tool.field_compare` | `different`, `emit`, `equal`, `join`, `ref` | 1 | 1 | 1 | 0 |
| `document.call` | `stages/plan-to-tool/document-compose.sop` | 0 | `cnl.document_layout`, `cnl.template`, `plan.document_step` | `plan.document_act_step`, `plan.document_step` | `tool.template_render` | `different`, `emit`, `equal`, `join`, `ref`, `unless` | 1 | 1 | 1 | 0 |
| `document.call_act` | `stages/plan-to-tool/document-compose.sop` | 0 | `cnl.document_act_layout`, `cnl.template`, `plan.document_act_step` | `plan.document_act_step`, `plan.document_step` | `tool.template_render` | `different`, `emit`, `equal`, `join`, `ref`, `unless` | 1 | 1 | 1 | 0 |

| Fixture family | Passing cases | Empty output | Absent fields | Negative status | Interrupted | Observed declarations |
| --- | --- | --- | --- | --- | --- | --- |
| `arithmetic-dependency-lowering` | 1/1 | 0 | 0 | 0 | 0 | `lower.arithmetic_address`, `lower.arithmetic_root_address`, `lower.arithmetic_literal`, `lower.arithmetic_operation`, `lower.arithmetic_root` |
| `bounded-description` | 1/1 | 0 | 0 | 0 | 0 | `lower.lookup` |
| `claim-pipeline` | 3/3 | 2 | 0 | 0 | 0 | `claims.compare_ports` |
| `criterion-pair` | 1/1 | 0 | 0 | 0 | 0 | `lower.graph_lookup` |
| `document-compose` | 4/4 | 2 | 0 | 0 | 0 | `document.call`, `document.call_act` |
| `empty-step-set` | 1/1 | 1 | 0 | 0 | 0 | — |
| `extract-required-content` | 1/1 | 0 | 0 | 0 | 0 | `extract.lower` |
| `extract-source-routing` | 1/1 | 0 | 0 | 0 | 0 | `extract.lower` |
| `lookup-step` | 8/8 | 0 | 0 | 0 | 0 | `lower.lookup` |
| `mixed-step-operations` | 8/8 | 0 | 0 | 0 | 0 | `lower.lookup` |
| `multiple-lookup-steps` | 8/8 | 0 | 0 | 0 | 0 | `lower.lookup` |
| `pair-lookups` | 8/8 | 0 | 0 | 0 | 0 | `lower.lookup` |
| `sequence-binds-original-data` | 1/1 | 0 | 0 | 0 | 0 | `sequence.invoke` |
| `span-edit-method` | 1/1 | 0 | 0 | 0 | 0 | `edit.lower` |
| `state-space` | 1/1 | 0 | 0 | 0 | 0 | `state.lower` |
| `text-transform-lowering` | 1/1 | 0 | 0 | 0 | 0 | `text.call` |
| `unsupported-step-operation` | 8/8 | 8 | 0 | 0 | 0 | — |

## `tool_execution`

Exercises local operations with controlled records, edges, literals, or strings. Binding firings measure use of a native primitive. They do not enumerate its internal branches or establish open-world data coverage.

| Signature | Declared semantic wire types |
| --- | --- |
| Input `invocation` | `plan.claim_assertion`, `tool.arithmetic`, `tool.arithmetic_value`, `tool.edit_scan`, `tool.field_compare`, `tool.graph_lookup`, `tool.lookup`, `tool.segment_extract`, `tool.sequence`, `tool.state_execute`, `tool.template_render`, `tool.text_transform`, `turn.input` |
| Internal | `tool.edit_apply`, `tool.join_extract`, `tool.select_extract` |
| Output `result` | `kb.edge`, `kb.record`, `tool.arithmetic_value`, `tool.edit_result`, `tool.edit_span`, `tool.extract_required_unit`, `tool.extract_result`, `tool.extract_score`, `tool.extract_selection`, `tool.field_comparison`, `tool.result`, `tool.sequence_result`, `tool.source_sentence`, `tool.state_result`, `tool.template_result`, `tool.template_unit`, `tool.text_result` |
| Consumable | — |

Default worlds `preferences/defaults/tool-execution.sop`. Default wire types —.

| Binding | Source within knowledge | Native primitive | Activation type | Observed writes | Cases | Firings | Direct | Default |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `storage.query` | `stages/tool-execution/tools.sop` | `indexed_lookup` | `tool.lookup` | `kb.record`, `tool.result` | 92 | 104 | 104 | 0 |
| `storage.graph_query` | `stages/tool-execution/tools.sop` | `graph_lookup` | `tool.graph_lookup` | `kb.edge`, `tool.result` | 2 | 4 | 4 | 0 |
| `arithmetic.execute` | `stages/tool-execution/tools.sop` | `arithmetic` | `tool.arithmetic` | `tool.arithmetic_value` | 2 | 6 | 6 | 0 |
| `sequence.execute` | `stages/tool-execution/sequence.sop` | `sequence_math` | `tool.sequence` | `tool.sequence_result` | 4 | 4 | 4 | 0 |
| `text.transform` | `stages/tool-execution/text-transform.sop` | `text_transform` | `tool.text_transform` | `tool.text_result` | 1 | 1 | 1 | 0 |
| `extract.segment` | `stages/tool-execution/extract.sop` | `segment_extract` | `tool.segment_extract` | `tool.select_extract`, `tool.source_sentence` | 9 | 9 | 9 | 0 |
| `extract.select` | `stages/tool-execution/extract.sop` | `select_extract` | `tool.select_extract` | `tool.extract_score`, `tool.extract_selection`, `tool.join_extract` | 9 | 9 | 9 | 0 |
| `extract.join` | `stages/tool-execution/extract.sop` | `join_extract` | `tool.join_extract` | `tool.extract_required_unit`, `tool.extract_result` | 9 | 9 | 9 | 0 |
| `state.verify` | `stages/tool-execution/state-space.sop` | `execute_state_plan` | `tool.state_execute` | `tool.state_result` | 3 | 3 | 3 | 0 |
| `edit.scan` | `stages/tool-execution/edit.sop` | `edit_scan` | `tool.edit_scan` | `tool.edit_apply`, `tool.edit_span` | 16 | 16 | 16 | 0 |
| `edit.apply` | `stages/tool-execution/edit.sop` | `edit_apply` | `tool.edit_apply` | `tool.edit_result` | 20 | 20 | 20 | 0 |
| `field.compare` | `stages/tool-execution/field-compare.sop` | `field_compare` | `tool.field_compare` | `tool.field_comparison` | 11 | 11 | 11 | 0 |
| `template.render` | `stages/tool-execution/template-render.sop` | `render_template_value` | `tool.template_render` | `tool.template_result`, `tool.template_unit` | 2 | 2 | 2 | 0 |

| Fixture family | Passing cases | Empty output | Absent fields | Negative status | Interrupted | Observed declarations |
| --- | --- | --- | --- | --- | --- | --- |
| `arithmetic-native-division` | 2/2 | 0 | 1 | 1 | 0 | `arithmetic.execute` |
| `article-normalized-key` | 3/3 | 0 | 3 | 3 | 0 | `storage.query` |
| `conflicting-values` | 8/8 | 0 | 8 | 8 | 0 | `storage.query` |
| `criterion-graph-evidence` | 2/2 | 0 | 1 | 1 | 0 | `storage.graph_query` |
| `document-compose` | 2/2 | 0 | 0 | 0 | 0 | `template.render` |
| `duplicate-value-distinct-sources` | 8/8 | 0 | 0 | 0 | 0 | `storage.query` |
| `empty-lookup-set` | 1/1 | 1 | 0 | 0 | 0 | — |
| `extract-required-content` | 1/1 | 0 | 0 | 0 | 0 | `extract.segment`, `extract.select`, `extract.join` |
| `extract-salience` | 3/3 | 0 | 0 | 0 | 0 | `extract.segment`, `extract.select`, `extract.join` |
| `extract-source-losslessness` | 5/5 | 0 | 4 | 3 | 0 | `extract.segment`, `extract.select`, `extract.join` |
| `field-comparison` | 11/11 | 0 | 0 | 7 | 0 | `field.compare` |
| `indefinite-kind-probe` | 1/1 | 0 | 0 | 1 | 0 | `storage.query` |
| `limit-truncates-identical-values` | 8/8 | 0 | 8 | 8 | 0 | `storage.query` |
| `limit-upper-bound` | 8/8 | 0 | 0 | 0 | 0 | `storage.query` |
| `normalized-label` | 8/8 | 0 | 0 | 0 | 0 | `storage.query` |
| `one-matching-record` | 8/8 | 0 | 0 | 0 | 0 | `storage.query` |
| `pair-unequal-evidence` | 8/8 | 0 | 0 | 0 | 0 | `storage.query` |
| `related-name-is-not-a-match` | 8/8 | 0 | 8 | 8 | 0 | `storage.query` |
| `same-label-missing-relation` | 8/8 | 0 | 8 | 8 | 0 | `storage.query` |
| `same-label-other-relation` | 8/8 | 0 | 0 | 0 | 0 | `storage.query` |
| `sequence-native-observations` | 2/2 | 0 | 1 | 1 | 0 | `sequence.execute` |
| `sequence-native-projection` | 2/2 | 0 | 1 | 1 | 0 | `sequence.execute` |
| `span-edit` | 20/20 | 0 | 11 | 11 | 0 | `edit.scan`, `edit.apply` |
| `state-space` | 3/3 | 0 | 2 | 0 | 0 | `state.verify` |
| `text-transform-native` | 1/1 | 0 | 0 | 0 | 0 | `text.transform` |
| `unavailable-index` | 8/8 | 0 | 8 | 8 | 0 | `storage.query` |

## `result_to_reply`

Selects reply shapes, comparisons, and typed statuses from result wires. Fixtures cover declared joins and fallback cases. General claim synthesis and coverage of all combinations of partial evidence need separate evaluation.

| Signature | Declared semantic wire types |
| --- | --- |
| Input `result` | `cnl.claim_decision`, `cnl.edit_outcome`, `cnl.excerpt_policy`, `cnl.fragment_template`, `cnl.result_wording`, `cnl.sentence_policy`, `cnl.template`, `kb.record`, `plan.actor_binding`, `plan.artifact_goal`, `plan.artifact_revision_outcome`, `plan.claim_assertion`, `plan.claim_method`, `plan.claim_pair`, `plan.claim_step`, `plan.description_subject`, `plan.document_act_step`, `plan.document_goal`, `plan.document_step`, `plan.edit_step`, `plan.goal`, `plan.label_alternative`, `plan.label_choice`, `plan.output_bound`, `plan.pair`, `plan.state_step`, `plan.step`, `sem.reference`, `sem.reference_candidate`, `session.artifact`, `session.focus`, `state.action`, `state.problem`, `syntax.nominal`, `syntax.relation`, `tool.arithmetic_value`, `tool.edit_result`, `tool.extract_result`, `tool.extract_selection`, `tool.field_compare`, `tool.field_comparison`, `tool.result`, `tool.sequence_result`, `tool.state_result`, `tool.template_render`, `tool.template_result`, `tool.text_result`, `turn.context`, `turn.input`, `turn.passage` |
| Internal | `cnl.bound_source`, `cnl.comparison_status`, `cnl.fragment`, `cnl.result_phrase`, `cnl.source_excerpt`, `cnl.source_owner` |
| Output `message` | `cnl.bounded_compose`, `cnl.claim_assessment`, `cnl.comparison`, `cnl.compose`, `cnl.excerpt_result`, `cnl.property_statement`, `cnl.render`, `cnl.source_span`, `cnl.unplanned_bound`, `session.focus` |
| Consumable | — |

Default worlds `preferences/defaults/result-to-reply.sop`, `cnl/answers.sop`, `cnl/arithmetic.sop`, `cnl/sequence.sop`, `cnl/text-transform.sop`, `cnl/extract.sop`, `cnl/artifact-revision.sop`, `cnl/story.sop`, `cnl/bounded-story.sop`, `cnl/unplanned-bound.sop`, `preferences/defaults/source-excerpt.sop`, `cnl/source-excerpt.sop`, `cnl/edit.sop`, `cnl/claims.sop`, `cnl/document-compose.sop`. Default wire types `cnl.claim_decision`, `cnl.edit_outcome`, `cnl.excerpt_policy`, `cnl.fragment_template`, `cnl.result_wording`, `cnl.sentence_policy`, `cnl.template`.

| Graph rule | Source within knowledge | Stratum | Reads | Negative guards | Writes | Operators | Cases | Firings | Direct | Default |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `reply.operand_value` | `stages/result-to-reply/rules.sop` | 0 | `plan.pair`, `tool.result` | — | `cnl.result_phrase` | `emit`, `equal`, `join`, `ref`, `string` | 35 | 45 | 45 | 0 |
| `reply.operand_status` | `stages/result-to-reply/rules.sop` | 0 | `cnl.result_wording`, `plan.pair`, `tool.result` | — | `cnl.result_phrase` | `emit`, `equal`, `join`, `ref`, `string` | 33 | 41 | 0 | 41 |
| `reply.comparison_found` | `stages/result-to-reply/rules.sop` | 0 | `plan.pair`, `tool.result` | — | `cnl.comparison_status` | `count`, `different`, `emit`, `equal`, `join`, `ref` | 8 | 8 | 8 | 0 |
| `reply.criterion_same` | `stages/result-to-reply/rules.sop` | 0 | `plan.pair`, `tool.result` | — | `cnl.comparison_status` | `count`, `different`, `emit`, `equal`, `join`, `ref` | 1 | 1 | 1 | 0 |
| `reply.criterion_different` | `stages/result-to-reply/rules.sop` | 0 | `plan.pair`, `tool.result` | — | `cnl.comparison_status` | `count`, `different`, `emit`, `equal`, `join`, `ref` | 1 | 1 | 1 | 0 |
| `reply.result` | `stages/result-to-reply/rules.sop` | 1 | `cnl.template`, `tool.result` | `cnl.property_statement`, `plan.label_choice`, `plan.pair`, `plan.step`, `tool.arithmetic_value`, `tool.edit_result`, `tool.extract_result`, `tool.sequence_result`, `tool.state_result`, `tool.text_result` | `cnl.render` | `count`, `different`, `emit`, `equal`, `join`, `ref`, `unless` | 50 | 58 | 8 | 50 |
| `reply.unsupported` | `stages/result-to-reply/rules.sop` | 1 | `cnl.template`, `turn.input` | `cnl.claim_assessment`, `plan.artifact_revision_outcome`, `plan.label_choice`, `plan.pair`, `tool.arithmetic_value`, `tool.edit_result`, `tool.extract_result`, `tool.result`, `tool.sequence_result`, `tool.state_result`, `tool.text_result` | `cnl.render` | `count`, `emit`, `equal`, `join`, `ref`, `unless` | 18 | 18 | 0 | 18 |
| `reply.comparison_incomplete` | `stages/result-to-reply/rules.sop` | 1 | `plan.pair`, `tool.result` | `cnl.comparison_status` | `cnl.comparison_status` | `count`, `different`, `emit`, `equal`, `join`, `ref`, `unless` | 24 | 24 | 24 | 0 |
| `reply.criterion_incomplete` | `stages/result-to-reply/rules.sop` | 1 | `plan.pair`, `tool.result` | `cnl.comparison_status` | `cnl.comparison_status` | `different`, `emit`, `equal`, `join`, `ref`, `unless` | 1 | 1 | 1 | 0 |
| `reply.comparison` | `stages/result-to-reply/rules.sop` | 2 | `cnl.comparison_status`, `cnl.result_phrase`, `cnl.template`, `tool.result` | — | `cnl.comparison`, `cnl.render` | `count`, `emit`, `equal`, `join`, `ref`, `string` | 32 | 32 | 0 | 32 |
| `reply.criterion_comparison` | `stages/result-to-reply/rules.sop` | 2 | `cnl.comparison_status`, `cnl.result_phrase`, `cnl.template`, `tool.result` | — | `cnl.comparison`, `cnl.render` | `emit`, `equal`, `join`, `ref`, `string` | 3 | 3 | 0 | 3 |
| `reply.arithmetic` | `stages/result-to-reply/arithmetic.sop` | 0 | `cnl.template`, `tool.arithmetic_value` | — | `cnl.render` | `emit`, `equal`, `join`, `ref` | 1 | 1 | 0 | 1 |
| `sequence.reply` | `stages/result-to-reply/sequence.sop` | 0 | `cnl.template`, `tool.sequence_result` | — | `cnl.render` | `emit`, `equal`, `join`, `ref` | 1 | 1 | 0 | 1 |
| `text.reply` | `stages/result-to-reply/text-transform.sop` | 0 | `cnl.template`, `tool.text_result` | — | `cnl.render` | `emit`, `equal`, `join`, `ref` | 1 | 1 | 0 | 1 |
| `focus.description` | `stages/result-to-reply/focus.sop` | 5 | `cnl.render`, `cnl.template`, `plan.goal`, `plan.step`, `tool.result`, `turn.context` | `cnl.render` | `session.focus` | `count`, `different`, `emit`, `equal`, `first`, `join`, `last`, `string`, `unless` | 1 | 1 | 0 | 1 |
| `focus.property` | `stages/result-to-reply/focus.sop` | 5 | `cnl.property_statement`, `cnl.render`, `cnl.template`, `tool.result`, `turn.context` | `cnl.render` | `session.focus` | `count`, `different`, `emit`, `equal`, `first`, `join`, `last`, `string`, `unless` | 1 | 1 | 0 | 1 |
| `reply.article_exact` | `stages/result-to-reply/label-alternative.sop` | 0 | `cnl.template`, `plan.label_choice`, `tool.result` | `plan.step` | `cnl.render` | `count`, `different`, `emit`, `equal`, `join`, `ref`, `unless` | 3 | 3 | 0 | 3 |
| `reply.article_found` | `stages/result-to-reply/label-alternative.sop` | 0 | `cnl.template`, `plan.label_choice`, `tool.result` | `plan.step` | `cnl.render` | `count`, `different`, `emit`, `equal`, `join`, `ref`, `unless` | 2 | 2 | 0 | 2 |
| `reply.article_kind_ambiguous` | `stages/result-to-reply/label-alternative.sop` | 0 | `cnl.template`, `plan.label_choice`, `tool.result` | `plan.step`, `tool.result` | `cnl.render` | `count`, `different`, `emit`, `equal`, `join`, `matches`, `ref`, `unless` | 2 | 2 | 0 | 2 |
| `reply.article_missing` | `stages/result-to-reply/label-alternative.sop` | 0 | `cnl.template`, `plan.label_choice`, `tool.result` | `plan.step`, `tool.result` | `cnl.render` | `count`, `different`, `emit`, `equal`, `join`, `matches`, `ref`, `unless` | 2 | 2 | 0 | 2 |
| `property.statement` | `stages/result-to-reply/property.sop` | 0 | `plan.goal`, `plan.step`, `syntax.nominal`, `syntax.relation`, `tool.result` | — | `cnl.property_statement` | `count`, `emit`, `equal`, `fold`, `join`, `ref`, `string` | 2 | 2 | 2 | 0 |
| `property.context_statement` | `stages/result-to-reply/property.sop` | 0 | `plan.goal`, `plan.step`, `session.focus`, `tool.result` | — | `cnl.property_statement` | `count`, `emit`, `equal`, `join`, `ref`, `string` | 1 | 1 | 1 | 0 |
| `property.render` | `stages/result-to-reply/property.sop` | 1 | `cnl.property_statement`, `cnl.template` | — | `cnl.render` | `emit`, `equal`, `join`, `ref` | 3 | 3 | 0 | 3 |
| `property.reference_statement` | `stages/result-to-reply/semantic-reference.sop` | 0 | `plan.goal`, `plan.step`, `sem.reference`, `sem.reference_candidate`, `syntax.nominal`, `tool.result` | — | `cnl.property_statement` | `count`, `emit`, `equal`, `fold`, `join`, `ref`, `string` | 0 | 0 | 0 | 0 |
| `extract.reply` | `stages/result-to-reply/extract.sop` | 0 | `cnl.template`, `tool.extract_result`, `tool.extract_selection`, `turn.passage` | — | `cnl.render` | `emit`, `equal`, `join`, `ref` | 2 | 2 | 0 | 2 |
| `revision.extracted_reply` | `stages/result-to-reply/artifact-revision.sop` | 0 | `cnl.template`, `session.artifact`, `tool.extract_result`, `tool.extract_selection` | — | `cnl.render` | `emit`, `equal`, `join`, `ref` | 0 | 0 | 0 | 0 |
| `revision.outcome_reply` | `stages/result-to-reply/artifact-revision.sop` | 0 | `cnl.template`, `plan.artifact_revision_outcome` | — | `cnl.render` | `emit`, `equal`, `join`, `ref` | 1 | 1 | 0 | 1 |
| `story.event_fragment` | `stages/result-to-reply/story.sop` | 0 | `cnl.fragment_template`, `plan.actor_binding`, `plan.state_step`, `state.action`, `state.problem`, `tool.state_result` | — | `cnl.fragment` | `emit`, `equal`, `join`, `ref`, `string` | 5 | 10 | 0 | 10 |
| `story.refusal` | `stages/result-to-reply/story.sop` | 0 | `cnl.template`, `tool.state_result` | — | `cnl.render` | `different`, `emit`, `equal`, `join`, `ref` | 1 | 1 | 0 | 1 |
| `story.no_events` | `stages/result-to-reply/story.sop` | 0 | `cnl.template`, `tool.state_result` | — | `cnl.render` | `count`, `emit`, `equal`, `join`, `ref` | 1 | 1 | 0 | 1 |
| `story.compose` | `stages/result-to-reply/story.sop` | 1 | `cnl.fragment`, `cnl.template`, `plan.actor_binding`, `tool.state_result` | `plan.output_bound` | `cnl.compose` | `all`, `collect`, `count`, `different`, `emit`, `equal`, `join`, `ref`, `refs`, `string`, `unless` | 1 | 1 | 0 | 1 |
| `story.compose_named_role` | `stages/result-to-reply/story.sop` | 1 | `cnl.fragment`, `cnl.template`, `plan.actor_binding`, `tool.state_result` | `plan.output_bound` | `cnl.compose` | `all`, `collect`, `count`, `different`, `emit`, `equal`, `join`, `ref`, `refs`, `string`, `unless` | 1 | 1 | 0 | 1 |
| `story.conflicting_sentence_bounds` | `stages/result-to-reply/bounded-story.sop` | 0 | `cnl.template`, `plan.actor_binding`, `plan.output_bound`, `tool.state_result` | — | `cnl.render` | `count`, `different`, `emit`, `equal`, `join`, `ref` | 1 | 1 | 0 | 1 |
| `story.compose_exact` | `stages/result-to-reply/bounded-story.sop` | 1 | `cnl.fragment`, `cnl.sentence_policy`, `cnl.template`, `plan.actor_binding`, `plan.output_bound`, `tool.state_result` | `cnl.template`, `plan.output_bound` | `cnl.bounded_compose` | `all`, `collect`, `count`, `different`, `emit`, `equal`, `join`, `ref`, `refs`, `unless` | 1 | 1 | 0 | 1 |
| `story.compose_exact_named_role` | `stages/result-to-reply/bounded-story.sop` | 1 | `cnl.fragment`, `cnl.sentence_policy`, `cnl.template`, `plan.actor_binding`, `plan.output_bound`, `tool.state_result` | `cnl.template`, `plan.output_bound` | `cnl.bounded_compose` | `all`, `collect`, `count`, `different`, `emit`, `equal`, `join`, `ref`, `refs`, `string`, `unless` | 1 | 1 | 0 | 1 |
| `reply.unplanned_bound` | `stages/result-to-reply/unplanned-bound.sop` | 2 | `cnl.render`, `cnl.template`, `plan.artifact_goal`, `plan.output_bound`, `turn.input` | `plan.artifact_goal`, `plan.output_bound` | `cnl.render`, `cnl.unplanned_bound` | `count`, `different`, `emit`, `equal`, `join`, `ref`, `unless` | 1 | 1 | 0 | 1 |
| `excerpt.reserve` | `stages/result-to-reply/source-excerpt.sop` | 0 | `plan.step`, `tool.result` | `plan.label_choice` | `cnl.bound_source` | `emit`, `equal`, `join`, `ref`, `unless` | 1 | 1 | 1 | 0 |
| `excerpt.exact_title` | `stages/result-to-reply/source-excerpt.sop` | 0 | `plan.label_choice`, `plan.step`, `tool.result` | — | `cnl.bound_source` | `different`, `emit`, `equal`, `join`, `ref` | 6 | 6 | 6 | 0 |
| `excerpt.alternate_title` | `stages/result-to-reply/source-excerpt.sop` | 0 | `plan.label_choice`, `plan.step`, `tool.result` | — | `cnl.bound_source` | `emit`, `equal`, `join`, `ref` | 2 | 2 | 2 | 0 |
| `excerpt.literal_owner` | `stages/result-to-reply/source-excerpt.sop` | 0 | `plan.description_subject`, `plan.step` | — | `cnl.source_owner` | `emit`, `equal`, `join`, `ref` | 9 | 9 | 9 | 0 |
| `excerpt.alternative_owner` | `stages/result-to-reply/source-excerpt.sop` | 0 | `plan.description_subject`, `plan.label_alternative`, `plan.label_choice`, `plan.step` | — | `cnl.source_owner` | `emit`, `equal`, `join`, `ref` | 8 | 8 | 8 | 0 |
| `excerpt.lookup_status` | `stages/result-to-reply/source-excerpt.sop` | 1 | `cnl.bound_source`, `cnl.template`, `tool.result` | — | `cnl.render` | `count`, `emit`, `equal`, `inside`, `join`, `ref` | 2 | 2 | 0 | 2 |
| `excerpt.select` | `stages/result-to-reply/source-excerpt.sop` | 1 | `cnl.bound_source`, `cnl.excerpt_policy`, `cnl.source_owner`, `kb.record`, `plan.artifact_goal`, `plan.output_bound`, `plan.step`, `tool.result` | `plan.description_subject`, `plan.output_bound` | `cnl.source_excerpt` | `count`, `different`, `emit`, `equal`, `fold`, `join`, `ref`, `unless` | 4 | 4 | 0 | 4 |
| `excerpt.unverified` | `stages/result-to-reply/source-excerpt.sop` | 2 | `cnl.bound_source`, `cnl.template`, `tool.result` | `cnl.source_excerpt` | `cnl.render` | `emit`, `equal`, `join`, `ref`, `unless` | 3 | 3 | 0 | 3 |
| `edit.reply_success` | `stages/result-to-reply/edit.sop` | 0 | `cnl.edit_outcome`, `plan.edit_step`, `tool.edit_result` | — | `cnl.render` | `emit`, `equal`, `join`, `ref` | 1 | 1 | 0 | 1 |
| `edit.reply_common` | `stages/result-to-reply/edit.sop` | 0 | `cnl.edit_outcome`, `tool.edit_result` | — | `cnl.render` | `count`, `emit`, `equal`, `join`, `ref` | 1 | 1 | 0 | 1 |
| `claims.assess` | `stages/result-to-reply/claims.sop` | 0 | `cnl.claim_decision`, `cnl.template`, `plan.claim_assertion`, `plan.claim_method`, `plan.claim_pair`, `plan.claim_step`, `tool.field_compare`, `tool.field_comparison` | `tool.field_comparison` | `cnl.claim_assessment`, `cnl.render` | `count`, `different`, `emit`, `equal`, `join`, `ref`, `string`, `unless` | 5 | 5 | 0 | 5 |
| `reply.document_literal` | `stages/result-to-reply/document-compose.sop` | 3 | `cnl.render`, `cnl.template`, `plan.document_step`, `tool.template_render`, `tool.template_result`, `turn.input` | — | `cnl.render` | `count`, `emit`, `equal`, `join`, `matches`, `ref` | 1 | 1 | 0 | 1 |
| `reply.document_unavailable` | `stages/result-to-reply/document-compose.sop` | 3 | `cnl.render`, `cnl.template`, `plan.document_goal`, `turn.input` | `plan.document_goal`, `tool.template_result` | `cnl.render` | `count`, `different`, `emit`, `equal`, `join`, `ref`, `unless` | 1 | 1 | 0 | 1 |
| `reply.document_composed` | `stages/result-to-reply/document-compose.sop` | 3 | `cnl.render`, `cnl.template`, `plan.document_act_step`, `tool.template_render`, `tool.template_result`, `turn.input` | — | `cnl.render` | `count`, `emit`, `equal`, `join`, `matches`, `ref` | 1 | 1 | 0 | 1 |

| Binding | Source within knowledge | Native primitive | Activation type | Observed writes | Cases | Firings | Direct | Default |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `cnl.select_source_excerpt` | `stages/result-to-reply/excerpt-binding.sop` | `select_source_excerpt` | `cnl.source_excerpt` | `cnl.excerpt_result`, `cnl.source_span` | 4 | 4 | 0 | 4 |

| Fixture family | Passing cases | Empty output | Absent fields | Negative status | Interrupted | Observed declarations |
| --- | --- | --- | --- | --- | --- | --- |
| `arithmetic-template-selection` | 1/1 | 0 | 0 | 0 | 0 | `reply.arithmetic` |
| `article-result-selection` | 6/6 | 0 | 0 | 0 | 0 | `reply.article_exact`, `reply.article_found`, `reply.article_missing` |
| `artifact-revision` | 1/1 | 0 | 0 | 0 | 0 | `revision.outcome_reply` |
| `claim-pipeline` | 10/10 | 1 | 0 | 0 | 0 | `reply.unsupported`, `claims.assess` |
| `criterion-graph-outcome` | 3/3 | 0 | 0 | 1 | 0 | `reply.operand_value`, `reply.operand_status`, `reply.criterion_same`, `reply.criterion_different`, `reply.criterion_incomplete`, `reply.criterion_comparison` |
| `delivered-factual-focus` | 4/4 | 0 | 0 | 0 | 0 | `reply.result`, `focus.description`, `focus.property`, `property.statement`, `property.context_statement`, `property.render` |
| `document-compose` | 3/3 | 0 | 0 | 0 | 0 | `reply.unsupported`, `reply.document_literal`, `reply.document_unavailable`, `reply.document_composed` |
| `empty-result-and-turn-set` | 1/1 | 1 | 0 | 0 | 0 | — |
| `explicit-additional-status-template` | 8/8 | 0 | 0 | 0 | 0 | `reply.result` |
| `extract-rendering` | 2/2 | 0 | 0 | 0 | 0 | `extract.reply` |
| `indefinite-kind-identity` | 3/3 | 0 | 0 | 0 | 0 | `reply.article_found`, `reply.article_kind_ambiguous` |
| `multiple-result-sources` | 8/8 | 0 | 0 | 0 | 0 | `reply.result` |
| `pair-ambiguous` | 8/8 | 0 | 0 | 8 | 0 | `reply.operand_value`, `reply.operand_status`, `reply.comparison_incomplete`, `reply.comparison` |
| `pair-found` | 8/8 | 0 | 0 | 0 | 0 | `reply.operand_value`, `reply.comparison_found`, `reply.comparison` |
| `pair-missing` | 8/8 | 0 | 0 | 8 | 0 | `reply.operand_value`, `reply.operand_status`, `reply.comparison_incomplete`, `reply.comparison` |
| `pair-unavailable` | 8/8 | 0 | 0 | 8 | 0 | `reply.operand_value`, `reply.operand_status`, `reply.comparison_incomplete`, `reply.comparison` |
| `pair-unrelated-result-cannot-replace-right` | 8/8 | 8 | 0 | 0 | 0 | `reply.operand_status` |
| `select-ambiguous` | 8/8 | 0 | 0 | 0 | 0 | `reply.result` |
| `select-found` | 8/8 | 0 | 0 | 0 | 0 | `reply.result` |
| `select-missing` | 8/8 | 0 | 0 | 0 | 0 | `reply.result` |
| `select-unavailable` | 8/8 | 0 | 0 | 0 | 0 | `reply.result` |
| `sequence-template-selection` | 1/1 | 0 | 0 | 0 | 0 | `sequence.reply` |
| `single-property-statement` | 1/1 | 0 | 0 | 0 | 0 | `property.statement`, `property.render` |
| `source-excerpt` | 9/9 | 0 | 1 | 0 | 0 | `excerpt.reserve`, `excerpt.exact_title`, `excerpt.alternate_title`, `excerpt.literal_owner`, `excerpt.alternative_owner`, `excerpt.lookup_status`, `excerpt.select`, `excerpt.unverified`, `cnl.select_source_excerpt` |
| `span-edit-method` | 2/2 | 0 | 0 | 0 | 0 | `edit.reply_success`, `edit.reply_common` |
| `text-template-selection` | 1/1 | 0 | 0 | 0 | 0 | `text.reply` |
| `unknown-status-suppresses-fallback` | 8/8 | 8 | 0 | 0 | 0 | — |
| `unplanned-bound` | 3/3 | 0 | 0 | 0 | 0 | `reply.unsupported`, `reply.unplanned_bound` |
| `unsupported-with-turn` | 8/8 | 0 | 0 | 0 | 0 | `reply.unsupported` |
| `verified-story` | 7/7 | 0 | 0 | 0 | 0 | `story.event_fragment`, `story.refusal`, `story.no_events`, `story.compose`, `story.compose_named_role`, `story.conflicting_sentence_bounds`, `story.compose_exact`, `story.compose_exact_named_role` |

## `realization`

Renders controlled templates from typed data. These fixtures measure exact surface output for their bindings. Free-form composition, multilingual quality, and usability need separate evaluation.

| Signature | Declared semantic wire types |
| --- | --- |
| Input `message` | `cnl.bounded_compose`, `cnl.claim_assessment`, `cnl.compose`, `cnl.excerpt_result`, `cnl.render`, `cnl.template` |
| Internal | `cnl.render` |
| Output `reply` | `chat.reply` |
| Consumable | — |

Default worlds `preferences/defaults/realization.sop`. Default wire types —.

| Graph rule | Source within knowledge | Stratum | Reads | Negative guards | Writes | Operators | Cases | Firings | Direct | Default |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `excerpt.render` | `stages/realization/source-excerpt.sop` | 0 | `cnl.excerpt_result`, `cnl.template` | — | `cnl.render` | `emit`, `equal`, `join`, `ref` | 2 | 2 | 2 | 0 |

| Binding | Source within knowledge | Native primitive | Activation type | Observed writes | Cases | Firings | Direct | Default |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `message.format` | `stages/realization/tools.sop` | `render_template` | `cnl.render` | `chat.reply` | 101 | 109 | 109 | 0 |
| `message.compose` | `stages/realization/composition.sop` | `compose_text` | `cnl.compose` | `chat.reply` | 1 | 1 | 1 | 0 |
| `message.compose_bounded` | `stages/realization/bounded-composition.sop` | `compose_bounded` | `cnl.bounded_compose` | `chat.reply` | 2 | 2 | 2 | 0 |

| Fixture family | Passing cases | Empty output | Absent fields | Negative status | Interrupted | Observed declarations |
| --- | --- | --- | --- | --- | --- | --- |
| `arithmetic-template-rendering` | 1/1 | 0 | 0 | 1 | 0 | `message.format` |
| `criterion-graph-outcome` | 3/3 | 0 | 0 | 1 | 0 | `message.format` |
| `document-compose` | 2/2 | 0 | 0 | 0 | 0 | `message.format` |
| `empty-render-set` | 1/1 | 1 | 0 | 0 | 1 | — |
| `extract-rendering` | 1/1 | 0 | 0 | 1 | 0 | `message.format` |
| `literal-braces-and-single-pass-substitution` | 8/8 | 0 | 0 | 0 | 0 | `message.format` |
| `multiple-render-sources` | 8/8 | 0 | 0 | 8 | 0 | `message.format` |
| `pair-values-are-literal` | 8/8 | 0 | 0 | 8 | 0 | `message.format` |
| `render-ambiguous` | 8/8 | 0 | 0 | 8 | 0 | `message.format` |
| `render-found` | 8/8 | 0 | 0 | 0 | 0 | `message.format` |
| `render-missing` | 8/8 | 0 | 0 | 8 | 0 | `message.format` |
| `render-unavailable` | 8/8 | 0 | 0 | 8 | 0 | `message.format` |
| `render-unsupported` | 8/8 | 0 | 0 | 8 | 0 | `message.format` |
| `render-with-empty-text` | 8/8 | 0 | 0 | 8 | 8 | `message.format` |
| `repeated-placeholder-and-permuted-inputs` | 8/8 | 0 | 0 | 8 | 0 | `message.format` |
| `sequence-template-rendering` | 1/1 | 0 | 0 | 1 | 0 | `message.format` |
| `single-property-statement` | 1/1 | 0 | 0 | 0 | 0 | `message.format` |
| `source-excerpt` | 2/2 | 0 | 0 | 0 | 0 | `excerpt.render`, `message.format` |
| `text-template-rendering` | 1/1 | 0 | 0 | 0 | 0 | `message.format` |
| `turn-input-placeholder` | 8/8 | 0 | 0 | 8 | 0 | `message.format` |
| `unplanned-bound` | 1/1 | 0 | 0 | 0 | 0 | `message.format` |
| `verified-story` | 3/3 | 0 | 0 | 0 | 0 | `message.compose`, `message.compose_bounded` |

## `session_export`

Exports the public text and producing evidence of eligible artifacts for the next turn. An empty export is valid when the reply provides no eligible artifact.

| Signature | Declared semantic wire types |
| --- | --- |
| Input `reply` | `chat.reply`, `cnl.document_act_layout`, `cnl.document_layout`, `cnl.excerpt_result`, `cnl.template`, `kb.record`, `plan.actor_binding`, `plan.artifact_goal`, `plan.document_act`, `plan.document_act_ready`, `plan.document_act_step`, `plan.document_ready`, `plan.document_role`, `plan.document_step`, `plan.edit_step`, `plan.output_bound`, `plan.step`, `session.artifact`, `session.required_unit`, `tool.edit_result`, `tool.extract_required_unit`, `tool.extract_result`, `tool.extract_selection`, `tool.result`, `tool.state_result`, `tool.template_render`, `tool.template_result`, `tool.template_unit`, `turn.context`, `turn.passage` |
| Internal | — |
| Output `session` | `session.artifact`, `session.required_unit` |
| Consumable | — |

Default worlds `preferences/defaults/session-export.sop`. Default wire types —.

| Graph rule | Source within knowledge | Stratum | Reads | Negative guards | Writes | Operators | Cases | Firings | Direct | Default |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `session.export_story` | `stages/session-export/artifact.sop` | 0 | `chat.reply`, `cnl.template`, `plan.actor_binding`, `plan.artifact_goal`, `tool.state_result`, `turn.context` | — | `session.artifact` | `count`, `different`, `emit`, `equal`, `inside`, `join`, `string` | 1 | 1 | 1 | 0 |
| `session.export_bounded_description` | `stages/session-export/artifact.sop` | 0 | `chat.reply`, `cnl.excerpt_result`, `cnl.template`, `plan.artifact_goal`, `plan.output_bound`, `turn.context` | — | `session.artifact` | `count`, `different`, `emit`, `equal`, `join`, `string` | 0 | 0 | 0 | 0 |
| `session.export_description` | `stages/session-export/artifact.sop` | 0 | `chat.reply`, `cnl.template`, `kb.record`, `plan.step`, `tool.result`, `turn.context` | — | `session.artifact` | `count`, `emit`, `equal`, `fold`, `join`, `string` | 0 | 0 | 0 | 0 |
| `session.export_summary` | `stages/session-export/artifact.sop` | 0 | `chat.reply`, `cnl.template`, `tool.extract_result`, `tool.extract_selection`, `turn.context` | — | `session.artifact` | `count`, `different`, `emit`, `equal`, `inside`, `join`, `string` | 0 | 0 | 0 | 0 |
| `session.export_edited_text` | `stages/session-export/artifact.sop` | 0 | `chat.reply`, `cnl.template`, `plan.edit_step`, `tool.edit_result`, `turn.context` | — | `session.artifact` | `count`, `different`, `emit`, `equal`, `join`, `string` | 1 | 1 | 1 | 0 |
| `session.export_revision` | `stages/session-export/artifact.sop` | 0 | `chat.reply`, `cnl.template`, `session.artifact`, `tool.extract_result`, `tool.extract_selection`, `turn.context` | `session.required_unit` | `session.artifact` | `count`, `different`, `emit`, `equal`, `inside`, `join`, `string`, `unless` | 0 | 0 | 0 | 0 |
| `session.export_protected_revision` | `stages/session-export/artifact.sop` | 0 | `chat.reply`, `cnl.template`, `session.artifact`, `tool.extract_result`, `tool.extract_selection`, `turn.context` | — | `session.artifact` | `count`, `different`, `emit`, `equal`, `inside`, `join`, `string` | 0 | 0 | 0 | 0 |
| `session.export_revised_unit` | `stages/session-export/artifact.sop` | 1 | `session.artifact`, `session.required_unit`, `tool.extract_required_unit`, `tool.extract_result`, `tool.extract_selection`, `turn.context` | — | `session.required_unit` | `emit`, `equal`, `join`, `ref`, `string` | 0 | 0 | 0 | 0 |
| `session.export_document` | `stages/session-export/document-compose.sop` | 0 | `chat.reply`, `cnl.document_layout`, `cnl.template`, `plan.document_ready`, `plan.document_step`, `tool.template_render`, `tool.template_result`, `turn.context`, `turn.passage` | — | `session.artifact` | `count`, `emit`, `equal`, `join`, `string` | 0 | 0 | 0 | 0 |
| `session.export_addressed_document` | `stages/session-export/document-compose.sop` | 0 | `chat.reply`, `cnl.document_layout`, `cnl.template`, `plan.document_ready`, `plan.document_role`, `plan.document_step`, `tool.template_render`, `tool.template_result`, `tool.template_unit`, `turn.context`, `turn.passage` | `tool.template_unit` | `session.artifact`, `session.required_unit` | `different`, `emit`, `equal`, `join`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |
| `session.export_composed_document` | `stages/session-export/document-compose.sop` | 0 | `chat.reply`, `cnl.document_act_layout`, `cnl.template`, `plan.document_act`, `plan.document_act_ready`, `plan.document_act_step`, `tool.template_render`, `tool.template_result`, `tool.template_unit`, `turn.context` | `tool.template_unit` | `session.artifact`, `session.required_unit` | `different`, `emit`, `equal`, `join`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |
| `session.export_composed_audience` | `stages/session-export/document-compose.sop` | 1 | `cnl.document_act_layout`, `plan.document_act_ready`, `plan.document_act_step`, `plan.document_role`, `session.artifact`, `tool.template_render`, `tool.template_result`, `tool.template_unit`, `turn.context` | `tool.template_unit` | `session.required_unit` | `different`, `emit`, `equal`, `join`, `ref`, `string`, `unless` | 1 | 1 | 1 | 0 |

| Fixture family | Passing cases | Empty output | Absent fields | Negative status | Interrupted | Observed declarations |
| --- | --- | --- | --- | --- | --- | --- |
| `document-compose` | 4/4 | 2 | 0 | 0 | 0 | `session.export_addressed_document`, `session.export_composed_document`, `session.export_composed_audience` |
| `span-edit-method` | 1/1 | 0 | 0 | 0 | 0 | `session.export_edited_text` |
| `verified-story` | 2/2 | 1 | 0 | 0 | 0 | `session.export_story` |
