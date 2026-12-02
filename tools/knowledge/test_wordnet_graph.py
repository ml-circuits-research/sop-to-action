"""Check the endpoints and provenance of WordNet graph edges."""

from pathlib import Path
import tempfile
import unittest
import zipfile

from wordnet_graph import edges, lemma_iri, predicate_iri


class WordNetGraphTest(unittest.TestCase):
    def test_graph_uses_synsets_and_numbered_senses(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "wordnet31.zip"
            with zipfile.ZipFile(path, "w") as archive:
                archive.writestr("wordnet31/lexnames", "05 noun.animal 1\n00 adj.all 3\n29 verb.motion 2\n")
                archive.writestr(
                    "wordnet31/data.noun",
                    "00001740 05 n 02 House_Cat 0 domestic_cat 0 002 "
                    "@ 00002098 n 0000 + 00002312 v 0202 | a domesticated feline\n"
                    "00002098 05 n 01 feline 0 000 | a member of the cat family\n",
                )
                archive.writestr(
                    "wordnet31/data.verb",
                    "00002312 29 v 02 train 0 domesticate 0 000 00 | tame\n",
                )
                archive.writestr("wordnet31/data.adj", "00002312 00 s 01 eager(p) 0 000 | keen\n")
                archive.writestr("wordnet31/data.adv", "")
            rows = list(edges(path))
            self.assertEqual(rows, list(edges(path)))

        synset = "urn:wordnet:3.1:n:00001740"
        cat_sense = "urn:wordnet:3.1:sense:n:00001740:2:domestic%20cat"
        verb_sense = "urn:wordnet:3.1:sense:v:00002312:2:domesticate"
        facts = {tuple(row[1:]) for row in rows}
        self.assertIn((synset, predicate_iri("hypernym"), "urn:wordnet:3.1:n:00002098", synset), facts)
        self.assertIn((cat_sense, predicate_iri("derivationally_related"), verb_sense, synset), facts)
        self.assertEqual(lemma_iri("House Cat"), "urn:wordnet:3.1:lemma:en:house%20cat")
        self.assertIn((lemma_iri("domestic cat"), predicate_iri("has_sense"), cat_sense, synset), facts)
        self.assertIn((cat_sense, predicate_iri("in_synset"), synset, synset), facts)
        self.assertIn((synset, predicate_iri("lexical_domain"), "urn:wordnet:3.1:lexname:noun.animal", synset), facts)
        self.assertEqual(len(rows), len({row[0] for row in rows}))
        self.assertTrue(all(row[0].isdecimal() for row in rows))
        self.assertEqual(len(facts), len(rows))


if __name__ == "__main__":
    unittest.main()
