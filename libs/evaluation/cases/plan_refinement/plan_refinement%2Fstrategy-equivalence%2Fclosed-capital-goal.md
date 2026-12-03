---
id: "plan_refinement/strategy-equivalence/closed-capital-goal"
stage: "plan_refinement"
family: "strategy-equivalence"
origin: "synthetic:closed goal independently permitting the declared index and graph methods"
resultPolicy: "constraints"
signals: ["Direct capital predicate","Index lookup preference"]
variants: [{"name":"Index lookup","mode":"exact"},{"name":"Direct graph lookup","mode":"exact"}]
---

## Context

```sop
# empty
```

## Request

```sop
@question syntax.clause form=interrogative verb="is"
@goal plan.goal source=$question relation=capital label="Finland"
```

## Result

### Required

```sop
@bound plan.step goal=$goal relation=capital label="Finland"
```

### Forbidden

```sop
@wrong plan.step goal=$goal relation=population
```

### Signal 1

```sop
@direct plan.step goal=$goal predicate="http://www.wikidata.org/prop/direct/P36"
```

### Signal 2

```sop
@indexed plan.step goal=$goal method=$method.lookup
```

### Variant 1

```sop
@step plan.step goal=$goal method=$method.lookup operation=lookup relation=capital label="Finland" limit=8
```

### Variant 2

```sop
@step plan.step goal=$goal method=$method.graph.capital operation=graph_lookup relation=capital label="Finland" predicate="http://www.wikidata.org/prop/direct/P36" subject_namespace="http://www.wikidata.org/entity/" limit=8
```
