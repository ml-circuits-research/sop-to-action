# Hybrid shortlist against production traces

The same 49 retrieval prompts and scores were reused. The independent argument file covers all 28 requests with explicitly supplied roles. It was frozen before recording BrainVSS or inspecting production results. Its expectations include exact labels and graph predicates, ordered arithmetic operands, sequence indices and source spans, supplied passages, and literal inputs. The 21 remaining cases test the absence of a complete single-operation request.

The argument oracle now expects `kind_definition` for “Define neap tide.” The original report used `description` for that relation. The prompt, ranking category and recorded syntax are unchanged.

The public synthesizer at `03b279a` ran each prompt in a new session on the portable SQLite pack. The runner checks the executed native calls against the expected operation and arguments. The answer count uses independent expected values for factual properties, arithmetic, sequences and literal transformations where a verified result was delivered. Description, comparison and summary content stays unscored in this panel.

```sh
node eval/fixtures/capability-retrieval/verify-shadow.mjs .cache/capability-retrieval/ranks.json
```

The checked-in BrainVSS capture binds the ordered requests to the panel digest. Use `--record` to deliberately replace that capture with a fresh live read. An optional second positional argument selects a portable SQLite file. The runner records digests of the panel, argument gold, syntax and rankings, plus the database size.

Use `--runtime-dir DIRECTORY` to replay another installed checkout. For a baseline archive, place the sibling `soplang-nlu` schema at the same relative path or link to the installed reader checkout. Both runtimes can use the same SQLite file from the current checkout.

The shortlist intersection is a shadow post-filter on the same production traces. It measures which results or firings would remain visible when keeping only the hybrid first candidate, first three candidates, or first candidate admitted by the frozen score and margin. No retrieval decision reached the synthesizer.

| Shadow observation | Verified grounding and binding | Found | Missing or incomplete | Correct independently scored answers | Found answers unscored | Wrong firings retained |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Normal production trace | 15/28 | 12 | 3 | 7 | 5 | 2 |
| Hybrid top one | 13/28 | 11 | 2 | 7 | 4 | 2 |
| Hybrid top three | 15/28 | 12 | 3 | 7 | 5 | 2 |
| Hybrid first candidate with frozen gate | 5/28 | 5 | 0 | 4 | 1 | 0 |

All BrainVSS entries were scorable. Normally verified bindings by family were description 2/4, property 1/4, compare 3/4, arithmetic 0/4, sequence 2/4, extract 3/4 and literal transformation 4/4. The three missing-or-incomplete results comprised one missing description and two incomplete comparisons. No verified binding returned ambiguity. All seven independently scored found answers were correct.

The two wrong firings were the pair of lookups on one comparison whose second entity was unresolved. Raw top one and top three kept both. The frozen gate hid those two firings in the report and also excluded ten verified bindings, including three independently correct answers. A post-filter introduced zero firings and added zero verified answers in every mode. These results describe preservation under observation and supply no estimate of changes to execution or latency from a pre-execution gate.

## Nominal-reference guard development replay

The unresolved comparison became a development example for the symbolic nominal-reference guard. Replaying the same 49 turns against that guard changed one case. The unresolved comparison moved from an incomplete reply with two lookup firings to an unsupported reply with zero lookup firings. The candidate kept all 15 verified bindings, all 12 found results, and all seven independently correct answers. Raw top one still retained 13 verified bindings and raw top three retained all 15. The frozen gate still retained five verified bindings and four independently correct answers. No observed wrong firings remained for the shortlist to remove.
