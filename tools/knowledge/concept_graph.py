"""Stream English-to-English assertions from the official ConceptNet 5.7.0 TSV.

ConceptNet was compiled by the Commonsense Computing Initiative. The complete
data is CC BY-SA 4.0. The linked source row retains the contributing dataset,
individual sources, and applicable row license. See
https://github.com/commonsense/conceptnet5/blob/master/DATA-CREDITS.md.
"""

import gzip
import hashlib
import json
from urllib.parse import quote, urlencode

DUMP_URL = "https://s3.amazonaws.com/conceptnet/downloads/2019/edges/conceptnet-assertions-5.7.0.csv.gz"
IRI_BASE = "https://api.conceptnet.io"
ENGLISH_NODE = "/c/en/"
LICENSES = {"cc:by/4.0", "cc:by-sa/4.0"}


def iri(path):
    return IRI_BASE + quote(path, safe="/:!$&'()*+,;=@-._~")


def edges(path):
    """Yield (key, subject IRI, predicate IRI, object IRI, source ID)."""
    with gzip.open(path, "rt", encoding="utf-8", newline="") as source:
        for number, line in enumerate(source, 1):
            fields = line.split("\t", 4)
            if len(fields) != 5:
                raise ValueError(f"Bad ConceptNet field count on line {number}")
            assertion, relation, subject, object_, extra = fields
            if not (subject.startswith(ENGLISH_NODE) and object_.startswith(ENGLISH_NODE)):
                continue
            relation, subject, object_ = (field.rstrip("/") for field in (relation, subject, object_))
            if (not relation.startswith("/r/") or not subject.startswith(ENGLISH_NODE)
                    or not object_.startswith(ENGLISH_NODE)
                    or assertion != f"/a/[{relation}/,{subject}/,{object_}/]"):
                raise ValueError(f"Invalid ConceptNet assertion on line {number}")
            attrs = json.loads(extra)
            dataset, license_ = attrs.get("dataset"), attrs.get("license")
            if not isinstance(dataset, str) or not dataset.startswith("/d/") or license_ not in LICENSES:
                raise ValueError(f"Missing ConceptNet attribution on line {number}")
            key = hashlib.sha256(assertion.encode("utf-8")).hexdigest()
            locator = urlencode({
                "line": number, "assertion": assertion, "dataset": dataset, "license": license_,
            }, safe="/:,")
            yield key, iri(subject), iri(relation), iri(object_), f"{DUMP_URL}#{locator}"
