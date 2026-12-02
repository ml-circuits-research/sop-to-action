# Invariance of the semantic stage under changes of address and wire order

Run `node eval/fixtures/semantic-invariance/run.mjs` offline. The script takes every installed `syntax_to_semantics` stage fixture and reuses its existing independently specified expected output. All 48 current fixtures have at least two syntax wires. Of these, 39 expect nonempty output and nine expect empty output.

The test gives each syntax wire a fresh address, changes every corresponding typed reference, and translates the expected addresses by the same bijection. Separately, it reverses the listed input wires. It also applies both transformations together. Token offsets, argument roles, turn numbers, order within repeated slots, and installed policy names stay fixed. The stage runs through its normal schema checks and scheduler. The fixture comparator allows generated addresses to differ and still checks the expected types, relationships, listed field values and specified absences.

All 48 expectations held in each of the three structure-preserving variants. For a sensitivity control, 24 fixtures also permit changing one lexical span to point to another nominal of the same type while leaving the gold and other evidence fixed. All 24 circuits validated and executed to quiescence. All 22 originally positive expectations ceased to hold. The two originally empty controls remained empty. Losing the original expectation does not certify the replacement as linguistically correct.

This assesses invariance of a finite suite under two representation changes. It does not test arbitrary reordering of utterances, equality of every internal trace, composition of all stage translations, or the categorical functor laws.
