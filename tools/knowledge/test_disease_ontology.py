"""Verify that disease ontology expressions retain their OWL restriction structure."""

import gzip
from pathlib import Path
import tempfile
import unittest

from disease_ontology import DOID, EXPRESSION_PREFIX, XREF_PREDICATE, read_projection


class DiseaseOntologyTest(unittest.TestCase):
    def test_existential_restrictions_are_expressions(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            ontology = root / "disease.owl"
            ontology.write_text(
                '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"'
                ' xmlns:rdfs="http://www.w3.org/2000/01/rdf-schema#"'
                ' xmlns:owl="http://www.w3.org/2002/07/owl#">'
                f'<owl:Class rdf:about="{DOID}001">'
                '<rdfs:label>Example disease</rdfs:label>'
                f'<rdfs:subClassOf rdf:resource="{DOID}002"/>'
                '<rdfs:subClassOf><owl:Restriction>'
                '<owl:onProperty rdf:resource="urn:example:property"/>'
                '<owl:someValuesFrom rdf:resource="urn:example:target"/>'
                '</owl:Restriction></rdfs:subClassOf>'
                '</owl:Class></rdf:RDF>',
                encoding="utf8",
            )
            xrefs = root / "xrefs.gz"
            with gzip.open(xrefs, "wt", encoding="utf8") as out:
                out.write('?item\t?doid\n<http://www.wikidata.org/entity/Q123>\t"DOID:001"\n')
            rows, labels, stats = read_projection(ontology, xrefs)
            self.assertEqual((rows, labels, stats), read_projection(ontology, xrefs))

        facts = {(subject, relation, obj) for _, subject, relation, obj, _ in rows}
        subclass = "http://www.w3.org/2000/01/rdf-schema#subClassOf"
        self.assertIn((DOID + "001", subclass, DOID + "002"), facts)
        expression = next(obj for subject, _, obj in facts if subject == DOID + "001" and obj.startswith(EXPRESSION_PREFIX))
        self.assertIn((DOID + "001", subclass, expression), facts)
        self.assertIn((expression, "http://www.w3.org/2002/07/owl#onProperty", "urn:example:property"), facts)
        self.assertIn((expression, "http://www.w3.org/2002/07/owl#someValuesFrom", "urn:example:target"), facts)
        self.assertNotIn((DOID + "001", "urn:example:property", "urn:example:target"), facts)
        self.assertIn(("http://www.wikidata.org/entity/Q123", XREF_PREDICATE, DOID + "001"), facts)
        self.assertEqual(labels, [(DOID + "001", "Example disease")])
        self.assertEqual(stats["supported_anonymous_axioms"], 1)


if __name__ == "__main__":
    unittest.main()
