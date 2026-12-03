# Olivaw CLI

Run the commands from the repository root. Use Node.js 22.13 or later and a sibling `soplang-nlu` checkout. The default storage is the installed [portable SQLite pack](../docs/knowledge.md#install-and-verify-the-portable-pack), with the source-oriented index as a fallback. Use `--db FILE` to select a specific installation.

```sh
npm run chat
npm run chat -- --once "What is Saturn?"
npm run chat -- --nlu hmm --once "What is Saturn?"
```

The default reader is BrainVSS. Select it explicitly with `--nlu brainvss`, or select the HMM reader with `--nlu hmm`. Use `--storage sqlite` for the installed database. The in-memory backend accepts supplied records through the programmatic API. A CLI session started with `--storage memory` starts with an empty store.

In an interactive session, submit an English question and enter `/debug` to inspect each stage, the rules that actually fired and the wires they produced. For referring expressions, the semantic section also shows the source spans and any carried topic or delivered artifact used as evidence. The final `session_export` section shows which text is available to the next turn. Use `/debug full` to include the full input circuit for each stage. A factual result links to the matching `kb.record` wires in the circuit. Each wire identifies the release and source record. Labels are matched after case, Unicode, and whitespace normalization. Phrasing can affect what the reader admits and what label the plan contains. For example, `What is a quasar?` can request the literal label `a quasar` and return a missing match.

Use both `--session ID` and `--history-db FILE` to resume a named conversation across CLI runs. The history file stores typed carry frames and turn numbers for each name. Use a separate path from the knowledge database. Without these flags, each CLI invocation starts a fresh conversation.

```sh
npm run chat -- --session geography --history-db ./conversation-history.sqlite --once "What is France?"
npm run chat -- --session geography --history-db ./conversation-history.sqlite --once "And Portugal?"
```
