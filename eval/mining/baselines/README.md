# Mining baselines — the pre-promotion reference every gate compares against

One JSON file per baseline. `baseline.json` is the file `tools/validate-candidates.mjs` trusts by
default (`--baseline <file>` picks another).

## What it is

The same four measurements gates 2–4 read, taken with **no mined appendix active**
(`SOP_MINED_DIR` and `SOP_PREFS_DIR` empty), so nothing a candidate does can influence the
reference it is judged against:

| Field | Produced by | Read by |
| --- | --- | --- |
| `probes.summary` / `probes.records` | `eval/mining/lib/probe-runner.mjs` `measureProbes` over the locked 200-prompt probe (`eval/mining/probe/probes.jsonl`) | gate 3 (answerability), gate 4 (weird / nat* / repeat) |
| `cases.summary` / `cases.cases` | `measureCases` over `eval/cases` | gate 2 (per case × strategy `passed/total`), gate 4 (per-case weird) |
| `intent.summary` / `intent.groups` | `measureIntent` over `eval/intent` | gate 2 (intent accuracy) |

## How it was produced

`meta` in the file records everything a reviewer needs — nothing about it lives in this README:

- `capturedAt` — when the numbers were measured.
- `command` — the exact command line, including flags.
- `reason` — why a capture happened (first run with no baseline file, or an explicit
  `--capture-baseline`).
- `seed`, `nlu`, `strategies` — the replay configuration.
- `git` — `git rev-parse --short HEAD` plus a `dirty` flag: which tree the numbers describe. A
  baseline captured on a dirty tree is only comparable to candidates measured on *that* tree.
- `probesTotal`, `probesFile` — the held-out probe set the numbers came from.

## Regenerating

    node tools/validate-candidates.mjs --run-id <run-id> --capture-baseline

Capture **before** anything is promoted: promotion changes the live tree, so a baseline captured
afterwards would already contain the promoted wires and every gate would pass trivially.

If `baseline.json` is absent, the first validation run captures it automatically and says so in
`meta.reason`. When the algorithm changes under `src/`, the stored baseline goes stale — re-capture
instead of trusting the diff.
