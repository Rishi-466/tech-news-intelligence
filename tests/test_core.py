"""Run with: .venv/bin/python -m unittest discover -s tests -v   (standard library only)"""
import unittest

from tni.core import (STRINGS, clean_text, copies, hamming, instant_status, in_script, key_tokens, normalise_url,
                      numbers_preserved, pick_story, simhash, unsupported, url_hash, NEAR_DUP_BITS)


class UrlTests(unittest.TestCase):
    def test_tracking_fragment_www_and_slash_are_dropped(self):
        a = "https://www.Example.com/tech/story-1/?utm_source=rss&utm_medium=feed#comments"
        self.assertEqual(normalise_url(a), "https://example.com/tech/story-1")
        self.assertEqual(url_hash(a), url_hash("http://example.com/tech/story-1"))

    def test_meaningful_query_is_kept_and_sorted(self):
        self.assertEqual(normalise_url("https://x.in/a?id=7&b=2&fbclid=zz"), "https://x.in/a?b=2&id=7")
        self.assertNotEqual(url_hash("https://x.in/a?id=7"), url_hash("https://x.in/a?id=8"))

    def test_clean_text_strips_markup_and_caps_length(self):
        self.assertEqual(clean_text("<p>Hello&nbsp;&amp; <b>bye</b></p>\n"), "Hello & bye")
        self.assertEqual(len(clean_text("word " * 500)), 500)


class NearDuplicateTests(unittest.TestCase):
    def test_small_edit_is_near_and_other_text_is_far(self):
        a = "OpenAI launches a new model for developers with a larger context window and lower prices today"
        b = a.replace("today", "today.")
        c = "TRAI issues a consultation paper on satellite spectrum pricing for rural broadband operators"
        self.assertLessEqual(hamming(simhash(a), simhash(b)), NEAR_DUP_BITS)
        self.assertGreater(hamming(simhash(a), simhash(c)), NEAR_DUP_BITS)


class ClusterTests(unittest.TestCase):
    def test_key_tokens_are_names_and_numbers(self):
        self.assertEqual(key_tokens("The new Zepto raises $350 million"), {"zepto", "350"})

    def test_joins_most_similar_story_sharing_a_name(self):
        cands = [(1, 0.80, "Zepto raises $350 million"), (2, 0.91, "Zepto files for IPO")]
        self.assertEqual(pick_story(cands, key_tokens("Zepto IPO filing confirmed")), 2)

    def test_similar_without_shared_name_or_number_opens_new_story(self):
        cands = [(1, 0.95, "Swiggy posts quarterly loss")]
        self.assertIsNone(pick_story(cands, key_tokens("Zomato posts quarterly profit")))

    def test_below_threshold_opens_new_story(self):
        self.assertIsNone(pick_story([(1, 0.40, "Zepto raises funds")], key_tokens("Zepto hires CFO")))
        self.assertIsNone(pick_story([], {"zepto"}))


class OutputCheckTests(unittest.TestCase):
    SRC = "Zepto raises $350 million. The Bengaluru startup Zepto said the round values it at $5 billion."

    def test_supported_output_passes(self):
        self.assertEqual(unsupported("Zepto raises $350 million at $5 billion valuation", self.SRC), [])

    def test_invented_number_and_name_are_caught(self):
        self.assertEqual(unsupported("Zepto raises $360 million from SoftBank", self.SRC), ["360", "SoftBank"])

    def test_number_written_as_a_word_is_caught(self):
        self.assertEqual(unsupported("It makes five unicorns a week", "57 unicorns, more than one a week"), ["five"])

    def test_thousands_separator_is_ignored(self):
        self.assertEqual(unsupported("It hired 1,200 people", "it hired 1200 people"), [])

    def test_copy_of_outlet_sentence_is_caught(self):
        self.assertTrue(copies("The Bengaluru startup Zepto said the round values it at $5 billion", [self.SRC]))
        self.assertTrue(copies("Zepto raises $350 million", ["Zepto raises $350 million"]))
        self.assertFalse(copies("Zepto gets $350 million in new funding at a $5 billion valuation", [self.SRC]))

    def test_numbers_must_survive_translation(self):
        self.assertTrue(numbers_preserved("Raised $350 million in 2026", "2026 में 350 मिलियन डॉलर जुटाए"))
        self.assertTrue(numbers_preserved("Raised 350", "३५० जुटाए"))
        self.assertTrue(numbers_preserved("Raised 350", "౩౫౦ సేకరించింది"))
        self.assertFalse(numbers_preserved("Raised $350 million", "35 करोड़ डॉलर जुटाए"))


    def test_untranslated_text_is_not_a_translation(self):
        self.assertTrue(in_script("ज़ेप्टो ने धन जुटाया", "hi"))
        self.assertTrue(in_script("Zepto నిధులు సేకరించింది", "te"))
        self.assertFalse(in_script("Zepto raises funds", "hi"))
        self.assertFalse(in_script("ज़ेप्टो ने धन जुटाया", "te"))


class StatusTests(unittest.TestCase):
    def test_one_outlet_is_single_report_even_with_two_articles(self):
        s = instant_status([("Mint", "news"), ("Mint", "news")])
        self.assertEqual(s, {"key": "single_source", "n": 1, "official": False})

    def test_two_outlets_is_multi_source(self):
        self.assertEqual(instant_status([("Mint", "news"), ("Inc42", "news")])["key"], "multi_source")

    def test_official_source_is_flagged_but_is_not_an_outlet(self):
        s = instant_status([("Mint", "news"), ("TRAI", "official")])
        self.assertEqual(s, {"key": "single_source", "n": 1, "official": True})

    def test_every_language_has_every_string_and_no_confirmation_claim(self):
        for lang, table in STRINGS.items():
            self.assertEqual(set(table), set(STRINGS["en"]), lang)
            self.assertIn("{n}", table["multi_source"])
        self.assertNotIn("confirmed", " ".join(STRINGS["en"].values()).lower())


if __name__ == "__main__":
    unittest.main()
