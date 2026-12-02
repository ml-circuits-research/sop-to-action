"""Select English noun exceptions independently of the installed ConceptNet graph."""
from collections import defaultdict
import hashlib
import json
from pathlib import Path
import re
import zipfile

ROOT = Path(__file__).resolve().parents[3]
RELEASE = json.loads((ROOT / "knowledge/sources/releases.json").read_text())["wordnet31"]
SEED = "wordnet-noun-exceptions-v1"


def select():
    archive = ROOT / ".cache/knowledge-inputs" / RELEASE["sha256"]
    with archive.open("rb") as raw:
        if hashlib.file_digest(raw, "sha256").hexdigest() != RELEASE["sha256"]:
            raise ValueError("Incorrect WordNet archive")
    with zipfile.ZipFile(archive) as corpus:
        lines = corpus.read("wordnet31/noun.exc").decode("utf-8").splitlines()
    mapping = defaultdict(set)
    for line in lines:
        form, *lemmas = line.split()
        if lemmas and all(re.fullmatch("[a-z]+", word) for word in [form, *lemmas]):
            mapping[form].update(lemmas)
    ranked = sorted(mapping, key=lambda form: hashlib.sha256((SEED + "\n" + form).encode()).digest())
    return {"seed": SEED, "release": RELEASE["sha256"], "eligible": len(mapping),
            "cases": [{"form": form, "lemmas": sorted(mapping[form])} for form in ranked[:100]]}


if __name__ == "__main__":
    print(json.dumps(select(), ensure_ascii=False, indent=2))
