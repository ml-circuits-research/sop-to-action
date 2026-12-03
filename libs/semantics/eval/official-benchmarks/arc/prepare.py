"""Choose 100 ARC-Challenge test prompts without loading official answers."""
import argparse
import collections
import hashlib
import io
import json
from pathlib import Path
import re
import unicodedata
from urllib.request import urlopen

import pyarrow.parquet as parquet

REVISION = "210d026faf9955653af8916fad021475a3f00453"
ARTIFACT = (
    f"https://huggingface.co/datasets/allenai/ai2_arc/resolve/{REVISION}/"
    "ARC-Challenge/test-00000-of-00001.parquet"
)
SHA256 = "62f03257e737aed263f55c6abf87c7bb0028a44a6bdd2a26eb1279eb42c1d1e9"
SEED = "official-a2-arc-challenge-test-v1"
PER_TOPIC = 20

# These are local sampling strata, not ARC topic labels. Only the question
# stem contributes, and the declared order breaks ties between strata.
TOPICS = {
    "earth_space": re.compile(
        r"\b(?:earth|planet|moon|sun|orbit|solar|gravity|star|galaxy|rock|soil|"
        r"weather|climate|erosion|volcano|earthquake|atmosphere|fossil|ocean|tide)\w*\b", re.I
    ),
    "life": re.compile(
        r"\b(?:animal|plant|species|organism|bacteria|fungus|cell|body|human|organ|"
        r"heart|brain|muscle|tissue|ecosystem|habitat|predator|prey|population|"
        r"inherit|reproduc|photosynth|germinat)\w*\b", re.I
    ),
    "matter_chemistry": re.compile(
        r"\b(?:atom|molecule|chemical|chemistry|substance|solution|solid|liquid|"
        r"gas|element|compound|mixture|dissolv|evapora|condens|freez|melt|"
        r"boil|react|density|temperature|mass|volume)\w*\b", re.I
    ),
    "physical_science": re.compile(
        r"\b(?:electri|magnet|force|motion|move|velocity|speed|distance|accelerat|"
        r"friction|light|sound|wave|energy|heat|circuit|mechanic|machine|"
        r"power|reflect|refract|pressure)\w*\b", re.I
    ),
}
FALLBACK = "other_science"


def normalize(text):
    return " ".join(unicodedata.normalize("NFKC", text).split()).casefold()


def topic(question):
    hits = {name: len(set(pattern.findall(question.lower()))) for name, pattern in TOPICS.items()}
    return max(hits, key=hits.get) if any(hits.values()) else FALLBACK


def rank(identifier):
    return hashlib.sha256(f"{SEED}\0{identifier}".encode()).hexdigest(), identifier


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, help="Local copy of the pinned ARC-Challenge test Parquet")
    parser.add_argument("--output", type=Path, default=Path(".cache/official-a2/arc.json"))
    args = parser.parse_args()

    if args.source:
        data = args.source.read_bytes()
    else:
        with urlopen(ARTIFACT, timeout=30) as response:
            data = response.read()
    if hashlib.sha256(data).hexdigest() != SHA256:
        raise ValueError("ARC-Challenge test split does not match the official pinned checksum")
    table = parquet.read_table(io.BytesIO(data), columns=["id", "question", "choices"])
    if table.num_rows != 1172:
        raise ValueError("Expected the 1,172 official ARC-Challenge test rows")

    questions, identifiers = set(), set()
    strata = collections.defaultdict(list)
    for row in sorted(table.to_pylist(), key=lambda row: rank(row["id"])):
        identifier, question, choices = row["id"], row["question"], row["choices"]
        labels, texts = choices["label"], choices["text"]
        key = normalize(question)
        if identifier in identifiers:
            raise ValueError("Duplicate official ARC identifier")
        identifiers.add(identifier)
        if not key or not 3 <= len(labels) <= 5 or len(labels) != len(texts) or len(set(labels)) != len(labels):
            raise ValueError("Expected a question and three to five labeled options")
        if any(not normalize(text) for text in texts):
            raise ValueError("Missing multiple-choice option")
        if key in questions:
            continue
        questions.add(key)
        category = topic(question)
        options = "\n".join(f"{label}. {text}" for label, text in zip(labels, texts, strict=True))
        strata[category].append({"id": identifier, "category": category, "turns": [f"{question}\n\n{options}"]})

    cases = []
    for name in (*TOPICS, FALLBACK):
        if len(strata[name]) < PER_TOPIC:
            raise ValueError(f"Too few unique questions for {name}")
        cases.extend(strata[name][:PER_TOPIC])
    cases.sort(key=lambda case: rank(case["id"]))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(cases, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
