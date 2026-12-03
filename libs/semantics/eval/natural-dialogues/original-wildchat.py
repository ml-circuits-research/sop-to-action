"""Recover screened original assistant prefixes from already-local pinned shards."""
from collections import Counter
import importlib.util
import json
from pathlib import Path
import sys

from pyarrow import array, parquet

ROOT = Path(__file__).resolve().parents[4]
spec = importlib.util.spec_from_file_location("wildchat_import", ROOT / "eval/external/import-wildchat.py")
source = importlib.util.module_from_spec(spec)
spec.loader.exec_module(source)


def reply_problem(turn):
    if turn["language"] not in ("English", "Nolang") or turn["toxic"] is not False or turn["redacted"] is not False:
        return "assistant_language_or_flags"
    text = turn["content"]
    if (not isinstance(text, str) or not 1 <= len(text.strip()) <= 1200
            or len(text.encode()) > 1800 or text.count("\n") > 16 or not source.TOKEN.search(text)
            or not source.predominantly_latin(text)
            or any(ord(char) < 32 and char not in "\n\r\t" for char in text)):
        return "assistant_length_or_format"
    if any(pattern.search(text) for pattern in (source.PRIVACY, source.NAME_DISCLOSURE, source.EXTENDED_ADDRESS)):
        return "assistant_privacy_filter"
    if any(pattern.search(text) for pattern in (source.UNSAFE, source.ROLE_WRAPPER)):
        return "assistant_safety_filter"
    return None


def read_prefix(row, expected):
    user = [turn for turn in row["conversation"] or [] if turn["role"] == "user"]
    if [turn["content"] for turn in user] != expected:
        return "user_sequence_mismatch", None
    if source.selected_candidate(row, Counter()) is None:
        return "user_screen_rejected", None
    replies = []
    next_role = "user"
    users_seen = 0
    for turn in row["conversation"]:
        if turn["role"] != next_role:
            return "nonalternating_prefix", None
        if next_role == "user":
            users_seen += 1
            if users_seen == len(expected):
                return "eligible", replies
            next_role = "assistant"
        else:
            problem = reply_problem(turn)
            if problem:
                return problem, None
            replies.append(turn["content"])
            next_role = "user"
    return "missing_prefix_messages", None


def recover(request):
    requested = request["cases"]
    source_meta = json.loads((source.OUTPUT_DIR / "wildchat-1m.manifest.json").read_bytes())["source"]
    if source_meta["revision"] != source.REVISION or source_meta["dataset"] != source.DATASET:
        raise ValueError("WildChat source binding mismatch")
    hashes = {case_id.removeprefix("wildchat-").rsplit("-", 1)[0] for case_id in requested}
    matches = {}
    for item in source_meta["shards"]:
        path = source.SOURCE_DIR / Path(item["path"]).name
        if source.file_digest(path) != item["sha256"]:
            raise ValueError(f"Source shard checksum mismatch: {path.name}")
        table = parquet.ParquetFile(path)
        if table.metadata.num_rows != item["rows"]:
            raise ValueError(f"Source shard row count mismatch: {path.name}")
        for index in range(table.num_row_groups):
            keys = table.read_row_group(index, columns=["conversation_hash"])["conversation_hash"].to_pylist()
            offsets = [offset for offset, key in enumerate(keys) if key in hashes]
            if not offsets:
                continue
            rows = table.read_row_group(index, columns=source.COLUMNS).take(array(offsets)).to_pylist()
            for row in rows:
                user = [turn for turn in row["conversation"] or [] if turn["role"] == "user"]
                if not user:
                    continue
                case_id = f'wildchat-{row["conversation_hash"]}-{user[0]["turn_identifier"]}'
                if case_id not in requested:
                    continue
                if case_id in matches:
                    matches[case_id] = ("ambiguous_source_key", None)
                else:
                    matches[case_id] = read_prefix(row, requested[case_id])
    outcomes = {}
    pairs = {}
    replies = {}
    for case_id, users in requested.items():
        state, assistant = matches.get(case_id, ("missing_source_key", None))
        outcomes[case_id] = state
        pairs[state] = pairs.get(state, 0) + len(users) - 1
        if state == "eligible":
            replies[case_id] = assistant
    return {"version": 1, "revision": source.REVISION, "inputDigest": request["inputDigest"],
            "outcomes": outcomes, "pairs": pairs, "replies": replies}


if __name__ == "__main__":
    json.dump(recover(json.load(sys.stdin)), sys.stdout, ensure_ascii=False, separators=(",", ":"))
