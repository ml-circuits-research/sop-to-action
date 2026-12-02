# Luna reviews of Olivaw chat engines

## First topological engine

One GPT-6 Luna judge reviewed the two conversation-only tickets from the 200-conversation WildChat replay of runtime `f251555`. Selection used one seeded control and one proxy disagreement. The judge saw neither source IDs nor metrics. Scores for naturalness/correctness were 2/1 and 3/1. Both users requested work the assistant did not complete. These judgments describe the two tickets. The earlier reviews below describe the ensemble reference. [Scores, sampling reasons and input digest](wire-first-iteration.json) · [External run](../external/wire/wildchat-1m.last-run.md)

## Live dialogue with Juh

One GPT-6 Luna judge read the 19 English user and assistant messages from the SQLite ensemble CLI replay, with spaCy and seed 101. Each message matched the corresponding published evaluation turn. Luna rated naturalness 6/10 and correctness 7/10. It flagged the repeated opening, stiff self-description and incomplete response to the user’s claim about a refusal. This rating applies to one conversation. All six strategies also have deterministic checks for the actual spoken artifact, its subject and factual provenance. [Judge scores](live-dialogue.json) · [Conversation](../cases/introduction-story-and-math/response.md)

## Preference update, three conversations

One GPT-6 Luna judge read the three new English ensemble transcripts for the 2026-12-02T10:28:35.845Z run, spaCy, seed 101. The judge saw user and assistant messages only and used the same two anchored scales as the earlier review. All three input transcripts were matched in full against the published run. Mean naturalness was **7.67/10** and mean correctness was **8.67/10**. The judge identified awkward phrasing in the longer replies and an unsolicited climbing fact after the spider answer. The target set contains only preference exercises. The other 20 cases and five individual strategies did not receive a new subjective rating. [Turn-specific notes](scores.json) · [Scored run](https://github.com/ml-circuits-research/sop-to-action/blob/bd8f000/eval/last-run.md)

## Earlier baseline, 20 conversations

Three GPT-6 Luna judges divided the 20 English `ensemble` conversations between them. Each judge read every user and assistant turn of its assigned dialogues once. They received the same rubric and saw only the transcripts, without the automatic scores, case-author expectations or other judges' verdicts. This is one subjective rating per conversation. Agreement between judges on the same conversation was not measured.

The input was the [saved chat run](https://github.com/ml-circuits-research/sop-to-action/blob/4c850cc/eval/last-run.json) of 2026-12-02T09:44:52.280Z, spaCy, seed 101, published in commit `4c850cc`. Each [rating](luna-baseline-20.json) includes that timestamp, two integer scores and an English note citing observed turns. The automatic results cover six strategies. The subjective ratings cover the CLI ensemble alone.

Naturalness measures flow, context, phrasing and repetition. Correctness includes factual accuracy, whether the requested task was completed, format and uncertainty. Both scales range from 1 (largely unusable) to 10 (no material issue). The intermediate anchors were 3 for frequent major failures, 5 for mixed performance, 7 for mostly useful with substantive lapses and 9 for consistently helpful with minor slips.

Across 20 equally weighted conversations Luna gave **3.00/10 for naturalness** and **3.80/10 for correctness**. The local naturalness proxy averaged 7.89/10. Its Spearman rank correlation with Luna naturalness was 0.34. For example, the story case passed all six automatic checks but Luna gave 3/10 on both scales, citing multiple turns where the user asks for a story and Olivaw redirects. The four-turn smoke dialogue earned 6/10 and 7/10. Its main shortcoming was adding text to a one-word answer.

Run `node tools/calibrate-metrics.mjs --last-run <file>` on the historical scored report from commit `97114c8` to recompute this comparison. Run the optional judge again for a release or after a material change to conversation behavior. Routine regression checks can rescore stored replies locally. The earlier 18-case, six-strategy DeepSeek review and its evidence are [archived separately](scores-v3/provenance.md).
