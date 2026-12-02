import gzip
import hashlib
import json
import tempfile
import unittest
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from tools.knowledge.concept_graph import DUMP_URL, edges


def row(relation, subject, object_, license_="cc:by-sa/4.0"):
    assertion = f"/a/[{relation}/,{subject}/,{object_}/]"
    metadata = {"dataset": "/d/example", "license": license_, "sources": [{"contributor": "/s/fixture"}]}
    return "\t".join((assertion, relation, subject, object_, json.dumps(metadata)))


class ConceptGraphTest(unittest.TestCase):
    def write_dump(self, lines):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        path = Path(directory.name) / "snapshot.csv.gz"
        with gzip.open(path, "wt", encoding="utf-8") as stream:
            stream.write("\n".join(lines) + "\n")
        return path

    def test_preserves_canonical_edge_and_exact_source_for_english_pairs(self):
        relation, subject, object_ = "/r/dbpedia/genre", "/c/en/café/n", "/c/en/fiction"
        english = row(relation, subject, object_, "cc:by/4.0")
        path = self.write_dump([row("/r/RelatedTo", "/c/en/coffee", "/c/fr/café"), english])
        [edge] = list(edges(path))
        assertion = english.split("\t", 1)[0]
        self.assertEqual(edge[0], hashlib.sha256(assertion.encode("utf-8")).hexdigest())
        self.assertEqual(edge[1:4], (
            "https://api.conceptnet.io/c/en/caf%C3%A9/n",
            "https://api.conceptnet.io/r/dbpedia/genre",
            "https://api.conceptnet.io/c/en/fiction",
        ))
        url = urlsplit(edge[4])
        self.assertEqual(url._replace(fragment="").geturl(), DUMP_URL)
        self.assertEqual(parse_qs(url.fragment), {
            "line": ["2"],
            "assertion": [assertion],
            "dataset": ["/d/example"],
            "license": ["cc:by/4.0"],
        })
        self.assertEqual(next(edges(self.write_dump([english])))[0], edge[0])

    def test_normalizes_empty_final_sense_segment_to_canonical_iri(self):
        canonical = row("/r/InstanceOf", "/c/en/example/n/wp", "/c/en/album")
        raw = canonical.replace("\t/c/en/example/n/wp\t", "\t/c/en/example/n/wp/\t")
        [edge] = list(edges(self.write_dump([raw])))
        self.assertEqual(edge[1], "https://api.conceptnet.io/c/en/example/n/wp")
        self.assertEqual(next(edges(self.write_dump([canonical])))[0], edge[0])

    def test_rejects_mismatched_assertion_and_unrecognized_license(self):
        english = row("/r/IsA", "/c/en/coffee", "/c/en/drink")
        wrong_assertion = english.replace("/c/en/drink/]", "/c/en/meal/]")
        with self.assertRaisesRegex(ValueError, "Invalid ConceptNet assertion on line 1"):
            list(edges(self.write_dump([wrong_assertion])))
        bad_license = row("/r/IsA", "/c/en/coffee", "/c/en/drink", "unknown")
        with self.assertRaisesRegex(ValueError, "Missing ConceptNet attribution on line 1"):
            list(edges(self.write_dump([bad_license])))


if __name__ == "__main__":
    unittest.main()
