# Stage-local response-mode experiment

Strict symbolic mode preserves the native A7 realization whenever its verified A6 input contains a projected result. It also preserves the native reply for mixed, incomplete, and unsupported outcomes. A separate SOP gate permits only a pending factual request to receive an additional segment. The supplied pending request must describe the same scope as the A6 input. The experiment trusts the fixture caller for that association. An adapter would need to establish it from an obligation reference before enabling this path for live turns.

Metaphorical mode uses the same evidence path. Its separate response templates can add explicitly invented fiction, a hypothetical analogy, or a verification step for a still-open factual question. Those three kinds of request start from different scoped wire types.

| Request evidence | Strict symbolic segment | Metaphorical segment |
| --- | --- | --- |
| Creative ingredients or one supplied theme | Reports that a grounded response is unavailable | Composes a labeled fictional scene or line |
| Supplied figurative mapping and its limit | Reports that the comparison is unverified | Labels the analogy as hypothetical and states what it illustrates |
| Unresolved question and a declared verification source | Preserves the unmet question | Preserves the question and names the potential verification source |
| Creative request with no theme or other creative inputs | Asks for a theme | Asks for a theme |
| Unresolved question with no declared verification source | Preserves the unmet question | Preserves the unmet question |

The [SOP catalog](../../../../knowledge/stages/response-modes/catalog.sop) owns route choices by mode, request type, and status. It also owns native admission, interpolation bindings, English wording, and epistemic labels. The [closed schema](../../../../knowledge/schema/realization/response-modes.sop) owns the request, evidence, and segment shapes. The evaluator-only projector validates declarations, compares selectors, resolves typed witnesses, and uses the existing CNL interpolator. It retains the original A7 circuit and records the chosen route, mode, template, request, used evidence witnesses, and native reply where applicable. The projector has no store write, A2 or A3 handoff, or demo integration.

The small creative fixtures supply semantic ingredients. A theme-only control composes two sentences from a single theme and authored SOP wording. These are bounded realization templates. Open-ended story planning, constraint extraction, and interpretation of raw language still need producers. Analogy premises carry fixture provenance and state limits on the supplied mapping. They carry no assertion about a real entity or evidence that a proposed class or property is true. Factual source routes name potential places to look. Their fixture origins identify the authored protocol. The experiment performs no retrieval from those destinations and these sources provide no answer value.

## Existing stages

The [relational VSA policy](../../../knowledge/eval/relational-vsa/README.md) distinguishes verification priority from hypothetical analogy. The [native A2 predicate experiment](../../../semantics/eval/native-relation-hints/README.md) admits exploratory hints only for scoped property assessments with an exact no-edge receipt. A hint cites peer evidence and carries no object or truth field. The [class experiment](../../../semantics/eval/class-hypotheses/README.md) produces bounded class hypotheses from observed anchors and peer support. Both stage experiments preserve the canonical handoff and add zero asserted edges. Their candidate evidence should reach A7 through a scoped advisory adapter with its original references. The fixture premise type supplies no route from either A2 experiment.

[Native A7](../../src/native-observations.md) already realizes validated A6 observations, candidates, and unresolved dispositions. Its source-specific CNL trace provides the verified baseline and remains intact in the response experiment. The paired test varies the evidence itself. With a captured edge, both modes return the exact native reply. With that edge withheld, both retain the unresolved native reply and the metaphorical segment can point to a separate proposed verification destination. That pending pair currently repeats the evidence gap in order to keep the exact native explanation and the original question visible.

## Replay and policy review

Run from the repository root.

```sh
node libs/realization/eval/response-modes/run.mjs /tmp/sop-response-modes-blind.json > /tmp/sop-response-modes-receipt.json
```

The 18 paired cases include five invented, five hypothetical, and eight unresolved metaphorical segments. Sixteen pairs diverge. The no-theme and no-route controls match across modes. Both grounded checks preserve the native text and complete provenance. Withheld evidence leaves the original factual question unanswered, including the same fixture question used in the grounded checks. The symbolic checks cover sealed A6 evidence, closed references, no additional asserted edges, route and template provenance, and a data-only transfer to a previously unseen request status and alternative template. Missing or competing routes and missing source references are rejected. The blinded packet has SHA-256 `53de85f8c2973ceb921b2176bf0ee7dbb38c1997df3498b24b3aba6397257418`. Its side key is emitted separately.

The SOP policy review traced all mode decisions to the declarations above. The projector uses declared wire types and slots as addresses. It does not inspect input wording or select terms, final factual values, or a domain-specific route in JavaScript. The exact native gates exercise the existing admission chain. This evidence supports keeping the behavior as a stage-local experiment while coverage of native creative and advisory producers is established.

## Blind language review

One Luna reviewer read only the [masked packet](blind-review.json), without its separate [answer key](blind-review.json.key). The reviewer preferred the metaphorical reply in all 16 differing pairs and tied the two identical controls. It found the invented and hypothetical labels clear, while repeated strict-mode refusals were unhelpful for expressly creative tasks. The reviewer also warned that a suggested verification source is only a lead, not evidence that it exists or contains the answer. [Per-case judgments](luna-review.md)

This comparison evaluates the realization of **supplied** semantic ingredients. Five detailed fictional inputs already specify their actor, setting, event and outcome; five analogies already supply their mapping and limit; factual inputs supply a prospective source route. The one theme-only scene uses a single fixed SOP plot template. These fixtures do not demonstrate autonomous story planning, analogy discovery, factual verification, or better live chat answers. The strict responses are deliberately terse, which makes this paired preference unsuitable for selecting a global default mode.
