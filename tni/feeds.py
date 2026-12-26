"""Feeds from docs/PLAN.md section 3.3 that answered when probed. (name, url, kind, language).

Left out on purpose:
- Gadgets360, The Ken, Techlusive, 91mobiles, HT Tech (403 in the plan), Entrackr, Digit (404).
- Gizbot Telugu: the plan gives no feed URL and the host returned 403 to this reader. Not worked around.
- Hacker News: the plan calls it a discovery signal only; it is not an outlet.
- arXiv cs.AI: research claims are a later phase.
- MeitY: its feed holds no items; PIB carries MeitY releases.
"""
FEEDS = [
    ("Inc42", "https://inc42.com/feed/", "news", "en"),
    ("YourStory", "https://yourstory.com/feed", "news", "en"),
    ("MediaNama", "https://www.medianama.com/feed/", "news", "en"),
    ("Analytics India Magazine", "https://analyticsindiamag.com/feed/", "news", "en"),
    ("Economic Times Tech", "https://economictimes.indiatimes.com/rssfeeds/13357270.cms", "news", "en"),
    ("The Indian Express", "https://indianexpress.com/section/technology/feed/", "news", "en"),
    ("The Hindu", "https://www.thehindu.com/sci-tech/technology/feeder/default.rss", "news", "en"),
    ("Mint", "https://www.livemint.com/rss/technology", "news", "en"),
    ("Business Standard", "https://www.business-standard.com/rss/technology-108.rss", "news", "en"),
    ("TechCrunch", "https://techcrunch.com/feed/", "news", "en"),
    ("Ars Technica", "https://feeds.arstechnica.com/arstechnica/index", "news", "en"),
    ("The Verge", "https://www.theverge.com/rss/index.xml", "news", "en"),
    # Allow-listed official sources. They never count as outlets.
    ("TRAI", "https://trai.gov.in/rss.xml", "official", "en"),
    ("SEBI", "https://www.sebi.gov.in/sebirss.xml", "official", "en"),
    ("RBI press releases", "https://rbi.org.in/pressreleases_rss.xml", "official", "en"),
    ("RBI notifications", "https://rbi.org.in/notifications_rss.xml", "official", "en"),
    ("PIB", "https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3", "official", "en"),
    ("BSE notices", "https://www.bseindia.com/data/xml/notices.xml", "official", "en"),
    ("NSE announcements", "https://nsearchives.nseindia.com/content/RSS/Online_announcements.xml", "official", "en"),
    ("OpenAI", "https://openai.com/news/rss.xml", "official", "en"),
    ("Google blog", "https://blog.google/rss/", "official", "en"),
    ("GitHub blog", "https://github.blog/feed/", "official", "en"),
]
