# Offline emit induction

Run from the repository root.

    node eval/fixtures/emit-induction/run.mjs

The experiment targets the installed graph lookup result to property statement boundary. It starts with a supplied selector skeleton, typed named bindings, the target wire type, and paired inputs and expected outputs. The skeleton fixes the guards for a sourced, found, unary property lookup. It also exposes raw and folded property text and competing entity labels to the learner. The expected wires are fixed in [cases.mjs](cases.mjs). The installed emit clause is read only after inference, for comparison.

A temporary emit runs through the production matcher to expose the bound roles. For each output slot, the experiment keeps every same-kind binding and observed literal that reproduces every training value. A slot must have exactly one candidate before the rule can be assembled. After the first example, the entity and answer collide and both are ambiguous. Two examples distinguish those roles, separate a folded property noun from its raw spelling, and eliminate the fixed result reference. The third distinguishes the returned entity label from the goal and step labels. Alias contrasts deliberately vary fields that often agree in a normal lookup circuit.

The learned emit contains four copies.

    cnl.property_statement ref.result=?result string.attribute=?attribute string.entity=?entity string.value=?value

The rule matched all six held-out cases using the production matcher, rule preflight and closed schemas. Three positive cases preserve the exact result reference and text attributes, including swapped and colliding values. Three controls emit nothing for a missing result, absent evidence, or a pair goal. Because those guards are supplied, the controls verify preservation of selector behavior. They provide no evidence of guard learning.

The hypothesis class covers direct scalar copies, reference copies, and constants present in the examples. It cannot discover joins, folds, optional or repeated fields, text composition, fresh nodes, or other transformations. A mapping may still be ambiguous even when all training outputs agree, and a unique mapping in this restricted search does not establish uniqueness outside it.
