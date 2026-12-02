# Capability retrieval transfer

The independent panel freezes 49 English requests before ranking. Each of the seven capabilities has four explicit-operand requests and one request whose intended operation is clear but whose binding is unavailable or outside the supported parameters. Ten additional requests lack an affirmative catalog operation, and four license more than one operation without a single complete executable binding. The latter cases exercise unknown, negated, mentioned, ambiguous, and compound requests.

Rankers consume only `id` and `prompt`. Gold labels and executable eligibility stay in the assessor. The author of the panel did not review ranks before freezing the prompts and score policy. The corpus tests short retrieval and selection. Its eligible cases describe enough operands for a possible binding of the intended kind. Eligibility does not establish that the production reader, planner, store or tools can actually bind or answer the request.

The assessor accepts one scored ranking per case and method.

```json
{"methods":{"dense":{"scale":"cosine","rows":[{"id":"example-id","ranks":[{"id":"description","score":0.6}]}]}}}
```

```sh
node eval/fixtures/capability-retrieval/assess.mjs /path/to/rankings.json
node --test eval/fixtures/capability-retrieval/assess.test.mjs
```

Recall at one and three uses the 35 single-operation requests, irrespective of whether their operands can bind. The four multi-operation controls have a separate measure for retrieving all named alternatives in the top three. The 14 unknown, mentioned, negated, ambiguous or compound controls measure whether the gate abstains from selecting one operation. An additional count reports accepted single candidates on any of the 21 cases without executable eligibility, including the seven single-operation requests. Candidate acceptance in that group can coexist with correct retrieval and still require downstream rejection. The assessor reports ability to bind only if the adapter supplies a separate binding observation.

The frozen gates use a minimum top score of 0.35 for BM25 mapped by `s/(1+s)`, 0.40 for raw cosine, and 0.45 for the normalized hybrid score. All require a minimum top-two gap of 0.08 where a runner-up exists. The cutoffs were chosen before observing the rankings. These operating points are uncalibrated and have different score scales. The report keeps raw rank metrics separate from gate behavior.

| Ranker | Recall at 1 | Recall at 3 | Correct accepted | Wrong accepted | Abstained | Accepted on controls | Accepted without executable eligibility |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| BM25 | 24/35 | 31/35 | 21/35 | 5/35 | 11/49 | 12/14 | 16/21 |
| Dense cosine | 24/35 | 33/35 | 5/35 | 0/35 | 43/49 | 1/14 | 3/21 |
| Hybrid | 27/35 | 33/35 | 12/35 | 1/35 | 32/49 | 4/14 | 7/21 |

Hybrid improved recall at one on this panel. At the frozen gates, it still selected a single candidate for three of the four ambiguous or compound requests. None of the three rankers was evaluated as an executable binder.
