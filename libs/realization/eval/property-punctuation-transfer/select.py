"""Select a frozen, hash-ranked property panel from the portable knowledge pack."""
import hashlib
import json
from pathlib import Path
import re
import sqlite3
import sys
import unicodedata

PREDICATES = {
    "P17": "country", "P19": "birthplace", "P36": "capital",
    "P38": "currency", "P50": "author",
}
ENTITY = "http://www.wikidata.org/entity/"
PROPERTIES = "http://www.wikidata.org/prop/direct/"
TERMINAL = re.compile(r"[.!?…。！？][\"'”’»]*\s*$")

QUERY = """
    WITH candidates AS (
      SELECT e.s AS subject, e.p AS predicate, min(e.o) AS object
      FROM edge e JOIN term p ON p.id=e.p JOIN namespace pn ON pn.id=p.ns
      WHERE p.tail IN ('P17','P19','P36','P38','P50') AND pn.uri=?
      GROUP BY e.s,e.p HAVING count(DISTINCT e.o)=1 AND count(*)<=8
    )
    SELECT s.id, s.tail, p.tail, ons.uri || o.tail, sl.display, ol.display
    FROM candidates c
    JOIN term s ON s.id=c.subject JOIN namespace sn ON sn.id=s.ns
    JOIN term p ON p.id=c.predicate
    JOIN term o ON o.id=c.object JOIN namespace ons ON ons.id=o.ns
    JOIN preferred_label sl ON sl.term=s.id JOIN preferred_label ol ON ol.term=o.id
    WHERE sn.uri=?
"""


def normalize(label):
    return " ".join(unicodedata.normalize("NFKC", label).split()).lower()


def main(path):
    database = sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)
    selected = []
    counts = {}
    for relation in PREDICATES.values():
        counts[relation] = {"terminal": 0, "nonterminal": 0}
    groups = {}
    lookup = """SELECT a.term FROM alias a JOIN term t ON t.id=a.term JOIN namespace n ON n.id=t.ns
                WHERE a.label=? AND n.uri=? LIMIT 2"""
    for term_id, subject_id, predicate, object_iri, subject, value in database.execute(QUERY, (PROPERTIES, ENTITY)):
        if not subject or not value or any(char in subject for char in "\n\r?"):
            continue
        if database.execute(lookup, (normalize(subject), ENTITY)).fetchall() != [(term_id,)]:
            continue
        relation = PREDICATES[predicate]
        terminal = bool(TERMINAL.search(value))
        counts[relation]["terminal" if terminal else "nonterminal"] += 1
        entry = {
            "id": predicate + "/" + subject_id,
            "relation": relation,
            "subject": subject,
            "value": value,
            "terminal": terminal,
            "edge": {"subject": ENTITY + subject_id, "predicate": PROPERTIES + predicate, "object": object_iri},
        }
        groups.setdefault((relation, terminal), []).append(entry)
    for (relation, terminal), rows in sorted(groups.items()):
        def rank(row):
            return hashlib.sha256(("property-punctuation-v1/" + row["id"]).encode()).hexdigest()

        selected.extend(sorted(rows, key=rank)[:32 if terminal else 6])
    sources = list(database.execute("SELECT source,release FROM graph_sources ORDER BY source"))
    database.close()
    print(json.dumps({"sources": sources, "eligible": counts, "cases": selected}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else Path("knowledge/data/browser.sqlite"))
