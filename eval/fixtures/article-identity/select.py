"""Freeze exact-label identity comparisons independently of dialogue compilation."""
import hashlib
import json
import re
import sqlite3
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
SEED = "definite-article-wikidata-v1"
NS = "http://www.wikidata.org/entity/"


def select(db):
    def terms(label):
        return {row[0] for row in db.execute(
            "SELECT t.tail FROM alias a JOIN term t ON t.id=a.term "
            "JOIN namespace n ON n.id=t.ns WHERE a.label=? AND n.uri=?", (label, NS))}

    def descriptions(label):
        return [row[0] for row in db.execute(
            "SELECT id FROM records WHERE label=? AND relation='description' ORDER BY id", (label,))]

    full_labels = defaultdict(set)
    for label, term in db.execute(
            "SELECT a.label,t.tail FROM alias a JOIN term t ON t.id=a.term "
            "JOIN namespace n ON n.id=t.ns WHERE n.uri=? AND a.label>='the ' AND a.label<'the!'", (NS,)):
        full_labels[label].add(term)
    counts = Counter()
    single_description = Counter()
    eligible = defaultdict(list)
    for label, full in full_labels.items():
        bare = terms(label[4:])
        if len(full) > 1 or len(bare) > 1:
            group = "ambiguous"
        elif not bare:
            group = "missing_bare"
        elif bare == full:
            group = "same"
        else:
            group = "different"
        counts[group] += 1
        records = descriptions(label[4:])
        if descriptions(label) or len(records) != 1:
            continue
        single_description[group] += 1
        if re.fullmatch(r"[a-z]+(?: [a-z]+){0,5}", label[4:]):
            eligible[group].append({"label": label, "group": group, "fullTerms": sorted(full),
                                    "bareTerms": sorted(bare), "record": records[0]})
    cases = []
    for group in sorted(eligible):
        ranked = sorted(eligible[group], key=lambda row: hashlib.sha256(
            (SEED + "\n" + row["label"]).encode()).digest())
        cases.extend(ranked[:12])
    return {"seed": SEED, "allArticleLabels": len(full_labels), "all": counts,
            "exactMissSingleBareDescription": single_description,
            "eligibleForWording": {group: len(rows) for group, rows in eligible.items()}, "cases": cases}


if __name__ == "__main__":
    with sqlite3.connect((ROOT / "knowledge/data/browser.sqlite").as_uri() + "?mode=ro", uri=True) as db:
        print(json.dumps(select(db), ensure_ascii=False, indent=2))
