#!/usr/bin/env python3
"""Build the manually reviewed WildBench v2 sample from one pinned Parquet shard."""

import argparse
from collections import Counter
import gzip
import hashlib
import json
from pathlib import Path
import re
import unicodedata
from urllib.request import urlopen

from pyarrow import parquet


DATASET = "allenai/WildBench"
REVISION = "26c49eb39d7d5ce2099b0bbafed5a88dcce954ec"
HUB = f"https://huggingface.co/datasets/{DATASET}"
PARQUET_PATH = "v2/test-00000-of-00001.parquet"
SOURCE_URL = f"{HUB}/resolve/{REVISION}/{PARQUET_PATH}"
SOURCE_SHA256 = "e1fbdc5d46deca34e77f92991c23b0476860e26adf2bf28379a3bb3bf00d3ed6"
DEFAULT_SOURCE = Path(__file__).resolve().parents[2] / ".cache" / "wildbench-source" / "v2-test.parquet"
DEFAULT_OUTPUT = Path(__file__).resolve().parent / "data"
SIZE = 100
COLUMNS = ["id", "session_id", "primary_tag", "conversation_input", "checklist"]
TOKEN = re.compile(r"[^\W_]+")

# Curated against the pinned user messages and checklists without evaluating model replies.
# Session IDs make the selection reproducible across Parquet row-order changes.
SELECTED = (
    # Advice seeking
    "162d5eac92dc41f7", "3067ddbbf2864c40", "05ddba61efea4f8b",
    # Brainstorming
    "c339a4b6ab6245b9", "f6e8655037674f0e", "7507504923344331", "50e63aa981aa46df",
    "ffd0eeb1db6a4799", "267d3913abf24977", "0dbaae3b23d54ec3",
    # Coding & Debugging
    "4d7728c9f04e478c", "6f7be1e8647b4fbd", "4da47016f7844e61",
    # Creative Writing
    "9ca0e5735a3e4388", "904c029bae4b4515", "51766785b6b6453f", "5bbf66b50b484f55",
    "5f632c21b2d241dd", "c5dcf7d5987e4a7e", "63fa93f771814701", "d612376e16724e1d",
    "17bb1865299a4948", "a762a1deae504e1b", "d53d41c598244029", "1bad6dd8c76e42e0",
    "c78004d3d36c4146",
    # Data Analysis
    "54504a2bf89b4f3d",
    # Editing
    "ace101899d4f4165", "5205c888f8ad4cb2", "1787a057878647b3", "f0efdc7cb6f94dd3",
    "d3d1199154404fe3",
    # Information seeking
    "7d90492c15d644fa", "e9083975303a4f03", "1cd66eb541bf4b42", "02455a477b184f8e",
    "eae5106bf0ce4f99", "e76e7142d0fe4321", "189bafbb9a2945ad", "098245eef9fd4e2c",
    "0d32af9b6c064a23", "a6f40f1435c24d8b", "2908acd8d08a457e", "1f51602c22be4ef8",
    "2e1a075dec7e4948", "45628d7f38814bb2", "827978c539814017", "f2e2d8aa31b342e9",
    "1baf27b106134fd6", "c7185d033b964a1e", "9b1c7efd62fb4bc0", "85c3433520ca4959",
    "f38b820da54f4df1", "976a7c2d254a4680", "a5194597de9647c2", "b27003ec173d4bd0",
    "0b4814d715c34112", "769830dd60fd4211",
    # Math
    "a889b35051c7484d", "30bcdbc4912849af", "d350008a48234007", "912192d24d414bba",
    "8586ccbaa5e84de8", "6d3c0bc7fac44082", "5f82a31b09904c0d", "bee2311db0e04964",
    "2e421eb8e8ff4b5a", "984eefa3549f4e41", "d0668eb3f96047d4", "2141af9fcb1642b9",
    "dc4ae450bc4844ec", "535225ef43a64eef", "054df393b04a4540",
    # Planning
    "d908e9ccebdc48f7", "262dbaf51ae648e0", "e6cf9e954fa743e6", "efc970d00dcd4fe9",
    "84d627e0ddd145cb", "19617fe2364e4790", "a0ec8927e4e547d1", "512cc91caecc4a72",
    "00c7916a072b4947", "b383cb06d8b04b9b", "445bdff17d4846a8", "260c57924dbc4623",
    # Reasoning
    "24eb6abe9cc84973", "5d0054d3ce204114", "6b7302d7cc344dbc", "1d4e402184b54ade",
    "15d0eb6bd6814e19", "8dcbfea7ee5b438e", "aa0d99cc21bd4777", "0693c7eb853b46e4",
    "c4f468178f44436b", "65236d4cace943d1", "a57bebbe37494244",
    # Role playing
    "8eef0fe572c54c4d", "402f65b6ca08484f", "d825a5002fdb4767", "2e70360740c24d90",
)


def digest(path):
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def load_source(path):
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        with urlopen(SOURCE_URL, timeout=120) as source:
            raw = source.read()
        if hashlib.sha256(raw).hexdigest() != SOURCE_SHA256:
            raise ValueError("Downloaded WildBench parquet does not match the pinned SHA-256")
        path.write_bytes(raw)
    if digest(path) != SOURCE_SHA256:
        raise ValueError(f"Local source {path} does not match the pinned SHA-256")
    return parquet.read_table(path, columns=COLUMNS).to_pylist()


def normalized(text):
    return " ".join(TOKEN.findall(unicodedata.normalize("NFKC", text).casefold()))


def select_records(rows):
    by_session = {}
    for row in rows:
        session_id = row["session_id"]
        if session_id in by_session:
            raise ValueError(f"Duplicate upstream session {session_id}")
        by_session[session_id] = row

    if len(SELECTED) != SIZE or len(set(SELECTED)) != SIZE:
        raise ValueError(f"Expected exactly {SIZE} unique curated session IDs")
    initials = set()
    recorded_ids = set()
    for session_id in sorted(SELECTED):
        row = by_session[session_id]
        user = [m for m in row["conversation_input"] if m["role"] == "user"]
        turns = [m["content"] for m in user]
        rubric = row["checklist"]
        if any(m["language"] != "English" or m["toxic"] is True or m["redacted"] is True for m in user):
            raise ValueError(f"Unexpected language or flags in {session_id}")
        if not 1 <= len(turns) <= 4 or max(map(len, turns)) > 650 or sum(map(len, turns)) > 650:
            raise ValueError(f"Unexpected conversation length in {session_id}")
        if not all(normalized(turn) for turn in turns):
            raise ValueError(f"Blank user turn in {session_id}")
        if not rubric or any(not criterion.strip() for criterion in rubric):
            raise ValueError(f"Missing checklist in {session_id}")
        first = normalized(turns[0])
        if first in initials:
            raise ValueError(f"Duplicate normalized opening prompt in {session_id}")
        initials.add(first)
        record_id = f"wildbench-v2-{row['id']}"
        if record_id in recorded_ids:
            raise ValueError(f"Duplicate record ID {record_id}")
        recorded_ids.add(record_id)
        yield {
            "id": record_id,
            "source_session_id": session_id,
            "category": row["primary_tag"],
            "turns": turns,
            "rubric": rubric,
        }


def write_sample(output, records):
    output.mkdir(parents=True, exist_ok=True)
    shard = output / "wildbench-100.jsonl.gz"
    with shard.open("wb") as raw, gzip.GzipFile(filename="", mode="wb", fileobj=raw, mtime=0) as compressed:
        for record in records:
            line = json.dumps(record, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
            compressed.write((line + "\n").encode("utf-8"))
    sizes = Counter(len(record["turns"]) for record in records)
    manifest = {
        "name": "wildbench-100",
        "format": "wildbench-user-turns-v1",
        "description": "Manually curated short English exchanges from the independent WildBench v2 benchmark.",
        "count": len(records),
        "user_turns": sum(size * count for size, count in sizes.items()),
        "user_turn_counts": dict(sizes),
        "categories": dict(Counter(record["category"] for record in records)),
        "source": {
            "dataset": DATASET,
            "config": "v2",
            "split": "test",
            "url": f"{HUB}/tree/{REVISION}",
            "terms_url": f"{HUB}/blob/{REVISION}/README.md",
            "revision": REVISION,
            "file": PARQUET_PATH,
            "sha256": SOURCE_SHA256,
            "paper": "https://arxiv.org/abs/2406.04770",
            "attribution": "Bill Yuchen Lin et al., Allen Institute for AI, WildBench (ICLR 2025)",
            "license": "CC-BY-4.0",
            "license_url": "https://creativecommons.org/licenses/by/4.0/",
        },
        "selection": "Reviewed source sessions for short, diverse, relevant prompts and checklists. "
                     "The sample preserves user message and checklist text and omits source assistant messages, "
                     "reference answers and other metadata. It is an adaptation of the source data.",
        "rubric_scope": "Source checklists target the last user request after the original conversation. "
                        "In live replay, earlier assistant responses may differ. A checklist item that depends "
                        "on a detail from an original assistant response may be inapplicable to a replay.",
        "shards": [{"file": shard.name, "sha256": digest(shard), "records": len(records)}],
    }
    (output / "wildbench-100.manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2, sort_keys=True) + "\n", encoding="utf-8"
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=DEFAULT_SOURCE)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()
    records = list(select_records(load_source(args.source)))
    write_sample(args.output, records)


if __name__ == "__main__":
    main()
