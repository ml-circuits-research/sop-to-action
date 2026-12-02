# Luna review of Olivaw's default chat

Three GPT-6 Luna judges divided the 20 English `ensemble` conversations between them. Each judge read every user and assistant turn of its assigned dialogues once. They received the same rubric and saw only the transcripts, without the automatic scores, case-author expectations or other judges' verdicts. This is one subjective rating per conversation. Agreement between judges on the same conversation was not measured.

The input was the [saved chat run](../last-run.json) of 2026-12-02T09:44:52.280Z, spaCy, seed 101, published in commit `4c850cc`. Each [rating](scores.json) includes that timestamp, two integer scores and an English note citing observed turns. The automatic results cover six strategies. The subjective ratings cover the CLI ensemble alone.

Naturalness measures flow, context, phrasing and repetition. Correctness includes factual accuracy, whether the requested task was completed, format and uncertainty. Both scales range from 1 (largely unusable) to 10 (no material issue). The intermediate anchors were 3 for frequent major failures, 5 for mixed performance, 7 for mostly useful with substantive lapses and 9 for consistently helpful with minor slips.

Across 20 equally weighted conversations Luna gave **3.00/10 for naturalness** and **3.80/10 for correctness**. The local naturalness proxy averaged 7.89/10. Its Spearman rank correlation with Luna naturalness was 0.34. For example, the story case passed all six automatic checks but Luna gave 3/10 on both scales, citing multiple turns where the user asks for a story and Olivaw redirects. The four-turn smoke dialogue earned 6/10 and 7/10. Its main shortcoming was adding text to a one-word answer.

Use `node tools/calibrate-metrics.mjs` to recompute the comparison. Run the optional judge again for a release or after a material change to conversation behavior. Routine regression checks can rescore stored replies locally. The earlier 18-case, six-strategy DeepSeek review and its evidence are [archived separately](scores-v3/provenance.md).
