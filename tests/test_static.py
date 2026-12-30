import datetime as dt
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import httpx

from tni import static
from tni.static import article, cluster, merge, ranked, stories, tag_sport, tokens

NOW = dt.datetime(2026, 12, 26, 12, tzinfo=dt.timezone.utc)


def art(title, hours_ago=0, outlet="A", **extra):
    ts = (NOW - dt.timedelta(hours=hours_ago)).isoformat(timespec="seconds")
    return {"t": title, "u": f"https://x.test/{outlet}/{title}", "o": outlet, "l": "en", "tp": ["world"], "rg": ["world"], "ts": ts, **extra}


class StaticEdition(unittest.TestCase):
    def test_tokens_keep_indic_words_whole(self):
        self.assertEqual(tokens("బొగ్గు గనిలో పేలుడు: 8 మంది"), ["బొగ్గు", "గనిలో", "పేలుడు", "మంది"])

    def test_cluster_joins_the_same_event_and_nothing_else(self):
        arts = [art("Finland says object shot down was likely Russian cruise missile", 3),
                art("Sensex ends flat as IT stocks slip", 2),
                art("Finland president says object shot down was likely a Russian cruise missile", 1)]
        g = cluster(arts)
        self.assertEqual(g[0], g[2])
        self.assertNotEqual(g[0], g[1])

    def test_cluster_keeps_far_apart_reports_separate(self):
        g = cluster([art("Sensex ends flat as IT stocks slip", 47), art("Sensex ends flat as IT stocks slip", 1)])
        self.assertNotEqual(g[0], g[1])

    def test_article_clamps_a_future_date_and_rejects_bad_links(self):
        feed = ("Outlet", "https://x.test/rss", "en", "tech", "india")
        key, a = article({"title": "Hello", "link": "https://x.test/a?utm_source=rss", "published_parsed": (2030, 1, 1, 0, 0, 0)}, feed, NOW)
        self.assertEqual(a["ts"], NOW.isoformat(timespec="seconds"))
        self.assertIsNone(article({"title": "Hello", "link": "javascript:alert(1)"}, feed, NOW))

    def test_tag_sport_reads_the_headline_and_leaves_other_news_alone(self):
        topics = lambda title, tp="world": (lambda a: (tag_sport(a), a["tp"])[1])(art(title, tp=[tp]))
        self.assertEqual(topics("EPL: Villa beat Leeds after gift from Gruev"), ["world", "sports"])
        self.assertEqual(topics("विराट कोहली ने क्रिकेट में नया रिकॉर्ड बनाया"), ["world", "sports"])
        self.assertEqual(topics("ICC issues warrant; minister to contest the charge"), ["world"])
        self.assertEqual(topics("India win the Test series", "cricket"), ["cricket"])
        self.assertEqual(topics("HM Amit Shah to review preparations for Olympics, CWG in Gujarat today"), ["world"])
        self.assertEqual(topics("Monster locks a 2027 release; star returns to post IPL slot"), ["world"])
        saved = art("Minister to review Olympics plan", tp=["india", "sports"])
        tag_sport(saved)
        self.assertEqual(saved["tp"], ["india"])

    def test_merge_unions_sections(self):
        articles = {}
        merge(articles, "k", art("One"))
        merge(articles, "k", art("One", tp=["business"], rg=["asia"]))
        self.assertEqual(articles["k"]["tp"], ["business", "world"])
        self.assertEqual(articles["k"]["rg"], ["asia", "world"])

    def test_ranked_drops_a_tag_only_one_report_of_many_carries(self):
        members = [art("x", rg=["world"]), art("x", rg=["world"]), art("x", rg=["telangana"])]
        self.assertEqual(ranked(members, "rg", {"india", "world"}), ["world"])

    def test_stories_count_distinct_outlets_and_drop_reposts(self):
        title = "Finland says object shot down was likely Russian cruise missile"
        made = stories({"1": art(title, 3, "A"), "2": art(title, 2, "A"), "3": art(title, 1, "B")}, "en")
        self.assertEqual(len(made), 1)
        self.assertEqual((made[0]["n"], len(made[0]["sources"])), (2, 2))


class Archive(unittest.TestCase):
    def art(self, ts, title, outlet="A"):
        return {"t": title, "u": f"https://x/{title}", "o": outlet, "l": "en", "tp": ["top"], "rg": ["india"], "ts": ts}

    def test_yesterday_in_india_is_saved_once_and_old_editions_are_dropped(self):
        now = dt.datetime(2026, 12, 30, 1, 0, tzinfo=dt.timezone.utc)  # 30 Dec 06:30 in India
        articles = {
            "a": self.art("2026-12-28T19:00:00+00:00", "Budget passed in the house"),        # 29 Dec 00:30 IST
            "b": self.art("2026-12-29T10:00:00+00:00", "Budget passed in the house today", "B"),
            "c": self.art("2026-12-29T12:00:00+00:00", "Rain floods the old city"),
            "d": self.art("2026-12-28T18:00:00+00:00", "The day before"),                    # 28 Dec 23:30 IST
            "e": self.art("2026-12-29T19:00:00+00:00", "Already today"),                     # 30 Dec 00:30 IST
        }
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "2026-10-01").mkdir()
            (root / "index.json").write_text(json.dumps({"days": {"2026-10-01": {"en": 3}}}))
            index = static.archive(articles, now, root)
            self.assertEqual(index["days"], {"2026-12-29": {"en": 2}})
            self.assertFalse((root / "2026-10-01").exists())
            saved = json.loads((root / "2026-12-29" / "en.json").read_text())["stories"]
            self.assertEqual([s["title"] for s in saved], ["Budget passed in the house", "Rain floods the old city"])
            self.assertEqual(saved[0]["n"], 2)  # the story two outlets carried leads the edition
            # a later run the same day changes nothing, even with different articles in hand
            self.assertEqual(static.archive({}, now + dt.timedelta(hours=3), root), index)
            self.assertEqual(json.loads((root / "index.json").read_text()), index)


class LoadState(unittest.TestCase):
    def answer(self, *codes):
        replies = [httpx.Response(c, json={"articles": {"k": {}}}) for c in codes]
        return mock.patch.multiple(static, SITE="https://x", time=mock.Mock(),
                                   httpx=mock.Mock(get=mock.Mock(side_effect=replies), HTTPError=httpx.HTTPError))

    def test_a_failed_download_is_retried_and_never_taken_for_an_empty_site(self):
        with self.answer(503, 200):
            self.assertEqual(static.load_state(), {"articles": {"k": {}}})
        with self.answer(404):
            self.assertEqual(static.load_state(), {})
        with self.answer(503, 503, 503), self.assertRaises(SystemExit):
            static.load_state()


if __name__ == "__main__":
    unittest.main()
