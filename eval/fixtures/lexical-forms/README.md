# Definition lookup through attested noun forms

The gold file contains 100 distinct lowercase, single-word English noun forms, hash-ranked from 1,945 eligible entries in the pinned WordNet 3.1 noun exception list. The selector retains every listed lemma for a form. It uses neither ConceptNet availability nor Olivaw's lookup results for selection. This measures lexical generalization within one question frame. The prompts are generated, and the results do not estimate ordinary conversation quality.

Each request asks “Could you define FORM?”. The literal spelling takes precedence. A fallback needs the syntax-owned whole term, an unambiguous ConceptNet root, its single noun FormOf edge, a missing exact lookup, and a single WordNet definition. The oracle checks the original turn, the syntax-owned source span, and the lemma against the frozen exception list. The path receipt must record the precise FormOf edge and its result. Exact and fallback lookups each require their own receipt for the selected step, result and source records. The matched realization must turn that result into the visible reply. The exception list and the stored glosses come from the same WordNet release. The graph link is a separate piece of evidence.

On the installed SQLite pack (SHA-256 `0760fbdbc39253695882629f2335bbea3c224691d8f2afb908f284b08258d811`), baseline `92b059e` delivered two exact senses. Eleven additional requests reached a source-backed lemma after the change. Eight delivered a unique verified gloss. Three returned ambiguity. Both controlled syntax and the live BrainVSS reader produced ten total definitions, four ambiguity responses and 86 misses. The portable pack samples ConceptNet and WordNet, so missing or apparently unique edges refer to the installed data.

Run from the repository root.

```sh
node eval/fixtures/lexical-forms/run.mjs
node eval/fixtures/lexical-forms/run.mjs --live
node eval/fixtures/lexical-forms/run.mjs --runtime /path/to/baseline/sop-to-action
python3 eval/fixtures/lexical-forms/select.py | diff - eval/fixtures/lexical-forms/gold.json
```

The selector verifies the cached WordNet archive against the repository release catalog. Runtime lookup uses the installed SQLite pack offline.
