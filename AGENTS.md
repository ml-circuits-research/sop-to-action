# Working in sop-to-action

Apply [sop-policy-review](.agents/skills/sop-policy-review/SKILL.md) before implementing or approving a change that can affect a circuit, its interpretation, an executable tool, or an English reply. Apply it again to the staged change before every such commit or push. This includes changes to schemas, knowledge, rules and preferences, as well as JavaScript in every sublibrary, runtime adapter and the demo. Review any helper or generated file that supplies production behavior, wherever it lives.

Run `npm ci` to install review tooling and `npm run review:sop -- --staged` to check the staged runtime changes. Inspect the actual staged diff using the skill, including SOP changes. A green static check alone does not meet the review requirement. Resolve failures before publishing. Keep the review evidence with the change, in its tests, evaluation receipt, or commit description.

This checkout uses the tracked pre-commit hook. On a fresh clone, enable it with `git config --local core.hooksPath .githooks`, or call `node tools/review/check-js-policy.mjs --staged` from an existing hook. GitHub Actions also runs the range check on pushes and pull requests.
