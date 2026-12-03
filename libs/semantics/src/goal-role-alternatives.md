# Native goal role alternatives

`sem.goal_role_alternative` records evidence that the native anchor of a
request hypothesis could instead be part of the answer options for a
selection question. The A2 interpretation exposes these wires in
`goalRoleAlternatives` and in the whole turn's circuit. Each wire names the
retained goal, the alternative role `answer_option_material`, and
`activation=unresolved`. The original goal and its local evidence remain
available to later interpretation.

The SOP rules currently recognize two shapes.

- A labelled coordination and another coordination share arity and a
  coordinator. Each has one distinct printed label from the same declared
  family. Labels must occur on a native member nominal or a clause member's
  direct subject or complement. The certificate cites the focus, peers,
  labels, and selection witness. The selection witness is either a licensed
  information demand or a declared wh form in the complement or relation
  path of an independent native fragment.
- Two direct complements of a root are the starts of parallel nominal
  sequences marked by the same declared transition symbol. At least one
  other compatible sequence starts outside those complements. A distinct
  matrix information demand for selection supplies the possible choice
  context. The certificate cites both owned edges, the external peers and
  the demand.

The projection uses native addresses and declared lexical families. It
leaves unrelated request-form candidates open. In particular, it does not
assign a scene or example role where the formalizer leaves that relationship
unattached. The alternative is turn-level because it cites evidence outside
the focus goal. Individual goal circuits retain their sibling isolation.

Run `node libs/semantics/eval/goal-role-alternatives/run.mjs` to audit
emitted evidence across all 480 official turns and the 631-conversation
frozen replay. Two official ARC turns emit a role alternative, one for each
shape. The frozen replay emits none. These counts measure verified graph
coverage and provide no semantic accuracy or transfer estimate.
[Replay receipt](../eval/goal-role-alternatives/receipt.json)

A masked paired Sol review compared the two affected circuits to the prior policy after the full structural gates. Packet SHA-256 `d055f2032638b272cce42e831166faf719bbdb09cce73edd6fa1271573f9189b`. The reviewer preferred the added uncertainty in both. On C01 the assessment improved from misleading to partial because the grouping now has a supported option-material reading. The selector still lacks its own information demand. R05 remained misleading because a separate scene-like clause still appears as a possible request. No other case in the two replay sets activated this rule. These observations support keeping competing readings visible and leave broader role assignment unresolved.
