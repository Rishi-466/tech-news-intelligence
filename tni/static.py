"""Free static edition: fetch every feed in the catalogue, group reports of the same event, and
write JSON files that a static page reads. No database, no models, no keys.

    python -m tni.static          # writes web/dist/data (run after the page is built)

State between runs is the previous run's own output, read back from the live site (TNI_SITE).
"""
import concurrent.futures as cf
import datetime as dt
import hashlib
import json
import os
import re
import shutil
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path
from urllib.parse import urlsplit

import feedparser
import httpx
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer

from .catalogue import FEEDS, INDIA_REGIONS
from .core import clean_text, normalise_url

OUT = Path(os.environ.get("TNI_OUT", Path(__file__).parent.parent / "web" / "dist" / "data"))
SITE = os.environ.get("TNI_SITE", "").rstrip("/")
USER_AGENT = os.environ.get("TNI_USER_AGENT", "tech-news-feed-reader/0.2 (RSS reader; non-commercial student project)")
WINDOW = dt.timedelta(hours=48)   # how long an article stays on the site
LINK = dt.timedelta(hours=36)     # two reports further apart than this are never the same story
SAME_STORY = 0.5                  # untuned: TF-IDF cosine between two headlines, chosen by eye
MAX_STORIES = 2500                # newest stories kept per language file
PER_TAG = 40                      # and the newest of every topic and region on top of that
IST = dt.timezone(dt.timedelta(hours=5, minutes=30))  # a day on the site is a day in India
DAY_STORIES = 150                 # stories kept per language in a finished day's edition
KEEP_DAYS = 60                    # editions older than this are dropped
SPLIT = re.compile(r"[\s\-–—:;,.!?\"'“”‘’()\[\]|/]+")


SPORT_TOPICS = {"sports", "cricket", "football", "tennis", "hockey", "chess", "golf", "boxing", "rugby", "cycling", "baseball",
                "basketball", "athletics", "motorsport", "olympics", "american-football", "ice-hockey"}
# ponytail: a short list of unmistakable words, so a general feed's match report also lands under Sports.
# It misses anything worded differently; the Indic spellings are unreviewed. Widen the list if Sports looks thin.
SPORT_WORDS = re.compile(
    r"\b(cricket|football|footballer|ipl|t20i?|odi|test (match|series)|wickets?|innings|premier league|epl|la liga|serie a|"
    r"bundesliga|champions league|fifa|world cup|olympics?|tennis|grand slam|wimbledon|badminton|kabaddi|formula (1|one)|"
    r"grand prix|bcci|ranji|hat-trick|goalkeeper)\b"
    r"|क्रिकेट|फुटबॉल|फ़ुटबॉल|फुटबल|आईपीएल|క్రికెట్|ఫుట్‌బాల్|ఐపీఎల్|கிரிக்கெட்|கால்பந்து|ஐபிஎல்|ಕ್ರಿಕೆಟ್|ಫುಟ್ಬಾಲ್|ಐಪಿಎಲ್"
    r"|ക്രിക്കറ്റ്|ഫുട്ബോൾ|ഐപിഎൽ|ক্রিকেট|ফুটবল|আইপিএল|ક્રિકેટ|ફૂટબોલ|આઈપીએલ|ਕ੍ਰਿਕਟ|ਫੁੱਟਬਾਲ|କ୍ରିକେଟ|ଫୁଟବଲ|ক্ৰিকেট|کرکٹ|فٹبال|فٹ بال",
    re.I)


# ponytail: English only. Headlines that name a sport but are about government, crime or films stay out of Sports.
NOT_SPORT = re.compile(
    r"\b(ministers?|govt|government|cm|pm|hm|mla|mp|review|court|police|arrest\w*|betting|scam|fraud|killed|dead|dies|death|"
    r"films?|movies?|box office|trailer|release[sd]?|actor|actress|accreditation|stampede)\b", re.I)


def tag_sport(a: dict):
    """Add the sports topic to an article whose headline names a sport, whatever feed carried it."""
    if NOT_SPORT.search(a["t"]):
        if len(a["tp"]) > 1 and "sports" in a["tp"]:
            a["tp"].remove("sports")  # also undoes a tag an earlier run saved
    elif not SPORT_TOPICS & set(a["tp"]) and SPORT_WORDS.search(a["t"]):
        a["tp"].append("sports")


def tokens(text: str) -> list:
    """Whitespace-and-punctuation split: works for Latin and Indic scripts alike (\\w breaks on matras)."""
    return [w for w in SPLIT.split(text.lower()) if len(w) > 1]


def fetch(feed, known: dict):
    """One conditional GET. Returns (feed state, entries). A failure is recorded, never retried around."""
    now = dt.datetime.now(dt.timezone.utc)
    if known.get("status") == 403 and known.get("until", "") > now.isoformat():
        return known, []  # the publisher refused us: leave it alone for a day
    headers = {"User-Agent": USER_AGENT}
    if known.get("etag"):
        headers["If-None-Match"] = known["etag"]
    if known.get("modified"):
        headers["If-Modified-Since"] = known["modified"]
    try:
        r = httpx.get(feed[1], headers=headers, timeout=15, follow_redirects=True)
    except httpx.HTTPError as e:
        return {"status": type(e).__name__}, []
    if r.status_code == 304:
        return {**known, "status": 304}, []
    if r.status_code == 403:
        return {"status": 403, "until": (now + dt.timedelta(days=1)).isoformat()}, []
    if r.status_code != 200:
        return {"status": r.status_code}, []
    entries = feedparser.parse(r.content).entries
    return {"status": 200 if entries else "empty", "etag": r.headers.get("etag"),
            "modified": r.headers.get("last-modified")}, entries


def article(entry, feed, now: dt.datetime):
    """(id, article) from a feed entry, or None. Headline and link only: no body text, no images."""
    outlet, _, lang, topic, region = feed
    title, link = clean_text(entry.get("title", ""), 300), entry.get("link", "")
    if not title or not link.startswith(("http://", "https://")):
        return None
    stamp = entry.get("published_parsed") or entry.get("updated_parsed")
    try:
        when = dt.datetime(*stamp[:6], tzinfo=dt.timezone.utc)
    except (TypeError, ValueError):
        when = now  # undated: first seen now, and kept from then on
    when = min(when, now)  # a feed date in the future cannot pin an item to the top
    key = hashlib.sha1(normalise_url(link).encode()).hexdigest()[:16]
    return key, {"t": title, "u": link, "o": outlet, "l": lang, "tp": [topic], "rg": [region],
                 "ts": when.isoformat(timespec="seconds")}


def merge(articles: dict, key: str, new: dict):
    """The same link in two section feeds is one article carrying both topics and regions."""
    old = articles.get(key)
    if old is None:
        articles[key] = new
        return
    for field in ("tp", "rg"):
        old[field] = sorted(set(old[field]) | set(new[field]))


def cluster(arts: list) -> list:
    """Group number per article. Each article joins the group of its most similar earlier headline."""
    n = len(arts)
    group = list(range(n))
    if n < 2:
        return group
    try:
        X = TfidfVectorizer(tokenizer=tokens, token_pattern=None, lowercase=False, sublinear_tf=True,
                            dtype=np.float32).fit_transform(a["t"] for a in arts)
    except ValueError:  # no usable words at all
        return group
    stamps = np.array([dt.datetime.fromisoformat(a["ts"]).timestamp() for a in arts])
    for lo in range(0, n, 1000):  # in blocks, so memory stays bounded
        S = (X[lo:lo + 1000] @ X.T).toarray()
        for r, i in enumerate(range(lo, min(lo + 1000, n))):
            if i == 0:
                continue
            row = S[r, :i]
            row[stamps[i] - stamps[:i] > LINK.total_seconds()] = 0
            j = int(row.argmax())
            if row[j] >= SAME_STORY:
                group[i] = group[j]
    return group


def ranked(members, field, generic):
    """Tags that at least half of the reports carry, specific ones first; else the commonest one.

    ponytail: a tag is the desk of the feed that carried the report (a Hyderabad paper's feed counts
    as Telangana even for a world story). Read place names from the headline if this misfiles too much.
    """
    counts = Counter(v for m in members for v in m[field]).most_common()
    shared = [v for v, c in counts if c * 2 >= len(members)] or [counts[0][0]]
    return ([v for v in shared if v not in generic] or shared)[:3]


def stories(articles: dict, lang: str) -> list:
    arts = sorted(((k, a) for k, a in articles.items() if a["l"] == lang), key=lambda ka: ka[1]["ts"])
    for _, a in arts:
        tag_sport(a)
    seen, kept = set(), []
    for k, a in arts:  # one outlet re-posting the same headline under a new link
        dup = (a["o"], a["t"].lower())
        if dup not in seen:
            seen.add(dup)
            kept.append((k, a))
    groups = defaultdict(list)
    for (k, a), g in zip(kept, cluster([a for _, a in kept])):
        groups[g].append((k, a))
    out = []
    for members in groups.values():
        only = [a for _, a in members]
        out.append({
            "id": members[0][0],
            "title": only[0]["t"],  # the first outlet's own headline, unchanged
            "time": only[-1]["ts"],
            "n": len({a["o"] for a in only}),
            "topics": ranked(only, "tp", {"top"}),
            "regions": ranked(only, "rg", {"india", "world"}),
            # a source repeats its headline only when it differs from the story's
            "sources": [{"o": a["o"], "u": a["u"], "ts": a["ts"], **({"t": a["t"]} if a["t"] != only[0]["t"] else {})}
                        for a in only[:8]],
        })
    out.sort(key=lambda s: s["time"], reverse=True)
    # A busy topic must not push a quiet one out of the file: every topic and region keeps its newest few.
    seen, kept = Counter(), []
    for i, story in enumerate(out):
        tags = [("t", t) for t in story["topics"]] + [("r", r) for r in story["regions"]]
        if i < MAX_STORIES or any(seen[tag] < PER_TAG for tag in tags):
            kept.append(story)
        seen.update(tags)
    return kept


def day_edition(articles: dict, day: dt.date) -> dict:
    """{language: stories} for one day in India: the stories the most outlets carried, then the latest."""
    start = dt.datetime.combine(day, dt.time(), IST)
    todays = {k: a for k, a in articles.items()
              if start <= dt.datetime.fromisoformat(a["ts"]) < start + dt.timedelta(days=1)}
    edition = {}
    for lang in sorted({a["l"] for a in todays.values()}):
        items = stories(todays, lang)
        items.sort(key=lambda s: (s["n"], s["time"]), reverse=True)
        edition[lang] = items[:DAY_STORIES]
    return edition


def archive(articles: dict, now: dt.datetime, root: Path) -> dict:
    """Save yesterday's edition once and drop the ones past KEEP_DAYS. Returns {"days": {day: {language: stories}}}.

    The site only carries 48 hours of articles forward, so a day that is not saved the day after is gone.
    ponytail: a day is saved as it stands on the first run after midnight in India; if the saved articles
    were lost that week the edition is thin. Check the window covers the whole day if that ever shows.
    """
    try:
        index = json.loads((root / "index.json").read_text())
    except (OSError, ValueError):
        index = {"days": {}}
    day = (now.astimezone(IST) - dt.timedelta(days=1)).date()
    if day.isoformat() not in index["days"]:
        edition = day_edition(articles, day)
        if edition:
            (root / day.isoformat()).mkdir(parents=True, exist_ok=True)
            for lang, items in edition.items():
                (root / day.isoformat() / f"{lang}.json").write_text(json.dumps(
                    {"lang": lang, "day": day.isoformat(), "stories": items}, ensure_ascii=False, separators=(",", ":")))
            index["days"][day.isoformat()] = {lang: len(items) for lang, items in edition.items()}
    oldest = (day - dt.timedelta(days=KEEP_DAYS)).isoformat()
    for old in [d for d in index["days"] if d < oldest]:
        shutil.rmtree(root / old, ignore_errors=True)
        del index["days"][old]
    root.mkdir(parents=True, exist_ok=True)
    (root / "index.json").write_text(json.dumps(index, separators=(",", ":")))
    return index


def load_state() -> dict:
    if SITE:
        # A failed download must not pass for "nothing saved": that would publish the site with two
        # days of stories gone. Only a 404, the very first run, means there is nothing yet.
        for wait in (0, 5, 20):
            time.sleep(wait)
            try:
                r = httpx.get(f"{SITE}/data/state.json", timeout=30, follow_redirects=True)
                if r.status_code == 200:
                    return r.json()
                if r.status_code == 404:
                    return {}
            except (httpx.HTTPError, ValueError):
                pass
        sys.exit("could not read the saved articles from the live site: keeping the site as it is")
    try:
        return json.loads((OUT / "state.json").read_text())
    except (OSError, ValueError):
        return {}


def main():
    now = dt.datetime.now(dt.timezone.utc)
    state = load_state()
    articles, feed_state = state.get("articles", {}), state.get("feeds", {})

    by_host = defaultdict(list)  # feeds of one host are fetched one after another
    for feed in FEEDS:
        by_host[urlsplit(feed[1]).hostname].append(feed)

    def host(feeds):
        return [(feed, *fetch(feed, feed_state.get(feed[1], {}))) for feed in feeds]

    with cf.ThreadPoolExecutor(12) as pool:
        results = [r for batch in pool.map(host, by_host.values()) for r in batch]

    failed = []
    for feed, status, entries in results:
        feed_state[feed[1]] = status
        if status["status"] not in (200, 304):
            failed.append({"outlet": feed[0], "url": feed[1], "status": status["status"]})
        for entry in entries:
            made = article(entry, feed, now)
            if made:
                merge(articles, *made)

    cutoff = (now - WINDOW).isoformat(timespec="seconds")
    articles = {k: a for k, a in articles.items() if a["ts"] >= cutoff}
    if not articles:
        sys.exit("no articles at all: keeping the site as it is")

    OUT.mkdir(parents=True, exist_ok=True)
    dump = lambda name, data: (OUT / name).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    langs = {}
    for lang in sorted({a["l"] for a in articles.values()}):
        items = stories(articles, lang)
        langs[lang] = len(items)
        dump(f"{lang}.json", {"lang": lang, "generated": now.isoformat(timespec="seconds"), "stories": items})
    dump("state.json", {"articles": articles, "feeds": feed_state})
    editions = archive(articles, now, OUT / "archive")  # the workflow keeps this folder on the archive branch
    dump("meta.json", {"generated": now.isoformat(timespec="seconds"), "window_hours": 48, "langs": langs,
                       "india": sorted(INDIA_REGIONS),
                       "feeds": {"total": len(FEEDS), "ok": len(FEEDS) - len(failed), "failed": failed},
                       "outlets": len({feed[0] for feed, status, _ in results if status["status"] in (200, 304)})})
    print(f"{len(FEEDS) - len(failed)}/{len(FEEDS)} feeds ok, {len(articles)} articles, stories per language: {langs}")
    print(f"earlier editions kept: {len(editions['days'])}")
    for f in failed:
        print(f"  skipped {f['status']}: {f['outlet']} {f['url']}")


if __name__ == "__main__":
    main()
