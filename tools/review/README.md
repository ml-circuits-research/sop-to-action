# Offline SOP policy guard

```sh
node tools/review/check-js-policy.mjs
node tools/review/check-js-policy.mjs --staged
node tools/review/check-js-policy.mjs --base BASE_TREEISH --head HEAD
node --test tools/review/check-js-policy.test.mjs
```

The default reviews staged and working-tree snapshots independently, including nonignored new files. A working-tree fix cannot hide a staged violation. `--staged` checks only the index, including an initial commit. A commit range compares the requested base tree with the head commit. It accepts Git's empty tree. The guard parses whole changed files with public Acorn and reports decisions intersecting added or modified lines, including lines that supply a traced alias, value or local getter.

Production scope covers JavaScript, MJS and CJS throughout the repository, including `src`, `libs/*/src`, `demo-chat` and helpers outside those directories. It excludes top-level build, documentation, example, tooling and test trees, common test/evaluation/fixture directories, and files named `*.test.*`, `*.spec.*` or `*.config.*`. Review any excluded helper manually if it is imported by production code.

The guard detects literal equality, branching, regular expressions, membership tests and lookup tables where it recognizes a lexical field, literal wire ID, concrete value or semantic enum. It also detects common authored reply and semantic wire literals. It follows local aliases, destructuring, simple collections, string normalization, trivial local getters and common typed collection access. Local SOP schemas are read from the same Git snapshot. A locally declared type can be used as a selector. Known fields are checked against their exact type and slot where statically recoverable. Even a declared enum value cannot choose behavior in JavaScript. A comparison between two values supplied by the circuit or a data-driven lookup does not match these checks. Upstream `syntax.*` types referenced by local schemas receive a separate advisory because their definitions live in the A1 repository and may be unavailable in offline CI.

The checker is a conservative review aid. It has no suppression file or baseline. It does not provide inter-module value propagation, full JavaScript data flow, or general inference of computed strings, metaprogramming, dynamically assembled tables or object provenance. Review those paths and any values that arrive from excluded production dependencies manually. An advisory or a clean run does not complete the required human policy review.
