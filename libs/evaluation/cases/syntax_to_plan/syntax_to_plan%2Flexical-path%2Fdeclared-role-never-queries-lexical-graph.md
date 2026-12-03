---
id: "syntax_to_plan/lexical-path/declared-role-never-queries-lexical-graph"
stage: "syntax_to_plan"
family: "lexical-path"
origin: "eval/stages/graph-path-cases.mjs#syntax_to_plan/lexical-path/declared-role-never-queries-lexical-graph"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@alias kb.label term="urn:wordnet:3.1:lemma:en:rabbit" text="rabbit" source=fixture source_id="lemma"
@edge.sense kb.edge subject="urn:wordnet:3.1:lemma:en:rabbit" predicate="urn:wordnet:3.1:relation:has_sense" object="urn:wordnet:3.1:sense:n:001:1:rabbit" source=fixture source_id="edge.sense"
@edge.synset kb.edge subject="urn:wordnet:3.1:sense:n:001:1:rabbit" predicate="urn:wordnet:3.1:relation:in_synset" object="urn:wordnet:3.1:n:001" source=fixture source_id="edge.synset"
@edge.class kb.edge subject="urn:wordnet:3.1:n:001" predicate="urn:wordnet:3.1:relation:lexical_domain" object="urn:wordnet:3.1:lexname:noun.person" source=fixture source_id="edge.class"
```

## Request

```sop
@turn turn.input text="Write a story about a rabbit."
@clause syntax.clause form=imperative verb="Write" complement=$story
@story syntax.nominal dependent="a" head="story"
@about syntax.relation marker="about" from=$story to=$topic
@topic syntax.nominal dependent="a" head="rabbit"
```

## Result

### Variant 1

```sop
@goal plan.artifact_goal source=$clause object=$story artifact=story topic_source=$topic topic="a rabbit"
@actor plan.actor_binding goal=$goal domain=burrower actor="The rabbit"
```
