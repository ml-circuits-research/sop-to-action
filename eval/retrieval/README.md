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
