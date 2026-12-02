from pathlib import Path
import tempfile
import unittest
from zipfile import ZipFile

from select_wikidata import candidates, connected_edges, read_ids_and_degrees


class WikidataSelectionTest(unittest.TestCase):
    def test_caps_subject_fanout_and_excludes_disconnected_edges(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "graph.zip"
            with ZipFile(path, "w") as archive:
                archive.writestr("nodes.csv", (
                    "# index, wikidata_id, name\n"
                    "0,Q10,Anchor\n1,Q11,Candidate\n2,Q12,Candidate\n"
                    "3,Q13,Other Relation\n4,Q14,Detached\n5,Q15,Detached\n"
                ))
                archive.writestr("edges.csv", (
                    "# source, target, relation, relation_name, split\n"
                    "0,1,P1,relation a,train\n0,2,P1,relation a,train\n"
                    "0,3,P2,relation b,train\n1,2,P2,relation b,test\n"
                    "4,5,P3,relation c,test\n"
                ))
            with ZipFile(path) as archive:
                qids, degrees = read_ids_and_degrees(archive)
                graph, _ = candidates(archive, qids, degrees, [1] * len(qids), fanout=1)
                selected, visited, root, count = connected_edges(graph, qids, degrees, [0], budget=9)
            self.assertEqual(root, 0)
            self.assertEqual(count, 3)
            self.assertEqual(list(visited), [1, 1, 1, 1, 0, 0])
            self.assertEqual({record for record, take in zip(graph.record, selected) if take}, {2, 3, 4})


if __name__ == "__main__":
    unittest.main()
