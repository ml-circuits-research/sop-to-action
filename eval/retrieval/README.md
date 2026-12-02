# Offline capability retrieval experiment

This optional experiment ranks seven installed capability descriptions for candidate retrieval. A ranking conveys neither permission to execute a method nor evidence that the request binds all its arguments. The experiment does not modify the reader, the production stage program, or the SQLite knowledge pack.

The shared catalog is [capabilities.sop](capabilities.sop). Its English titles and descriptions were written from the installed wire contracts before inspecting the transfer panel. SHA-256 of the catalog is `885773290b4ea294308760537fb39308a410493983af356a67209eac89eb7af0`. The runner passes only the prompt and ID to the rankers. The separate evaluator owns the fixed gold and score policy.

## Prepare local dependencies and model files

From the repository root, use Node.js and Python 3.12. These commands download the optional dependencies and artifacts under the ignored repository-local cache. Inference itself requires no network access. Use the appropriate model file for your CPU. The x86-64 variant requires AVX2. [Pinned upstream model](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/tree/855bcf54d21334332f75db10bdd48970ff0ef547)

```sh
cache=.cache/capability-retrieval
mkdir -p "$cache/python" "$cache/model"
python3 -m pip install --cache-dir "$cache/pip" --target "$cache/python" \
  onnxruntime==1.20.1 tokenizers==0.21.0 numpy==2.2.2

case "$(uname -m)" in
  aarch64|arm64) model=model_qint8_arm64.onnx ;;
  x86_64|amd64) model=model_quint8_avx2.onnx ;;
  *) echo "No pinned model for this architecture" >&2; exit 1 ;;
esac
upstream=https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/resolve/855bcf54d21334332f75db10bdd48970ff0ef547
curl -fsSL "$upstream/onnx/$model?download=true" -o "$cache/model/$model"
curl -fsSL "$upstream/tokenizer.json" -o "$cache/model/tokenizer.json"

node eval/retrieval/run.mjs > "$cache/ranks.json"
node eval/fixtures/capability-retrieval/assess.mjs "$cache/ranks.json"
```

The runner checks file integrity before loading the model.

| Artifact | SHA-256 |
| --- | --- |
| ARM64 int8 ONNX | `4278337fd0ff3c68bfb6291042cad8ab363e1d9fbc43dcb499fe91c871902474` |
| x86-64 int8 ONNX | `b941bf19f1f1283680f449fa6a7336bb5600bdcd5f84d10ddc5cd72218a0fd21` |
| Tokenizer | `be50c3628f2bf5bb5e3a7f17b1f74611b2561a3a27eeab05e5aa30f411572037` |

## Ranking and measurement

The lexical baseline builds a separate SQLite file with a capability table and an FTS5 table using Porter stemming and Unicode tokenization. Queries OR together up to 128 distinct words. The reported lexical score is `s / (1 + s)`, where `s` is the nonnegative SQLite BM25 magnitude. A capability with no match scores zero.

The dense baseline uses the official quantized all-MiniLM-L6-v2 graph with ONNX Runtime on CPU. It truncates to 256 tokens, mean-pools unmasked token embeddings, and normalizes the resulting 384-dimensional vectors. It ranks by cosine similarity over the memory-mapped catalog vectors. The hybrid equally weights the lexical score and the nonnegative part of the dense score. All rankers use the same catalog and break score ties by capability ID.

JSON output includes per-query ranks, score scales, checksums, package versions and artifact sizes. Cold timing measures SQLite database creation and open/first query, model and tokenizer load, catalog encoding, and first prompt encoding and ranking. It does not flush the operating-system cache. Warm timing uses five passes over the panel by default. Use `--repeats` to change the number of passes. Hybrid time includes both component stages and combination. Dense rank time excludes encoder time. Model footprint and dependency footprint are reported separately from the SQLite projection and dense vector sidecar.

A measured single-thread ARM64 run against 49 prompts produced the following timings. Values are milliseconds. The vectors used 10,880 bytes and the SQLite projection used 40,960 bytes. The model and tokenizer used 23,492,300 bytes. The optional local Python dependency directory used about 211 MB.

| Warm operation | p50 | p95 |
| --- | ---: | ---: |
| SQLite BM25 | 0.077 | 0.154 |
| Dense prompt encode | 1.291 | 3.207 |
| Dense rank | 0.016 | 0.021 |
| Dense end to end | 1.308 | 3.226 |
| Hybrid end to end | 1.401 | 3.377 |

Cold model and tokenizer load took 65.06 ms and batch encoding the seven catalog rows took 30.19 ms. The first prompt encode took 1.60 ms. These measurements cover the small local inventory. Ranker accuracy and abstention thresholds are evaluated separately.

## Project observed candidates as SOP

The experiment-only closed [schema](schema.sop) validates the catalog with the shared runtime schema validator. To project an observed request ranking into candidate evidence wires, run the following command.

```sh
node eval/retrieval/project.mjs .cache/capability-retrieval/ranks.json description-loom
```

One wire from the measured ARM64 run is shown below. The capability reference resolves against `capabilities.sop`. The wire records the original rank and score, method, package or model identity, and catalog digest. Projection emits observed ranks without applying the acceptance gate or carrying prompt text, executable operands, or authority to invoke a tool.

```sop
@candidate.description-loom.bm25.1 retrieval.candidate capability=$description request="description-loom" rank=1 method=bm25 model="sqlite-fts5-porter-unicode61@3.45.1" catalog="885773290b4ea294308760537fb39308a410493983af356a67209eac89eb7af0" score=0.7672217
```

## Public conversation shadow

The existing deterministic request checks recognized none of 45 final turns from the English WildBench development pool. Selection sorted conversations by SHA-256 of the seed `capability-development-label-audit-v1` and conversation ID after excluding the ten `stage-review-v1` sessions. WildBench category metadata names broad topics, and its free-form checklists do not label this capability inventory. All 45 turns remain unscored. The audit cannot distinguish out-of-catalog turns from in-catalog turns outside the checks. [WildBench source and revision](https://huggingface.co/datasets/allenai/WildBench/tree/26c49eb39d7d5ce2099b0bbafed5a88dcce954ec)

The operational shadow used all 333 user turns across 200 conversations from the reserved WildChat seed `conversation-transfer-02`. It verified zero conversation overlap with `general-transfer-01` and did not change the frozen ranking thresholds. The existing baseline report and syntax snapshot were SHA-bound to the ordered sample. Replaying the baseline checkout reproduced the recorded replies, reader metadata, and six stage counts. Two turns produced grounding output. One had a verified native lookup receipt, which returned missing with no evidence. No turn delivered a sourced answer.

| Ranker | Shortlisted | Shortlisted with no grounding output | Shortlisted with no tool output | Shortlisted with a verified tool firing |
| --- | ---: | ---: | ---: | ---: |
| SQLite BM25 | 155 | 154 | 155 | 0 |
| Dense | 2 | 2 | 2 | 0 |
| Hybrid | 21 | 21 | 21 | 0 |

Here a shortlist is a top candidate that passed the frozen score and margin gate. Empty planning or execution traces are observations about the baseline runtime. They do not establish whether the suggestion was semantically correct. The shadow ran no suggested action and awarded no semantic credit.

After preparing the local model as above, run the audit with the existing baseline report and syntax snapshot in `build/eval/`. The shadow uses the installed portable SQLite database, an unmodified `0c40dd1` worktree under the repo-local cache, and a sibling symlink through which the baseline reads the existing NLU schema.

```sh
node eval/retrieval/shadow.mjs --audit-only
mkdir -p .cache
shadow=$(mktemp -d .cache/retrieval-shadow.XXXXXX)
ln -s "$(realpath ../soplang-nlu)" "$shadow/soplang-nlu"
git worktree add --detach "$shadow/sop-to-action" 0c40dd1
node eval/retrieval/shadow.mjs --baseline-runtime "$shadow/sop-to-action"
git worktree remove "$shadow/sop-to-action"
unlink "$shadow/soplang-nlu"
rmdir "$shadow"
```

The shadow emits aggregate counts and input hashes. It does not emit transcript text, turn-level rankings, or row IDs.
