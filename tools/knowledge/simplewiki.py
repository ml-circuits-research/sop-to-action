"""Project a conservative opening extract from pinned Simple English Wikipedia text."""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import re

CLOSERS = "\"'”’»)]}"
TERMINAL = re.compile(rf"[.!?]+[{re.escape(CLOSERS)}]*$")
BOUNDARY = re.compile(r"[.!?]+(?=\s)")
ABBREVIATION = re.compile(r"(?:\b[A-Za-z]\.){2,}$|(?:^|\s)[A-Za-z]\.$")
COMMON_ABBREVIATIONS = frozenset("""
    adj adm al apr approx assn aug ave brig capt cf cmdr col corp dec dept dr ed eds
    eg e.g esp est etc feb fig figs fri gen hon ibid ie i.e inc jan jr jul jun ltd lt
    maj mar messrs mon mr mrs ms mt no nos nov oct op pp pres prof pvt rd ref refs
    rep rev sat sec sen sep sept sgt sr st sun thu thurs tue tues univ vol vols vs wed
""".split())
GROUPS = {"(": ")", "[": "]", "{": "}", "“": "”", "‘": "’", "«": "»"}


def first_line(text):
    return next((part.strip() for part in text.splitlines() if part.strip()), "")


def balanced(text):
    stack = []
    for i, char in enumerate(text):
        if char == "'":
            previous, following = text[i - 1:i], text[i + 1:i + 2]
            if previous.isalnum() and following.isalnum():
                continue
            if stack and stack[-1] == "'":
                stack.pop()
            elif (not previous or previous.isspace() or previous in "([{") and following and not following.isspace():
                stack.append("'")
            continue
        if stack and char == stack[-1]:
            stack.pop()
        elif char == '"' or char in GROUPS:
            stack.append(GROUPS.get(char, char))
        elif char != "’" and char in GROUPS.values():
            return False
    return not stack


def lead_projection(line):
    """Return a classification and an unmodified prefix of the legacy line."""
    if not line:
        return "empty", line
    if TERMINAL.search(line):
        return "unchanged_terminal_punctuation", line
    for match in reversed(list(BOUNDARY.finditer(line))):
        punctuation = match.group()
        if punctuation.startswith("..") or not line[match.end():].lstrip()[:1].isupper():
            continue
        prefix = line[:match.end()]
        if punctuation == ".":
            word = re.search(r"[\w.]+$", prefix[:-1])
            if ABBREVIATION.search(prefix) or (word and word[0].casefold() in COMMON_ABBREVIATIONS):
                continue
        if balanced(prefix) and any(char.isalpha() for char in prefix):
            return "trimmed_trailing_material", prefix
    return "unchanged_no_safe_boundary", line


def article_rows(path):
    import pyarrow.parquet as pq

    for batch in pq.ParquetFile(path).iter_batches(batch_size=1024):
        yield from batch.to_pylist()


def wikipedia(path):
    for row in article_rows(path):
        _, lead = lead_projection(first_line(row["text"]))
        if lead:
            yield row["id"], row["title"], "description", lead, row["url"]


def audit(path):
    counts = Counter()
    for row in article_rows(path):
        source = row["text"]
        before = first_line(source)
        reason, after = lead_projection(before)
        if not before.startswith(after):
            raise ValueError(f"Opening extract is not a verbatim prefix for page {row['id']}")
        counts["rows"] += 1
        counts[reason] += 1
        counts["before_bytes"] += len(before.encode("utf8"))
        counts["after_bytes"] += len(after.encode("utf8"))
        counts["before_without_terminal_punctuation"] += not bool(TERMINAL.search(before))
        counts["after_without_terminal_punctuation"] += not bool(TERMINAL.search(after))
        opening = re.split(r"\r?\n[^\S\r\n]*\r?\n", source.strip(), maxsplit=1)[0]
        counts["multiline_opening_blocks"] += len(opening.splitlines()) > 1
    return dict(counts)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    path = parser.parse_args().input
    catalog = Path(__file__).resolve().parents[2] / "knowledge/sources/releases.json"
    wanted = json.loads(catalog.read_text())["simplewiki"]["sha256"]
    with path.open("rb") as raw:
        if hashlib.file_digest(raw, "sha256").hexdigest() != wanted:
            parser.error("Expected the pinned Simple English Wikipedia parquet")
    print(json.dumps(audit(path), sort_keys=True, indent=2))
