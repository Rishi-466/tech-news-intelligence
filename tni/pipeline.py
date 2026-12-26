"""Week-1 write path, one process:
poll feeds -> normalise + dedup -> cluster -> summarise -> publish English -> translate Hindi, Telugu.

    python -m tni.pipeline          run until interrupted
    python -m tni.pipeline stats    print source health, counts and measured latencies

ponytail: the database rows are the queue (stories.needs_summary, missing story_texts rows) and
one loop does every stage. Move to the plan's job table with FOR UPDATE SKIP LOCKED when a
second worker is needed.
"""
import calendar
import os
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path

import feedparser
import httpx
import psycopg
from psycopg.rows import dict_row

from . import core
from .feeds import FEEDS

DSN = os.environ.get("TNI_DSN", "postgresql://tni:tni@127.0.0.1:54329/tni")
# The plan asks for an honest User-Agent with a contact URL. Set one here before any public run.
USER_AGENT = os.environ.get("TNI_USER_AGENT", "tech-news-feed-reader/0.1 (RSS reader; non-commercial research)")
POLL_SECONDS = {"news": 120, "official": 300}
WINDOW = timedelta(hours=72)  # clustering window; older feed items are ignored
BATCH = 8

EMBEDDER = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
# TEMPORARY BASELINE, untuned. The plan's week-2 fine-tuned summariser replaces it.
SUMMARISER = "Qwen/Qwen2.5-1.5B-Instruct"
# TEMPORARY BASELINE. The plan names IndicTrans2, whose Hugging Face checkpoints are gated and
# were not accessible on the build machine. NLLB-200 (CC-BY-NC 4.0) stands in until access is granted.
TRANSLATOR = "facebook/nllb-200-distilled-600M"
NLLB_CODE = {"hi": "hin_Deva", "te": "tel_Telu"}

RULES = ("Use only facts stated in the reports. Do not add names, numbers, causes or opinions. "
         "Use your own wording, not the reports' sentences. Sentence case. Reply with the text only.")
ASK = {
    "headline": (12, 32, "Write one neutral news headline of at most 12 words for the reports below. " + RULES),
    "explanation": (40, 80, "Explain the news in the reports below to a general reader in one or two plain "
                            "sentences, at most 40 words. " + RULES),
}


def log(msg):
    print(f"{datetime.now():%H:%M:%S} {msg}", flush=True)


# --- models -------------------------------------------------------------------------------

class Models:
    def __init__(self):
        import torch
        from sentence_transformers import SentenceTransformer
        from transformers import AutoModelForCausalLM, AutoModelForSeq2SeqLM, AutoTokenizer
        self.torch = torch
        self.dev = "mps" if torch.backends.mps.is_available() else "cpu"
        self.embedder = SentenceTransformer(EMBEDDER, device=self.dev)
        self.s_tok = AutoTokenizer.from_pretrained(SUMMARISER)
        # Half precision keeps the model near 3 GB; in float32 this process grew to 12 GB and swapped.
        self.s_model = AutoModelForCausalLM.from_pretrained(SUMMARISER, dtype=torch.float16).to(self.dev).eval()
        self.t_tok = AutoTokenizer.from_pretrained(TRANSLATOR, src_lang="eng_Latn")
        self.t_model = AutoModelForSeq2SeqLM.from_pretrained(TRANSLATOR).to(self.dev).eval()

    def embed(self, texts):
        return self.embedder.encode(texts, normalize_embeddings=True, batch_size=32)

    def write(self, conversations, max_new_tokens):
        """Greedy decoding only: sampling made the baseline invent facts.
        One prompt at a time: half precision with batch padding produced empty output on Apple MPS."""
        texts = []
        for conv in conversations:
            enc = self.s_tok.apply_chat_template(conv, add_generation_prompt=True, return_tensors="pt",
                                                 return_dict=True).to(self.dev)
            with self.torch.inference_mode():
                out = self.s_model.generate(**enc, max_new_tokens=max_new_tokens, do_sample=False)
            text = self.s_tok.decode(out[0, enc.input_ids.shape[1]:], skip_special_tokens=True)
            texts.append((text.strip().splitlines() or [""])[0].strip('" '))
        return texts

    def translate(self, sentences, lang):
        enc = self.t_tok(sentences, return_tensors="pt", padding=True, truncation=True, max_length=256).to(self.dev)
        with self.torch.inference_mode():
            out = self.t_model.generate(**enc, num_beams=4, max_new_tokens=160,
                                        forced_bos_token_id=self.t_tok.convert_tokens_to_ids(NLLB_CODE[lang]))
        return [t.strip() for t in self.t_tok.batch_decode(out, skip_special_tokens=True)]


# --- stage 1-4: poll, normalise, dedup, cluster -------------------------------------------

def fetch(src):
    """One conditional GET. Returns (source, status code or None, error or None, entries)."""
    headers = {"User-Agent": USER_AGENT}
    if src["etag"]:
        headers["If-None-Match"] = src["etag"]
    if src["last_modified"]:
        headers["If-Modified-Since"] = src["last_modified"]
    try:
        r = httpx.get(src["url"], headers=headers, timeout=20, follow_redirects=True)
    except httpx.HTTPError as e:
        return src, None, f"{type(e).__name__}: {e}"[:200], []
    if r.status_code == 304:
        return src, 304, None, []
    if r.status_code != 200:
        return src, r.status_code, f"HTTP {r.status_code}", []
    src["etag"], src["last_modified"] = r.headers.get("etag"), r.headers.get("last-modified")
    return src, 200, None, feedparser.parse(r.content).entries


def poll(conn, models) -> int:
    """Fetch every due source, store new articles and attach each to a story. Returns articles added."""
    due = conn.execute("SELECT * FROM sources WHERE next_poll_at <= now()").fetchall()
    if not due:
        return 0
    seen_at = datetime.now(timezone.utc)  # latency is measured from here
    with ThreadPoolExecutor(8) as pool:  # one request per source per poll interval: the rate limit
        results = list(pool.map(fetch, due))

    found = {}
    for src, status, error, entries in results:
        if error:
            # 403 means the publisher blocks us: the feed is left out, not worked around.
            # Anything else backs off exponentially (the circuit breaker), capped at 64 intervals.
            conn.execute(
                """UPDATE sources SET last_status = %s, last_error = %s, fail_count = fail_count + 1,
                   next_poll_at = CASE WHEN %s THEN 'infinity'::timestamptz
                                  ELSE now() + make_interval(secs => %s * power(2, least(fail_count, 6))) END
                   WHERE id = %s""",
                (status, error, status == 403, POLL_SECONDS[src["kind"]], src["id"]))
            log(f"feed failed: {src['name']}: {error}" + (" (left out)" if status == 403 else ""))
            continue
        conn.execute(
            """UPDATE sources SET etag = %s, last_modified = %s, last_status = %s, last_error = NULL, fail_count = 0,
               last_ok_at = now(), next_poll_at = now() + make_interval(secs => %s) WHERE id = %s""",
            (src["etag"], src["last_modified"], status, POLL_SECONDS[src["kind"]], src["id"]))
        for e in entries:
            title, url = core.clean_text(e.get("title", ""), 300), e.get("link", "")
            if not title or not url.startswith(("http://", "https://")):
                continue
            stamp = e.get("published_parsed") or e.get("updated_parsed")
            pub = datetime.fromtimestamp(calendar.timegm(stamp), timezone.utc) if stamp else None
            if pub and pub < seen_at - WINDOW:
                continue
            desc = core.clean_text(e.get("summary", ""))
            found.setdefault(core.url_hash(url), dict(src=src, url=url, title=title, desc=desc, pub=pub,
                                                      simhash=core.simhash(f"{title} {desc}")))

    known = {r["url_hash"] for r in conn.execute(
        "SELECT url_hash FROM articles WHERE url_hash = ANY(%s)", (list(found),))}
    recent = {}  # source id -> simhashes, to drop the same outlet re-posting an item under a new URL
    for r in conn.execute("SELECT source_id, simhash FROM articles WHERE first_seen_at > now() - %s", (WINDOW,)):
        recent.setdefault(r["source_id"], []).append(r["simhash"])
    fresh = []
    for h, a in found.items():
        hashes = recent.setdefault(a["src"]["id"], [])
        if h in known or any(core.hamming(a["simhash"], s) <= core.NEAR_DUP_BITS for s in hashes):
            continue
        hashes.append(a["simhash"])
        fresh.append({**a, "hash": h})
    if not fresh:
        return 0

    fresh.sort(key=lambda a: a["pub"] or seen_at)  # oldest first, so stories form in publication order
    vectors = models.embed([f"{a['title']}. {a['desc']}" for a in fresh])
    for a, vec in zip(fresh, vectors):
        v = "[" + ",".join(f"{x:.6f}" for x in vec) + "]"
        # ponytail: exact scan over 72 hours of articles; add an HNSW index when this gets slow.
        near = conn.execute(
            """SELECT story_id, 1 - (embedding <=> %s::vector) AS sim, title FROM articles
               WHERE first_seen_at > now() - %s ORDER BY embedding <=> %s::vector LIMIT 5""", (v, WINDOW, v)).fetchall()
        story = core.pick_story([(n["story_id"], n["sim"], n["title"]) for n in near], core.key_tokens(a["title"]))
        if story is None:
            story = conn.execute("INSERT INTO stories DEFAULT VALUES RETURNING id").fetchone()["id"]
        elif a["src"]["kind"] == "news":
            # The summariser reads up to three reports, so a story is rewritten until it has three.
            conn.execute(
                """UPDATE stories SET needs_summary = true WHERE id = %s AND 3 > (
                   SELECT count(*) FROM articles x JOIN sources s ON s.id = x.source_id
                   WHERE x.story_id = %s AND s.kind = 'news')""", (story, story))
        signed = a["simhash"] - (1 << 64) if a["simhash"] >> 63 else a["simhash"]
        conn.execute(
            """INSERT INTO articles (source_id, story_id, url, url_hash, title, description, lang, pub_at,
                                     first_seen_at, simhash, embedding)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::vector)""",
            (a["src"]["id"], story, a["url"], a["hash"], a["title"], a["desc"], a["src"]["lang"], a["pub"],
             seen_at, signed, v))
    log(f"poll: {len(due)} sources, {len(fresh)} new articles")
    return len(fresh)


# --- stage 5-7: summarise, check, publish English -----------------------------------------

def rejection(text, limit, sources):
    """Why a model output may not be published, or '' if it may."""
    if not text:
        return "empty output"
    if len(text.split()) > limit:
        return f"longer than {limit} words"
    bad = core.unsupported(text, " ".join(sources))
    if bad:
        return "these words or numbers are not in the reports: " + ", ".join(bad)
    if core.copies(text, sources):
        return "it copies a report's wording"
    return ""


def summarise(conn, models) -> int:
    """Newest stories with a news report first."""
    stories = conn.execute(
        """SELECT st.id FROM stories st WHERE st.needs_summary AND EXISTS (
               SELECT 1 FROM articles a JOIN sources s ON s.id = a.source_id
               WHERE a.story_id = st.id AND s.kind = 'news')
           ORDER BY st.id DESC LIMIT %s""", (BATCH,)).fetchall()
    if not stories:
        return 0
    jobs = []
    # Every feed is English today. A non-English feed first needs the plan's Indic-to-English step.
    for st in stories:
        reports = conn.execute(
            """SELECT a.title, a.description FROM articles a JOIN sources s ON s.id = a.source_id
               WHERE a.story_id = %s AND s.kind = 'news'
               ORDER BY a.first_seen_at, a.id LIMIT 3""", (st["id"],)).fetchall()
        user = "\n\n".join(f"Report {i}\nTitle: {r['title']}\nDescription: {r['description']}"
                           for i, r in enumerate(reports, 1))
        jobs.append(dict(id=st["id"], user=user, sources=[t for r in reports for t in (r["title"], r["description"]) if t]))

    # One attempt. A retry that told the model why it was rejected made it write about the
    # rejection, so a failed check goes straight to "summary pending".
    for field, (limit, max_tokens, system) in ASK.items():
        convs = [[{"role": "system", "content": system}, {"role": "user", "content": j["user"]}] for j in jobs]
        for j, out in zip(jobs, models.write(convs, max_tokens)):
            j[field], j[field + "_why"] = out, rejection(out, limit, j["sources"])

    for j in jobs:
        why = "; ".join(f"{f}: {j[f + '_why']}" for f in ASK if j[f + "_why"])
        head, expl = (None, None) if why else (j["headline"], j["explanation"])
        # Unchanged text keeps its row, so existing translations stay valid.
        conn.execute(
            """INSERT INTO story_texts (story_id, lang, headline, explanation, model, fail_reason)
               VALUES (%s, 'en', %s, %s, %s, %s)
               ON CONFLICT (story_id, lang) DO UPDATE SET headline = EXCLUDED.headline,
                   explanation = EXCLUDED.explanation, model = EXCLUDED.model,
                   fail_reason = EXCLUDED.fail_reason, published_at = now()
               WHERE (story_texts.headline, story_texts.explanation) IS DISTINCT FROM (EXCLUDED.headline, EXCLUDED.explanation)""",
            (j["id"], head, expl, SUMMARISER, why or None))
        conn.execute("UPDATE stories SET needs_summary = false WHERE id = %s", (j["id"],))
    ok = sum(1 for j in jobs if not any(j[f + "_why"] for f in ASK))
    log(f"summarise: {len(jobs)} stories, {ok} passed the checks, {len(jobs) - ok} left as 'summary pending'")
    return len(jobs)


# --- stage 8: translate our own words -----------------------------------------------------

def translate(conn, models) -> int:
    done = 0
    for lang in NLLB_CODE:
        rows = conn.execute(
            """SELECT e.story_id, e.headline, e.explanation FROM story_texts e
               WHERE e.lang = 'en' AND e.headline IS NOT NULL AND NOT EXISTS (
                   SELECT 1 FROM story_texts t WHERE t.story_id = e.story_id AND t.lang = %s
                   AND t.published_at >= e.published_at)
               ORDER BY e.published_at DESC LIMIT %s""", (lang, BATCH)).fetchall()
        if not rows:
            continue
        # One sentence per input line: the translator drops sentences from longer inputs.
        parts = [(r, [r["headline"]] + re.split(r"(?<=[.!?])\s+", r["explanation"])) for r in rows]
        flat = models.translate([s for _, sentences in parts for s in sentences], lang)
        for r, sentences in parts:
            out, flat = flat[:len(sentences)], flat[len(sentences):]
            head, expl = out[0], " ".join(out[1:])
            why = None
            if not all(core.in_script(t, lang) for t in out):
                why = "output is not in the target script"
            elif not core.numbers_preserved(f"{r['headline']} {r['explanation']}", f"{head} {expl}"):
                why = "numbers changed in translation"
            # ponytail: names are not checked; that needs the plan's Latin-script glossary (week 2).
            conn.execute(
                """INSERT INTO story_texts (story_id, lang, headline, explanation, model, fail_reason)
                   VALUES (%s, %s, %s, %s, %s, %s)
                   ON CONFLICT (story_id, lang) DO UPDATE SET headline = EXCLUDED.headline,
                       explanation = EXCLUDED.explanation, model = EXCLUDED.model,
                       fail_reason = EXCLUDED.fail_reason, published_at = now()""",
                (r["story_id"], lang, None if why else head, None if why else expl, TRANSLATOR, why))
            done += 1
    if done:
        log(f"translate: {done} texts")
    return done


# --- run ----------------------------------------------------------------------------------

def connect():
    conn = psycopg.connect(DSN, autocommit=True, row_factory=dict_row)
    conn.execute((Path(__file__).parent / "schema.sql").read_text())
    for name, url, kind, lang in FEEDS:
        conn.execute("""INSERT INTO sources (name, url, kind, lang) VALUES (%s, %s, %s, %s)
                        ON CONFLICT (url) DO UPDATE SET name = EXCLUDED.name, kind = EXCLUDED.kind""",
                     (name, url, kind, lang))
    return conn


def run():
    conn = connect()
    log("loading models")
    models = Models()
    log(f"models ready on {models.dev}; polling {len(FEEDS)} feeds")
    while True:
        # English for new stories always goes before translations; each step is one small batch,
        # so a new poll is never stuck behind a long backlog.
        try:
            if conn.closed:
                conn = connect()
            worked = poll(conn, models) + summarise(conn, models)
            worked += translate(conn, models)
        except Exception as e:
            # One bad feed item or a dropped database connection must not stop the feed.
            # ponytail: retries the same step forever; add a per-story failure count if one story keeps raising.
            log(f"error, retrying in 30 s: {type(e).__name__}: {e}"[:300])
            time.sleep(30)
            continue
        if not worked:
            time.sleep(5)


STATS = """
WITH s AS (
    SELECT st.id,
           min(a.first_seen_at) FILTER (WHERE src.kind = 'news') AS seen,
           min(a.pub_at) FILTER (WHERE src.kind = 'news') AS pub,
           count(DISTINCT src.name) FILTER (WHERE src.kind = 'news') AS outlets
    FROM stories st JOIN articles a ON a.story_id = st.id JOIN sources src ON src.id = a.source_id
    GROUP BY st.id
), t AS (
    SELECT s.*, e.headline IS NOT NULL AS summarised,
           extract(epoch FROM e.first_published_at - s.seen) AS en_s,
           extract(epoch FROM greatest(e.first_published_at, hi.first_published_at, te.first_published_at) - s.seen) AS all_s,
           hi.headline IS NOT NULL AND te.headline IS NOT NULL AS translated
    FROM s JOIN story_texts e ON e.story_id = s.id AND e.lang = 'en'
    LEFT JOIN story_texts hi ON hi.story_id = s.id AND hi.lang = 'hi'
    LEFT JOIN story_texts te ON te.story_id = s.id AND te.lang = 'te'
    WHERE s.seen >= %s
)
SELECT count(*) AS published_stories,
       count(*) FILTER (WHERE outlets >= 2) AS multi_outlet_stories,
       count(*) FILTER (WHERE summarised) AS with_summary,
       count(*) FILTER (WHERE NOT summarised) AS summary_pending,
       count(*) FILTER (WHERE translated) AS in_all_three_languages,
       round(percentile_cont(0.5) WITHIN GROUP (ORDER BY en_s)::numeric, 1) AS en_p50_s,
       round(percentile_cont(0.95) WITHIN GROUP (ORDER BY en_s)::numeric, 1) AS en_p95_s,
       round(max(en_s)::numeric, 1) AS en_max_s,
       round((percentile_cont(0.5) WITHIN GROUP (ORDER BY all_s) FILTER (WHERE translated))::numeric, 1) AS all3_p50_s,
       round((percentile_cont(0.95) WITHIN GROUP (ORDER BY all_s) FILTER (WHERE translated))::numeric, 1) AS all3_p95_s,
       round((max(all_s) FILTER (WHERE translated))::numeric, 1) AS all3_max_s,
       round((percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM seen - pub)))::numeric / 60, 1) AS feed_delay_p50_min
FROM t
"""


def stats(since="-infinity"):
    """Latency = first time a language was published minus the poll that first saw the story's
    first news report. Pass an ISO timestamp to count only stories first seen after it."""
    conn = connect()
    print("sources (last poll):")
    for r in conn.execute("SELECT name, kind, last_status, last_error, last_ok_at FROM sources ORDER BY kind, name"):
        print(f"  {r['kind']:8} {r['name']:26} {r['last_status'] or '-'} {r['last_error'] or 'ok'}")
    counts = conn.execute(
        """SELECT (SELECT count(*) FROM articles) AS articles,
                  (SELECT count(*) FROM articles a JOIN sources s ON s.id = a.source_id WHERE s.kind = 'news') AS news_articles,
                  (SELECT count(*) FROM stories) AS stories,
                  (SELECT count(*) FROM story_texts WHERE lang <> 'en' AND headline IS NULL) AS translations_rejected""").fetchone()
    print("totals:", dict(counts))
    print(f"stories first seen since {since}:")
    for k, v in conn.execute(STATS, (since,)).fetchone().items():
        print(f"  {k:24} {v}")


if __name__ == "__main__":
    if sys.argv[1:2] == ["stats"]:
        stats(*sys.argv[2:3])
    else:
        run()
