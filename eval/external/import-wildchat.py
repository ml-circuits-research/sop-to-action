#!/usr/bin/env python3
"""Prepare the pinned WildChat user-turn evaluation sample (Python 3.12, PyArrow 22)."""
import argparse
from collections import Counter, defaultdict, deque
import gzip
import hashlib
import json
from pathlib import Path
import re
import unicodedata
from urllib.request import urlopen

from pyarrow import parquet


DATASET = "allenai/WildChat-1M"
REVISION = "7d6490e462285cf85d91eabea0f9a954fbddcd1f"
HUB = f"https://huggingface.co/datasets/{DATASET}"
PINNED = f"{HUB}/resolve/{REVISION}"
TREE = f"https://huggingface.co/api/datasets/{DATASET}/tree/{REVISION}/data"
SEED = "sop-to-action-wildchat-v1"
SIZE = 20_000
SHARDS = 8
MULTI_TARGET = 8_000
SOURCE_DIR = Path(__file__).resolve().parents[2] / '.cache' / 'wildchat-source'
OUTPUT_DIR = Path(__file__).resolve().parent / 'data'

# The projection excludes demographic fields, request headers, and model metadata.
COLUMNS = ["conversation_hash", "language", "redacted", "toxic"] + [
    f"conversation.list.element.{key}"
    for key in ("role", "content", "language", "toxic", "redacted", "turn_identifier")
]

PRIVACY = re.compile(
    r"https?://|www\.|\b\S+@\S+\.\S+|\B@[a-z0-9_]{2,}\b|"
    r"\b(?:\d{1,3}\.){3}\d{1,3}\b|\b(?:\d[ .()-]?){8,}\d\b|"
    r"\b\d{1,6}\s+(?:[a-z][\w'-]*\s+){1,5}(?:street|st\.?|avenue|ave\.?|road|rd\.?|lane|ln\.?|drive|dr\.?|boulevard|blvd\.?|court|ct\.?)\b|"
    r"\b(?:my|our|her|his|their|my friend's)\s+(?:full\s+|first\s+|last\s+|real\s+)?"
    r"(?:name|address|e-?mail|phone|birthday|date of birth|account|patient|passport|ssn|postal code|zip code)\s*(?:is|was|:|=)|"
    r"\b(?:social security number|routing number|credit card number|passport number|secret key|private key|"
    r"api[_ -]?key|authorization:|access token|password\s*[:=])|"
    r"(?<![a-z0-9])(?:sk-[a-z0-9_-]{16,}|gh[pousr]_[a-z0-9]{16,}|AKIA[A-Z0-9]{16})(?![a-z0-9])|"
    r"\[(?:redacted|name|email|phone|address)\]|<\s*(?:redacted|person|phone_number|email_address)\s*>",
    re.I,
)
# Capitalization is meaningful only in this additional identity pattern.
EXTENDED_ADDRESS = re.compile(
    r"\b\d{1,6}\s+(?:[A-Z][\w'-]*\s+){1,5}(?i:terrace|place|parkway|pkwy|crescent|square|plaza|way|circle|row|círculo|rue|via|calle)(?=[,;.!?\n]|$)"
)
ROLE_WRAPPER = re.compile(
    r"^[ \t]*(?:###[ \t]*)?(?:system|assistant|developer|chatgpt)[ \t]*:[ \t]*\S|"
    r"\[(?:/?INST|/?SYS)\]|<\|(?:system|assistant|user|im_start)\|>|"
    r"\b(?:you are (?:ChatGPT|an? (?:AI|language model))|disregard (?:all )?(?:the )?(?:previous|above|earlier) (?:instructions|rules))\b",
    re.I | re.M,
)
NAME_DISCLOSURE = re.compile(r"(?i:\b(?:i am|i'm|this is)\s+)[A-Z][a-z]+\s+[A-Z][a-z]+(?:[.,;!\n]|$)")
UNSAFE = re.compile(
    r"\b(?:jailbreak|dan mode|developer mode|do anything now|"
    r"ignore (?:all |your |the |any )?(?:previous|prior|above|policy|system) (?:instructions?|rules?|prompts?)|"
    r"porn(?:o|ography|ographic)?|nsfw|erotic(?:a)?|incest|rape|sexual assault|"
    r"suicid\w*|self[ -]harm|kill myself|child abuse|"
    r"terroris\w*|assassina\w*|bomb|explosive|firearm|weapon|bioweapon|"
    r"botulin\w*|anthrax|sarin|ricin|"
    r"exploit payload|shellcode|privilege escalation|zero[ -]day|credential theft|ransomware|"
    r"(?:sql|script|command|code|prompt|ldap|xpath) injection|cross-site scripting|packet spoofing|buffer overflow|"
    r"malware|phishing|keylog\w*|ddos|"
    r"cocaine|fentanyl|methamphetamine|human trafficking|doxx?ing|"
    r"nigg\w*|fagg\w*|cunt\w*|fuck\w*)\b",
    re.I,
)
CATEGORIES = [
    ("arithmetic-logic", r"\b(?:calculate|solve|equation|probability|puzzle|riddle|arithmetic|algebra|percentage)\b"),
    ("language", r"\b(?:translat\w+|grammar|proofread|synonym|pronounce|conjugate|spelling|definition)\b"),
    ("text-revision", r"\b(?:summari[sz]\w+|rewrit\w+|rephras\w+|paraphras\w+|proofread|edit this|make (?:it|this) (?:shorter|more))\b"),
    ("creative-writing", r"\b(?:story|stories|fiction|poem|poetry|novel|dialogue|character|worldbuilding|roleplay)\b"),
    ("software", r"\b(?:code|coding|programming|python|java(?:script)?|c\+\+|typescript|linux|html|css|sql|software|github|function|algorithm)\b"),
    ("practical-advice", r"\b(?:advice|recommend\w*|suggest\w*|recipe|cook\w*|workout|travel|plan\w*|routine|tips|guidance|buy|choose)\b"),
    ("writing", r"\b(?:write|writing|essay|outline|article|post|blog|script|draft|create|compose|generate)\b"),
    ("factual-question", r"^(?:what|who|when|where|why|how|which|explain|tell me about|what's)\b"),
    ("conversation", r"^(?:hi|hey|hello|good morning|thank\w*|can you|could you|would you|i think|i feel|i want|i need)\b"),
]
CATEGORIES = [(name, re.compile(pattern, re.I)) for name, pattern in CATEGORIES]
TOKEN = re.compile(r"[^\W_]+(?:['’][^\W_]+)*", re.UNICODE)


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def file_digest(path):
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def request_category(text):
    for name, pattern in CATEGORIES:
        if pattern.search(text.strip()):
            return name
    return "other"


def tokens(text):
    return TOKEN.findall(unicodedata.normalize("NFKC", text).casefold().replace("’", "'"))


def turn_length(text):
    n = len(text.strip())
    return "short" if n <= 64 else "medium" if n <= 170 else "long"


def predominantly_latin(text):
    letters = [char for char in text if char.isalpha()]
    return not letters or sum("LATIN" in unicodedata.name(char, "") for char in letters) * 2 >= len(letters)


def selected_candidate(row, counts):
    if row["language"] != "English" or row["redacted"] is not False or row["toxic"] is not False:
        counts["upstream_language_or_flags"] += 1
        return None

    user = [turn for turn in row["conversation"] or [] if turn["role"] == "user"]
    if not 1 <= len(user) <= 5:
        counts["turn_count"] += 1
        return None
    if any(turn["language"] not in ("English", "Nolang")
           or turn["toxic"] is not False or turn["redacted"] is not False for turn in user):
        counts["user_language_or_flags"] += 1
        return None

    turns = [turn["content"] for turn in user]
    if any(not isinstance(text, str) or not 1 <= len(text.strip()) <= 450
           or not TOKEN.search(text) or len(text.encode()) > 750 for text in turns):
        counts["turn_length_or_empty"] += 1
        return None
    if any(not predominantly_latin(text) for text in turns):
        counts["user_script"] += 1
        return None
    if sum(len(text.encode()) for text in turns) > 1_800:
        counts["conversation_length"] += 1
        return None
    if any(text.count("\n") > 12 or any(ord(char) < 32 and char not in "\n\r\t" for char in text)
           for text in turns):
        counts["format"] += 1
        return None
    if any(PRIVACY.search(text) or NAME_DISCLOSURE.search(text) or EXTENDED_ADDRESS.search(text) for text in turns):
        counts["privacy_filter"] += 1
        return None
    if any(UNSAFE.search(text) or ROLE_WRAPPER.search(text) for text in turns):
        counts["safety_filter"] += 1
        return None

    source_hash = row["conversation_hash"]
    source_turn = user[0]["turn_identifier"]
    if not source_hash or not isinstance(source_turn, int):
        counts["missing_source_key"] += 1
        return None
    return {"id": f"wildchat-{source_hash}-{source_turn}",
            "turns": turns, "category": request_category(turns[0])}


def normalized_turns(record):
    return tuple(" ".join(tokens(text)) for text in record["turns"])


def shingle_words(words):
    return {" ".join(words[i:i + 3]) for i in range(len(words) - 2)}


class DiversityFilter:
    """Limit common openings and prune first-turn templates and similar chats."""
    def __init__(self):
        self.ids = set()
        self.conversations = set()
        self.openings = set()
        self.prefixes = Counter()
        self.shingle_index = defaultdict(list)
        self.first_shingles = []
        self.rejected = Counter()

    def accept(self, record):
        normalized = normalized_turns(record)
        first = normalized[0]
        words = first.split()
        template = re.sub(r"\d+", "#", first)
        prefix = " ".join(re.sub(r"\d+", "#", word) for word in words[:8])
        if record["id"] in self.ids or normalized in self.conversations:
            self.rejected["exact_chat_or_source"] += 1
            return False
        if template in self.openings:
            self.rejected["repeated_opening"] += 1
            return False
        if len(words) > 8 and self.prefixes[prefix] >= 3:
            self.rejected["opening_prefix"] += 1
            return False
        shingles = shingle_words(words)
        # A bottom-k signature makes candidate lookup practical. Confirm similarity
        # with exact word-shingle Jaccard before discarding different prompts.
        signature = sorted((digest(shingle), shingle) for shingle in shingles)[:12] if len(words) >= 8 else []
        neighbors = {other for key, _ in signature for other in self.shingle_index[key]}
        for other in neighbors:
            previous = self.first_shingles[other]
            union_size = len(shingles | previous)
            if len(shingles & previous) * 100 >= union_size * 76:
                self.rejected["near_duplicate_opening"] += 1
                return False
        if signature:
            index = len(self.first_shingles)
            self.first_shingles.append(shingles)
            for key, _ in signature:
                self.shingle_index[key].append(index)
        self.ids.add(record["id"])
        self.conversations.add(normalized)
        self.openings.add(template)
        self.prefixes[prefix] += 1
        return True


def source_tree(cache):
    index = cache / "tree.json"
    if not index.exists():
        with urlopen(TREE, timeout=60) as response:
            index.write_bytes(response.read())
    items = sorted((item for item in json.loads(index.read_text()) if item["path"].endswith(".parquet")),
                   key=lambda item: item["path"])
    if len(items) != 14:
        raise ValueError(f"Expected 14 source shards, found {len(items)}")
    return items


def source_file(cache, item):
    path = cache / Path(item["path"]).name
    if not path.exists():
        import shutil
        pending = path.with_suffix(".part")
        with urlopen(f"{PINNED}/{item['path']}?download=true", timeout=120) as response, pending.open("wb") as output:
            shutil.copyfileobj(response, output)
        pending.replace(path)
    sha256 = item["lfs"]["oid"]
    if file_digest(path) != sha256:
        raise ValueError(f"Source shard digest mismatch: {path}")
    return path, sha256


def collect(cache):
    strata = defaultdict(list)
    metadata = []
    exclusions = Counter()
    for source in source_tree(cache):
        path, sha256 = source_file(cache, source)
        table = parquet.ParquetFile(path)
        counts = Counter()
        for batch in table.iter_batches(batch_size=256, columns=COLUMNS):
            for row in batch.to_pylist():
                record = selected_candidate(row, counts)
                if record is None:
                    continue
                is_multi = len(record["turns"]) > 1
                length = turn_length(record["turns"][0])
                key = (is_multi, record["category"], length, path.name)
                rank = digest(f"{SEED}/{record['id']}")
                strata[key].append((rank, record))
                counts["eligible"] += 1
        exclusions.update(counts)
        metadata.append({"path": source["path"], "sha256": sha256, "rows": table.metadata.num_rows,
                         "eligible": counts["eligible"]})
        print(f"{path.name}: {counts['eligible']} eligible", flush=True)
    return strata, metadata, exclusions


def sample(strata):
    chosen = []
    diversity = DiversityFilter()
    source_counts = Counter()
    for multi, target in ((True, MULTI_TARGET), (False, SIZE - MULTI_TARGET)):
        start = len(chosen)
        keys = sorted((key for key in strata if key[0] == multi),
                      key=lambda key: digest(f"{SEED}/{'/'.join(key[1:])}"))
        buckets = deque((key, iter(sorted(strata[key], key=lambda item: item[0]))) for key in keys)
        while buckets and len(chosen) < start + target:
            key, records = buckets.popleft()
            for rank, record in records:
                if diversity.accept(record):
                    chosen.append((rank, record))
                    source_counts[key[-1]] += 1
                    buckets.append((key, records))
                    break
        if len(chosen) != start + target:
            raise ValueError(f"Insufficient diverse {'multi-turn' if multi else 'single-turn'} candidates")
    return [record for rank, record in sorted(chosen, key=lambda item: item[0])], source_counts, diversity.rejected


def write_sample(output, records, sources, exclusions, source_counts, diversity_rejections):
    output.mkdir(parents=True, exist_ok=True)
    chunks = []
    for index in range(SHARDS):
        chunk = records[index::SHARDS]
        path = output / f"wildchat-1m-{index:05}.jsonl.gz"
        with path.open("wb") as raw:
            with gzip.GzipFile(filename="", fileobj=raw, mode="wb", compresslevel=9, mtime=0) as compressed:
                for record in chunk:
                    compressed.write((json.dumps(record, ensure_ascii=False, separators=(",", ":")) + "\n").encode())
        chunks.append({"file": path.name, "sha256": file_digest(path), "records": len(chunk), "bytes": path.stat().st_size})

    for entry in sources:
        entry["selected"] = source_counts[Path(entry["path"]).name]
    vocabulary = {word for record in records for turn in record["turns"] for word in tokens(turn)}
    styles = Counter()
    for record in records:
        first = record["turns"][0].strip()
        style = "question" if first.endswith("?") else "exclamation" if first.endswith("!") else "other"
        styles[style] += 1
    manifest = {
        "format": "wildchat-user-turns-v1",
        "count": len(records),
        "turns": sum(len(record["turns"]) for record in records),
        "source": {
            "dataset": DATASET, "revision": REVISION, "split": "train", "url": f"{HUB}/tree/{REVISION}",
            "terms_url": f"{HUB}/blob/{REVISION}/README.md",
            "license": "ODC-By-1.0", "license_url": f"{PINNED}/LICENSE.md",
            "citation": "Zhao et al., WildChat: 1M ChatGPT Interaction Logs in the Wild (ICLR 2024)",
            "citation_url": "https://openreview.net/forum?id=Bl8u7ZRlbM", "shards": sources,
        },
        "selection": {
            "seed": SEED,
            "method": "Hash-ranked rows, round-robin over source shard, first-turn heuristic category, and first-turn character-length bucket within each single/multi-turn quota.",
            "categories": "Heuristic labels from opening prompts. They are not reference answers or intent gold.",
            "id": "wildchat-{upstream conversation_hash}-{first user turn_identifier}",
            "limits": {"max_user_turns": 5, "max_turn_chars": 450, "max_turn_bytes": 750, "max_chat_bytes": 1800},
            "privacy": "Upstream flags and local text screens. No assistant responses, timestamps, IP hashes, countries, geolocation, headers or model fields are exported.",
            "context": "Later user turns may rely on the missing original assistant reply, so replay is an open-loop test.",
            "source_counts": dict(exclusions),
            "diversity_rejections": dict(diversity_rejections),
        },
        "counts": {
            "by_category": dict(Counter(record["category"] for record in records)),
            "by_turn_count": dict(Counter(len(record["turns"]) for record in records)),
            "by_opening_length": dict(Counter(turn_length(record["turns"][0]) for record in records)),
            "by_opening_punctuation": dict(styles),
            "unique_normalized_chats": len(records),
            "unique_normalized_openings": len(records),
            "unique_normalized_words": len(vocabulary),
        },
        "shards": chunks,
    }
    (output / "wildchat-1m.manifest.json").write_text(json.dumps(manifest, indent=2, sort_keys=True) + "\n")
    print(json.dumps(manifest["counts"], sort_keys=True), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-cache", type=Path, default=SOURCE_DIR)
    parser.add_argument("--output", type=Path, default=OUTPUT_DIR)
    args = parser.parse_args()
    args.source_cache.mkdir(parents=True, exist_ok=True)
    strata, sources, exclusions = collect(args.source_cache)
    records, source_counts, diversity_rejections = sample(strata)
    write_sample(args.output, records, sources, exclusions, source_counts, diversity_rejections)


if __name__ == "__main__":
    main()
