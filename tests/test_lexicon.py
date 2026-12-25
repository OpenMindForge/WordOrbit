import unittest

from backend.lexicon import english_senses


class EnglishSensesTests(unittest.TestCase):
    def test_hitherto(self):
        self.assertEqual(
            english_senses("hitherto", "r used in negative statement"),
            ["adv. up to now or up to a particular time in the past"],
        )

    def test_preserve_separate_senses(self):
        self.assertEqual(
            english_senses(
                "test", r"r formerly\nr. now\nn a test\nv try\ns happy\na. good"
            ),
            [
                "adv. formerly",
                "adv. now",
                "n. a test",
                "v. try",
                "adj. happy",
                "adj. good",
            ],
        )

    def test_keep_article_and_unmarked_text(self):
        self.assertEqual(english_senses("test", "a short exam"), ["a short exam"])
        self.assertEqual(english_senses("test", ""), [])
