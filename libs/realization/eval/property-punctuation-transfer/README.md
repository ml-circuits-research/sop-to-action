# Property sentence punctuation transfer

The frozen panel selects 64 typed property questions from the installed portable graph. Selection uses preferred display labels, one unambiguous subject alias and one distinct object per subject and predicate. Candidates are SHA-256 ranked within each declared property and terminal punctuation group. The five queried relations are country, birthplace, capital, currency, and author. The 34 selected terminal cases contain three different punctuation-bearing values and heavily favor Washington, D.C. This is a controlled transfer result with clustered values.

From the repository root, run the selection and replay commands against the installed portable pack.

```sh
python3 libs/realization/eval/property-punctuation-transfer/select.py
node libs/realization/eval/property-punctuation-transfer/run.mjs
```

The replay uses exact supplied syntax and the normal plan, graph lookup, reply selection and CNL rendering stages. It checks the selected value, exact Wikidata edge endpoints, reply provenance, and exported property focus. The graph subject and predicate, record evidence and source value are fixed by the panel independently of realization.

All 64 replies reached the same source and outcome in the paired run. The 34 terminal cases went from 34 duplicated stops to zero. The 30 nonterminal replies stayed byte-for-byte identical. The unit tests cover closing quotation marks, a Unicode terminator, an internal period, and result-only output. The catalog adds a wrapper stop when needed while preserving the complete source value.
