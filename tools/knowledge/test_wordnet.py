"""Run with python3 -m unittest discover -s tools/knowledge -p test_wordnet.py."""

from pathlib import Path
import tempfile
import unittest
import zipfile

from wordnet import wordnet


class WordNetTest(unittest.TestCase):
    def test_semantic_and_lexical_pointers(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "wordnet31.zip"
            with zipfile.ZipFile(path, "w") as archive:
                archive.writestr(
                    "wordnet31/data.noun",
                    "  1 Copyright header\n"
                    "00001740 03 n 02 domestic_cat 0 house_cat 0 002 "
                    "@ 00002098 n 0000 + 00002312 v 0201 | a domesticated feline\n"
                    "00002098 03 n 01 feline 0 000 | a member of the cat family\n",
                )
                archive.writestr("wordnet31/data.verb", "00002312 29 v 01 domesticate 0 000 00 | tame\n")
                archive.writestr("wordnet31/data.adj", "00002312 00 s 01 eager(p) 0 000 | keen\n")
                archive.writestr("wordnet31/data.adv", "")
            rows = list(wordnet(path))

        facts = {(label, relation, value) for _, label, relation, value, _ in rows}
        self.assertIn(("domestic cat", "definition", "a domesticated feline"), facts)
        self.assertIn(("domestic cat", "synonym", "house cat"), facts)
        self.assertIn(("house cat", "hypernym", "feline"), facts)
        self.assertIn(("domestic cat", "hypernym", "feline"), facts)
        self.assertIn(("house cat", "derivationally_related", "domesticate"), facts)
        self.assertNotIn(("domestic cat", "derivationally_related", "domesticate"), facts)
        self.assertIn(("eager", "definition", "keen"), facts)
        self.assertEqual(len(rows), len({key for key, *_ in rows}))
        self.assertTrue(all(key.isdecimal() for key, *_ in rows))
        self.assertIn("urn:wordnet:3.1:a:00002312", [source for *_, source in rows])


if __name__ == "__main__":
    unittest.main()
