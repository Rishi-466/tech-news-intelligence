"""Pure pipeline logic: no network, no database, no models. Covered by tests/test_core.py."""
import hashlib
import html
import re
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

# --- URL normalisation and de-duplication -------------------------------------------------

TRACKING = re.compile(r"^(utm_.*|fbclid|gclid|mc_[ce]id|ref|ref_src|source|cmpid|ito|amp)$", re.I)


def normalise_url(url: str) -> str:
    """Canonical form used as the article key: same article, same string."""
    p = urlsplit(url.strip())
    host = (p.hostname or "").lower().removeprefix("www.")
    if p.port and p.port not in (80, 443):
        host += f":{p.port}"
    query = urlencode(sorted((k, v) for k, v in parse_qsl(p.query) if not TRACKING.match(k)))
    return urlunsplit(("https", host, p.path.rstrip("/") or "/", query, ""))


def url_hash(url: str) -> str:
    return hashlib.sha256(normalise_url(url).encode()).hexdigest()


def clean_text(raw: str, limit: int = 500) -> str:
    """Feed descriptions arrive as HTML. Keep a short plain-text lead only (never the article body)."""
    text = html.unescape(re.sub(r"<[^>]+>", " ", raw or ""))
    return re.sub(r"\s+", " ", text).strip()[:limit]


def simhash(text: str) -> int:
    """64-bit SimHash over word 3-shingles; near-identical texts differ in a few bits."""
    words = re.findall(r"\w+", text.lower())
    shingles = [" ".join(words[i:i + 3]) for i in range(max(1, len(words) - 2))]
    counts = [0] * 64
    for s in shingles:
        h = int.from_bytes(hashlib.blake2b(s.encode(), digest_size=8).digest(), "big")
        for bit in range(64):
            counts[bit] += 1 if h >> bit & 1 else -1
    return sum(1 << bit for bit in range(64) if counts[bit] > 0)


def hamming(a: int, b: int) -> int:
    return bin((a ^ b) & (2**64 - 1)).count("1")  # mask: Postgres stores it signed


NEAR_DUP_BITS = 3  # same outlet re-posting the same item under a new URL

# --- Clustering ---------------------------------------------------------------------------

# Untuned: chosen by eye on live feeds, not yet measured against the plan's clustering golden set.
CLUSTER_THRESHOLD = 0.72
STOP = {"the", "and", "for", "with", "from", "how", "why", "what", "new", "this", "that", "its",
        "are", "will", "has", "have", "you", "your", "can", "now", "india", "indian"}
NUMBER = re.compile(r"\d[\d,.]*\d|\d")


def norm_number(tok: str) -> str:
    return tok.replace(",", "").rstrip(".")


def key_tokens(text: str) -> set:
    """Numbers and capitalised names in a title: the 'shared entity or number' half of the rule."""
    names = {w.lower() for w in re.findall(r"\b[A-Za-z][\w&-]{2,}", text) if any(c.isupper() for c in w)}
    return (names - STOP) | {norm_number(n) for n in NUMBER.findall(text)}


def pick_story(candidates, tokens: set, threshold: float = CLUSTER_THRESHOLD):
    """candidates: (story_id, cosine_similarity, title) of recent articles, any order.
    Returns the story of the most similar article that also shares a name or number, else None."""
    for story_id, sim, title in sorted(candidates, key=lambda c: -c[1]):
        if sim < threshold:
            return None
        if tokens & key_tokens(title):
            return story_id
    return None


# --- Checks on machine-written text -------------------------------------------------------

NUMBER_WORDS = set("two three four five six seven eight nine ten eleven twelve twenty thirty forty fifty sixty "
                   "seventy eighty ninety hundred thousand lakh crore million billion trillion half double triple "
                   "dozen twice".split())
# Sentence openers that are not names. Kept short on purpose: anything else capitalised must be in the source.
OPENERS = set("the a an it its this that these those they their he she we there however but and in on at as for "
              "with by from to after before while when if under over about".split())


def unsupported(output: str, source: str) -> list:
    """Numbers (digits or words) and capitalised names in the output that do not occur in the source.
    This catches invented figures and names only. It cannot catch a wrong claim made of supported words."""
    src_numbers = {norm_number(n) for n in NUMBER.findall(source)}
    src_words = {w.lower() for w in re.findall(r"[\w&-]+", source)}
    bad = [n for n in NUMBER.findall(output) if norm_number(n) not in src_numbers]
    return bad + [w for w in re.findall(r"\b[A-Za-z][\w&-]*", output)
                  if (w[0].isupper() or w.lower() in NUMBER_WORDS) and w.lower() not in src_words | OPENERS]


def copies(output: str, sources, run: int = 8) -> bool:
    """True if the output repeats `run` consecutive words of any source text.
    We may show our own words only, not an outlet's sentences."""
    out = re.findall(r"\w+", output.lower())
    run = min(run, len(out))  # a short output must not be a slice of a source either
    grams = {" ".join(out[i:i + run]) for i in range(len(out) - run + 1)}
    return any(g in " ".join(re.findall(r"\w+", s.lower())) for s in sources for g in grams)


# Devanagari and Telugu digits -> ASCII, so "२०" and "20" compare equal.
DIGITS = str.maketrans("०१२३४५६७८९౦౧౨౩౪౫౬౭౮౯", "01234567890123456789")


SCRIPT = {"hi": re.compile(r"[\u0900-\u097F]"), "te": re.compile(r"[\u0C00-\u0C7F]")}


def in_script(text: str, lang: str) -> bool:
    """A 'translation' with no character of the target script is untranslated text. Never publish it."""
    return bool(SCRIPT[lang].search(text))


def numbers_preserved(english: str, translated: str) -> bool:
    """Every number in the English text must appear in the translation (and none may be added)."""
    def nums(t):
        return sorted(norm_number(n) for n in NUMBER.findall(t.translate(DIGITS)))
    return nums(english) == nums(translated)


# --- Instant status (code only) -----------------------------------------------------------

def instant_status(members) -> dict:
    """members: (source_name, kind) per article in the story; kind is 'news' or 'official'.
    Week 1 has no verification, so the only keys used are single_source and multi_source.
    ponytail: distinct outlet names stand in for 'independent' outlets; two outlets running the
    same wire copy count as two. Fix when the verification stage lands."""
    n = len({name for name, kind in members if kind == "news"})
    return {"key": "multi_source" if n >= 2 else "single_source", "n": n,
            "official": any(kind == "official" for _, kind in members)}


# --- Fixed string table -------------------------------------------------------------------
# Labels are stored as keys and looked up here; they are never machine-translated at run time.
# TODO(fluent review needed): the "hi" and "te" strings below were drafted without a verified
# fluent reviewer. A Hindi speaker and a Telugu speaker must check them before they count as
# launch quality (plan 4.2 and 4.3).
STRINGS = {
    "en": {
        "title": "Tech News Intelligence",
        "single_source": "Single report",
        "multi_source": "Reported by {n} outlets",
        "official": "Includes an official source (not yet checked against the story)",
        "official_tag": "official source",
        "ai_label": "AI-generated summary from an untuned baseline model. It can be wrong. Check the sources.",
        "sources": "Sources",
        "summary_pending": "the outlet's own headline. No checked summary yet.",
        "translation_pending": "Translation pending. Showing English.",
        "mt_notice": "",
        "ai_tag": "AI summary",
        "latest": "Latest",
        "all": "All stories",
        "several": "Several outlets",
        "checked": "Feeds checked {t}",
        "stale": "The feed reader is not running. These are the last stories it published.",
        "empty": "No stories yet.",
        "footer": "Non-commercial student research project. Not investment advice.",
    },
    "hi": {
        "title": "टेक न्यूज़ इंटेलिजेंस",
        "single_source": "एकल रिपोर्ट",
        "multi_source": "{n} समाचार संस्थानों ने रिपोर्ट किया",
        "official": "आधिकारिक स्रोत शामिल है (ख़बर से अभी मिलान नहीं किया गया)",
        "official_tag": "आधिकारिक स्रोत",
        "ai_label": "बिना प्रशिक्षण वाले बेसलाइन मॉडल से एआई द्वारा तैयार सारांश। यह ग़लत हो सकता है। स्रोत देखें।",
        "sources": "स्रोत",
        "summary_pending": "संस्थान का अपना शीर्षक। जाँचा हुआ सारांश अभी नहीं है।",
        "translation_pending": "अनुवाद लंबित है। अंग्रेज़ी दिखाई जा रही है।",
        "mt_notice": "अस्थायी बेसलाइन मॉडल से मशीन अनुवाद। अभी किसी भाषा-जानकार ने इसकी समीक्षा नहीं की है।",
        "ai_tag": "एआई सारांश",
        "latest": "ताज़ा ख़बरें",
        "all": "सभी ख़बरें",
        "several": "कई संस्थान",
        "checked": "फ़ीड की पिछली जाँच: {t}",
        "stale": "फ़ीड रीडर अभी चल नहीं रहा है। ये उसकी आख़िरी प्रकाशित ख़बरें हैं।",
        "empty": "अभी कोई ख़बर नहीं है।",
        "footer": "गैर-व्यावसायिक छात्र शोध परियोजना। यह निवेश सलाह नहीं है।",
    },
    "te": {
        "title": "టెక్ న్యూస్ ఇంటెలిజెన్స్",
        "single_source": "ఒకే నివేదిక",
        "multi_source": "{n} వార్తా సంస్థలు నివేదించాయి",
        "official": "అధికారిక మూలం ఉంది (వార్తతో ఇంకా సరిపోల్చలేదు)",
        "official_tag": "అధికారిక మూలం",
        "ai_label": "శిక్షణ ఇవ్వని బేస్‌లైన్ మోడల్‌తో AI రూపొందించిన సారాంశం. ఇది తప్పు కావచ్చు. మూలాలను చూడండి.",
        "sources": "మూలాలు",
        "summary_pending": "సంస్థ సొంత శీర్షిక. తనిఖీ చేసిన సారాంశం ఇంకా లేదు.",
        "translation_pending": "అనువాదం పెండింగ్‌లో ఉంది. ఇంగ్లీష్ చూపబడుతోంది.",
        "mt_notice": "తాత్కాలిక బేస్‌లైన్ మోడల్‌తో చేసిన యంత్ర అనువాదం. భాష తెలిసినవారు ఇంకా సమీక్షించలేదు.",
        "ai_tag": "AI సారాంశం",
        "latest": "తాజా వార్తలు",
        "all": "అన్ని వార్తలు",
        "several": "పలు సంస్థలు",
        "checked": "ఫీడ్‌ల చివరి తనిఖీ: {t}",
        "stale": "ఫీడ్ రీడర్ ప్రస్తుతం నడవడం లేదు. ఇవి అది చివరిగా ప్రచురించిన వార్తలు.",
        "empty": "ఇంకా వార్తలు లేవు.",
        "footer": "వాణిజ్యేతర విద్యార్థి పరిశోధన ప్రాజెక్ట్. ఇది పెట్టుబడి సలహా కాదు.",
    },
}
LANGS = list(STRINGS)
