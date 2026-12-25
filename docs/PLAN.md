# Real-time Tech News Intelligence Engine: landscape and build plan (v2)

Prepared 25 December 2026. Not legal advice; the law sections describe risk and the cautious design choice, and a lawyer should check them before any public launch.

**What changed in v2**

1. **Tech first.** The first vertical is tech news (AI, startups, gadgets, tech policy, Indian tech industry). General and state news moves to a later phase.
2. **No language barrier.** Every item is readable in English, Hindi and Telugu at launch quality, nine more languages in labelled beta, and the remaining eleven scheduled languages as experimental. Decision: summarise once in English, translate with IndicTrans2 (section 4.3).
3. **Live flow.** The site shows a feed that updates as stories arrive, with in-app toasts, breaking badges and opt-in web push (4.6).
4. **Own model for summaries.** The headline and 1-2 line explanation come from a small open model the team fine-tunes and hosts itself. No third-party LLM API is called when a reader loads a page or when an item is summarised (4.3).
5. **No waiting.** Summaries and translations are computed once at ingestion and served from the edge. Targets and how they are measured are in 4.5.
6. **Fact-checking stays core.** Every item carries a verification status in every language. It appears as "Checking" and updates in place; the check never blocks the feed (4.2).
7. Changed sections: 1, 2.7 (new), 3.3 (new), all of 4, 5, 6. Sections 2.1-2.6 and 3.1-3.2 are unchanged from v1 and still apply.
8. One real cost appears: an always-on small server, about ₹500-900 a month, because a live pipeline cannot run on scheduled free jobs.

**How to read the evidence marks**

- **[checked]** The page or feed was fetched on 25 Dec 2026 while preparing this plan.
- **[reported]** Stated by the cited source (news report, law-firm note, vendor page); the primary document was not read.
- **[unverified]** From background knowledge or from third-party blogs that disagree with each other. Confirm before relying on it.
- **[estimate]** Our own arithmetic or engineering guess. Measure it in week 1.

---

## 1. One-page summary

**What to build.** A live tech-news feed for India with no language barrier. A pipeline polls about 20 tech news feeds and 8 official sources every two minutes, groups articles about the same event into one story, and writes a headline and a 1-2 line plain explanation with the team's own fine-tuned model. The explanation is translated into Indian languages with IndicTrans2. Each story shows which outlets reported it and when, and a verification status: checked against a primary source (regulator notice, exchange filing, official company post), reported by several outlets, or cannot verify. Items appear on the site within a few minutes of publication and update in place when the check finishes.

**Why it is not another summariser.** Of the products surveyed, aggregators verify nothing, bias tools rate US outlets, Indian fact-checkers are manual and do not cover tech, and tech aggregators are English-only. Nobody offers Indian-language tech news where each item is tied to the primary document behind it.

**The five gaps worth attacking**

1. Tech news in Indian languages. Serious tech coverage is almost all English; Indian-language tech sites that offered feeds mostly returned errors when checked [checked].
2. Verification against primary documents: TRAI, SEBI, RBI, PIB, BSE and NSE all publish working feeds [checked], and no aggregator uses them.
3. Honest status on every item, including "cannot verify" and "company-stated, not independently confirmed".
4. Published quality numbers per language, with languages labelled launch, beta or experimental.
5. Speed with care: a feed that is live but never shows an unreviewed negative verdict.

**The main constraints**

| Constraint | What it forces |
|---|---|
| Copyright: facts are free, expression is not; translation is the owner's exclusive right [unverified section]; outlets block AI crawlers [checked] | RSS only. Show the outlet's headline untranslated as a link. Write and translate only your own summary. No full text, no publisher images |
| Defamation (BNS s.356 and civil), now aimed at companies with legal teams | Rate claims, not companies or outlets. "Contradicted" is published only after human review. Company blogs prove what a company said, not that it is true |
| "Own trained model" on a student budget | Fine-tune a 250M-1B open model; training from scratch is not realistic. Open training sets are non-commercial, so the project stays non-commercial |
| Equal quality in 22 languages is not achievable | Three tiers, labelled on the site. A language is "launch" only after a fluent human has rated it |
| DPDP Act: core duties from 13 May 2027 [reported] | Push subscriptions and emails are personal data: explicit consent, one-click delete, adults only |
| Free tiers do not run always-on workers reliably | One small paid server; everything else free |

**MVP in 4 weeks.** Tech vertical only. About 20 news feeds and 8 official feeds, all confirmed working today. Own summariser v1 (English). Translation to 11 Indian languages: Hindi and Telugu human-rated, nine in beta. Live feed with toasts. Verification status on every item, with full primary-source checks for three claim types: regulator actions, listed-company disclosures, and official launch or release announcements. A 300-story golden set plus 100 rated summaries per launch language. Expected spend ₹500 to ₹2,500 a month.

**What to cut first if time runs short.** Web push, experimental languages, email briefing, the rumour family tree, in that order. Never cut the golden set, the per-language quality labels, or the "cannot verify" path.

**Honest warning on scope.** v2 is larger than v1. For three or four people at 15 hours a week, four weeks delivers a working but rough version of each part. If the team is smaller, ship English, Hindi and Telugu only and add beta languages in week 5.

---

## 2. Part 1: Landscape

### 2.1 Aggregators

| # | Product | What it does | Data sources | Business model | Concrete weaknesses |
|---|---|---|---|---|---|
| 1 | **Google News** | Algorithmic clustering of stories ("Full Coverage"), personal feed, many Indian languages | Crawl of publisher sites, publisher feeds | Free; drives traffic to Google's ad ecosystem [unverified] | No verification layer. Ranking is opaque. Since June 2025 Google stopped showing fact-check snippets in Search ([Nieman Lab](https://www.niemanlab.org/2025/06/google-kills-the-fact-checking-snippet/), [Poynter](https://www.poynter.org/ifcn/2025/google-claimreview-fact-checks-snippets-removed/)) [reported] |
| 2 | **Inshorts** | 60-word human/AI-written summaries, English and Hindi | Publisher articles, rewritten | Advertising. FY24 revenue about ₹181-183 crore, net loss ₹228 crore ([Inc42](https://inc42.com/buzz/inshorts-fy24-loss-declines-26-to-inr-228-cr)) [reported] | One summary per story, one viewpoint, no sources compared, no claim checking. Reported to be pivoting toward creator content. Still loss-making |
| 3 | **Dailyhunt** (VerSe) | Regional-language aggregator, 15 or so languages [unverified] | Licensed publisher content plus creators (company statement) | Advertising. Investor Baillie Gifford marked its stake down nearly 80% ([exchange4media tag page](https://www.exchange4media.com/tags/verse-innovation.html)) [reported] | Engagement-ranked feed, heavy clickbait [unverified]. No verification. Ad model under pressure |
| 4 | **Apple News / News+** | Human-edited plus algorithmic feed, paid magazine bundle | Publisher partnerships | Subscription and ads, revenue share with publishers [unverified] | Not available in India [unverified]. No claim checking |
| 5 | **SmartNews** | ML-ranked feed for Japan and US | Publisher partnerships | Advertising | No India product, no verification [unverified] |
| 6 | **Feedly AI** | RSS reader with AI filters, summaries, topic tracking, aimed at analysts | Any RSS feed the user adds | Subscription | Professional tool, English-centric, the user must pick sources, no fact layer [unverified] |
| 7 | **Artifact** (closed) | Personalised AI news feed by Instagram's founders | Publisher articles | None reached | Shut down announced January 2024: "the market opportunity isn't big enough to warrant continued investment". About 12,000 new installs by October 2023. Yahoo bought the technology in April 2024 ([TechCrunch](https://techcrunch.com/2024/01/12/instagram-co-founders-news-aggregation-startup-artifact-to-shut-down/), [TechCrunch on Yahoo](https://techcrunch.com/2024/04/02/yahoo-acquiring-instagram-co-founders-ai-powered-news-artifact/)) [reported]. Lesson: a better feed alone is not a business; for a portfolio the value must be in the engineering and evaluation, not in user growth |

### 2.2 Bias and coverage comparison

| # | Product | What it does | Data sources | Business model | Concrete weaknesses |
|---|---|---|---|---|---|
| 8 | **Ground News** | Shows which outlets cover a story and their left/centre/right split; "Blindspot" | Outlet ratings averaged from AllSides, Ad Fontes and Media Bias/Fact Check | Freemium subscription; factuality ratings are paywalled | Ratings are per outlet, not per article. Left/right axis is American. CJR: it "aggregates already published content and tags on bias ratings"; AllSides said its ratings were used without formal permission ([CJR](https://www.cjr.org/analysis/the-business-of-balance-ground-news.php)) [reported]. No Indian-language coverage [unverified] |
| 9 | **AllSides** | Left/centre/right ratings for 1,400 to 2,400 sources (its own pages differ), side-by-side headlines | Editorial review plus blind surveys | Hybrid (services, audits, memberships); COO said not yet profitable ([CJR](https://www.cjr.org/analysis/the-business-of-balance-ground-news.php)) [reported] | US only. One axis. Rates outlets, not claims |
| 10 | **The Factual** | Scored each article on sourcing, author track record and tone | Article text and metadata | Subscription; acquired by Yahoo in 2022 [unverified] | Scored style, not truth. No longer a standalone product |
| 11 | **Particle** | AI story pages with multi-source summaries and Q&A; partner links highlighted | Licensed partners (Reuters, Time, Fortune, The Atlantic and others) plus the open web | Had not settled a model at launch ([TechCrunch](https://techcrunch.com/2024/11/12/particle-launches-an-ai-news-app-to-help-publishers-instead-of-just-stealing-their-work)) [reported]; no 2026 update found | US only. Summaries are not checked against primary documents |
| 12 | **Perplexity Discover** | AI-written story pages with citations | Web crawl | Subscription and ads | Sued by Dow Jones (2024) and the New York Times (Dec 2025); the NYT complaint says it ignored robots.txt; Dow Jones case is in discovery with no fair-use ruling yet ([Bloomberg Law](https://news.bloomberglaw.com/ip-law/news-outlets-perplexity-ai-suits-strike-at-existential-threat)) [reported]. Shows the legal cost of summarising without permission |
| 13 | **Boring Report** | Rewrites sensational headlines into neutral language | Publisher articles | Free app | Current status unclear; an App Store review says it is broken; last press coverage is from 2023 ([Fortune](https://fortune.com/2023/05/23/news-website-boring-report-is-using-ai-media-trust-sensationalism/)) [unverified]. Removes tone, checks nothing |

### 2.3 Fact-checkers and their tooling

| # | Product | What it does | Data sources | Business model | Concrete weaknesses |
|---|---|---|---|---|---|
| 14 | **Alt News** | Manual fact-checks, English and Hindi | Reader tips, social media monitoring | Reader donations [unverified] | Small team, hours to days per check. Co-founder faces repeated police cases ([Index on Censorship](https://www.indexoncensorship.org/?p=128816)) [reported]: the personal risk of this work in India is real. RSS feed works [checked] |
| 15 | **BOOM** | Manual fact-checks in English, Hindi, Bangla; tipline | Tips, social monitoring | Meta fact-check partner fees, grants [unverified] | Depends on platform money; Meta reportedly cut Indian partner fees by up to 50% ([The Wire](https://m.thewire.in/article/tech/meta-to-slash-fees-of-fact-checking-partners-in-india-by-upto-50-report)) [reported]. Feed works [checked] |
| 16 | **Factly** (Hyderabad) | Fact-checks and data journalism in English and Telugu; strong on government data | Government datasets, RTI, tips | Grants, platform partnerships, data products [unverified] | Manual. The closest existing thing to this project's verification idea, so read their methodology and consider asking them for feedback. Feed works [checked] |
| 17 | **Vishvas News** (Jagran) | Fact-checks in Hindi and about a dozen languages | Tips, social monitoring | Part of Jagran; Meta partner [unverified] | Manual; quality varies by language [unverified] |
| 18 | **PIB Fact Check** | Government unit that labels claims about the central government as fake or true | Ministries | Government-funded | Judges claims about itself. Often gives a verdict without reasoning or documents [unverified]. The attempt to give a government unit legal force was struck down by the Bombay High Court in September 2024; the Union's appeal is before the Supreme Court, notice issued March 2026 ([SC Observer](https://www.scobserver.in/cases/challenge-to-the-it-rules-2023/), [Tribune](https://www.tribuneindia.com/news/india/sc-issues-notice-to-kunal-kamra-editors-guild-on-centres-petition-against-bombay-hc-order-striking-down-it-rules-on-fake-content/)) [reported] |
| 19 | **Google Fact Check Tools / ClaimReview** | Search API over fact-checks that publishers mark up with ClaimReview schema | Fact-checkers' own markup | Free API | Google dropped ClaimReview rich results in Search in June 2025 but said it would keep Fact Check Explorer ([Poynter](https://www.poynter.org/ifcn/2025/google-claimreview-fact-checks-snippets-removed/)); API docs still live ([Google](https://developers.google.com/fact-check/tools/api/)) [reported]. Coverage depends on publishers continuing to add markup they no longer get traffic for. Plan for it to disappear |
| 20 | **Full Fact AI** | Claim detection, claim matching and monitoring tools licensed to fact-checkers | Media monitoring, transcripts | Charity; licences tools | Google cut more than a third of its annual funding in 2025 ([Press Gazette](https://pressgazette.co.uk/platforms/cost-cuts-and-new-donors-help-full-fact-weather-loss-of-1m-google-funding/), [Full Fact](https://fullfact.org/technology/google-cuts-funding-to-full-fact/)) [reported]. Tools assist human checkers; they do not issue verdicts. Indian-language support unknown |
| 21 | **ClaimBuster** (UT Arlington) | Scores sentences for check-worthiness; free API | Trained on US presidential debate sentences | Academic | English and US politics only. Scores worthiness, does not verify [unverified] |
| 22 | **Logically** | AI-assisted fact-checking and narrative monitoring, UK and India | Social media monitoring | Platform and government contracts | Went into administration July 2025 after losing TikTok and Meta contracts; assets sold in a pre-pack deal; now sells "narrative intelligence" to security and enterprise buyers ([BusinessCloud](https://businesscloud.co.uk/news/rise-fall-of-yorkshire-firm-sold-in-pre-pack-administration-deal/), [Sifted](https://sifted.eu/articles/logically-ai-fact-check-misinformation-trump-tiktok-meta)) [reported]. Lesson: fact-checking as a platform-funded service is fragile |
| 23 | **Deepfakes Analysis Unit tipline** (Misinformation Combat Alliance) | WhatsApp tipline for suspected AI audio/video, English, Hindi, Tamil, Telugu | User submissions, forensic partners | Meta-supported | Audio/video only; text forwards are out of scope. No 2026 status found ([Meta](https://about.fb.com/news/2024/02/mcas-whatsapp-helpline-curbing-the-spread-of-ai-generated-misinformation/)) [reported] |

### 2.4 Data platforms

| # | Product | What it does | Data sources | Business model | Concrete weaknesses |
|---|---|---|---|---|---|
| 24 | **GDELT** | Global event and news index updated every 15 minutes; free DOC API (rolling 3 months) and BigQuery tables | Its own global crawl, machine-translated | Free; BigQuery's first 1 TiB of queries a month is free | No article text, only URLs, titles and coded metadata. Coded events are noisy. Indian-language coverage quality not confirmed. Third parties report a practical pace of one DOC request per 5 seconds ([apiserpent](https://apiserpent.com/blog/gdelt-vs-google-news-api)) [reported] |
| 25 | **Event Registry / NewsAPI.ai** | Article and event API with clustering, 50+ languages | Its own crawl | Paid from about $90 a month; free tier 2,000 tokens once ([plans page](https://research.eventregistry.org/plans)) [unverified, read third-party summaries only] | Free tier is a trial, not a runtime |
| 26 | **NewsAPI.org** | Headline and search API | Crawl | Free developer plan: 100 requests a day, articles delayed 24 hours, development use only. Paid plan quoted at $449 a month by most 2026 comparisons ([parallel.ai comparison](https://parallel.ai/articles/best-free-news-api)) [reported, sources disagree] | The free plan cannot legally or practically power a live product. Thin Indian-language coverage [unverified] |
| 27 | **Mediastack, GNews, NewsData.io** | Similar headline APIs | Crawl | Mediastack free: 100 or 500 requests a month depending on source. GNews free: 100 a day, 12-hour delay, non-commercial. NewsData.io free: 200 credits a day, commercial use allowed [reported, sources disagree] | Truncated content, delays, small quotas |
| 28 | **Common Crawl News (CC-NEWS)** | Free WARC archive of news pages, continuous since 2016 [unverified] | CCBot crawl | Free | Eenadu, Namasthe Telangana and The Indian Express block CCBot in robots.txt [checked], so recent Indian coverage will be thin. Good for historical training text, not for live use |

### 2.5 Gap table

Y = does it well, P = partly, N = no.

| Capability | Google News | Inshorts / Dailyhunt | Ground News / AllSides | Particle / Perplexity | Indian fact-checkers | PIB Fact Check | **This project** |
|---|---|---|---|---|---|---|---|
| Clusters the same story across outlets | Y | N | Y | Y | N | N | Y |
| Clusters across Indian languages | P | N | N | N | N | N | Y (En, Te, then Hi) |
| State-level news (Telangana, AP) | P | P | N | N | P | N | Y |
| Extracts individual claims | N | N | N | P | Y (manual) | Y (manual) | Y |
| Checks claims against primary documents | N | N | N | N | Y (manual, slow) | P (no documents shown) | Y (narrow claim types) |
| Shows the exact source passage | N | N | N | P (links to news) | Y | N | Y |
| Says "cannot verify" and reports how often | N | N | N | N | P | N | Y |
| Publishes its own accuracy numbers | N | N | N | N | N | N | Y |
| Handles text WhatsApp forwards | N | N | N | N | Y (tiplines) | Y | P (match to known checks) |
| Independent of government and platform money | n/a | n/a | Y | Y | P | N | Y |

### 2.6 The gaps worth attacking for India

1. **Primary-source verification.** PIB, RBI and SEBI publish working RSS feeds [checked]; Parliament answers, the gazette and data.gov.in are public. No aggregator uses them as ground truth. The team's earlier evidence-contracted RAG work makes this the strongest fit.
2. **Telugu and Hindi.** Public Indian-language fact-check data is thin: X-Fact has 31,189 claims but no Telugu; FactDRIL has under 2,000 Telugu samples and is not public; X-CLAIM's Telugu test set is 107 items ([arXiv 2509.26415](https://arxiv.org/html/2509.26415v2)) [reported]. A small, clean, published Telugu golden set would be a real contribution.
3. **State-level news.** National products under-cover Telangana and AP government orders, state budgets and assembly business. State GOs and district press notes are primary sources nobody indexes.
4. **Honest uncertainty.** No product surveyed publishes an abstain rate or calibration curve. This costs nothing but discipline.
5. **WhatsApp-forward claims.** The DAU tipline handles audio/video only. Community-notes-style systems rarely publish notes in Indian languages ([Trusted Information Alliance submission](https://www.oversightboard.com/wp-content/uploads/gravity_forms/78-bebea08df7d3661c35c6533a224228ef/2025/12/TIAs-Comment-To-Oversight-Board-On-Community-Notes.pdf)) [reported]. A text-claim matcher that finds an existing fact-check for a pasted forward is cheap to build and useful.

Not worth attacking: outlet-level left/right bias ratings for India. There is no agreed axis, no rating dataset, and it is the highest defamation risk in the whole design (see 3.2).

### 2.7 Added in v2: tech and multilingual products

| # | Product | What it does | Weakness for this project's users |
|---|---|---|---|
| 29 | **Techmeme** | Human-and-algorithm curated tech headlines, clusters related coverage | English only, US-centred, no verification, no summaries [unverified] |
| 30 | **Hacker News** | Community-ranked tech links; feed available through hnrss.org [checked] | English, developer-centred, no India focus, no summaries |
| 31 | **Inc42, YourStory, MediaNama, Analytics India Magazine** | Indian startup, policy and AI reporting; RSS works [checked] | English only. Funding figures often repeat a press release without linking a filing [unverified] |
| 32 | **Way2News, Dailyhunt** | Short news in Telugu and other languages | General news; tech is thin and engagement-ranked; no source documents [unverified] |
| 33 | **Gizbot Telugu and similar** | Gadget news in Indian languages; Telugu feed works [checked] | Gadgets only; little on AI, policy or startups |
| 34 | **Bhashini** (government) | Translation APIs for Indian languages | A service, not a news product; shows the state considers Indic translation basic infrastructure [unverified] |

Tech-specific gap: an English reader has Techmeme, Hacker News and a dozen newsletters. A Telugu, Kannada or Odia reader has gadget listicles. The verification gap is the same as for general news, and easier to close, because tech claims point to documents that exist online: filings, circulars, release notes.

---

## 3. Part 2: How it can legally and practically work

### 3.1 Sources

**RSS vs APIs vs scraping**

| Method | Verdict | Reason |
|---|---|---|
| Publisher RSS feeds | **Use this** | Published by the outlet for syndication of headline, short description and link. Low volume, low legal risk when you show only those and link out |
| Commercial news APIs | Use only for back-fill experiments | Free plans are delayed 12-24 hours and limited to development use (2.4). Paid plans cost more than the whole project |
| GDELT | Use as a discovery signal | Free, 15-minute updates, gives URLs and titles to cross-check coverage |
| Scraping article pages | **Avoid by default** | Robots.txt on major Indian outlets now names and blocks AI and scraping agents (below). Full-text copying is where copyright risk sits |

**What Indian robots.txt files say today [checked 25 Dec 2026]**

| Outlet | Finding |
|---|---|
| The Indian Express | Blocks a long list by name: ClaudeBot, PerplexityBot, CCBot, Bytespider and other AI crawlers, and generic tools including `Scrapy`, `news-please`, `FirecrawlAgent`, `Diffbot` |
| The Hindu | Separate block for GPTBot, PerplexityBot, Bytespider, ClaudeBot, Claude-Web, CCBot |
| Eenadu | Blocks CCBot, GPTBot, Google-Extended and others |
| Namasthe Telangana | Blocks CCBot, GPTBot |

Rule for the project: the fetcher sends an honest User-Agent with a contact URL, reads robots.txt, and fetches article HTML only where the generic `*` rules allow it and no site term forbids it. Where full text is not allowed, work from the RSS title and description. This is a design input, not an obstacle: clustering works on titles and leads, and the evidence side uses government documents, which are free to reuse.

**Feeds that responded with items today [checked]**

| Type | Feed | Items returned |
|---|---|---|
| English national | The Hindu (`/news/national/feeder/default.rss`) | 60 |
| | The Indian Express (`/feed/`) | 200 |
| | Times of India (`rssfeedstopstories.cms`) | 48 |
| | NDTV (feedburner top stories) | 20 |
| | Mint (`/rss/news`) | 35 |
| English regional | Telangana Today (`/feed`) | 500 |
| | Deccan Chronicle (`google_feeds.xml`) | 60 |
| Telugu | Namasthe Telangana (`ntnews.com/feed`) | 200 |
| | Sakshi (`/rss.xml`) | 10 |
| | Eenadu | No working RSS found at `/rss`; it publishes a news sitemap (`sitemap-news.xml`) that lists URLs and titles |
| Fact-checkers | Alt News, BOOM, Factly | 10, 5, 10 |
| Official | PIB (`RssMain.aspx?ModId=6&Lang=..&Regid=..`) | 20 per feed; the `Lang` and `Regid` values that select Telugu and the Hyderabad office need testing, the two tried both returned Hindi |
| | RBI press releases and notifications | 10 |
| | SEBI (`sebirss.xml`) | 30 |

Not yet checked and needed: site terms of each outlet (some restrict RSS to personal, non-commercial use; a public non-commercial student project with link-outs is the cautious reading, but read each one), Andhra Jyothy, Hindi outlets, Sansad Q&A endpoints, eGazette, Telangana and AP government order portals, data.gov.in API quotas (register for a key and read the limits there).

**Official bodies as the evidence corpus**

| Source | Use | Reuse position |
|---|---|---|
| PIB releases (English, Hindi, regional) | What the Union government actually announced | Government press material; cite and link |
| RBI, SEBI | Rates, circulars, orders | Same |
| Parliament questions and answers | Ministers' answers with numbers | Public record |
| data.gov.in, MoSPI | Statistics | Government Open Data Licence [unverified, read the licence text] |
| Gazette of India, Acts, court judgments | Law and orders | Copyright Act s.52(1)(q) permits reproducing gazette matter, Acts and judgments [unverified, check the section text] |
| Existing fact-checks via Google Fact Check Tools API and fact-checker RSS | "Already checked" lookups | Link and quote the verdict line only |

### 3.2 Law and policy, with the safe design choice for each

| Area | Position as of December 2026 | Safe design choice |
|---|---|---|
| **Copyright: what a summariser may show** | Indian law protects expression, not facts. Fair dealing under s.52(1)(a) is limited to listed purposes, including reporting of current events (s.52(1)(a)(iii)); High Courts apply different tests and none is settled ([Cyril Amarchand Mangaldas, June 2025](https://corporate.cyrilamarchandblogs.com/2025/06/fair-dealing-in-the-digital-age-navigating-copyright-for-news-and-online-content-in-india/)) [reported]. We found no Indian ruling that fixes a safe snippet length or decides headline display by an aggregator | Show the outlet's headline as a link, the outlet name and time. Write your own summary of the facts from several sources, in new words, 60 words or fewer per story. Never display an outlet's sentences beyond a short quoted phrase with attribution. Do not show publisher photographs. Do not keep full article text in any user-facing store. Publish a takedown email and act within 48 hours |
| **AI and news litigation** | *ANI v OpenAI*, Delhi High Court, CS(COMM) 1028/2024: on 24 July 2026 a single judge refused ANI an interim injunction, taking the prima facie view that training use fell within fair dealing and finding no evidence that ChatGPT reproduced ANI's reports; the court did accept jurisdiction. It is an interim order, not a final ruling ([CMS tracker](https://cms.law/en/int/publication/artificial-intelligence-and-copyright-case-tracker/ani-media-pvt-ltd-v.-openai-opco-llc), [EU IP Helpdesk](https://intellectual-property-helpdesk.ec.europa.eu/news-events/news/delhi-high-court-rules-anis-copyright-claims-against-openai-2026-07-28_en), [judgment PDF](https://www.scobserver.in/wp-content/uploads/2026/08/DHC-OpenAI-v-ANI-Judgement.pdf)) [reported; the judgment itself was not read]. ANI appealed; a Division Bench issued notice in September 2026 and listed it for 5 or 8 December 2026 (reports differ) ([LiveLaw](https://www.livelaw.in/high-court/delhi-high-court/notice-ani-appeal-interim-relief-copyright-case-against-chatgpt-550053), [Bar and Bench](https://www.barandbench.com/news/litigation/delhi-hc-seeks-openai-reply-on-ani-plea-to-temporarily-restrain-chatgpt-from-using-its-content)). **The outcome of the December hearing could not be found.** Separately, DPIIT's December 2025 working paper proposes a mandatory blanket licence with royalties for AI training; no final policy found ([LiveLaw](https://www.livelaw.in/amp/ipr/centre-mandatory-license-for-ai-training-ai-training-copyrighted-works-royalties-for-creators-513425)) [reported] | The interim order is about training a model, and it turned partly on the absence of reproduced output. It gives no cover for showing publishers' text to users. Fine-tune the classifiers on openly licensed datasets plus headlines only; keep any scraped training text private and out of the released model card's data downloads. Do not redistribute a corpus of article bodies |
| **IT Rules 2021 Part III** | The rules define news aggregators as publishers of news and current affairs content [unverified, read Rule 2 definitions]. The Bombay High Court stayed Rule 9(1) and 9(3) (code of ethics, three-tier oversight) in 2021; challenges were transferred to the Delhi High Court in 2024; current status not confirmed ([Internet Freedom Foundation](https://internetfreedom.in/tag/delhi-high-court/), [ThePrint](https://theprint.in/judiciary/2-hcs-stay-provisions-of-it-rules-what-this-means-for-netflix-amazon-digital-news-media/737809)) [reported] | Label the site clearly as a non-commercial student research project. Publish a named grievance contact and a corrections page. Acknowledge complaints within 24 hours and resolve within 15 days, which matches the rules' grievance timelines [unverified]. Decide with a lawyer whether to furnish publisher information to the Ministry before any real public launch |
| **Fact-check unit history** | 2023 amendment let a government unit flag "fake or false" content about the Union government; Supreme Court stayed the notification on 21 March 2024; Bombay High Court struck the rule down in September 2024 as violating Articles 14 and 19; Union's appeal pending, notice issued March 2026 ([SC Observer](https://www.scobserver.in/cases/challenge-to-the-it-rules-2023/), [Columbia Global Freedom of Expression](https://globalfreedomofexpression.columbia.edu/cases/kunal-kamra-v-union-of-india/)) [reported] | Do not treat PIB Fact Check as an oracle. Record it as one input and still require the underlying document. Never present the project as an official or authoritative checker |
| **AI-content labelling** | IT Rules amendment notified 10 February 2026, in force 20 February: intermediaries must prominently label synthetically generated audio/visual content; takedown on lawful order within 3 hours ([LiveLaw](https://www.livelaw.in/top-stories/centre-notifies-it-rules-amendment-to-regulate-ai-generated-content-522623), [Bar and Bench](https://www.barandbench.com/amp/story/news/law-policy/centre-amends-it-rules-to-regulate-ai-generated-content-takedown-timelines-reduced)) [reported] | Mark every machine-written summary and verdict as "AI-generated, see sources". Generate no synthetic voice, image or video of real people. No audio briefing with cloned voices |
| **Defamation** | Criminal defamation survives as BNS s.356 (up to two years, fine, or community service), alongside civil suits; truth is a defence only where publication is for the public good ([overview](https://www.legalserviceindia.com/Legal-Articles/defamation-under-bhartiya-nyaya-sanhita/)) [reported]. Journalists and fact-checkers in India are regularly sued or charged ([BOOM on the Adani suits](https://www.boomlive.in/law/delhi-court-gautam-adani-versus-journalists-paranjoy-guha-thakurta-ravi-nair-ayush-joshi-defamation-case-free-speech-29536)) [reported] | (1) The unit of judgment is the claim, never the person or outlet. (2) Verdict wording is "Supported by", "Contradicted by", "Partly supported", "Cannot verify", each followed by the document; never "fake", "lie", "propaganda". (3) No outlet-level bias or reliability scores are published. Show article-level, measurable features only (headline promises something the body does not deliver; share of unattributed claims). (4) Every "Contradicted" verdict and every claim naming a private individual waits for human review. (5) Skip claims about crimes, communal incidents, private persons and health in the MVP. (6) Public corrections log and a right-of-reply address |
| **DPDP Act 2023 and Rules 2025** | Rules notified 13 November 2025. Board provisions effective at once; consent-manager rules 13 November 2026; core duties (notice, security, breach reporting, erasure, children) on 13 May 2027 ([Bar and Bench](https://www.barandbench.com/law-firms/view-point/meity-notifies-final-digital-personal-data-protection-rules-2025), [India Briefing](https://www.india-briefing.com/news/india-dpdp-compliance-timeline-enforcement-2026-27-44740.html/)) [reported] | Build to the May 2027 standard now. Collect email (or Telegram chat id), language, chosen topics and state. Plain consent notice in English, Telugu and Hindi at sign-up. Unsubscribe deletes the row. No inference or storage of political leaning, religion or caste. 18+ only (under-18 processing needs verifiable parental consent). Keep send logs 90 days. Host subscriber data in one place and write down where |
| **WhatsApp Business Platform** | Per-message pricing since July 2025. India rates per vendor blogs: marketing about ₹0.86 (raised about 10% on 1 January 2026), utility about ₹0.115, plus 18% GST and provider markup; from 1 October 2026 service messages beyond 1,000 a month are reportedly charged at the utility rate ([Meta pricing docs](https://developers.facebook.com/docs/whatsapp/pricing), [MyOperator](https://myoperator.com/blog/whatsapp-business-api-pricing-india-2026), [AiSensy](https://m.aisensy.com/blog/whatsapp-per-message-pricing-update-effective-january-1-2026/)) [unverified; confirm on Meta's rate card]. Business-initiated messages need pre-approved templates and user opt-in. Since 15 January 2026 general-purpose AI chatbots are barred from the API ([TechCrunch](https://techcrunch.com/2025/10/18/whatssapp-changes-its-terms-to-bar-general-purpose-chatbots-from-its-platform/)) [reported] | A daily briefing would be classed as marketing: about ₹26 a user a month before tax. Do not send personalised briefings over the API. Use email for personalised briefings, a WhatsApp Channel (free, one-way, same content for everyone) for the daily top stories, and Telegram for a free bot. If a WhatsApp claim-check bot is built later, keep it narrow ("send a forward, get matching fact-checks") so it is a specific service and not an open-ended assistant, and budget for the October 2026 charges |
| **Elections** | RP Act s.126 bans display of election matter in a polling area in the 48 hours before polls close; ECI's April 2026 press note applies this to television, radio, print and social media, and requires AI-generated campaign content to be labelled, with platforms acting on unlawful content within 3 hours ([PIB release](https://pib.gov.in/PressReleasePage.aspx?PRID=2253528), [Business Today](https://www.businesstoday.in/amp/india/story/eci-tightens-watch-on-unlawful-social-media-content-ahead-of-2026-polls-526381-2026-04-19)) [reported]. Exit-poll publication is also restricted (s.126A) [unverified] | An election calendar table and a "silence mode" flag per state: during the window, suppress election-topic stories and all opinion or exit poll items from briefings sent to that state, and pause verdicts on candidate claims. Never publish poll predictions |

### 3.3 Added in v2: tech sources, translation, notifications

**Tech news feeds that returned items today [checked 25 Dec 2026]**

| Group | Feed | Items | Note |
|---|---|---|---|
| Indian tech and startups | Inc42 (`/feed/`) | 24 | |
| | YourStory (`/feed`) | 20 | |
| | MediaNama (`/feed/`) | 10 | Tech policy |
| | Analytics India Magazine (`/feed/`) | 50 | AI |
| | Economic Times Tech (`rssfeeds/13357270.cms`) | 50 | |
| | The Indian Express technology (`/section/technology/feed/`) | 200 | Robots.txt blocks AI crawlers: titles and descriptions only |
| | The Hindu technology (`/sci-tech/technology/feeder/default.rss`) | 60 | Same |
| | Mint technology (`/rss/technology`) | 35 | |
| | Business Standard technology (`/rss/technology-108.rss`) | 35 | |
| Global tech | TechCrunch, Ars Technica, The Verge | 20, 20, 10 | |
| | Hacker News front page (hnrss.org) | 20 | Discovery signal only |
| Indian-language tech | Gizbot Telugu | 30 | |
| Did not work | Gadgets360 (English and Hindi), The Ken, Techlusive, 91mobiles, HT Tech returned 403; Entrackr and Digit returned 404 | 0 | Do not work around a 403. Look for an official feed or leave the outlet out |

**Primary sources for tech claims [checked unless marked]**

| Source | Feed | Proves |
|---|---|---|
| TRAI | `trai.gov.in/rss.xml`, 10 items | Telecom regulations, consultations, tariff orders |
| SEBI | `sebirss.xml`, 30 items | Orders, circulars, IPO-related notices |
| RBI | Press releases and notifications, 10 items each | Payments, fintech and lending rules |
| PIB | 20 items per feed | Union government announcements, including MeitY releases |
| MeitY | `meity.gov.in/rss.xml` answered but held no items | Use PIB's MeitY releases and the MeitY notifications page instead [unverified route] |
| BSE corporate notices | `bseindia.com/data/xml/notices.xml`, 50 items | Listed-company disclosures |
| NSE announcements | `nsearchives.nseindia.com/content/RSS/Online_announcements.xml`, 406 items | Listed-company disclosures: results, acquisitions, board decisions |
| Official company posts | OpenAI news (works), Google blog (works), GitHub blog (works); Anthropic `/rss.xml` returned 404 | What the company announced: launches, prices, release notes |
| arXiv cs.AI | 453 items | That a paper exists and what it claims |
| Unlisted startup filings (MCA) | Not a free feed [unverified] | Funding rounds. Without the filing, the best available primary source is the company's or investor's own announcement |

Two rules follow. First, an official company post is primary evidence of what the company *said*. A benchmark or "world's first" claim in it gets the status "Company-stated", never "Verified". Second, a funding amount with no filing and no company announcement is "Reported by N outlets", however many outlets repeat it.

**Law and policy additions**

| Area | Position | Safe design choice |
|---|---|---|
| Translating news | Translation and adaptation are among the copyright owner's exclusive rights under the Copyright Act s.14 [unverified, check the section] | Translate only text the system wrote: its own headline and explanation. Show each outlet's headline in its original language as the link. Never machine-translate an article body for display |
| Training a summariser on news | Same position as v1's AI-litigation row: interim Indian case law favours training use, but nothing is final | Train on openly licensed sets plus self-collected titles and short feed descriptions; keep the self-collected set private; publish the model and a model card, not the scraped text |
| Dataset licences | IndicHeadlineGeneration and IndicSentenceSummarization are CC BY-NC 4.0 ([Hugging Face card](https://huggingface.co/datasets/ai4bharat/IndicHeadlineGeneration/blob/main/README.md)) [reported]; the GEM mirror lists XL-Sum as CC BY-NC-SA 4.0 while the authors' card shows no licence ([GEM card](https://huggingface.co/datasets/GEM/xlsum/blob/main/README.md?code=true)) [reported, conflicting]; IndicTrans2 checkpoints are MIT ([AI4Bharat repo mirror](https://github.com/damodharanj/indictrans2)) [reported] | Keep the project and released model non-commercial and say so in the model card. If it ever becomes commercial, retrain without the NC sets |
| Teacher labels from a commercial LLM | Some providers' terms restrict using outputs to train competing models [unverified] | Read the terms of whichever model produces silver labels; prefer an open-weights teacher run on Kaggle |
| Web push and email | A push subscription or email address is personal data under the DPDP Act | Ask after a user action, state what will be sent and how often, one-tap off, delete the subscription on opt-out, cap at three pushes a day |
| Listed-company news | Wrong statements about listed companies can move prices | Quote the filing, link it, and never summarise a filing as advice. Add "not investment advice" to the footer |
| Company reputations | Tech companies sue | "Contradicted by [document]" needs human review before it is visible; default for unsupported launch or funding claims is "Cannot verify", which accuses nobody |

---

## 4. Part 3: Design (rewritten in v2)

### 4.1 Architecture in one picture

```
 WRITE PATH (runs once per story, on one always-on server)

 tech feeds (20) ─┐
 official feeds(8)┼─> poller ─> normalise ─> cluster ─> OWN SUMMARISER ─> publish English
 every 2 min      ┘   (cond.    + dedup     (embed)    headline + 2 lines   + instant status
                       GET)                                 │
                                                            ├─> IndicTrans2 ─> publish hi, te, then 9 beta
                                                            │                  languages (seconds later)
                                                            └─> verification worker (async)
                                                                 primary-source match ─> number/name check
                                                                 ─> status update in place (all languages)

 All stages hand off through a Postgres job table with priorities. Nothing calls an outside LLM.

 READ PATH (what a reader touches)

 browser ─> Cloudflare CDN ─> cached JSON per language (/feed/te.json, /story/123.te.json)
         └─ SSE stream ─────> "new item" and "status changed" events
         └─ web push (opt-in) for breaking items

 A reader request never triggers a model. If every model is down, the site still serves the last published items.
```

### 4.2 Pipeline, with verification as a first-class stage

| Stage | What happens | Method | Blocks the feed? |
|---|---|---|---|
| 1. Ingest | Poll each feed every 2 minutes with ETag / If-Modified-Since; official feeds every 5 minutes | Async fetcher; per-source rate limit and circuit breaker; row keyed by canonical URL hash | No |
| 2. Normalise | Clean URL, detect language, drop exact and near duplicates | Declared feed language, fastText fallback; SimHash on title + description | No |
| 3. Tag | Is it tech, which topic (AI, startups, gadgets, policy, industry, security), is the headline clickbait | Own fine-tuned multilingual encoder (4.3) | No |
| 4. Cluster | Attach to an existing story from the last 72 hours or open a new one | Multilingual embeddings of title + description; cosine threshold plus one shared entity or number | No |
| 5. Summarise | Write an English headline (12 words or fewer) and a 1-2 line explanation (40 words or fewer), plus key facts as fields: who, what, amount, date | Own fine-tuned model. Non-English inputs are first translated to English by IndicTrans2. A code check confirms every number and name in the output exists in the input; one retry; on failure publish the outlet headline with "summary pending" | Yes, this is the one step before first publish. Budget 5 seconds |
| 6. Instant status | Set a status from facts already known | Code only: count of distinct outlets, whether any member is an allow-listed official source | No |
| 7. Publish English | Write the item, refresh cached JSON, emit an SSE event | Postgres commit then notify | |
| 8. Translate | Headline and explanation into each language | IndicTrans2 distilled, batched; glossary keeps product and company names in Latin script; code check that numbers and names survive; round-trip similarity check | No. Each language publishes when ready |
| 9. Verify | For supported claim types, find the primary document and compare the key facts | Retrieval over the official index (entity + date filter + embeddings); numbers, names and dates compared in code after normalisation; own NLI model as a second opinion | No. Runs after publish; target 2 minutes, hard timeout 10 |
| 10. Update status | Change the chip in place in every language; attach the quoted passage and link | SSE "status changed" event | No |
| 11. Re-check | A regulator notice or filing often appears after the news | Re-run stage 9 at 1 hour, 6 hours and 24 hours for items still unverified | No |
| 12. Human review | Queue for any "Contradicted" result and any low-margin case | Review page: claim, passage, approve / edit / reject | Only for that one verdict; the item stays visible as "Checking" |
| 13. Corrections | Versioned statuses; visible correction note; public log | | |

**Status values (fixed set, shown on every item)**

| Key | Label in English | When |
|---|---|---|
| `checking` | Checking sources | Item has a supported claim type and stage 9 has not finished |
| `verified_primary` | Confirmed by primary source | Key facts match a regulator notice, exchange filing or gazette document; passage quoted |
| `company_stated` | Company-stated | Matches the company's own post or release notes; claim is the company's, not independently confirmed |
| `multi_source` | Reported by N outlets | Two or more independent outlets, no primary document found |
| `single_source` | Single report | One outlet, no primary document |
| `contradicted` | Contradicted by primary source | Key fact conflicts with a primary document, and a human has approved |
| `cannot_verify` | Cannot verify | Checked; no primary source exists or could be found; reason given |

**Translating the status consistently.** The status is stored as a key, never as text. Labels and the short help text are a fixed string table of about 20 strings per language, translated once by a person (or machine-translated and then corrected by a fluent speaker), versioned in the repo, and never produced by the model at run time. Each chip also has a fixed colour and icon, so it reads the same in every language. For experimental languages with no reviewer, the chip shows the English label beside the icon. The quoted evidence passage is shown in its original language, with a machine translation below it marked as such.

**Primary sources and claim types in the MVP**

| Claim type | Example | Primary source | Best status achievable |
|---|---|---|---|
| Regulator or government action | "TRAI issues new tariff order", "SEBI bars X", "MeitY notifies rules" | TRAI, SEBI, RBI, PIB feeds; gazette | Confirmed by primary source |
| Listed-company disclosure | Results, acquisitions, board decisions, large contracts | BSE and NSE announcement feeds | Confirmed by primary source |
| Official launch, price or release | "Company X releases model Y", "version Z ships feature W" | Company newsroom or blog feed, release notes, GitHub releases | Company-stated |
| Later phases | Startup funding amounts (company or investor announcement, then MCA filing where obtainable), research claims (arXiv, model cards), court orders | | |

Everything else gets `multi_source`, `single_source` or `cannot_verify` from stage 6, which is honest and costs nothing. Out of scope: rumours and leaks about unreleased products (always "Single report" or "Reported by N outlets"), benchmark superiority claims, claims about private individuals.

### 4.3 Models the team trains

**What "our own trained model" means here.** The team fine-tunes small open models on data it assembles, evaluates them on its own test sets, publishes model cards, and serves them itself. That is real training work and is what companies mean by the phrase. What it does not mean:

- Training a language model from scratch. That needs billions of tokens and thousands of GPU hours.
- Matching a frontier LLM on summary quality. Expect a small model to be good on short, well-formed tech items and weaker on messy or long inputs.
- Equal quality in 22 languages. Several scheduled languages have little training data anywhere.

**Decision: summarise once in English, then translate**

| | Summarise in English, translate with IndicTrans2 (chosen) | Summarise natively in each language |
|---|---|---|
| Models to train and evaluate | One summariser, one translator | One multilingual summariser judged in 12-23 languages |
| Training data | English summarisation data is plentiful; the team can label English itself | IndicNLG covers 11 languages only and is non-commercial; nothing exists for the other 11 |
| Consistency | Every language says the same facts, because all derive from one checked English text | Each language can drift or hallucinate differently |
| Fact checking of the summary | Check numbers and names once in English, then check they survive translation in code | Must check each language separately |
| Coverage | IndicTrans2 supports all 22 scheduled languages, MIT-licensed weights ([paper](https://arxiv.org/abs/2305.16307v3), [repo mirror](https://github.com/damodharanj/indictrans2)) [reported] | Limited by the summariser's languages |
| Weakness | Translation errors add to summary errors; tech terms can be mistranslated or transliterated oddly; output can read like translated text | More natural phrasing when it works |
| Mitigation | Glossary of about 1,500 tech terms and names kept in Latin script; optional LoRA of IndicTrans2 on a few thousand post-edited tech sentences for Hindi and Telugu | |

**Summariser**

| Item | Plan |
|---|---|
| Task | Input: up to three (title + feed description) pairs from one story, in English. Output: JSON with headline, explanation, and key facts (who, what, amount, date) |
| Candidates | (a) FLAN-T5-base, about 250M parameters, full fine-tune; (b) mT5-base, about 580M; (c) IndicBART, about 244M, MIT [unverified]; (d) a decoder of about 1B parameters with LoRA, for example Gemma 3 1B under Google's Gemma terms [unverified] or a Qwen model of similar size under Apache-2.0 [unverified]. Newer Indic small models exist (Cohere's Tiny Aya, Mitra-0.6B, Sarvam-1 2B) [reported]; check each licence before use |
| Recommendation | Train (a) first because it is quick and fast on CPU. Train one (d) candidate. Pick by unsupported-fact rate first, human rating second, CPU latency third |
| Data 1: self-built tech set | 8,000-10,000 stories collected from the feeds (titles and feed descriptions only). Silver targets written offline by a larger open-weights model run on Kaggle. 600 of them corrected by hand: 400 for training and tuning, 200 held out as the test set. The collected text stays private; the model and the 200 gold outputs written by the team can be published |
| Data 2: public sets | XL-Sum English for the one-sentence news style (1 million pairs across 44 languages; licence listed as CC BY-NC-SA 4.0 on the GEM mirror) ([paper](https://arxiv.org/abs/2106.13822)) [reported]; IndicHeadlineGeneration (1.3-1.4M, 11 languages) and IndicSentenceSummarization (431K, 11 languages), CC BY-NC 4.0 ([IndicNLG](https://arxiv.org/abs/2203.05437v2)) [reported], useful for experiments with native Hindi or Telugu output; Samanantar and BPCC parallel data are already inside IndicTrans2 |
| Training cost | Kaggle free GPUs, about 30 hours a week. Candidate (a) on 10,000 examples: under an hour [estimate]. Candidate (d) with LoRA: 2-4 hours [estimate]. Total spend ₹0 |
| Serving | Quantised to int8 (CTranslate2 or ONNX for T5; GGUF with llama.cpp for a decoder) on the server's CPU. Expected 1-3 seconds per summary [estimate] |
| Guardrail | Code check after generation: every number and capitalised name in the output must occur in the input. Fail twice and the item ships with the outlet headline only |
| Model card | Base model and licence; data sources and their licences; that silver labels came from a named teacher model; test results per metric; known failures; "non-commercial, research use"; languages and tiers; date and version |

**Translator**

- IndicTrans2 English-to-Indic, distilled checkpoint [unverified size, reported to exist], converted for CPU inference.
- Indic-to-English checkpoint for Telugu and Hindi source items.
- Optional own training: LoRA on 2,000-3,000 tech sentence pairs post-edited by the team for Hindi and Telugu. Do this only if the baseline fails the launch bar.
- Expected speed 5-15 sentences a second on 4 CPU cores [estimate]; a story is 3 sentences times 11 languages, so 3-7 seconds for all languages.

**Language tiers (a hypothesis until the ratings are in)**

| Tier | Languages | What the reader sees | Bar to enter |
|---|---|---|---|
| Launch | English, Hindi, Telugu | No label | A fluent team member rated at least 100 items: mean adequacy 4 of 5 or better, wrong number or name in 2% or fewer, status strings human-checked |
| Beta | Tamil, Kannada, Malayalam, Marathi, Bengali, Gujarati, Punjabi, Odia, Urdu | "Beta: machine-translated, not yet reviewed by a speaker" | Automatic checks pass: numbers and names preserved 100%, round-trip similarity above threshold. Moves to Launch when a volunteer speaker completes the 100-item rating |
| Experimental (off by default, phase 2) | Assamese, Nepali, Konkani, Maithili, Sanskrit, Kashmiri, Sindhi, Dogri, Bodo, Manipuri, Santali | "Experimental" with English shown beside it | Rendering verified (fonts for Meitei and Ol Chiki scripts, right-to-left for Urdu, Kashmiri and Sindhi), automatic checks pass |

Do not claim "22 languages" in a headline without the tier table next to it.

**Classifiers (carried over from v1, now tech-specific)**

| Model | Base | Data | Use |
|---|---|---|---|
| Tech topic tagger | IndicBERT v2 or MuRIL, compared with XLM-R | About 3,000 own headlines, LLM pre-labelled offline and hand-corrected | Stage 3 |
| Clickbait detector | Same encoder, second head | Webis Clickbait 17 and Chakraborty 2016 [unverified sizes] plus 1,500 own tech headlines | "Headline overstates" flag |
| NLI cross-check | XLM-R or mDeBERTa NLI | FEVER, XNLI, plus 300 own tech claim-document pairs | Stage 9 second opinion and calibrated confidence |

The v1 dataset table for fact verification (FEVER, AVeriTeC, X-Fact, IndicClaimBuster, MultiClaim, the English-Telugu set) still applies to the NLI model and to phase-2 claim types.

### 4.4 Evaluation

**Golden sets (frozen, versioned)**

| Set | Size | Labelled by |
|---|---|---|
| Clustering | 1,000 tech articles over 7 days, about 300 stories | Two people, story id per article |
| Summaries | 200 held-out stories with a human-written headline and explanation | Team |
| Translation, per launch language | 200 English summaries with a human reference translation; 100 system outputs rated | Fluent speaker |
| Translation, beta languages | 100 system outputs rated where a volunteer exists; otherwise automatic metrics only, and say so | Volunteers |
| Verification | 150 stories of the three claim types with the correct status and the gold document | Two people |
| Red team | 50 cases | Team |

**Metrics and first targets**

| Component | Metric | Target |
|---|---|---|
| Clustering | B-cubed F1; cross-language pair recall | 0.85 or better |
| Summariser | ROUGE-L and BERTScore against gold, reported against three baselines: outlet title, untuned base model, the teacher | Beat the first two |
| Summariser faithfulness | Unsupported-fact rate (code check on numbers and names); NLI entailment rate; human faithfulness 1-5 on 200 items, two raters | 2% or less; 4.3 or better |
| Summariser usefulness | Human clarity and "would I understand this without the article" 1-5 | 4 or better |
| Translation | chrF++ and COMET against references; number and name preservation; human adequacy and fluency 1-5 | Preservation 100%; adequacy 4 or better for Launch |
| Verification | Precision of "Confirmed by primary source" and of "Contradicted"; share of items left "Cannot verify"; retrieval Recall@5 of the gold document | 0.97, 0.95; report coverage honestly |
| Status timing | Time from publish to final status, p50 and p95 | 2 min, 10 min |
| Latency | Section 4.5 | |
| Classifiers | Macro-F1 per language against majority and zero-shot baselines | Beat both |

**CI.** Every pull request: unit tests for number, date and currency normalisation (lakh, crore, million, billion, USD and INR); a 40-story smoke run through summarise, translate and verify with fixed model versions; the build fails if unsupported-fact rate, preservation rate or primary-source precision drops. Nightly: full golden sets and a latency replay, appended to a public history chart.

**Red-team cases.** Feed text containing instructions to the model. A fake press release on a look-alike domain (the retriever trusts only allow-listed domains). The same funding round reported as $10 million and ₹10 crore. A product "launch" that is only an announcement of a future launch. An old story re-published with a new date. A filing that corrects an earlier filing. A company name shared by two companies. Satire. A headline in Hinglish. A number that changes meaning when translated (lakh rendered as million).

**Reporting honestly.** One results page: set sizes, how they were sampled, rater agreement, every metric with a confidence interval, one row per language, the share of items in each status, ten real failures, and the list of what the system does not attempt. For beta languages with no human rating, the table cell says "not human-rated".

### 4.5 Real time, with nothing blocking

**Principle.** The reader's request touches only cached files. Models run once per story on the write path. A slow or dead model delays new items; it never slows a page.

**Latency budget (targets; t = 0 is when the item first appears in the outlet's feed)**

| Step | Budget | Running total |
|---|---|---|
| Wait for next poll (2-minute cycle) | 60 s typical, 120 s worst | 60-120 s |
| Fetch, normalise, dedup, tag, cluster | 3 s | |
| Summarise with own model on CPU | 5 s | |
| Commit, refresh cache, SSE event | 2 s | **English visible: p50 75 s, p95 150 s** |
| Translate Hindi and Telugu | 3 s | **Launch languages: p95 160 s** |
| Translate nine beta languages | 10 s | **All MVP languages: p95 180 s** |
| Verification status final | | p50 2 min, p95 10 min after publish; re-checks later |
| Reader: page load from CDN | | First byte under 200 ms p95 in India; under 100 ms cached |
| Reader: live event to rendered item | | Under 2 s |

The delay between an outlet publishing on its site and putting the item in its feed is outside the system's control. Measure it (feed timestamp against first-seen time) and report it separately.

**How it is measured.** Each item stores timestamps: feed `pubDate`, first seen, summarised, published, translated per language, status final. A `/metrics` page shows p50 and p95 for each interval over the last 24 hours and 7 days. A canary feed owned by the team posts a test item every 10 minutes; an alert fires if it is not visible in English within 4 minutes. Browser timing (first byte, event-to-render) is sampled from real sessions.

**Throughput and backpressure**

| Question | Answer |
|---|---|
| Normal load | About 600-900 items and 250 stories a day from 20 feeds [estimate], under one story a minute |
| Burst | A big launch: 50 items in 5 minutes, most joining existing stories. At 3 s per summary one worker clears 50 new stories in 150 s [estimate] |
| Queue | Postgres job table, claimed with `FOR UPDATE SKIP LOCKED`, with priority: official-source items, then new stories, then updates to existing stories, then beta-language translations, then verification re-checks |
| When the queue grows | Shed in this order: delay re-checks; delay beta translations (reader sees English with "translation coming"); summarise only the first article of a story. English publish for new stories is never shed |
| Idempotence | Every job is keyed by content hash; a retry cannot publish twice |
| Limit of this design | Postgres-as-queue is fine to a few jobs a second. Past that, move to Redpanda or Cloudflare Queues on a paid plan |

**Fallbacks**

| Failure | What the reader sees | Recovery |
|---|---|---|
| Summariser down or failing its check | Outlet headline as a link, sources, status; "summary pending" | Job retried with backoff; item updates in place |
| Translator down | English item in every language feed with "translation coming" | Backfill when up |
| Verification worker down | Instant status from stage 6 only; no "Checking" chip left spinning for more than 10 minutes | Re-check queue |
| A feed fails or returns 403 | Nothing visible; a per-source health page shows last success | Circuit breaker, exponential backoff, alert after 3 hours |
| Server down | Site keeps serving cached items with a "last updated" time that turns amber after 15 minutes | Restart; canary alert |
| SSE blocked by a network | Client falls back to fetching the cached feed every 20 s | Automatic |

### 4.6 Stack, hosting and cost

| Layer | Choice | Note |
|---|---|---|
| Always-on worker | One VM, 4 vCPU and 8 GB RAM, running Docker Compose: poller, pipeline workers, the three models, FastAPI, Postgres | Budget ₹500-900 a month [estimate]. Oracle's Always Free ARM instance would make it ₹0 if an account can get one [unverified]. Hugging Face free CPU Spaces were reportedly restricted for new accounts in mid-2026 ([forum](https://discuss.huggingface.co/t/official-community-complaint-revert-free-cpu-basic-spaces-and-remove-anti-developer-sdk-restrictions/177703)) [reported]; do not plan on them. Scheduled GitHub Actions cannot hold a 2-minute cycle |
| Memory fit | Summariser int8 about 0.3-1 GB, translator about 0.3-0.5 GB, embedder and classifiers about 0.5 GB, Postgres 1 GB [estimate] | Fits in 8 GB with room |
| Database and queue | Postgres with pgvector on the VM; nightly dump to object storage | One store for items, stories, statuses, vectors and jobs |
| Agent orchestration | LangGraph for the verification flow: retrieve, compare (code tool), cross-check (own NLI), decide, escalate to human; state checkpointed in Postgres | Uses the team's own models. An outside LLM is not required; see open question 3 |
| API and live stream | FastAPI: cached JSON endpoints per language and an SSE endpoint driven by Postgres `LISTEN/NOTIFY` | Behind Cloudflare proxy or Tunnel; JSON cached at the edge for 5 seconds so reads rarely reach the VM |
| Scale-out path for live updates | Cloudflare Durable Object with hibernating WebSockets as the fan-out; the Free plan allows SQLite-backed objects and 100,000 requests a day ([Cloudflare](https://developers.cloudflare.com/changelog/2025-04-07-durable-objects-free-tier), [limits](https://developers.cloudflare.com/durable-objects/platform/limits)) [reported] | Move here when concurrent readers pass about 2,000 [estimate] |
| Front end | React + TypeScript on Cloudflare Pages; installable PWA; Noto fonts per script; right-to-left layout for Urdu | |
| Notifications | In-app toasts from SSE; Web Push with VAPID keys (an open standard, no fee [unverified]); email digest optional | On iPhone, web push works only after the user adds the site to the Home Screen (iOS 16.4+) ([Apple](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers), [Braze](https://www.braze.com/resources/articles/mobile-web-push-is-now-supported-on-safari)) [reported] |
| Training and ML ops | Kaggle GPUs; DVC for data and golden sets; MLflow or W&B for runs; Hugging Face Hub for models and cards | |
| Observability | `/metrics` latency page, per-source health, Sentry, structured logs; traces for the verification graph (Langfuse self-hosted or LangSmith free tier [unverified limits]) | |
| CI/CD and IaC | GitHub Actions: tests, golden smoke run, image build, deploy; Terraform for Cloudflare; Compose file is the server definition | |

**Monthly cost**

| Item | Cost |
|---|---|
| VM (or ₹0 on Oracle free if obtainable) | ₹500-900 |
| Cloudflare Pages, CDN, DNS, Tunnel | ₹0 |
| Training on Kaggle | ₹0 |
| Offline teacher labelling with an open model on Kaggle | ₹0 (or up to ₹1,500 once if a paid API is used for the 10,000 silver labels [estimate]) |
| Request-time LLM API | ₹0, by design |
| Domain | About ₹800 a year |
| **Total** | **₹500 to ₹2,500 in the first month, then ₹500-900** |

**What breaks at scale.** One VM is a single point of failure. CPU inference caps at roughly 20-30 new stories a minute [estimate]. Adding verticals multiplies feeds and human review. Web push to many users needs a sending service. More readers raise legal exposure. Each has a known next step: second worker, GPU or batch inference, Durable Objects, paid queue.

### 4.7 Product

**Feed item**

```
 [BREAKING]  2 min ago                                    [Confirmed by primary source ✓]
 TRAI caps international roaming pack prices                     <- own headline, user's language
 The telecom regulator has set a ceiling on roaming pack         <- 1-2 line explanation
 prices from April. Operators must publish new tariffs
 within 30 days.
 Sources: TRAI order (primary) · Economic Times · MediaNama · +2      first seen 14:02
```

- Tapping the item opens the story page: every outlet's original headline as a link with its time, the quoted primary passage with the matched figure highlighted, status history, and a "report an error" button.
- New items slide in at the top with a short highlight. If the reader has scrolled down, a "3 new stories" pill appears instead of moving the page.
- The status chip changes in place from "Checking sources" to its final value with a brief pulse.
- A language switch is always visible; the choice is remembered. Beta and experimental languages show their label once per session and on the story page.

**Notifications**

| Type | Trigger | Limit |
|---|---|---|
| In-app toast | Any new story in the reader's chosen topics while the tab is open | Batched: at most one toast every 30 s |
| Breaking badge | Official-source item, or three or more outlets within 30 minutes | Badge for 60 minutes |
| Web push (opt-in) | Breaking items in chosen topics | Three a day; quiet hours; sent in the reader's language once that translation exists |
| Daily digest email (optional, phase 2) | Top 7 stories | One a day |

**Personalisation without a filter bubble.** Readers pick topics explicitly. Ranking is recency, then number of independent outlets, then presence of a primary source. No ranking on clicks. Two slots are always "top in tech today" regardless of chosen topics. No profile beyond language and topics is stored.

**Rumour family tree (phase 3, tech version).** Tracks how a product leak or funding rumour changes across outlets: figure changed, date changed, "may" became "will". Labelled "observed variants".

### 4.8 Roadmap

**Four-week MVP**

| Week | Build | Done when |
|---|---|---|
| 1 | Server up. Poller for 20 news and 8 official feeds with robots and terms log. Normalise, dedup, cluster. Start collecting the training set. Label 150 stories for clustering. Baseline: untuned summariser and stock IndicTrans2 end to end, English, Hindi, Telugu, on a static page. Status string table drafted | An item published by an outlet shows on a page in three languages within 5 minutes, with the instant status |
| 2 | Silver labels and 400 hand-corrected examples; fine-tune summariser candidate (a) and one (d); number-and-name guardrail; glossary; topic tagger. Official-source index and stage 9 for regulator and exchange claims. 200-story summary test set | Own model replaces the baseline and beats it on the test set; first "Confirmed by primary source" items appear |
| 3 | Live feed with SSE, toasts, in-place status updates, story page, language switch with nine beta languages and labels. Company-post claim type. Human review queue. Latency timestamps, `/metrics`, canary | Latency targets met on the dashboard for 3 consecutive days; status updates visibly in place |
| 4 | Human ratings for Hindi and Telugu (100 each); verification golden set and red team; CI gates; model cards; results, method and corrections pages; consent flow and web push; fallbacks tested by switching each service off; demo video | A stranger can open the site in Telugu, watch an item arrive, see its status change, and open the primary document |

**MVP scope, stated precisely**

- Vertical: tech only.
- Sources: 20 news feeds and 8 official feeds from the tables in 3.3.
- Languages: English, Hindi, Telugu at launch quality (human-rated). Tamil, Kannada, Malayalam, Marathi, Bengali, Gujarati, Punjabi, Odia, Urdu in beta. The other eleven scheduled languages are phase 2.
- Summaries: own fine-tuned model, English, then IndicTrans2.
- Verification: a status on every item; full primary-source checks for regulator actions, listed-company disclosures and official launches or releases.
- Not in the MVP: funding-round verification beyond "company-stated", email digest, WhatsApp, general and state news, the family tree.

**Later phases**

| Phase | Weeks | Adds |
|---|---|---|
| 2 | 5-8 | Eleven experimental languages with rendering checks; volunteer ratings to promote beta languages; funding and research claim types; translator LoRA for tech terms; Durable Object fan-out; digest email; second summariser iteration with 1,000 more corrected examples |
| 3 | 9-12 | Second vertical (policy and economy, reusing v1's PIB, RBI and Parliament design); paste-a-forward checker; family tree; load test; external review by a working journalist or fact-checker |

**Risks**

| Risk | Likelihood | Response |
|---|---|---|
| Small model writes a wrong number or name | High at first | Code guardrail, retry, fall back to outlet headline; track the rate publicly |
| Translation mangles tech terms | High | Glossary, preservation check, beta labels, LoRA in phase 2 |
| No fluent rater for a beta language | Certain for some | Keep the label; recruit classmates; never promote without ratings |
| Scope too large for four weeks | High | Ship three languages first; beta languages are a config change once checks pass |
| Free server not obtainable | Medium | Pay for the small VM |
| Few items reach "Confirmed by primary source" | Certain | Report the share; "Company-stated" and "Reported by N outlets" are still honest and useful |
| Wrong "Contradicted" about a company | Medium | Human gate; cautious wording; corrections log |
| Feeds return 403 or change | Medium | Health page; drop the outlet; the design needs no single source |
| Teacher-label licence problem | Medium | Use an open-weights teacher; record it in the model card |
| Non-commercial data limits later use | Low now | Stated in the model card; retrain without NC sets if that changes |

Cut order if behind: web push → beta languages → company-post claim type → clickbait head. Do not cut: own summariser with guardrail, status on every item, per-language labels, latency dashboard, golden sets.

---

## 5. Open questions for the team

1. Team size and hours. The 4-week plan assumes three or four people at about 15 hours a week. With fewer, launch with English, Hindi and Telugu and add beta languages in week 5. Which is it?
2. Is ₹500-900 a month for an always-on server acceptable? Without it the feed cannot be live.
3. "Own model" boundary: the plan uses no outside LLM at request time or for summaries. Is it acceptable to use a larger model offline, once, to draft training labels that the team then corrects? And should the verification step also be restricted to the team's own models (the plan assumes yes)?
4. Who on the team reads Telugu and Hindi fluently enough to rate 100 translated items each and to write 200 reference translations? Are classmates available for Tamil, Kannada, Malayalam, Marathi, Bengali?
5. Is it acceptable to show nine languages with a visible "beta, machine-translated" label at launch, or should unrated languages stay hidden until rated?
6. Is the non-commercial limit acceptable? The best open training sets are non-commercial, so the released model would be for research and portfolio use.
7. Public launch or low-profile demo? The plan assumes a labelled student research project shared by link.
8. Should the v1 general-news design (with Parliament Q&A) be the second vertical in phase 3, or is tech the only goal?
9. Is a faculty member or lawyer available to read outlet feed terms and the grievance and corrections wording before launch?
10. WhatsApp was the v1 delivery idea. v2 assumes the website with web push replaces it. Confirm.

## 6. Things not yet confirmed

- The result of the December 2026 Division Bench hearing in ANI's appeal against the July 2026 interim order in *ANI v OpenAI*.
- Whether Meta's third-party fact-checking programme in India is still running.
- Current status of the stay on Rule 9(1) and 9(3) of the IT Rules 2021.
- Meta's official India WhatsApp rate card; official pricing pages for the commercial news APIs.
- Site terms of use for each outlet's feed, including the tech feeds in 3.3.
- Parameter counts and licences of the candidate base models (FLAN-T5, mT5, IndicBART, Gemma 3, Qwen, Tiny Aya, Sarvam-1) and the size of the distilled IndicTrans2 checkpoint. Read each model card.
- XL-Sum's licence (two Hugging Face cards disagree) and its Telugu and Tamil sizes.
- Per-language IndicTrans2 quality scores; the tier table is a hypothesis until the team's own ratings exist.
- All speed figures marked [estimate]: CPU throughput of the summariser and translator, story volume, VM price.
- Whether Oracle's free ARM instance is still obtainable; current Hugging Face free Space limits (only forum reports found).
- A working MeitY feed (the RSS URL returned no items) and a free machine-readable source for unlisted-company filings.
- Copyright Act s.14 wording on translation, s.52(1)(q), and the IT Rules definition of news aggregator.
- Web Push and VAPID cost terms; Cloudflare KV, R2 and Tunnel free limits.

## 7. Sources

Added in v2
- IndicTrans2: [paper, arXiv 2305.16307](https://arxiv.org/abs/2305.16307v3), [Microsoft Research page](https://www.microsoft.com/en-us/research/publication/indictrans2/), [repository mirror with licence table](https://github.com/damodharanj/indictrans2), [Hugging Face model card](https://huggingface.co/ai4bharat/indictrans2-indic-indic-1B/blob/main/README.md?code=true)
- IndicNLG: [paper, arXiv 2203.05437](https://arxiv.org/abs/2203.05437v2), [IndicNLG Suite page](https://ai4bharat.iitm.ac.in/indicnlg-suite/), [IndicHeadlineGeneration card](https://huggingface.co/datasets/ai4bharat/IndicHeadlineGeneration/blob/main/README.md)
- XL-Sum: [paper, arXiv 2106.13822](https://arxiv.org/abs/2106.13822), [GEM dataset card](https://huggingface.co/datasets/GEM/xlsum/blob/main/README.md?code=true)
- Small Indic and multilingual models: [Sarvam-1](https://www.sarvam.ai/blogs/sarvam-1), [TechCrunch on Sarvam, Feb 2026](https://techcrunch.com/2026/02/18/indian-ai-lab-sarvams-new-models-are-a-major-bet-on-the-viability-of-open-source-ai/), [TechCrunch on Cohere Tiny Aya, Feb 2026](https://techcrunch.com/2026/02/17/cohere-launches-a-family-of-open-multilingual-models/), [Mitra-0.6B](https://huggingface.co/CallMitraAI/Mitra-0.6B)
- Hosting and live updates: [Durable Objects free tier](https://developers.cloudflare.com/changelog/2025-04-07-durable-objects-free-tier), [Durable Objects limits](https://developers.cloudflare.com/durable-objects/platform/limits), [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing), [Hugging Face ZeroGPU docs](https://huggingface.co/docs/hub/spaces-zerogpu), [Hugging Face forum on free CPU Spaces](https://discuss.huggingface.co/t/official-community-complaint-revert-free-cpu-basic-spaces-and-remove-anti-developer-sdk-restrictions/177703)
- Web push on iOS: [Apple developer docs](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers), [Braze](https://www.braze.com/resources/articles/mobile-web-push-is-now-supported-on-safari), [WebKit bug 319865](https://bugs.webkit.org/show_bug.cgi?id=319865)
- Tech and official feeds checked directly on 25 Dec 2026: inc42.com, yourstory.com, medianama.com, analyticsindiamag.com, economictimes.indiatimes.com (tech), indianexpress.com (technology), thehindu.com (technology), livemint.com (technology), business-standard.com (technology), techcrunch.com, arstechnica.com, theverge.com, hnrss.org, telugu.gizbot.com, trai.gov.in, sebi.gov.in, rbi.org.in, pib.gov.in, bseindia.com notices, nsearchives.nseindia.com announcements, openai.com news, blog.google, github.blog, export.arxiv.org

Law and policy
- ANI v OpenAI: [CMS case tracker](https://cms.law/en/int/publication/artificial-intelligence-and-copyright-case-tracker/ani-media-pvt-ltd-v.-openai-opco-llc), [EU IP Helpdesk note, 28 Jul 2026](https://intellectual-property-helpdesk.ec.europa.eu/news-events/news/delhi-high-court-rules-anis-copyright-claims-against-openai-2026-07-28_en), [judgment PDF hosted by SC Observer](https://www.scobserver.in/wp-content/uploads/2026/08/DHC-OpenAI-v-ANI-Judgement.pdf), [WIPO Lex entry](https://www.wipo.int/wipolex/en/judgments/details/3893), [LiveLaw on the appeal notice](https://www.livelaw.in/high-court/delhi-high-court/notice-ani-appeal-interim-relief-copyright-case-against-chatgpt-550053), [Bar and Bench on the appeal](https://www.barandbench.com/news/ani-files-appeal-before-delhi-hc-challenging-denial-of-interim-relief-in-case-against-openai)
- DPIIT working paper: [LiveLaw](https://www.livelaw.in/amp/ipr/centre-mandatory-license-for-ai-training-ai-training-copyrighted-works-royalties-for-creators-513425), [Takshashila advisory, Feb 2026](https://takshashila.org.in/content/publications/assets/20260206-generative-ai-and-copyright-consultation.pdf)
- Fair dealing: [Cyril Amarchand Mangaldas blog](https://corporate.cyrilamarchandblogs.com/2025/06/fair-dealing-in-the-digital-age-navigating-copyright-for-news-and-online-content-in-india/), [SpicyIP on Aaj Tak v Newslaundry](https://spicyip.com/2021/11/aaj-tak-v-newslaundry-assessing-the-fair-dealing-question.html)
- Fact-check unit: [SC Observer case page](https://www.scobserver.in/cases/challenge-to-the-it-rules-2023/), [Columbia Global Freedom of Expression](https://globalfreedomofexpression.columbia.edu/cases/kunal-kamra-v-union-of-india/), [Tribune, March 2026](https://www.tribuneindia.com/news/india/sc-issues-notice-to-kunal-kamra-editors-guild-on-centres-petition-against-bombay-hc-order-striking-down-it-rules-on-fake-content/)
- IT Rules Part III: [ThePrint](https://theprint.in/judiciary/2-hcs-stay-provisions-of-it-rules-what-this-means-for-netflix-amazon-digital-news-media/737809), [Internet Freedom Foundation](https://internetfreedom.in/tag/delhi-high-court/)
- IT Rules February 2026 amendment: [LiveLaw](https://www.livelaw.in/top-stories/centre-notifies-it-rules-amendment-to-regulate-ai-generated-content-522623), [Bar and Bench](https://www.barandbench.com/amp/story/news/law-policy/centre-amends-it-rules-to-regulate-ai-generated-content-takedown-timelines-reduced), [Scroll](https://scroll.in/latest/1090639/scroll_in)
- DPDP: [Bar and Bench](https://www.barandbench.com/law-firms/view-point/meity-notifies-final-digital-personal-data-protection-rules-2025), [India Briefing timeline](https://www.india-briefing.com/news/india-dpdp-compliance-timeline-enforcement-2026-27-44740.html/), [Lakshmikumaran and Sridharan](https://lakshmisri.com/insights/articles/digital-personal-data-protection-rules-2025-incremental-tweaks-and-the-way-ahead)
- Defamation: [BNS s.356 text](https://devgan.in/bns/section/356/), [BOOM report](https://www.boomlive.in/law/delhi-court-gautam-adani-versus-journalists-paranjoy-guha-thakurta-ravi-nair-ayush-joshi-defamation-case-free-speech-29536)
- Elections: [ECI press note via PIB](https://pib.gov.in/PressReleasePage.aspx?PRID=2253528), [Business Today, April 2026](https://www.businesstoday.in/amp/india/story/eci-tightens-watch-on-unlawful-social-media-content-ahead-of-2026-polls-526381-2026-04-19), [Business Today, Oct 2025](https://www.businesstoday.in/india/story/eci-mandates-clear-labelling-of-ai-generated-content-in-political-campaigns-499535-2025-10-24)
- WhatsApp: [Meta pricing docs](https://developers.facebook.com/docs/whatsapp/pricing), [MyOperator](https://myoperator.com/blog/whatsapp-business-api-pricing-india-2026), [AiSensy](https://m.aisensy.com/blog/whatsapp-per-message-pricing-update-effective-january-1-2026/), [TechCrunch on the chatbot ban](https://techcrunch.com/2025/10/18/whatssapp-changes-its-terms-to-bar-general-purpose-chatbots-from-its-platform/)

Products
- [CJR on Ground News](https://www.cjr.org/analysis/the-business-of-balance-ground-news.php), [Ground News FAQ](https://ground.news/frequently-asked-questions), [AllSides on funding](https://www.allsides.com/blog/allsides-biased-about-our-biases-partners-and-funding)
- [TechCrunch on Artifact closing](https://techcrunch.com/2024/01/12/instagram-co-founders-news-aggregation-startup-artifact-to-shut-down/), [TechCrunch on Yahoo](https://techcrunch.com/2024/04/02/yahoo-acquiring-instagram-co-founders-ai-powered-news-artifact/)
- [TechCrunch on Particle](https://techcrunch.com/2024/11/12/particle-launches-an-ai-news-app-to-help-publishers-instead-of-just-stealing-their-work), [Press Gazette on Particle and The Observer](https://pressgazette.co.uk/news/the-observer-signs-deal-to-appear-on-ai-news-platform-particle/)
- [Bloomberg Law on Perplexity suits](https://news.bloomberglaw.com/ip-law/news-outlets-perplexity-ai-suits-strike-at-existential-threat)
- [Fortune on Boring Report](https://fortune.com/2023/05/23/news-website-boring-report-is-using-ai-media-trust-sensationalism/)
- [Inc42 on Inshorts FY24](https://inc42.com/buzz/inshorts-fy24-loss-declines-26-to-inr-228-cr), [Inc42 on VerSe](https://inc42.com/features/josh-in-jeopardy-funds-run-dry-for-dailyhunt-can-ai-get-verse-back-in-rhymes/)
- [Nieman Lab on ClaimReview snippets](https://www.niemanlab.org/2025/06/google-kills-the-fact-checking-snippet/), [Poynter](https://www.poynter.org/ifcn/2025/google-claimreview-fact-checks-snippets-removed/), [Google Fact Check Tools API](https://developers.google.com/fact-check/tools/api/)
- [Press Gazette on Full Fact funding](https://pressgazette.co.uk/platforms/cost-cuts-and-new-donors-help-full-fact-weather-loss-of-1m-google-funding/), [Full Fact AI](https://fullfact.org/ai/)
- [BusinessCloud on Logically](https://businesscloud.co.uk/news/rise-fall-of-yorkshire-firm-sold-in-pre-pack-administration-deal/), [Sifted](https://sifted.eu/articles/logically-ai-fact-check-misinformation-trump-tiktok-meta)
- [The Wire on Meta fee cuts](https://m.thewire.in/article/tech/meta-to-slash-fees-of-fact-checking-partners-in-india-by-upto-50-report), [CJR on Indian fact-checkers](https://www.cjr.org/world/indias-fact-checkers-react-to-metas-policy-change.php), [Meta on the DAU tipline](https://about.fb.com/news/2024/02/mcas-whatsapp-helpline-curbing-the-spread-of-ai-generated-misinformation/)
- News APIs: [parallel.ai comparison, Nov 2026](https://parallel.ai/articles/best-free-news-api), [Event Registry plans](https://research.eventregistry.org/plans), [GDELT vs news APIs](https://apiserpent.com/blog/gdelt-vs-google-news-api)

Research and platforms
- [Automatic Fact-checking in English and Telugu, arXiv 2509.26415](https://arxiv.org/html/2509.26415v2), [FactDRIL, arXiv 2102.11276](https://arxiv.org/abs/2102.11276v1), [IndicClaimBuster, IJCNLP-AACL 2025](https://aclanthology.org/2025.ijcnlp-long.133), [AVeriTeC shared task](https://arxiv.org/html/2410.23850v1), [AVeriTeC 2025 overview](https://aclanthology.org/2025.fever-1.15), [SemEval-2025 Task 7](https://arxiv.org/html/2505.10740v1)
- [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits), [D1 free-tier enforcement](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/), [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/), [Gemini API rate limits](https://ai.google.dev/gemini-api/docs/rate-limits), [Kaggle GPU usage](https://www.kaggle.com/docs/efficient-gpu-usage)
- Feeds and robots.txt checked directly on 25 Dec 2026: thehindu.com, indianexpress.com, eenadu.net, ntnews.com, sakshi.com, timesofindia.indiatimes.com, livemint.com, telanganatoday.com, deccanchronicle.com, altnews.in, boomlive.in, factly.in, [pib.gov.in RSS page](https://www.pib.gov.in/ViewRss.aspx), [RBI press releases feed](https://rbi.org.in/pressreleases_rss.xml), [RBI notifications feed](https://rbi.org.in/notifications_rss.xml), sebi.gov.in
