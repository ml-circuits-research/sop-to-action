"""Cold/warm capability-ranking benchmark over a local, pinned ONNX model."""

import hashlib
import json
import math
import platform
import re
import sqlite3
import sys
from pathlib import Path
from statistics import median
from tempfile import NamedTemporaryFile
from time import perf_counter_ns

import numpy as np
import onnxruntime as ort
import tokenizers

MODEL_REPO = "sentence-transformers/all-MiniLM-L6-v2"
MODEL_REVISION = "855bcf54d21334332f75db10bdd48970ff0ef547"
MODELS = {
    "aarch64": ("model_qint8_arm64.onnx", "4278337fd0ff3c68bfb6291042cad8ab363e1d9fbc43dcb499fe91c871902474"),
    "x86_64": ("model_quint8_avx2.onnx", "b941bf19f1f1283680f449fa6a7336bb5600bdcd5f84d10ddc5cd72218a0fd21"),
}
TOKENIZER_DIGEST = "be50c3628f2bf5bb5e3a7f17b1f74611b2561a3a27eeab05e5aa30f411572037"
TOKEN_LIMIT = 256
DIMENSIONS = 384
QUERY_TERMS = 128
TERM = re.compile(r"[^\W_]+")
SCALES = {
    "bm25": "s/(1+s), where s is the nonnegative score -SQLite bm25; unmatched=0",
    "dense": "cosine of L2-normalized mean-pooled ONNX token embeddings, [-1,1]",
    "hybrid": "(bm25 + max(0,dense))/2, [0,1]",
}


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def checked_artifact(path, expected):
    if not path.is_file():
        raise ValueError(f"Missing pinned artifact {path}. See eval/retrieval/README.md.")
    if digest(path) != expected:
        raise ValueError(f"Pinned artifact digest mismatch: {path.name}")
    return {"name": path.name, "bytes": path.stat().st_size, "sha256": expected}


def elapsed(started):
    return (perf_counter_ns() - started) / 1e6


def encode(session, tokenizer, texts):
    batch = tokenizer.encode_batch(texts)
    fields = {
        "input_ids": np.asarray([entry.ids for entry in batch], dtype=np.int64),
        "attention_mask": np.asarray([entry.attention_mask for entry in batch], dtype=np.int64),
        "token_type_ids": np.asarray([entry.type_ids for entry in batch], dtype=np.int64),
    }
    [hidden] = session.run(["last_hidden_state"], {node.name: fields[node.name] for node in session.get_inputs()})
    if hidden.shape != (*fields["input_ids"].shape, DIMENSIONS):
        raise ValueError(f"Unexpected token embedding shape {hidden.shape}")
    mask = fields["attention_mask"][..., None].astype(np.float32)
    embeddings = (hidden * mask).sum(axis=1) / mask.sum(axis=1)
    norms = np.linalg.norm(embeddings, axis=1, keepdims=True)
    if np.any(norms <= 0) or not np.isfinite(norms).all():
        raise ValueError("The ONNX encoder returned invalid vectors")
    return (embeddings / norms).astype(np.float32)


def sqlite_index(target, catalog, descriptor_digest):
    with NamedTemporaryFile(dir=target.parent, suffix=".sqlite", delete=False) as stream:
        temporary = Path(stream.name)
    try:
        with sqlite3.connect(temporary) as db:
            db.executescript("""
              CREATE TABLE capability (id TEXT PRIMARY KEY, title TEXT NOT NULL, text TEXT NOT NULL);
              CREATE TABLE metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);
              CREATE VIRTUAL TABLE capability_fts USING fts5(id UNINDEXED, title, text, tokenize='porter unicode61');
            """)
            rows = [(row["id"], row["title"], row["text"]) for row in catalog]
            db.executemany("INSERT INTO capability VALUES (?, ?, ?)", rows)
            db.executemany("INSERT INTO capability_fts VALUES (?, ?, ?)", rows)
            db.execute("INSERT INTO metadata VALUES ('descriptor_sha256', ?)", (descriptor_digest,))
        db.close()
        temporary.replace(target)
    finally:
        temporary.unlink(missing_ok=True)


def lexical(db, prompt, ids):
    tokens = list(dict.fromkeys(TERM.findall(prompt.casefold())))[:QUERY_TERMS]
    scores = dict.fromkeys(ids, 0.0)
    if not tokens:
        return scores
    query = " OR ".join(f'"{token}"' for token in tokens)
    for key, rank in db.execute("SELECT id, bm25(capability_fts) FROM capability_fts WHERE capability_fts MATCH ?", (query,)):
        score = max(0.0, -rank)
        scores[key] = score / (1 + score)
    return scores


def rank(scores):
    return [{"id": key, "score": round(value, 8)}
            for key, value in sorted(scores.items(), key=lambda pair: (-pair[1], pair[0]))]


def distribution(samples):
    values = sorted(samples)
    return {"samples": len(values), "p50": round(median(values), 6),
            "p95": round(values[math.ceil(len(values) * .95) - 1], 6)}


def run(payload, cache, repeats):
    if not 1 <= repeats <= 30:
        raise ValueError("Repeats must be between 1 and 30")
    hardware = platform.machine().lower()
    hardware = {"arm64": "aarch64", "amd64": "x86_64"}.get(hardware, hardware)
    if hardware not in MODELS:
        raise ValueError(f"No pinned model variant for architecture {hardware}")
    model_name, model_digest = MODELS[hardware]
    model_path = cache / "model" / model_name
    tokenizer_path = cache / "model" / "tokenizer.json"
    files = [checked_artifact(model_path, model_digest), checked_artifact(tokenizer_path, TOKENIZER_DIGEST)]
    db_path = cache / "capabilities.sqlite"
    vector_path = cache / "capabilities.npy"
    catalog = payload["catalog"]
    queries = payload["queries"]
    ids = [row["id"] for row in catalog]

    started = perf_counter_ns()
    sqlite_index(db_path, catalog, payload["descriptorDigest"])
    build_ms = elapsed(started)
    started = perf_counter_ns()
    db = sqlite3.connect(db_path.as_uri() + "?mode=ro", uri=True)
    first_sqlite = rank(lexical(db, queries[0]["prompt"], ids))
    sqlite_cold = elapsed(started)
    if not first_sqlite:
        raise ValueError("Expected a capability inventory")

    started = perf_counter_ns()
    tokenizer = tokenizers.Tokenizer.from_file(str(tokenizer_path))
    tokenizer.enable_truncation(max_length=TOKEN_LIMIT)
    tokenizer.enable_padding(pad_id=0, pad_token="[PAD]")
    options = ort.SessionOptions()
    options.intra_op_num_threads = 1
    options.inter_op_num_threads = 1
    session = ort.InferenceSession(str(model_path), sess_options=options, providers=["CPUExecutionProvider"])
    model_ms = elapsed(started)

    started = perf_counter_ns()
    vectors = encode(session, tokenizer, [row["title"] + ". " + row["text"] for row in catalog])
    encode_catalog_ms = elapsed(started)
    with NamedTemporaryFile(dir=cache, suffix=".npy", delete=False) as stream:
        temporary = Path(stream.name)
        try:
            np.save(stream, vectors, allow_pickle=False)
            stream.flush()
            temporary.replace(vector_path)
        finally:
            temporary.unlink(missing_ok=True)
    vectors = np.load(vector_path, mmap_mode="r", allow_pickle=False)
    started = perf_counter_ns()
    first_vector = encode(session, tokenizer, [queries[0]["prompt"]])[0]
    first_encode_ms = elapsed(started)
    started = perf_counter_ns()
    rank(dict(zip(ids, (vectors @ first_vector).tolist())))
    first_dense_query_ms = elapsed(started)

    rows = {name: [] for name in SCALES}
    samples = {name: [] for name in ["bm25", "dense_encode", "dense_query", "dense_total", "hybrid_total"]}
    try:
        for repeat in range(repeats):
            for query in queries:
                started = perf_counter_ns()
                bm25 = lexical(db, query["prompt"], ids)
                bm25_rank = rank(bm25)
                samples["bm25"].append(elapsed(started))

                started = perf_counter_ns()
                vector = encode(session, tokenizer, [query["prompt"]])[0]
                samples["dense_encode"].append(elapsed(started))
                query_started = perf_counter_ns()
                dense = dict(zip(ids, np.clip(vectors @ vector, -1.0, 1.0).tolist()))
                dense_rank = rank(dense)
                samples["dense_query"].append(elapsed(query_started))
                samples["dense_total"].append(elapsed(started))

                started = perf_counter_ns()
                hybrid = rank({key: (bm25[key] + max(0.0, dense[key])) / 2 for key in ids})
                hybrid_ms = elapsed(started)
                samples["hybrid_total"].append(samples["bm25"][-1] + samples["dense_total"][-1] + hybrid_ms)
                if repeat == 0:
                    for key, ranks in [("bm25", bm25_rank), ("dense", dense_rank), ("hybrid", hybrid)]:
                        rows[key].append({"id": query["id"], "ranks": ranks})
    finally:
        db.close()

    dependency_bytes = sum(path.stat().st_size for path in (cache / "python").rglob("*") if path.is_file())
    return {
        "model": {"repo": MODEL_REPO, "revision": MODEL_REVISION, "files": files, "dimension": DIMENSIONS,
                  "tokenLimit": TOKEN_LIMIT, "provider": session.get_providers()[0]},
        "descriptorDigest": payload["descriptorDigest"], "corpusDigest": payload["corpusDigest"],
        "hardware": hardware,
        "versions": {"python": platform.python_version(), "sqlite": sqlite3.sqlite_version,
                     "onnxruntime": ort.__version__, "tokenizers": tokenizers.__version__, "numpy": np.__version__},
        "footprintBytes": {"sqlite": db_path.stat().st_size, "denseSidecar": vector_path.stat().st_size,
                           "modelAndTokenizer": sum(entry["bytes"] for entry in files),
                           "localPythonDependencyDirectory": dependency_bytes},
        "timingMs": {
            "cold": {"sqliteBuild": build_ms, "sqliteOpenAndFirstQuery": sqlite_cold, "denseModelAndTokenizerLoad": model_ms,
                     "catalogEncode": encode_catalog_ms, "firstPromptEncode": first_encode_ms,
                     "firstDenseQuery": first_dense_query_ms},
            "warm": {key: distribution(values) for key, values in samples.items()},
        },
        "methods": {key: {"scale": value, "rows": rows[key]} for key, value in SCALES.items()},
    }


if __name__ == "__main__":
    try:
        result = run(json.load(sys.stdin), Path(sys.argv[1]).resolve(), int(sys.argv[2]))
        json.dump(result, sys.stdout, indent=2, allow_nan=False)
        print()
    except (ValueError, sqlite3.Error) as error:
        raise SystemExit(str(error)) from error
