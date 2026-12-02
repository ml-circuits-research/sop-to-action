"""Verify asserted RDF graph extraction and unsupported statement counts."""

from pathlib import Path
import tempfile
import unittest

from ontology_graph import edges


class OntologyGraphTest(unittest.TestCase):
    def test_named_edges_are_stable_and_literals_and_blanks_are_counted(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "sha256"
            path.write_text(
                '<https://fixture.example/Class> <http://www.w3.org/2000/01/rdf-schema#subClassOf> '
                '<https://fixture.example/Parent> .\n'
                '<https://fixture.example/Class> <http://www.w3.org/2000/01/rdf-schema#label> '
                '"Class"@en .\n'
                '<https://fixture.example/Class> <http://www.w3.org/2000/01/rdf-schema#subClassOf> _:a .\n'
                '_:a <http://www.w3.org/2002/07/owl#minCardinality> "1" .\n',
                encoding="utf8",
            )
            stats = {}
            url = "https://fixture.example/release"
            result = list(edges(path, format="nt", source_url=url, stats=stats))
        self.assertEqual(stats, {"total": 4, "iri_edges": 1, "blank_node": 2, "literal": 1})
        self.assertEqual(result, [(
            "1", "https://fixture.example/Class", "http://www.w3.org/2000/01/rdf-schema#subClassOf",
            "https://fixture.example/Parent", url,
        )])

    def test_xml_relative_iris_use_the_release_base(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "release.rdf"
            path.write_text(
                '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" '
                'xmlns:rdfs="http://www.w3.org/2000/01/rdf-schema#">'
                '<rdf:Description rdf:about="#Person"><rdfs:subClassOf rdf:resource="#Agent"/>'
                '</rdf:Description></rdf:RDF>',
                encoding="utf8",
            )
            url = "https://fixture.example/ontology"
            first = list(edges(path, source_url=url))
            renamed = path.rename(path.with_name("new-hash"))
            self.assertEqual(first, list(edges(renamed, format="xml", source_url=url)))
        self.assertEqual(first[0][1], f"{url}#Person")
        self.assertEqual(first[0][3], f"{url}#Agent")


if __name__ == "__main__":
    unittest.main()
