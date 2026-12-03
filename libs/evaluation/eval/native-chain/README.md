# Native A2–A7 chain

Run `node libs/evaluation/eval/native-chain/run.mjs` from the repository root. The runner reads the frozen natural and official native syntax circuits, uses the installed browser SQLite pack, and executes the public native entries from A2 through A7. It passes only typed syntax and prior typed frames into A2. It counts goals, refined plans, invocations, execution results, reply sentences, and nonempty replies. It verifies that A7 retains the entire A6 circuit. An error makes the command fail.

`baseline-caf51b9.json` records the result before the native definition and description directive expansion. The baseline used release SHA-256 `f8c7ac7769bf40f8706f67f7a438346dda9a7bce4a2a81a74c350557f09ffa85` at commit `caf51b9`. All 1,838 turns completed. Of 1,358 natural turns, 14 executed a method and yielded 34 values. Of 480 official turns, one executed and yielded four values. All turns produced a nonempty CNL reply. A nonempty reply can explain a pending goal; it is not an accuracy or task-success score.

The stage-level receipts check circuit ownership and source provenance in more detail. This runner is a chain continuity and coverage measurement. It does not inspect the original natural-language prompt or judge the plausibility of its answer.
