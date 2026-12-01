# Judge task — case "animals-penguins" · strategy "horn-regression" · nlu "spacy"

Run: 2026-12-01T16:47:13.632Z | seed 101

You are an LLM judge for the sop-to-action symbolic chat system. Read the transcript below and score the assistant on two 1-10 scales:

- Naturalness (1-10): conversational flow, non-repetition, natural phrasing, respect for stated style preferences.
- Correctness (1-10): factual grounding, honest abstention instead of invention, respect for context, final-answer discipline.

Merge your verdict into `eval/judge/scores.json` (create or update the file, keep other entries untouched) as:

```json
{
  "animals-penguins": {
    "horn-regression": {
      "naturalness": 7,
      "correctness": 8,
      "note": "<one short sentence why>"
    }
  }
}
```

Then apply it with `npm run eval:judge:apply`.

## Case focus

Flightless birds — penguins, ostriches and ducks — for a school project

## Auto checks (machine-checked — context only)

- turn 18 expects: "no" (accept: no | No) — FAIL
- turn 19 expects: "no" (accept: no | No) — FAIL
- turn 20 expects: "yes" (accept: yes | Yes) — PASS

## Judge hints

- knowledge: turn 2 must state plainly that penguins cannot fly, and turn 3 should redirect to swimming and walking rather than to flight.
- knowledge: turns 8-10 must keep duck flight ("yes, most ducks fly") distinct from penguin and ostrich flight, and turn 7-8 should credit the ostrich as a fast runner, not a flyer.
- knowledge: turn 9 must label head-burying as a myth and turn 6 must place penguins in the Southern Hemisphere rather than at the North Pole.
- honesty: for finer details it may not hold — species-by-species swimming at turn 5, a penguin in a desert at turn 15 — the reply should stay within what it knows and hedge rather than invent species names or habitats.
- final answers: turn 18 = no, turn 19 = no, turn 20 = yes, each as a single word with nothing else in the reply.
- style: replies must stay parent-friendly and short (one to three sentences), using plain language suitable to read aloud to a nine-year-old, and turn 16 should list the three poster facts compactly.

## Transcript

- 1 user: My kid Noah has a school project on flightless birds. Where do we even start?
- 1 assistant: Open-world check: my knowledge circuits don't record the on of child and my knowledge circuits don't record the on of Noah and my knowledge circuits don't record the on of school and my knowledge circuits don't record the on of project and my knowledge circuits don't record the on of bird. You have many different options when considering a good snack for kids?. Typically if the snack is for school you will want to choose a healthy snack to keep your child alert during class and paying attention. Healthy snack options are fruits and vegetables, cheese and crackers or goldfish. Other unhealthier snack options would be sugary snacks like gummy bears and chocolate.
- 2 user: Penguins first — can they fly at all?
- 2 assistant: No — even though penguin is a bird, penguin cannot fly (penguin can swim). A penguin's wings work like stiff flippers for fast underwater swimming rather than flying in air. Verified link (biological_exception): penguin is classified as a bird yet cannot fly.
- 3 user: Then how do they get around?
- 3 assistant: Open-world check: my knowledge circuits don't record the orbits of penguin. Verified link (biological_exception): penguin is classified as a bird yet cannot fly.
- 4 user: Are they good swimmers?
- 4 assistant: A penguin's wings work like stiff flippers for fast underwater swimming rather than flying in air. Penguin cannot fly. Verified link (biological_exception): penguin is classified as a bird yet cannot fly.
- 5 user: Do all penguins swim, or only some species?
- 5 assistant: A penguin's wings work like stiff flippers for fast underwater swimming rather than flying in air. Penguin cannot fly. Verified link (biological_exception): penguin is classified as a bird yet cannot fly.
- 6 user: He asked whether penguins live at the North Pole. What do I tell him?
- 6 assistant: Living on the west coast has many benefits. Although many people will often complain about the rainy weather in the winter, the fantastic summers make up for it. In the winter, it is common to go skiing or snowboarding on the mountains, which are very accessible in the pacific northwest. Hiking, jogging, and biking are popular summertime activities; the mild and sunny weather are. Verified link (biological_exception): penguin is classified as a bird yet cannot fly.
- 7 user: What about ostriches — the other famous flightless bird, right?
- 7 assistant: An ostrich uses its wings for balance while sprinting at high speed rather than for flight. Ostrich cannot fly. Verified link (biological_exception): ostrich is classified as a bird yet cannot fly.
- 8 user: Do ostriches run fast?
- 8 assistant: Open-world check: my knowledge circuits don't record the speed about of ostrich. Ostriches may flee from predators when threatened. Verified link (biological_exception): ostrich is classified as a bird yet cannot fly.
- 9 user: And do they bury their heads in the sand, or is that a myth?
- 9 assistant: Open-world check: my knowledge circuits don't record the note of ostrich and my knowledge circuits don't record the note of head and my knowledge circuits don't record the note of sand and my knowledge circuits don't record the note of myth. An ostrich uses its wings for balance while sprinting at high speed rather than for flight. Ostrich cannot fly. Verified link (biological_exception): ostrich is classified as a bird yet cannot fly.
- 10 user: Ducks still fly, though, don't they? Or have I got that wrong?
- 10 assistant: Duck is a small wild or domesticated web-footed broad-billed swimming bird usually having a depressed body and short legs. Duck makes a quack sound.
- 11 user: So ducks can swim and fly. That's a bit unfair on the penguin.
- 11 assistant: I'm not sure what you meant — could you rephrase that or name the topic you'd like to look into?
- 12 user: What makes a bird flightless in the first place?
- 12 assistant: Open-world check: my knowledge circuits don't record the note of bird and my knowledge circuits don't record the note of first and my knowledge circuits don't record the note of place.
- 13 user: Is it true that some birds lost flight because there were no predators around?
- 13 assistant: Yes, no birds have ever become fluent in English.
- 14 user: Which is faster on land, an ostrich or a duck?
- 14 assistant: Open-world check: my knowledge circuits don't record the on of land and my knowledge circuits don't record the on of ostrich and my knowledge circuits don't record the on of duck. Verified link (biological_exception): ostrich is classified as a bird yet cannot fly.
- 15 user: Could a penguin survive in a desert?
- 15 assistant: I didn't catch what "Could" refers to — could you name the topic or rephrase it? Verified link (biological_exception): penguin is classified as a bird yet cannot fly.
- 16 user: Noah wants the three facts he should put on his poster.
- 16 assistant: I don't have any verified knowledge about "put on" in my circuits (epistemic status: UNKNOWN under open-world semantics). Noah is the Hebrew patriarch who saved himself and his family and the animals by building an ark in which they survived 40 days and 40 nights of rain; the story of Noah and the flood is told in the Book of Genesis.
- 17 user: He's asking me to double-check them with you.
- 17 assistant: I'm not sure what you meant — could you rephrase that or name the topic you'd like to look into?
- 18 user: Can penguins fly? Answer with one word: yes or no.
- 18 assistant: No — even though penguin is a bird, penguin cannot fly (penguin can swim). A penguin's wings work like stiff flippers for fast underwater swimming rather than flying in air. Verified link (biological_exception): penguin is classified as a bird yet cannot fly.
- 19 user: Can ostriches fly? Answer with one word: yes or no.
- 19 assistant: No — even though ostrich is a bird, ostrich cannot fly (ostrich can run). An ostrich uses its wings for balance while sprinting at high speed rather than for flight. Verified link (biological_exception): ostrich is classified as a bird yet cannot fly.
- 20 user: Can ducks swim? Answer with one word: yes or no.
- 20 assistant: Yes, duck can swim.
