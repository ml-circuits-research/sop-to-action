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
