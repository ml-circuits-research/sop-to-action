---
id: "plan_refinement/lexical-path/verified-class-preserves-explicit-name-and-role"
stage: "plan_refinement"
family: "lexical-path"
origin: "eval/stages/graph-path-cases.mjs#plan_refinement/lexical-path/verified-class-preserves-explicit-name-and-role"
inputOrder: ["turn","clause","story","about","topic","relation","named","name","goal","fixture.choose","fixture.policy","fixture.step","probe","local","action","proof","edge.sense","edge.synset","edge.class"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@fixture.policy graph.path_policy subject_namespace="urn:test:lemma:" step=$fixture.step hop_limit=4 query_limit=4 evidence_limit=4
```

## Request

```sop
@turn turn.input text="Write a story about an archivist named Mara."
@clause syntax.clause form=imperative verb="Write" complement=$story
@story syntax.nominal dependent="a" head="story"
@about syntax.relation marker="about" from=$story to=$topic
@topic syntax.nominal dependent="an" head="archivist"
@relation syntax.relation from=$topic to=$named
@named syntax.clause form=nonfinite verb="named" complement=$name
@name syntax.nominal head="Mara"
@goal plan.artifact_goal source=$clause object=$story artifact=story topic_source=$topic topic="an archivist" name_source=$name
@fixture.choose ground.path_role policy=fixture.policy terminal="urn:wordnet:3.1:lexname:noun.person" domain=fixture_role
@fixture.step graph.path_step predicate="urn:test:step"
@probe ground.path_probe request=$goal policy=$fixture.policy label="archivist" input=$fixture.policy input=$fixture.step
@local state.problem domain=fixture_role initial=at_desk target=filed entity="one folder"
@action state.action domain=fixture_role event=file priority=1 requires=at_desk adds=filed
@proof ground.path_result probe=$probe status=path_found terminal="urn:wordnet:3.1:lexname:noun.person" evidence=$edge.sense evidence=$edge.synset evidence=$edge.class
@edge.sense kb.edge subject="urn:wordnet:3.1:lemma:en:archivist" predicate="urn:wordnet:3.1:relation:has_sense" object="urn:wordnet:3.1:sense:n:001:1:archivist" source=fixture source_id="edge.sense"
@edge.synset kb.edge subject="urn:wordnet:3.1:sense:n:001:1:archivist" predicate="urn:wordnet:3.1:relation:in_synset" object="urn:wordnet:3.1:n:001" source=fixture source_id="edge.synset"
@edge.class kb.edge subject="urn:wordnet:3.1:n:001" predicate="urn:wordnet:3.1:relation:lexical_domain" object="urn:wordnet:3.1:lexname:noun.person" source=fixture source_id="edge.class"
```

## Result

### Variant 1

```sop
@actor plan.actor_binding goal=$goal domain=fixture_role evidence_source=$proof actor="Mara" role="an archivist"
@step plan.state_step plan=$plan action=$action ordinal=1 before=at_desk after=at_desk after=filed
@plan plan.state_plan goal=$goal binding=$actor problem=$local status=ready step=$step
```
