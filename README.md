# Tech News Intelligence

A live tech-news feed for India with no language barrier, where every story is tied to the source document behind it.

> **Status: planning.** This repository holds the research and build plan. No code has been written yet. Every number below is a target or an estimate from the plan, not a measured result. The full plan, with sources, is in [docs/PLAN.md](docs/PLAN.md).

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

None of these have been measured yet.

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

The plan warns that this is a lot for four weeks. If time runs short, the first cuts are web push and the beta languages. The golden sets, the per-language labels and the "cannot verify" path are never cut.

Later phases add the eleven experimental languages, funding and research claims, and a second topic area.

## Repository layout

```
docs/PLAN.md   Full research and build plan, with sources and evidence marks
README.md      This file
```

Code will be added here as the build starts.
