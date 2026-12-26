"""Read path: serves published items per language and the built page. Never runs a model."""
import os
from pathlib import Path

import psycopg
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from psycopg.rows import dict_row

from .core import LANGS, STRINGS, instant_status

DSN = os.environ.get("TNI_DSN", "postgresql://tni:tni@127.0.0.1:54329/tni")
DIST = Path(__file__).parent.parent / "web" / "dist"
app = FastAPI(title="Tech News Intelligence")

# A story is listed once its English row exists and it has at least one news outlet.
# A translation is used only if it is at least as new as the English text it was made from.
FEED_SQL = """
SELECT st.id, e.headline AS en_headline, e.explanation AS en_explanation, e.model AS en_model,
       t.headline AS t_headline, t.explanation AS t_explanation, t.model AS t_model,
       m.members, m.latest
FROM stories st
JOIN story_texts e ON e.story_id = st.id AND e.lang = 'en'
LEFT JOIN story_texts t ON t.story_id = st.id AND t.lang = %s AND t.lang <> 'en'
     AND t.headline IS NOT NULL AND t.published_at >= e.published_at
JOIN LATERAL (
    SELECT json_agg(json_build_object('outlet', s.name, 'kind', s.kind, 'title', a.title, 'url', a.url,
                                      'lang', a.lang, 'time', coalesce(a.pub_at, a.first_seen_at))
                    ORDER BY a.first_seen_at, a.id) AS members,
           -- newest outlet report; a feed date in the future cannot pin a story to the top
           max(least(coalesce(a.pub_at, a.first_seen_at), a.first_seen_at)) FILTER (WHERE s.kind = 'news') AS latest
    FROM articles a JOIN sources s ON s.id = a.source_id WHERE a.story_id = st.id
) m ON m.latest IS NOT NULL
ORDER BY m.latest DESC LIMIT 60
"""


@app.get("/feed/{lang}.json")
def feed(lang: str):
    if lang not in LANGS:
        raise HTTPException(404, "unknown language")
    strings = STRINGS[lang]
    with psycopg.connect(DSN, row_factory=dict_row) as conn:
        rows = conn.execute(FEED_SQL, (lang,)).fetchall()
        # when the reader last got an answer from any feed: the page shows it, so a stopped reader is visible
        checked = conn.execute("SELECT max(last_ok_at) AS t FROM sources").fetchone()["t"]
    items = []
    for r in rows:
        status = instant_status([(m["outlet"], m["kind"]) for m in r["members"]])
        translated = lang != "en" and r["t_headline"] is not None
        items.append({
            "id": r["id"],
            "updated": r["latest"],
            # Our own words. None when the summary failed its checks: the page shows "summary pending".
            "headline": r["t_headline"] if translated else r["en_headline"],
            "explanation": r["t_explanation"] if translated else r["en_explanation"],
            "text_lang": lang if translated else "en",
            "translation_pending": lang != "en" and not translated and r["en_headline"] is not None,
            "models": [r["en_model"]] + ([r["t_model"]] if translated else []),
            "status": {**status, "label": strings[status["key"]].format(n=status["n"])},
            # Outlet headlines are shown exactly as published: untranslated, as links.
            "sources": r["members"],
        })
    return {"lang": lang, "langs": LANGS, "strings": strings, "checked": checked, "items": items}


if DIST.is_dir():
    app.mount("/", StaticFiles(directory=DIST, html=True))
