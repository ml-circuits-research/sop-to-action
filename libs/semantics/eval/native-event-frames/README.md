# Opt-in native event frame evaluation

This evaluator replays all 480 checked-in native inputs from MT-Bench,
IFEval, and ARC-Challenge. It verifies fixture inventories against their
pool receipts, reuses the independent native syntax and context audits,
and supplies each licensed A2 circuit to
`projectNativeEventFrames(a2.circuit)`. The evaluator uses available
captured user frames and typed syntax. Publisher answers, original
prompt fields, and a fresh A1 reading play no part in the replay.

Run from the repository root.

```sh
node --test libs/semantics/eval/native-event-frames/oracle.test.mjs
node libs/semantics/eval/native-event-frames/run.mjs > /tmp/native-event-frames.json
cmp /tmp/native-event-frames.json libs/semantics/eval/native-event-frames/receipt.json
node libs/semantics/eval/native-event-frames/run.mjs --packet
```

The verifier checks that A2 records survive unchanged, then checks each
hypothesis and role against the licensed root, native grammatical port,
and actual catalog declarations. A uniquely supported role must use a
single directly owned port. A shared nominal or ambiguous attachment can
remain tentative, and an absent slot remains open. Every published port
must belong to an event and corresponding requirement. The added-wire
allowlist admits event data and cited declarations. The verifier rejects
planning, execution, and call wires. This is a circuit check, with no
store or action provider supplied to the projection.

The focused controls include two independent requests, shared ownership,
competing and negated markers, explicit question/negative forms, and an
absent slot. The same controls exercise a previously uncatalogued
predicate with two competing frames enabled by catalog data alone, with a
head-class restriction that rejects a mismatched nominal. Deliberately
reassigned ports, discarded alternatives, changed polarity, and added call
wires fail the independent verifier.

## Coverage

| Pool | Turns | Turns with frames | Zero-frame turns | Frames | Supported roles | Alternatives | Open roles |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| MT-Bench | 160 | 17 | 143 | 17 | 17 | 0 | 0 |
| IFEval | 220 | 122 | 98 | 123 | 115 | 6 | 3 |
| ARC-Challenge | 100 | 0 | 100 | 0 | 0 | 0 | 0 |
| Total | 480 | 139 | 341 | 140 | 132 | 6 | 3 |

There were 698 licensed A2 goals and 140 catalog-eligible matrix goals.
Each eligible goal yielded one frame. Of 558 ineligible goals, 480 had
predicates outside the catalog and 78 had composite anchors. Zero-frame
turns include 61 with no licensed goal and 280 whose licensed goals were
all ineligible. There were 22 turns without native syntax.

The real replay produced 143 direct-complement ports, including one
tentative witness. It produced no prepositional-object ports, explicitly
negative frames, or goals with multiple catalog frames. The authored
controls exercise those shapes. These are structural coverage counts.
They leave frame sense, role plausibility, benchmark answering, and
readiness to act open. [Digest-bound receipt](receipt.json)

## Blind review

The packet flag runs the full structural replay and the focused tests
before writing a packet and separate key under the ignored `private/`
directory. Selection is deterministic and covers supported, alternative,
open, modal, and zero-frame cases where available. The packet uses masked
wire addresses, preserves visible native and A2 witnesses, and omits
benchmark names, source case identities, selection strata, and reference
answers. The key binds the packet and gate receipt digests. An independent Sol reviewer rated four of six adequate (E01–E03, E06), one partial (E04) and one misleading (E05). Packet SHA-256 `eb60565c0ee930e5c538bc32fc47dddc1c06406070cba0be973c3cb864f0f640`.

E04 retained the output as a theme but left the target format open even though A2 already held tentative JSON evidence. E05 proposed both the speaker and the requested slogan as possible themes. The conversation-role evidence makes the speaker a plausible recipient and the slogan a much stronger theme. Preserving the interrogative form was appropriate. These are two distinct limits of structurally admissible ports. The review covers a deliberately selected panel, with no population accuracy estimate.
