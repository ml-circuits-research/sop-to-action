"""Prepare the official FastChat MT-Bench question file as prompt-only cases."""
import argparse
import collections
import hashlib
import json
from pathlib import Path
from urllib.request import urlopen

COMMIT = "b494d0c6b4e7935f1764f8439e75da3e66beccc7"
ARTIFACT = (
    f"https://raw.githubusercontent.com/lm-sys/FastChat/{COMMIT}/"
    "fastchat/llm_judge/data/mt_bench/question.jsonl"
)
SHA256 = "119565adbab82227089cefdb44c8d7e2cf04dc0a0ec233634c82e7d4e2a944f7"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, help="Local copy of the pinned question JSONL")
    parser.add_argument("--output", type=Path, default=Path(".cache/official-a2/mtbench.json"))
    args = parser.parse_args()

    if args.source:
        data = args.source.read_bytes()
    else:
        with urlopen(ARTIFACT, timeout=30) as response:
            data = response.read()
    if hashlib.sha256(data).hexdigest() != SHA256:
        raise ValueError("Question JSONL does not match the official pinned checksum")

    cases = []
    ids, prompts = set(), set()
    for line in data.splitlines():
        row = json.loads(line)
        identifier = str(row["question_id"])
        turns = row["turns"]
        key = tuple(" ".join(turn.split()).casefold() for turn in turns)
        if len(turns) != 2 or any(not item for item in key) or identifier in ids or key in prompts:
            raise ValueError("Expected two nonempty turns and unique task identities")
        ids.add(identifier)
        prompts.add(key)
        cases.append({"id": identifier, "category": row["category"], "turns": turns})
    categories = collections.Counter(case["category"] for case in cases)
    if len(cases) != 80 or len(categories) != 8 or set(categories.values()) != {10}:
        raise ValueError("Expected the balanced official MT-Bench inventory")

    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(cases, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
