from pathlib import Path
import tempfile
import unittest
from zipfile import ZipFile

from wikidata_graph import DIRECT_PROPERTY, ENTITY, edges, labels


class WikidataGraphTest(unittest.TestCase):
    def archive(self, path, rows):
        with ZipFile(path, "w") as archive:
            archive.writestr("nodes.csv", (
                "# index, wikidata_id, name\n0,Q17,Japan\n"
                r'1,Q1490,"\"Tokyo, Japan\""' + "\n"
            ))
            archive.writestr("edges.csv", '# source, target, relation, relation_name, split\n' + rows)

    def test_resolves_ordinals_and_preserves_duplicate_evidence_rows(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "graph.zip"
            self.archive(path, "0,1,P36,capital,train\n0,1,P36,capital,test\n")
            self.assertEqual(list(edges(path)), [
                ("1", ENTITY + "Q17", DIRECT_PROPERTY + "P36", ENTITY + "Q1490", "edges.csv:1"),
                ("2", ENTITY + "Q17", DIRECT_PROPERTY + "P36", ENTITY + "Q1490", "edges.csv:2"),
            ])
            self.assertEqual(list(labels(path)), [
                (ENTITY + "Q17", ("Japan",)),
                (ENTITY + "Q1490", ('"Tokyo, Japan"',)),
                (DIRECT_PROPERTY + "P36", ("capital",)),
            ])

    def test_rejects_dangling_node_ordinals(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "graph.zip"
            self.archive(path, "0,-1,P36,capital,train\n")
            with self.assertRaisesRegex(ValueError, "endpoint ordinal"):
                list(edges(path))


if __name__ == "__main__":
    unittest.main()
