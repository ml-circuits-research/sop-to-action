"""Check stable browser shard selection and exact SOP/label format."""

import gzip
import json
from pathlib import Path
import tempfile
import unittest

from select_graph import concept_selection, project, term_label


class GraphSelectionTest(unittest.TestCase):
    def test_selection_retains_rare_relations_and_samples_by_key(self):
        def row(key, relation):
            return str(key), "urn:fixture:subject", f"https://fixture.example/{relation}", "urn:fixture:object", "urn:fixture:source"

        rare = [row(index, "Rare") for index in range(3)]
        dense = [row(index, "RelatedTo") for index in range(1200)]
        others = [row(index, "HasProperty") for index in range(1200)]
        selection = list(concept_selection(iter(rare + dense + others), 1, rare_limit=3))
        self.assertEqual(selection, list(concept_selection(iter(rare + dense + others), 1, rare_limit=3)))
        self.assertTrue(all(item in selection for item in rare))
        self.assertLess(len(set(selection) & set(dense)), len(set(selection) & set(others)))
        self.assertEqual(set(concept_selection(iter(dense), 12, rare_limit=3)), set(dense))

    def test_projection_matches_canonical_sop_and_is_byte_reproducible(self):
        subject = "urn:wordnet:3.1:lemma:en:%C3%A9lan"
        obj = "https://api.conceptnet.io/c/en/dogs%27_home/n"
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory)
            rows = [("17", subject, "fixture", obj, 'urn:fixture:"evidence"')]
            self.assertEqual(project("example", rows, output)["labels"], 2)
            edges_file = output / "example.sop.gz"
            labels_file = output / "example.labels.jsonl.gz"
            first_payloads = (edges_file.read_bytes(), labels_file.read_bytes())
            project("example", rows, output)
            self.assertEqual(first_payloads, (edges_file.read_bytes(), labels_file.read_bytes()))
            self.assertEqual(gzip.decompress(first_payloads[0]).decode(), (
                f'@example.17 kb.edge subject="{subject}" predicate="fixture" object="{obj}" '
                'source=example source_id="urn:fixture:\\"evidence\\""\n'
            ))
            labels = [json.loads(line) for line in gzip.decompress(first_payloads[1]).splitlines()]
            self.assertEqual(labels, [[subject, "élan"], [obj, "dogs' home"]])
        self.assertEqual(term_label("urn:wordnet:3.1:n:00001740"), "")


if __name__ == "__main__":
    unittest.main()
