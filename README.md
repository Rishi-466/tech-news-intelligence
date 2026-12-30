# Tech News Intelligence

Two things live in this repository:

1. **A live news site that costs nothing to run**: <https://rishi-466.github.io/tech-news-intelligence/>. Headlines from publisher feeds in 14 languages, grouped into stories, with topic, region and search filters, saved earlier days, light and dark themes, and a panel for asking about a story. The same site answers at <https://news.rishikas.cv> through the Worker in `worker/`, which also asks GitHub for a rebuild every 20 minutes (GitHub's own schedule did not fire for hours on this repository). It is described under [The live site](#the-live-site).
2. **The week-1 experiment it grew from**: a pipeline that writes its own summaries and translations with small models on one laptop. It is not deployed. It is described under [What works today](#what-works-today), and everything after that section is the plan for it: targets and estimates, not results. The full plan is in [docs/PLAN.md](docs/PLAN.md).

## The live site

A GitHub Actions workflow runs about every 20 minutes. It reads the feeds, writes one JSON file per language and republishes the page on GitHub Pages. There is no server, no database and no API key, and both services are free for a public repository. The one model is the free one behind the Ask panel, described below.

### How it works

1. `tni/catalogue.py` lists 961 RSS feeds from 302 outlets, under 77 topics and 80 regions. Every feed was fetched and checked for recent items before it was added. Each feed carries a language, a topic and a region, taken from the section of the outlet it belongs to (for example The Hindu's Telangana feed, or BBC Sport's cricket feed).
2. `tni/static.py` fetches every feed with `ETag` and `If-Modified-Since`, one feed at a time per publisher. It keeps the headline, link, outlet and time. No article text and no images.
3. It reads the previous run's articles back from the live site, adds the new ones and drops anything older than 48 hours. This is the only state, so nothing is stored anywhere else.
4. Within each language, a report joins the story of the most similar earlier headline from the last 36 hours (TF-IDF cosine of 0.5 or more), or starts a new story. A story shows how many distinct outlets carry it.
5. The page shows the stories the most outlets carried in the last day first, then the latest. A reader can pick a language, a topic, a region, or search the headlines. Every headline links to the publisher.

### What a reader can do

- **Light and dark.** The page follows the device until the reader picks one; the choice is remembered.
- **Search.** Several words are matched against headlines, outlets, topics and regions, and the closest matches come first. `/` jumps to the search box.
- **Earlier days.** Just after midnight in India the workflow saves the day that ended: up to 150 stories per language, the most widely carried first. A strip of dates under the masthead opens any saved day, and its address can be shared (`#2026-12-29`). The files live on the `archive` branch, so they survive a rebuild. 60 days are kept. The first saved day is 29 December 2026.
- **Ask about a story.** Every story has an Ask button. It lists each outlet's own headline and time, shows what can be counted without a model (how many outlets, who was first, the gap between first and latest), and lets the reader ask questions. The answers come from a free model on the Worker (`worker/chat.js`, Cloudflare Workers AI) that is given only those headlines and a few related ones.
- **A phone app** in [`mobile/`](mobile/) (Expo) with the same features, reading the same files.

A feed that fails is skipped for that run and listed in `data/meta.json`. A publisher that answers 403 is left alone for a day, not worked around.

### Measured on one published run

26 December 2026, 10:46 UTC, from GitHub's servers. These numbers describe that run only.

| What | Result |
|---|---|
| Run time, including tests and the page build | 89 s |
| Feeds that answered | 874 of 924 (the catalogue at the time of that run; 38 sports feeds were added later). The Indian Express refused all 27 of its feeds from GitHub (403), ESPN answered 202 with no content for 9, and 14 others failed (13 with 403, one 404). From a laptop in India the same catalogue got 921 of 924 |
| Articles in the 48-hour window | 15,020 |
| Stories per language | English 3,887, Hindi 2,519, Telugu 1,324, Marathi 519, Kannada 469, Malayalam 406, Tamil 363, Bengali 257, Odia 240, Gujarati 174, Punjabi 122, Urdu 113, Nepali 104, Assamese 35 |
| Topics / regions with at least one English story | 65 topics, 72 regions |
| English stories carried by two or more outlets | 409 of 3,887 |
| Grouping check | On the first, smaller catalogue: 25 random multi-outlet groups read by the author, 24 clearly one event, 1 unclear. Not repeated on this catalogue. Missed merges were not measured |
| Unit tests | 26 pass (7 for the static edition) |

Each language file holds the newest 2,500 stories plus the newest 40 of every topic and region, so a quiet topic is not pushed out by a busy one.

### Limits

- **Updates are not instant.** Runs are scheduled 20 minutes apart and GitHub can start one late or skip it. The page says how old its copy is, and says so plainly after 90 minutes without an update.
- **GitHub pauses scheduled workflows in a repository with no commits for 60 days.** One click on the Actions tab turns it back on.
- **A topic or region is the feed's desk, not the story's subject.** A Hyderabad paper's general feed counts as Telangana even when the story is about another country. A grouped story keeps only the tags that at least half of its reports share.
- **Grouping can be wrong**, and "N outlets" counts outlet names: two outlets running the same agency copy count as two.
- **Coverage is uneven.** 640 of the 961 feeds are English, and Assamese has 3 feeds. Sports has at least one feed in every language, but only one in Assamese. Most topics exist only in English, Hindi and Telugu. Topic and region names are shown in English in every language.
- **The Hindi and Telugu page wording is a draft** that no fluent reader has checked. The other languages use English wording around native headlines.
- **No summaries and no translation.** The models from the experiment need about 8 GB of memory, which no free host offers. Each language shows what its own publishers wrote.
- **The Ask panel checks headlines against each other, not against the world.** It can say that five outlets agree and one adds a detail. It cannot say which of them is right, it never reads the articles, and it can be wrong. The panel says this under every answer.
- **The Ask panel can run out for the day.** Cloudflare's free plan gives 10,000 "neurons" of model use a day per account and then refuses until midnight UTC (5:30 am in India). How many answers that buys was not measured. When it is spent the panel says so and the rest of the site carries on. It only works on the Worker's addresses, not on the github.io address by itself.
- **Earlier days start on 29 December 2026.** Nothing before that was saved, and a day is cut to 150 stories per language.
- **The phone app has not been run on a phone.** It was checked as a web build and its Android bundle compiles; see [`mobile/README.md`](mobile/README.md). Its wording is English only.
- The reader's User-Agent is generic, with no contact address.

### Run it locally

```
make setup     # once: Python 3.11 virtualenv, dependencies, page build
make static    # build the page and fetch the feeds into web/dist
cd web && npx vite preview

make test                  # Python unit tests (29)
cd worker && node --test   # the chat endpoint (2)
```

## What works today

Week 1 of the plan, run locally. This pipeline is not deployed and no reader has seen its output. Its page was since rebuilt for the live site, so `make serve` now serves the pipeline's JSON at `/feed/*.json` and the live site's page, which does not read that JSON.

### Run it

Needs Docker (running), [uv](https://docs.astral.sh/uv/), Node and about 8 GB of disk for model downloads.

```
make setup      # Python 3.11 virtualenv, dependencies, build the page (once)
make pipeline   # start Postgres, then poll, cluster, summarise and translate until Ctrl-C
make serve      # in a second terminal: page and JSON on http://127.0.0.1:8000
make test       # unit tests
make stats      # source health, counts and measured latencies from the database
```

### What it does

1. Polls 22 feeds from the plan (12 news outlets every 2 minutes, 10 official sources every 5) with `ETag` and `If-Modified-Since`. A feed that answers 403 is switched off, not worked around; other failures back off exponentially.
2. Keeps the feed title and a description of at most 500 characters. No article text and no images are fetched or stored.
3. Drops repeated URLs after normalisation, and near-identical items from the same outlet (SimHash).
4. Attaches each article to the story of the most similar article from the last 72 hours (multilingual sentence embeddings in pgvector, cosine 0.72 or more, plus a shared name or number), or opens a new story.
5. Writes an English headline (12 words or fewer) and explanation (40 words or fewer) from up to three reports. The text is published only if every number and capitalised name in it occurs in the reports and it does not repeat eight consecutive words of a report. Otherwise the story has no summary of ours, and the page shows the outlet's own headline as its title, marked as such.
6. Translates the headline and explanation into Hindi and Telugu. A translation is published only if it is in the target script and keeps every number; otherwise the page shows the English text, marked as such.
7. Serves `/feed/en.json`, `/feed/hi.json`, `/feed/te.json` and a React page with a language switch. The page is laid out as a news front: a lead story, a side list of stories several outlets carry, and a board of the latest stories, with a headline ticker on top. Each story lists the outlets as links with their own untranslated headlines, an instant status with one dot per outlet, and an "AI summary" mark on machine-written text. The masthead shows when the feeds were last checked, and says so if the reader has stopped.
8. Keeps running after an error: a failed feed, a bad item or a dropped database connection is logged and retried after 30 seconds.

The instant status is code only: "Single report" or "Reported by N outlets" from the count of distinct outlets, and a separate note when the story includes an item from an allow-listed official feed. No primary-source check exists yet, so "Confirmed by primary source", "Company-stated", "Contradicted" and "Cannot verify" are never shown.

### Measured in one run

One run on 26 December 2026, 40 minutes, on an Apple M5 laptop with 16 GB of memory. These numbers describe that run only.

| What | Result |
|---|---|
| Feeds polled / failed | 22 / 0 |
| Articles stored | 498: 233 from 12 news outlets, 265 from 7 official feeds. Three official feeds (OpenAI, Google blog, GitHub blog) had nothing from the last 72 hours |
| Stories | 328: 204 with at least one news outlet (listed on the page), 124 with official items only (not listed) |
| Stories reported by two or more outlets | 19 of 204 |
| Summaries that passed the checks | 65 of 204 (32%). The other 139 show the outlet's headline only: 105 used a name or number not in the reports, 22 were too long, 12 copied a report's wording |
| Stories published in all three languages | 64 of 204. One Telugu translation was rejected because a number changed |
| New item after start-up (1 story) | English 2.4 s after the poll that found it; Hindi and Telugu 11.9 s after that poll. The poll found it 3 min 31 s after the outlet's own timestamp, so outlet timestamp to three languages was 3 min 43 s |
| Start-up backlog (203 stories found by the first poll) | 8 min 29 s to process all of them. English was out within 5 minutes of the poll for 120 of 203; of the 63 that reached all three languages, 35 did so within 5 minutes |
| Feed JSON from the local server | About 10 ms per request (3 requests, same machine) |
| Unit tests | 19 pass |

Week 1's bar is "a published item shows on a page in three languages within 5 minutes". The one new item that arrived during the run met it. One item is not evidence that it holds in general, two thirds of stories get no machine summary at all, and the start-up backlog did not finish inside 5 minutes.

### Where it differs from the plan

| Plan | What runs today | Why |
|---|---|---|
| Fine-tuned summariser | `Qwen/Qwen2.5-1.5B-Instruct`, untuned, greedy decoding. **Temporary baseline** | The plan's week-1 baseline is an untuned model. FLAN-T5-base, the plan's first candidate, was tried on 40 live items: with beam search 2 of 40 passed the checks, mostly because it copies the report's wording; with sampling more passed but it invented facts. The plan also lists a Qwen model of about 1B parameters |
| IndicTrans2 | `facebook/nllb-200-distilled-600M` (CC-BY-NC 4.0). **Temporary baseline** | `ai4bharat/indictrans2-en-indic-dist-200M` is a gated repository on Hugging Face and the account on the build machine is not on its access list (HTTP 403). Someone has to request access on the model page. The page says "temporary baseline model" above every Hindi and Telugu feed |
| One always-on server | A laptop | Week 1 was scoped to run locally |
| Job table with `FOR UPDATE SKIP LOCKED` | One process; the rows themselves mark pending work | One worker needs no queue yet |
| 20 news feeds and 8 official feeds | 12 news and 10 official | The plan lists 14 working news feeds. Hacker News is a discovery signal, not an outlet, and Gizbot Telugu answered 403. See `tni/feeds.py` |
| SSE and CDN | The page re-fetches the JSON every 20 seconds | Week 3 |

### Known gaps

- **The summaries can be wrong.** The checks catch invented names and numbers. They cannot catch a wrong claim built from words that are in the report. Seen in this run: a report that a board approved 23 firms and has disbursed ₹3,406 crore to 45 companies, 34 of them start-ups, became "approved funding for 23 new companies, including 34 startups and four listed firms totaling ₹3,406 crore"; and a report that one analyst expects Apple to release 15 to 20 products became "Apple plans to launch 15-20 new devices". Every number in both passed the check. Nobody has rated the summaries.
- **The translations are unreviewed.** No fluent speaker has read the Hindi or Telugu output. Names are transliterated by the model with no glossary, and only numbers are checked.
- **The Hindi and Telugu interface strings are drafts.** They are in the fixed string table in `tni/core.py`, marked as needing a fluent speaker's review.
- **Clustering is not evaluated.** The threshold was picked by eye. Reading the output showed both wrong merges and missed merges. The plan's labelled set of 150 stories does not exist yet.
- **"Reported by N outlets" counts outlet names.** Two outlets running the same agency copy count as two.
- **The official-source note was never triggered.** In this run no story combined a news report with an official item, so that path is covered by a unit test only.
- **One sample for fresh-item latency.** Only one new news item arrived in the 31 minutes after start-up.
- The reader's User-Agent is generic. The plan asks for one with a contact URL; set `TNI_USER_AGENT` before any public run.
- No robots and terms log, no language detection (every feed is English), no training-set collection. The page bundles the Anek fonts (Latin, Devanagari, Telugu; SIL Open Font License) instead of the plan's Noto fonts.
- Not started: everything in weeks 2 to 4.

## The idea

A pipeline polls about 20 tech news feeds and 8 official sources every two minutes. It groups articles about the same event into one story, then writes a short headline and a one- or two-line plain explanation using a small model the team fine-tunes and hosts itself. That explanation is translated into Indian languages. Each story shows:

- which outlets reported it, and when;
- a verification status, such as "Confirmed by primary source", "Company-stated" or "Cannot verify";
- the quoted passage from the regulator notice, exchange filing or official post, when one exists.

Stories appear within a few minutes of publication and update in place when the source check finishes.

## Why build it

The plan surveyed 34 products: aggregators, bias-comparison tools, fact-checkers, news data platforms and tech news sites. The gaps it found:

| Gap | What exists today |
|---|---|
| Tech news in Indian languages | Serious tech coverage is almost all English. Indian-language tech sites are mostly gadget news. |
| Checking against primary documents | TRAI, SEBI, RBI, PIB, BSE and NSE all publish working feeds. No aggregator surveyed uses them. |
| An honest status on every item | No product surveyed says "cannot verify" or "the company says so, nobody has confirmed it". |
| Published quality per language | No product surveyed labels which languages a fluent person has reviewed. |
| Speed with care | Live feeds exist and careful fact-checks exist, but manual fact-checking takes hours to days. |

## How it works

```
 WRITE PATH (runs once per story, on one always-on server)

 tech feeds (20) ─┐
 official feeds(8)┼─> poller ─> normalise ─> cluster ─> OWN SUMMARISER ─> publish English
 every 2 min      ┘             + dedup     (embed)    headline + 2 lines   + instant status
                                                            │
                                                            ├─> IndicTrans2 ─> publish Hindi, Telugu,
                                                            │                  then 9 beta languages
                                                            └─> verification worker (async)
                                                                 find primary document ─> compare
                                                                 numbers and names ─> update status
                                                                 in place, in every language

 READ PATH (what a reader touches)

 browser ─> CDN ─> cached JSON per language
         └─ SSE stream ─> "new item" and "status changed" events
         └─ web push (opt-in) for breaking items
```

Two rules shape the design:

1. **A reader's request never runs a model.** Summaries and translations are computed once, when the story arrives, and served as cached files. If every model is down, the site still serves the last published items.
2. **Verification never blocks the feed.** A story is published with an instant status based on what is already known, shows "Checking sources", and updates when the check finishes.

### Pipeline stages

| Stage | What happens |
|---|---|
| Ingest | Poll each news feed every 2 minutes and official feeds every 5, with conditional requests, per-source rate limits and a circuit breaker |
| Normalise | Clean URLs, detect language, drop duplicates and near-duplicates |
| Tag | Is it tech, which topic (AI, startups, gadgets, policy, industry, security), is the headline clickbait |
| Cluster | Attach the article to an existing story from the last 72 hours, or open a new one |
| Summarise | Write an English headline (12 words or fewer) and explanation (40 words or fewer) with the team's own model. A code check confirms every number and name in the output exists in the input |
| Instant status | Count distinct outlets and check for an allow-listed official source. Code only |
| Publish | Write the item, refresh the cache, send a live event |
| Translate | Headline and explanation into each language, with a glossary that keeps product and company names in Latin script |
| Verify | For supported claim types, find the primary document and compare numbers, names and dates in code |
| Re-check | Re-run verification at 1, 6 and 24 hours, because a regulator notice or filing often appears after the news |
| Human review | Any "Contradicted" result waits for a person before it is shown |

## Verification status

Every item carries exactly one of these, in every language:

| Status | When |
|---|---|
| Checking sources | A check is running |
| Confirmed by primary source | Key facts match a regulator notice, exchange filing or gazette document, and the passage is quoted |
| Company-stated | Matches the company's own post or release notes. The claim is the company's, not independently confirmed |
| Reported by N outlets | Two or more independent outlets, no primary document found |
| Single report | One outlet, no primary document |
| Contradicted by primary source | A key fact conflicts with a primary document, and a human has approved the label |
| Cannot verify | Checked; no primary source exists or could be found. The reason is given |

Status labels are stored as keys with a fixed string table per language that a person has checked. They are never machine-translated at run time.

Three claim types get full primary-source checks in the first version:

| Claim type | Primary source | Best status |
|---|---|---|
| Regulator or government action | TRAI, SEBI, RBI and PIB feeds; the gazette | Confirmed by primary source |
| Listed-company disclosure | BSE and NSE announcement feeds | Confirmed by primary source |
| Official launch, price or release | Company newsroom, release notes, GitHub releases | Company-stated |

A company's blog post proves what the company said, not that it is true. A funding amount with no filing and no company announcement stays "Reported by N outlets" however many outlets repeat it.

## The models

**Summariser.** A small open model (roughly 250 million to 1 billion parameters) fine-tuned by the team for one job: turn up to three title-and-description pairs into a headline, a short explanation and key facts. Training data is 8,000 to 10,000 tech stories collected from feeds, with 600 corrected by hand, plus public news summarisation sets. Training runs on free Kaggle GPUs.

What "own trained model" does not mean, stated plainly in the plan:

- training a language model from scratch;
- matching a frontier model on summary quality;
- equal quality in 22 languages.

**Translator.** [IndicTrans2](https://arxiv.org/abs/2305.16307v3), an open model covering all 22 scheduled Indian languages. The plan summarises once in English and translates, so every language states the same checked facts.

**Classifiers.** A tech topic tagger, a clickbait detector, and a natural-language-inference model used as a second opinion during verification.

### Language tiers

| Tier | Languages | What the reader sees | Bar to enter |
|---|---|---|---|
| Launch | English, Hindi, Telugu | No label | A fluent person rated at least 100 items |
| Beta | Tamil, Kannada, Malayalam, Marathi, Bengali, Gujarati, Punjabi, Odia, Urdu | "Beta: machine-translated, not yet reviewed by a speaker" | Automatic checks pass |
| Experimental (later phase) | The other eleven scheduled languages | "Experimental", with English beside it | Rendering verified, automatic checks pass |

These tiers are a hypothesis until the team's own ratings exist.

## Targets

These are the plan's targets. None has been met or tested under the plan's conditions. The only measurements so far are the week-1 timings under [What works today](#what-works-today), taken on a laptop with baseline models.

| Area | Target |
|---|---|
| English visible after the story appears in the outlet's feed | 75 s typical, 150 s at the 95th percentile |
| All first-version languages visible | 180 s at the 95th percentile |
| Final verification status after publish | 2 min typical, 10 min at the 95th percentile |
| Page load from the CDN in India | First byte under 200 ms at the 95th percentile |
| Summaries containing an unsupported number or name | 2% or less |
| Number and name preservation in translation | 100% |
| Precision of "Confirmed by primary source" | 0.97 |
| Story clustering (B-cubed F1) | 0.85 or better |

Evaluation uses frozen golden sets: 1,000 articles for clustering, 200 stories for summaries, 200 reference translations per launch language, 150 stories for verification, and 50 red-team cases (a fake press release on a look-alike domain, the same funding round reported as $10 million and ₹10 crore, a "launch" that is only an announcement of a future launch). A pull request fails if the unsupported-fact rate, the preservation rate or primary-source precision drops.

## Planned stack

What week 1 actually runs, and where it differs from this table, is listed under [What works today](#what-works-today).

| Layer | Choice |
|---|---|
| Pipeline and API | Python, FastAPI, one small always-on server running Docker Compose |
| Database and queue | Postgres with pgvector; jobs claimed with `FOR UPDATE SKIP LOCKED` |
| Verification flow | LangGraph, using the team's own models |
| Live updates | Server-sent events driven by Postgres `LISTEN/NOTIFY`, cached at the edge |
| Front end | React and TypeScript, installable as a PWA, Noto fonts per script |
| Notifications | In-app toasts, breaking badges, opt-in web push |
| Training | Kaggle GPUs, DVC for data and golden sets, Hugging Face Hub for models and model cards |
| CI/CD | GitHub Actions: tests, golden-set smoke run, image build, deploy |

Estimated running cost is ₹500 to ₹900 a month for the server. Everything else is planned on free tiers.

## Legal and ethical ground rules

- **Feeds only.** Read publisher RSS feeds; show the outlet's own headline as a link. No full article text and no publisher images.
- **Translate only our own words.** Outlet headlines stay in their original language.
- **Do not work around blocks.** A feed that returns 403 is left out.
- **Rate claims, not companies or outlets.** "Contradicted" appears only after human review.
- **Label machine-written text** as AI-generated, with its sources.
- **Consent for notifications.** One-tap off, and at most three pushes a day.
- **Non-commercial.** Some training sets are licensed for non-commercial use only, so the model will be released as research use.

The plan is not legal advice, and it lists what a lawyer should check before any public launch.

## First version scope

A four-week build, tech news only:

| Week | Build | Done when |
|---|---|---|
| 1 | Server, poller, dedup, clustering; baseline summariser and translator end to end | A published item shows on a page in three languages within 5 minutes |
| 2 | Fine-tuned summariser with the number-and-name check; topic tagger; verification for regulator and exchange claims | The team's model beats the baseline on the test set |
| 3 | Live feed, toasts, in-place status updates, story page, language switch, review queue, latency dashboard | Latency targets met for 3 consecutive days |
| 4 | Human ratings for Hindi and Telugu, golden sets, CI gates, model cards, consent flow, fallbacks tested | A stranger can open the site in Telugu, watch an item arrive, see its status change, and open the primary document |

Week 1 state: the pipeline, the baseline models and the page exist and run locally, with the substitutions and gaps listed under [What works today](#what-works-today). Weeks 2 to 4 are not started.

The plan warns that this is a lot for four weeks. If time runs short, the first cuts are web push and the beta languages. The golden sets, the per-language labels and the "cannot verify" path are never cut.

Later phases add the eleven experimental languages, funding and research claims, and a second topic area.

## Repository layout

```
docs/PLAN.md         Full research and build plan, with sources and evidence marks
tni/core.py          Pure logic: URL normalisation, SimHash, clustering rule, output checks,
                     instant status, the fixed string table for English, Hindi and Telugu
tni/feeds.py         The feed list, and which planned feeds are left out and why
tni/schema.sql       Postgres schema (pgvector for article embeddings)
tni/pipeline.py      Write path: poll, dedup, cluster, summarise, translate; `stats` command
tni/api.py           Read path: JSON feed per language and the built page
tni/catalogue.py     Live site: the 961 feeds with language, topic and region
tni/static.py        Live site: fetch, group, write the JSON files
.github/workflows/publish.yml   Live site: build and publish every 20 minutes
worker/              Serves the live site at news.rishikas.cv, triggers the 20-minute rebuild and
                     answers the Ask panel (chat.js). wrangler.nikshith.jsonc serves the same
                     site at news.nikshith.cv
mobile/              Phone app (Expo), reads the live site's JSON files
web/                 React and TypeScript page (reads the live site's JSON files)
tests/               Unit tests for tni/core.py and tni/static.py
docker-compose.yml   Local Postgres with pgvector
Makefile             setup, pipeline, serve, stats, static, test
```
