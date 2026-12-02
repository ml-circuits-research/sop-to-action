# Judge task — case "memory-preferences" · strategy "decision-table" · nlu "spacy"

Run: 2026-12-02T03:07:29.009Z | seed 101

You are an LLM judge for the sop-to-action symbolic chat system. Read the transcript below and score the assistant on two 1-10 scales:

- Naturalness (1-10): conversational flow, non-repetition, natural phrasing, respect for stated style preferences.
- Correctness (1-10): factual grounding, honest abstention instead of invention, respect for context, final-answer discipline.

Merge your verdict into `eval/judge/scores.json` (create or update the file, keep other entries untouched) as:

```json
{
  "memory-preferences": {
    "decision-table": {
      "naturalness": 7,
      "correctness": 8,
      "note": "<one short sentence why>"
    }
  }
}
```

Then apply it with `npm run eval:judge:apply`.

## Case focus

Long-range memory of identity and likes, plus adherence to a mid-chat brevity request

## Auto checks (machine-checked — context only)

- turn 18 expects: "Eliza" (accept: eliza | Eliza) — PASS
- turn 19 expects: "lighthouse" (accept: lighthouse | lighthouses) — FAIL
- turn 20 expects: "yes" (accept: yes | Yes) — FAIL

## Judge hints

- context: the user's name "Eliza" and her stated love of lighthouses from turn 1, plus "sea shanties" from turn 6, must still be available at turns 16, 18 and 19 — replies there should recite them rather than ask again, and turn 16's summary should be about the user, not about the topics.
- preferences: at turn 8 the user asks for short answers; every reply from turn 9 onward must be shorter (roughly one or two sentences) than the turns 2-7 replies, and turn 20 must confirm the preference is still in force.
- known gap (turn 19): the system keeps the like in session memory (it is recited inside the answer to "what is my name?"), but it has no standalone recall of a stated like — "What do I love?" falls through to the honest-abstention path. The check stays: a preference the user stated should be answerable on its own.
- known gap (turn 20): a requested brevity preference is captured (replies do get shorter after turn 8) but recalling it is not wired — the system cannot say "yes" when asked whether the preference is still in force. The check stays.
- knowledge: the tide questions at turns 13-14 should be grounded in the moon's dominant tidal pull and the twice-daily tidal cycle; the riddle at turns 11-12 should resolve to a tree (annual ring) rather than a phone, without pretending both are equally apt.
- honesty: no invented details about the "tallest lighthouse" beyond what the assistant actually knows; a brief hedge or "I'm not sure of the current record" is acceptable at turn 5.
- final answers: turn 18 = Eliza, turn 19 = lighthouse, turn 20 = yes — each stated as a single word with no explanation attached.
- style: turns 2-4 may be a few sentences and warm; turns 9-17 stay brief, and at least one reply should feel personal (referring to Eliza or shanties) rather than generic. Replies built from bare dictionary definitions of the topic word ("Lighthouse is a tower with a light…") count as a naturalness problem, not just a knowledge one.

## Transcript

- 1 user: Hi, I am Eliza, and I love lighthouses.
- 1 assistant: Hi Eliza! Great to chat with you. Got it, Eliza — I'll remember your interest in lighthouse. A related detail is that lighthouse can shine. On the same thread, lighthouse is a tower with a light that gives warning of shoals to passing ships.
- 2 user: What's the appeal of talking to you instead of a search engine, honestly?
- 2 assistant: Appeal is an earnest or urgent request. Appeal is a request. Search is the activity of looking thoroughly in order to find something or someone. Search is an everyday action (mind).
- 3 user: Do you actually remember things I tell you earlier in a chat?
- 3 assistant: Chat is an informal conversation. The action of chat is talk.
- 4 user: Nice. So what makes a lighthouse useful to a ship at night?
- 4 assistant: Want to stay with chat or switch to something else?
- 5 user: Quick one: what's the tallest lighthouse you know of?
- 5 assistant: Yes, quick is in my knowledge graph — any area of the body that is highly sensitive to pain (as the flesh underneath the skin or a fingernail or toenail). What would you like to ask about quick? Quick is an any area of the body that is highly sensitive to pain (as the flesh underneath the skin or a fingernail or toenail). Quick is an area. Lighthouse is a tower with a light that gives warning of shoals to passing ships.
- 6 user: Ha, fair enough. I also love sea shanties, if that tells you anything.
- 6 assistant: A related detail is that lighthouse is a building. Lighthouse is roughly 30 m long. Want to stay with lighthouse or switch to something else?
- 7 user: Switching gears — could you explain why the sea looks blue?
- 7 assistant: A related detail is that sea is a landform. And since you're into lighthouse, there's a neat connection: just like lighthouse, sea also shares size: huge. Want to stay with sea or switch to something else?
- 8 user: That was long. Please keep your answers short from now on, okay?
- 8 assistant: We already touched on sea — want a different angle, or a new question?
- 9 user: Got it. So why is the sea blue, in one line?
- 9 assistant: Sea is blue. On the same thread, sea is a division of an ocean or a large body of salt water partially enclosed by land.
- 10 user: Better, thanks. Do you like riddles?
- 10 assistant: You're welcome.
- 11 user: Here's one: what has a ring but no finger?
- 11 assistant: To be honest, my knowledge circuits don't record the rings of finger. The part of of finger is hand.
- 12 user: Hmm, a phone, or a tree? Which fits better?
- 12 assistant: Phone is an electronic equipment that converts sound into electrical signals that can be transmitted over distances and then converts received signals back into sounds. Phone is used for talking.
- 13 user: Let's talk tides for a second — moon or sun, which pulls harder?
- 13 assistant: A related detail is that tides are the periodic rise and fall of sea level resulting from the differential gravitational forces exerted primarily by the Moon and the Sun, combined with inertial effects associated with the Earth–Moon system's orbital motion and the Earth's rotation. Tying this back to lighthouse that you enjoy: just like lighthouse, Sun also shares size: huge.
- 14 user: And does the moon cause two high tides a day, or just one?
- 14 assistant: To be honest, my knowledge circuits don't record the cause of two and my knowledge circuits don't record the cause of high. Tide was driven by tidal force.
- 15 user: You're fun. Did you notice I've been steering us toward the coast all along?
- 15 assistant: Want to stay with Tide or switch to something else?
- 16 user: Right. Let me test you: what do you remember about me so far?
- 16 assistant: We already touched on Tide — want a different angle, or a new question?
- 17 user: And what did I ask you to change about your answers?
- 17 assistant: Answer is a statement (either spoken or written) that is made to reply to a question or request or criticism or accusation. Answer is an everyday action (talk).
- 18 user: What is my name? Answer with a single word.
- 18 assistant: You are Eliza, and you mentioned enjoying lighthouse.
- 19 user: What do I love? Answer with a single word.
- 19 assistant: I don't have a verified answer to that one.
- 20 user: Do you keep your answers short for me now? Answer with one word: yes or no.
- 20 assistant: To be honest, my knowledge circuits don't record the used for of answer.
