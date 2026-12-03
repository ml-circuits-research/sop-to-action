# Native information demands

A `sem.information_demand` represents a possible open variable introduced by an overt interrogative form at a governed native grammar port. The native interpretation returns these wires in `informationDemands`. Each wire cites the goal, interrogative clause, evidence owner, lexical site, grammatical port and declared SOP lexeme. An oblique demand also cites its relation. The demand and its proof are available from the owning goal's circuit.

The SOP catalog licenses wh forms in nominal heads, nominal dependents and clause modifiers. Some lexemes use adjacent values in the same native slot, such as “how many.” It distinguishes place, time, reason, manner, person, possessor, quantity, degree, frequency, value and selection. The selection role records an unknown choice. It leaves the available alternatives and their identity open. Restricted nominal heads give “what date” a time reading while “what color” retains a value reading.

The stage admits a nested interrogative only through a dependent relation that the shared root already owns. The emitted demand cites the nested clause and relation separately from its matrix goal. The SOP rules preserve multiple licensed sites and skip nominals with competing clausal owners. A direct native argument and a unique oblique edge to the same nominal produce one candidate with the more specific oblique port. The rules use distinct native roles for argument edges and relative markers, so a relation marked “when” does not supply a time variable on its own.

This projection reads the supplied native circuit. Its coverage depends on whether the formalizer records the question word and an eligible port. Folded spellings inside an unrelated larger atom, missing interrogative forms, unattached wh sites and unresolved coordination can remain without an information demand. Interrogative form alone leaves truth conditions and illocution open, including for a polite modal. The demand carries no answer, verified identity or authorization.

From the repository root, run `node libs/semantics/eval/information-demands/run.mjs` to check scope, grammar and provenance across the frozen text-free syntax pack.
