"""Sample complete article text from a single pinned English Wikipedia shard."""
import hashlib
import re
from urllib.parse import quote

SEED = b"sop-to-action-enwiki-shard-00-v1"
MAX_UTF16_UNITS = 16_000
MIN_UTF16_UNITS = 200
TEXT_BUDGET = 12 * 1024 * 1024
URL_PREFIX = "https://en.wikipedia.org/wiki/"
PAGE_ID = re.compile(r"[1-9][0-9]*")
CONTROL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")


def article_size(row):
    key, title, url, text = (row[field] for field in ("id", "title", "url", "text"))
    if (not isinstance(key, str) or not PAGE_ID.fullmatch(key)
            or not isinstance(title, str) or not title.strip() or CONTROL.search(title)
            or url != URL_PREFIX + quote(title)):
        raise ValueError(f"Invalid English Wikipedia page identity: {key!r}")
    if not isinstance(text, str) or not text.strip() or CONTROL.search(text):
        return 0
    units = len(text.encode("utf-16-le")) // 2
    return len(text.encode("utf8")) if MIN_UTF16_UNITS <= units <= MAX_UTF16_UNITS else 0


def sample_ids(sizes, budget=TEXT_BUDGET):
    ordered = sorted(sizes, key=lambda key: (hashlib.sha256(SEED + b"\0" + key.encode("ascii")).digest(), key))
    total = 0
    for key in ordered:
        total += sizes[key]
        if total > budget:
            break
        yield key


def wikipedia_en(path):
    import pyarrow.parquet as pq

    source = pq.ParquetFile(path)
    fields = ["id", "title", "url", "text"]
    seen = set()
    sizes = {}
    for batch in source.iter_batches(batch_size=1024, columns=fields):
        for row in batch.to_pylist():
            size = article_size(row)
            key = row["id"]
            if key in seen:
                raise ValueError(f"Duplicate English Wikipedia page ID: {key}")
            seen.add(key)
            if size:
                sizes[key] = size

    ordered = list(sample_ids(sizes))
    if sum(sizes[key] for key in ordered) < TEXT_BUDGET - MAX_UTF16_UNITS * 3:
        raise ValueError("English Wikipedia shard has insufficient usable article text")

    selected = dict.fromkeys(ordered)
    for batch in source.iter_batches(batch_size=1024, columns=fields):
        for row in batch.to_pylist():
            if row["id"] in selected:
                selected[row["id"]] = row
    for key, row in selected.items():
        yield key, row["title"], "article_text", row["text"], row["url"]
