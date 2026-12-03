# Native event-frame hypotheses

`projectNativeEventFrames(a2.circuit, { catalog })` is an opt-in projection over one typed A2 interpretation. It returns the augmented `circuit`, `eventFrames`, `eventRoles` and `eventPorts`. The default `interpretSemanticGoals` entry still produces its existing native projection. The event-frame entry uses the earlier command-role SOP catalog, with creation, communication, translation, conversion, rewriting and retrieval frame families.

A `sem.native_event_frame` points to the original goal, clause, turn, semantic candidate, and installed frame declaration. An actual native predicate must match a declared verb and the A2 candidate’s observed predicate. The hypothesis preserves the native `imperative` or `interrogative` form. `explicit_negative` records a native negation slot and `unmarked` records its absence. Both forms and polarities remain hypotheses. Composite roots, subordinate clauses, and predicates missing from native syntax are outside initial frame admission.

A `sem.native_event_role` states one frame requirement. It is `supported` for one directly evidenced port, `open` when no catalogued native port qualifies, and `alternatives` when ports compete or the only available port is tentative. Each `sem.native_event_port` cites a native nominal, its direct complement or prepositional-object kind, and its relation and lexical class when applicable. A marked port requires a native relation starting at that clause. Ambiguous edges and competing ownership remain tentative. Native coordination of nominal alternatives stays intact on the source circuit. The projection retains competing ports as a set; `first` and `last` legacy declarations keep candidate ports tentative because source order is unavailable here. The current outcome inventory defines the native wires available to the rules. Archived mentions remain available on the original A2 circuit as separate context evidence.

A supported direct port on an unmarked event can cite current nominal-to-nominal relations in its `qualifier` slot. Each reference identifies a relation from the port nominal to an exclusively owned current target. The native relation retains its marker and endpoints. This slot records structural attachment. A3 preserves the references through the event role and checks their licensing with the same SOP rules at admission. [Qualifier rules](../../../knowledge/stages/native-event-frames/qualifiers.sop) · [Paired replay](../eval/native-event-frames/qualifiers.md)

Catalog additions can use the existing declarations. Passing `catalog` supplies the entire catalog for that call.

```sop
@inspect sem.command_frame verb="inspect"
@inspect.theme sem.command_role_requirement frame=$inspect role=theme port_kind=direct_complement
@inspect.instrument sem.command_role_requirement frame=$inspect role=instrument port_kind=prepositional_object marker="with"
```

Shared frame and requirement declarations are included when cited. The event projection retains the original A2 roots and supplies semantic hypotheses to callers. [Shared catalog](../../../knowledge/stages/command-roles/catalog.sop) · [Native projection rules](../../../knowledge/stages/native-event-frames/rules.sop) · [Schema](../../../knowledge/schema/semantic/native-event-frames.sop)
