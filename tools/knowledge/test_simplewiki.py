"""Run with python3 -m unittest discover -s tools/knowledge -p test_simplewiki.py."""
import unittest

from simplewiki import first_line, lead_projection


class SimpleWikiLeadTest(unittest.TestCase):
    def test_exact_prefix_stops_before_incomplete_material_and_ignores_other_lines(self):
        source = (
            "  The act released six albums.  They played a show but  \n\n"
            "their performance was not recorded.\n\n== Live appearances =="
        )
        self.assertEqual(lead_projection(first_line(source)), ("trimmed_trailing_material", "The act released six albums."))
        self.assertEqual(first_line("First heading\n- list item"), "First heading")

    def test_protects_mid_sentence_punctuation(self):
        for text in (
            "They met Dr. Carter at the",
            "They saw the U.S. team in",
            "They met J. Carter at the",
            "The value was 3.1415 times as",
            "It was measured (cf. Previous surveys but",
            "The margin says \"Stop. Next is",
            "The margin says ‘Stop. Next is",
            "The margin says 'Stop. Next is",
            "The margin says \"Stop.\" The rest was",
            "That is possible... Maybe eventually",
        ):
            with self.subTest(text=text):
                self.assertEqual(lead_projection(text), ("unchanged_no_safe_boundary", text))

    def test_keeps_existing_records_and_exact_internal_spacing(self):
        punctuated = "A sentence.  It mentions St. Paul (Minnesota)."
        self.assertEqual(lead_projection(punctuated), ("unchanged_terminal_punctuation", punctuated))
        self.assertEqual(lead_projection("One sentence.  The value is 3.14. Next comes")[1],
                         "One sentence.  The value is 3.14.")
        self.assertEqual(lead_projection("History"), ("unchanged_no_safe_boundary", "History"))
        self.assertEqual(lead_projection(""), ("empty", ""))


if __name__ == "__main__":
    unittest.main()
