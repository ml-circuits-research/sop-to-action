# Command goals and role candidates

Pass the result of [command candidate projection](command-candidate.md) to
`projectCommandRoles(commandCandidateCircuit, options)`, exported by the
semantics library. The returned circuit retains the candidate input and the
catalog declarations cited by the projection.

| Wire | Evidence it records |
| --- | --- |
| `sem.request_goal` | The user's expressed goal. It cites the original command candidate, turn, and clause, and links the available ports, attachments, frames, role candidates, open roles, context options, and interpretive preferences. |
| `sem.command_frame_candidate` | The command's folded verb matches a declared frame. |
| `sem.command_role_candidate` | A projected port matches one role requirement in that frame. Follow `port` to the original nominal head span and, for a marked role, its relation and marker span. |
| `sem.command_role_open` | A frame has a role requirement for which there is no eligible port. Its value remains unresolved. |
| `sem.command_role_context_option` | An allowed history source may explain the explicit referential mention on a role candidate. |
| `sem.command_preferred_frame` | A caller-declared preference matches a frame candidate and cites a source-backed preference attachment on the same command. |

A request goal preserves what the speaker asks for, including when the speaker
asks for something impossible. An opaque tail or a verb with no matching
frame still produces a goal tied to the original command text and residual.
A matched frame can contain both supported and open roles. Multiple matching
frames or ports remain available unless a role explicitly uses positional
order. These frame and role candidates describe interpretations of the
requested event and its participants.

`semanticGoalCircuits(circuit)` returns an independent `Circuit` for each
`sem.request_goal`, in input goal order. Each circuit starts with its goal and
includes every wire reached through its outgoing SOP references, in reference
discovery order. A reachable dangling reference raises a diagnostic that names
the goal, owning wire, field, and missing target. Quoted strings with external
or deferred identifiers remain string values. Alternative goals can share
evidence in the source circuit and each result contains its own copy. Incoming
links, such as a plan pointing back to a semantic goal, stay outside the
goal circuit.

## Declaring frames and requirements

The default [catalog](../../../knowledge/stages/command-roles/catalog.sop)
covers creation, communication, translation, format conversion, rewriting,
and retrieval.
Supply an array of parsed SOP wires as `options.catalog` to use a different
catalog. The built-in history policy applies to the default catalog.
Frame verbs, markers, and head class members use folded source
spellings. For example, this catalog relates a written language to a
translation command.

```sop
@translate sem.command_frame verb="translate"
@languages sem.command_head_class member="french" member="spanish"
@translate.theme sem.command_role_requirement frame=$translate role=theme port_kind=direct_complement
@translate.language sem.command_role_requirement frame=$translate role=target_language port_kind=prepositional_object marker="into" marker="to" head_class=$languages
```

Repeat `verb` to share a frame across lexical forms and repeat `marker` to
allow alternative markers for the same role. An optional `head_class` limits
matches to listed nominal heads. An optional `order=first` or `order=last`
selects by source position among eligible ports for that requirement. In the
default catalog, a language or format head alone cannot license a target role.
The required marker must also be present on a projected command-owned relation.

For example, a command with the shape “Translate the report into French” can
license a theme and a target language independently. “Send the report to the
editor” can license a theme and a recipient. The `to` construction supplies a
recipient hypothesis in the communication frame and leaves the referent open.
The communication theme uses a list of transferable item heads to avoid
treating every nominal complement as the thing sent. That list and the
language and format lists are finite. Unlisted heads, ambiguous relation
attachment, and omitted roles may leave role requirements open. Multiword
phrases are matched through their projected heads.

## History evidence

The [context policy](../../../knowledge/stages/command-roles/context-policy.sop)
lists admissible source types by exact requirement reference. A translation,
format conversion, or rewrite can use an available prior artifact as an option
for its explicit theme pronoun. A retrieval theme can use an available
description focus or an eligible typed history topic. The option cites the
role candidate, current pronoun mention, policy, prior source, and availability
witness.

Context options require a current, source-aligned mention on a licensed port.
An open role stays open when the user omits its argument. If the eligible
history evidence is absent, the explicit pronoun can still license a role
candidate with an unresolved referent. Several eligible history sources can
yield separate options without selecting a referent.

## Scoped interpretive preference

Pass one parsed `sem.command_frame_preference` wire or an array of them in
`options.preference` to record a preference about interpreting the current
command. Each preference has `candidate`, `frame`, and
`attachment` references. The attachment must be an existing
`sem.command_attachment` of kind `preference` on that candidate, and the frame
must be a frame candidate for that command. The resulting preference record
cites both the preference and the attachment. Other frame and role hypotheses
remain available and open requirements stay open. Preferences about planning
or tool choice belong to the layers that make those decisions.
