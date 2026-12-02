"""Run with python3 -m unittest discover -s tools/knowledge -p test_wikipedia_en.py."""
import unittest

from wikipedia_en import MAX_UTF16_UNITS, article_size, sample_ids


class EnglishWikipediaTest(unittest.TestCase):
    row = {
        "id": "123",
        "title": "Léon / A",
        "url": "https://en.wikipedia.org/wiki/L%C3%A9on%20/%20A",
        "text": "This is a paragraph from the selected article.\n" * 6,
    }

    def test_preserves_canonical_source_identity(self):
        self.assertEqual(article_size(self.row), len(self.row["text"].encode("utf8")))
        for changes in (
            {"id": "0123"},
            {"url": "https://en.wikipedia.org/wiki/Another%20Title"},
            {"url": self.row["url"] + "?oldid=123"},
            {"url": self.row["url"].replace("en.wikipedia", "simple.wikipedia")},
        ):
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                article_size(self.row | changes)

    def test_usable_text_respects_the_runtime_character_budget(self):
        self.assertEqual(article_size(self.row | {"text": "Too short."}), 0)
        self.assertEqual(article_size(self.row | {"text": self.row["text"] + "\x00"}), 0)
        self.assertEqual(article_size(self.row | {"text": "𐐀" * (MAX_UTF16_UNITS // 2 + 1)}), 0)
        self.assertEqual(article_size(self.row | {"text": "𐐀" * (MAX_UTF16_UNITS // 2)}), MAX_UTF16_UNITS * 2)

    def test_hash_order_is_independent_of_input_order_and_obeys_the_budget(self):
        sizes = {"1": 2, "2": 3, "3": 1, "5": 5}
        ordered = list(sample_ids(sizes, 11))
        self.assertEqual(ordered, ["5", "2", "1", "3"])
        self.assertEqual(list(sample_ids(dict(reversed(list(sizes.items()))), 10)), ordered[:3])
        self.assertEqual(list(sample_ids(sizes, 4)), [])


if __name__ == "__main__":
    unittest.main()
