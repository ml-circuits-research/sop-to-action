"""Run with python3 -m unittest discover -s tools/knowledge -p test_wordnet.py."""

from pathlib import Path
import tempfile
import unittest
import zipfile

from wordnet import kind_definitions, wordnet


class WordNetTest(unittest.TestCase):
    def test_kind_definitions_keep_only_eligible_noun_lemmas_and_preserve_senses(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "wordnet31.zip"
            with zipfile.ZipFile(path, "w") as archive:
                archive.writestr(
                    "wordnet31/data.noun",
                    "00001740 05 n 03 House_Cat 0 house_cat 0 cat 0 002 "
                    "@ 00002098 n 0000 ~i 00002500 n 0000 | a feline; \"a cat\"\n"
                    "00001800 06 n 01 cat 1 001 @ 00002098 n 0000 | a mechanical device\n"
                    "00001900 05 n 01 domestic_cat 0 001 @ 00001740 n 0101 | a lexical pointer only\n"
                    "00002098 05 n 01 feline 0 000 | an unrooted fixture noun\n"
                    "00002500 05 n 01 lower_case_name 0 002 "
                    "@i 00001740 n 0000 @ 00002098 n 0000 | a named instance\n",
                )
                archive.writestr("wordnet31/data.verb",
                                 "00001740 05 v 01 cat 0 001 @ 00002098 v 0000 00 | a verb\n")
            rows = list(kind_definitions(path))
            self.assertEqual(rows, list(kind_definitions(path)))

        self.assertEqual(rows, [
            ("00001740002", "house cat", "kind_definition", 'a feline; "a cat"',
             "urn:wordnet:3.1:sense:n:00001740:2:house%20cat"),
            ("00001740003", "cat", "kind_definition", 'a feline; "a cat"',
             "urn:wordnet:3.1:sense:n:00001740:3:cat"),
            ("00001800001", "cat", "kind_definition", "a mechanical device",
             "urn:wordnet:3.1:sense:n:00001800:1:cat"),
        ])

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
