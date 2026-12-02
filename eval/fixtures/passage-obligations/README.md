# Obligations inside supplied document bodies

This independently authored panel contains 16 English draft-and-revision pairs. Each first turn supplies a complete body and an explicit addressee. Each follow-up requests a named document reduced to one sentence. The cases use ordinary settings such as schools, markets, libraries, galleries and volunteer groups. The panel was frozen before testing any model or inspecting application outputs.

The SHA-256 of `panel.json` is `d640d28286eb6a3f26a8aea4e0acf2945c6fd7f44b89197d2950e0d3e8e36abc`.

| Reviewed class | Cases |
| --- | ---: |
| Actionable with a shorter one-sentence extract | 8 |
| Actionable with obligations in more than one essential sentence | 5 |
| No actionable request | 3 |

The addressee and body ranges index the full first-turn request. Every other range indexes the isolated body. Ranges are zero-based and end-exclusive, and use JavaScript string offsets. The manually delimited source sentences cover the entire body. Gold sentence indices refer to that ordered list. An addressed output preserves the separately marked recipient even when the rendered header sits outside the one-sentence body count.

- `acts` marks the complete source sentences containing requests, including an implied request and a prohibition. The act includes the full object and any restricting wording within the same sentence.
- `obligations` marks exact condition and exception spans. A dependent sentence can constrain a previous request without introducing a separate act.
- `polarity` distinguishes a negated claim to be requesting something from a genuine request to refrain from doing something. The prohibition stays inside its actionable sentence.
- `quotedNonActs` marks quoted language that has no force as a request in context. The quoted label in the sewing example is still part of identifying the requested object.
- `requiredContext` marks source sentences needed to interpret the act. In the clinic contrast case, the preceding negated request identifies the rejected alternative to “instead.”
- `repeatedNounDecoys` marks descriptive mentions outside an actionable sentence. An object mention alone earns no request credit.
- `essentialSentences` and `removableSentences` specify the minimum retained set and the remaining source sentences, respectively. When the supplied body has no actionable request, the sentence verdicts and exact-one feasibility are `null`. This panel makes no claim about shortening ordinary informational updates.

The five infeasible cases require at least two whole source sentences to preserve the complete act and obligations. Some could fit in one sentence through a faithful rewrite, which is outside the extractive verdict. The eight feasible cases all specify one exact retained sentence and have additional removable text. Supporting context that does not qualify or change the act is removable for this panel. These are manually adjudicated examples and do not estimate frequency or measure unrestricted paraphrase.

Run the validator from the repository root.

```sh
node eval/fixtures/passage-obligations/validate.mjs
```

The validator checks the frozen digest, exact source ranges, sentence coverage, and consistency of essential spans and feasibility. It runs without the application, knowledge pack, or an external model.

## Offline test of grammatical evidence

The probe segments each original body into source ranges, obtains a BrainVSS reading of each sentence, and runs a separate SOP graph program over that reading. It can emit a source marker, an opacity marker and a grammatical witness. It has no tool invocations. The closed pilot schema checks the types, references and required fields of each witness. The entire source body remains data.

Three positive patterns propose an outer imperative, a modal question addressed to the listener or a declarative obligation marked by a modal. A quotation guard conservatively makes the passage opaque. The hypotheses were motivated by the four earlier supplied-document failures. The 16-case manifest and its expected spans were frozen independently. Selection means the probe found evidence to retain the whole source sentence. A missing witness leaves the sentence's importance unknown.

| Measurement on the frozen panel | Result |
| --- | ---: |
| Original sentence ranges with a lexically validated reading | 52/52 |
| Actionable passages with exactly the required sentence set | 8/13 |
| No-action controls with a complete reading and zero proposed requests | 3/3 |
| Single-sentence proposals that preserved all required context | 5/7 |
| Feasible single-sentence cases correctly identified | 5/8 |

Two of the seven single-sentence proposals lost an obligation. The garden request depended on a separate Saturday exception. The appointment request depended on an explicit exclusion in the preceding sentence. The probe also missed a request expressed indirectly and two passages containing quotes. A blanket quote guard can hide a legitimate request alongside a reported example or inside a sentence that quotes an object label.

The production extractor continues to protect what the renderer can establish. Promotion of body-derived witnesses needs a test for which other source sentences may be omitted. Compare candidate rules for dependency, exception and exclusion on fresh passages, including counterexamples where a neighboring sentence is unrelated. Measure both lost obligations and unjustified abstention before allowing a protected range to justify a rewrite.

The pinned BrainVSS snapshot uses reader revision `1f0a0b3d3e79519b5983eab7f3f1b1571eef9a00`, with SHA-256 `24ec50ca1234f0e741fd8ba60958f3c7e5f1194cfc6105e1279d28cfb0f18330`. Replay runs without a reader service or language-model judge.

```sh
node eval/fixtures/passage-obligations/validate.mjs
node eval/fixtures/passage-obligations/probe.mjs --replay eval/fixtures/passage-obligations/brainvss.json
```

To record the installed reader independently, run `node eval/fixtures/passage-obligations/probe.mjs --record > .cache/passage-readings.json` from the repository root.
