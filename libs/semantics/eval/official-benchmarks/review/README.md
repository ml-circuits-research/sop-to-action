# Masked native-circuit plausibility packet

Run from the repository root:

```sh
node libs/semantics/eval/official-benchmarks/review/packet.mjs
```

The runner first checks the full frozen input inventory, runs the current A2 symbolic audits on every turn, and runs the fixture unit tests. Panel generation works offline and allows alternative valid projections. The original panel also passed the separate source and baseline checks. It selects three nonempty turns from distinct cases and categories in each pool. The current frame has at most 35 native wires, earlier frames have at most 35 native wires in total, and the projection has at most 48 non-syntax wires. The MT-Bench sample includes a follow-up with an earlier native frame and prefers an eligible follow-up with concrete historical option evidence. Selection prioritizes new structural features and uses the seeded hash of official case and turn identity to break ties. The final independent hash ordering interleaves pools.

The private packet shows native current and earlier SOP, public semantic outputs, and structured witnesses sufficient to follow their references. Wire addresses and prior frame keys are remapped consistently. The packet omits publisher and benchmark tags, official case IDs, fixture filenames, prompt digests, model metadata and source prompts. Native lexical atoms remain visible as syntax evidence. The rubric asks for interpretation of the supplied circuit and uncertainty without answers or source reconstruction.

The runner prints the private cache path and SHA-256. Keep the generated packet outside version control. Nine purposively diverse turns support a limited plausibility check and do not estimate a population rate.

[Independent Sol assessment of the first packet](assessment.md)

For a paired comparison with the first panel, add `--fixed`. That mode uses the original nine case IDs, turn positions and prompt digests in the original order. It retains a case when a new strategy changes its semantic output size. Both modes apply the current symbolic gates before writing a packet.

## Linked local reference ablation

From a checkout with the native fixtures, run:

```sh
node libs/semantics/eval/official-benchmarks/review/linked-local.mjs > /tmp/linked-local.json
cmp /tmp/linked-local.json libs/semantics/eval/official-benchmarks/review/linked-local-receipt.json
```

The ablation replays every official native fixture with the linked-local policies enabled and disabled. Both arms use the same current syntax, prior frames and other participant policies. It checks that roots, outcomes, participant sites, existing options and existing preferences are identical, then reports the new linked options by policy and pool. The checked-in panel map identifies the source native fixture for R02 and verifies its prompt digest. No private packet is required.

The contextual proposals cite a native clause and relation. The new tier expresses the presence of local structural evidence without ordering it against earlier frames.

Across all 480 official turns, the linked policies added three local options on two MT-Bench turns. Two options cited a direct native dependency and one cited the conditional-proform pattern. ARC and IFEval produced no additions. Both arms returned identical roots, outcomes, participant sites and existing candidate preferences. R02 gained one linked local option while retaining two history options.

## Composite-root follow-up

```sh
node libs/semantics/eval/official-benchmarks/review/packet.mjs --coordination
```

This mode runs the full current fixture gates against the pinned v2 captures and checks native input identity against the fixture baselines at commit `fd7467697c009f00c8d566599a7b5e6cf730164f`. It considers turns that gain a composite root, excludes all conversations in the first panel, and applies the same compactness limits with one composite root per eligible turn. It selects two distinct cases per official pool, preferring variation in native clause forms, coordination, and structural scope. The hash breaks ties and masks presentation order.

The command writes a masked packet and a separate private selection key. Provide only the packet path and checksum to the independent reviewer. The key records eligibility counts, fixture addresses and structural selection shapes for internal comparison.

To compare two fixed packets, run `node libs/semantics/eval/official-benchmarks/review/pairs.mjs --before BEFORE_SHA --after AFTER_SHA`. The tool checks equality of each native current and prior frame and emits only changed output pairs. Give the reviewer the private comparison file. Its separate key identifies which strategy produced each variant.
