import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/anek-latin/wdth.css";
import "@fontsource-variable/anek-devanagari";
import "@fontsource-variable/anek-telugu";
import "@fontsource-variable/anek-tamil";
import "@fontsource-variable/anek-kannada";
import "@fontsource-variable/anek-malayalam";
import "@fontsource-variable/anek-bangla";
import "@fontsource-variable/anek-gujarati";
import "@fontsource-variable/anek-gurmukhi";
import "@fontsource-variable/anek-odia";
import "./style.css";
import { Ask } from "./ask";

// The files tni/static.py writes.
type Source = { o: string; t?: string; u: string; ts: string }; // t is absent when it equals the story title
export type Story = { id: string; title: string; time: string; n: number; topics: string[]; regions: string[]; sources: Source[] };
type Days = Record<string, Record<string, number>>; // data/archive/index.json: day -> language -> stories saved
type Meta = { generated: string; india: string[]; langs: Record<string, number>; feeds: { total: number; ok: number }; outlets: number };

const LANG_NAMES: Record<string, string> = {
  en: "English", hi: "हिन्दी", te: "తెలుగు", ta: "தமிழ்", kn: "ಕನ್ನಡ", ml: "മലയാളം",
  mr: "मराठी", bn: "বাংলা", gu: "ગુજરાતી", pa: "ਪੰਜਾਬੀ", or: "ଓଡ଼ିଆ", as: "অসমীয়া", ne: "नेपाली", ur: "اردو",
};
const CHIPS = 14; // topics shown before "More topics"
const PAGE = 60;
const REFRESH_MS = 5 * 60_000;
const STALE_MS = 90 * 60_000; // the builder runs every 20 minutes; GitHub can delay a run, so allow a few misses
const DAY_MS = 24 * 3_600_000;

// Page wording. Hindi and Telugu are drafts that no fluent reader has checked; other languages use English.
const STRINGS: Record<string, Record<string, string>> = {
  en: {
    title: "News Intelligence", popular: "Most covered now", latest: "Latest", allTopics: "All topics",
    everywhere: "Everywhere", india: "India", world: "World", search: "Search headlines, outlets and topics", results: "{n} stories for “{q}”", outlets: "{n} outlets",
    more: "Show more", moreTopics: "More topics", fewerTopics: "Fewer topics", updated: "Updated {t}", stale: "Updates have stopped. This is the last copy.",
    empty: "No headlines match these filters.", clear: "Clear filters", region: "Region", topic: "Topic", language: "Language", dark: "Dark theme",
    editions: "Editions", today: "Today", liveNow: "live", edition: "Saved edition", dayTop: "Most covered that day", dayList: "That day's stories",
    ask: "Ask", askTitle: "Ask about this story", check: "Cross-check", who: "Who reported it", close: "Close", send: "Send",
    cOutlets: "{n} outlets carry this story.", cOne: "Only one outlet has reported this so far. Treat it as unconfirmed.",
    cFirst: "First report: {o}, {t}.", cWord: "{k} different headlines among the {m} reports shown.",
    q1: "What happened?", q2: "Cross-check the reports", q3: "What is still unclear?",
    askPlaceholder: "Ask a question about this story", thinking: "Reading the headlines…",
    askFine: "Answers come from a free AI model that reads only the headlines above. It can be wrong, and it cannot verify anything beyond what the outlets wrote.",
    askQuota: "Today's free answers are used up. They come back at 5:30 am India time.", askFailed: "No answer came back. Try again.",
    noEdition: "No edition was saved in this language for that day.", firstEdition: "No earlier editions yet. One is saved each night.",
    counts: "{f} feeds from {o} outlets, checked every 20 minutes.",
    footer: "Every headline belongs to its publisher and links to the original report. Reports are grouped into one story by matching headline words, so a group can be wrong.",
  },
  hi: {
    title: "न्यूज़ इंटेलिजेंस", popular: "अभी सबसे ज़्यादा कवर", latest: "ताज़ा", allTopics: "सभी विषय",
    everywhere: "हर जगह", india: "भारत", world: "दुनिया", search: "सुर्खियाँ, स्रोत और विषय खोजें", results: "“{q}” के लिए {n} ख़बरें", outlets: "{n} स्रोत",
    more: "और दिखाएँ", moreTopics: "और विषय", fewerTopics: "कम विषय", updated: "अपडेट {t}", stale: "अपडेट रुक गए हैं। यह आख़िरी प्रति है।",
    empty: "इन फ़िल्टर से कोई सुर्खी नहीं मिली।", clear: "फ़िल्टर हटाएँ", region: "क्षेत्र", topic: "विषय", language: "भाषा", dark: "डार्क थीम", today: "आज",
    counts: "{o} स्रोतों के {f} फ़ीड, हर 20 मिनट में जाँचे जाते हैं।",
    footer: "हर सुर्खी उसके प्रकाशक की है और मूल ख़बर से जुड़ी है। ख़बरें सुर्खियों के मिलते शब्दों से एक कहानी में जोड़ी जाती हैं, इसलिए समूह ग़लत हो सकता है।",
  },
  te: {
    title: "న్యూస్ ఇంటెలిజెన్స్", popular: "ఇప్పుడు ఎక్కువగా కవర్ అవుతున్నవి", latest: "తాజా", allTopics: "అన్ని అంశాలు",
    everywhere: "అన్ని ప్రాంతాలు", india: "భారత్", world: "ప్రపంచం", search: "శీర్షికలు, సంస్థలు, అంశాల్లో వెతకండి", results: "“{q}” కోసం {n} వార్తలు", outlets: "{n} సంస్థలు",
    more: "మరిన్ని చూపించు", moreTopics: "మరిన్ని అంశాలు", fewerTopics: "తక్కువ అంశాలు", updated: "అప్‌డేట్ {t}", stale: "అప్‌డేట్లు ఆగిపోయాయి. ఇది చివరి ప్రతి.",
    empty: "ఈ ఫిల్టర్లకు సరిపోయే శీర్షికలు లేవు.", clear: "ఫిల్టర్లు తీసేయి", region: "ప్రాంతం", topic: "అంశం", language: "భాష", dark: "డార్క్ థీమ్", today: "ఈరోజు",
    counts: "{o} సంస్థల {f} ఫీడ్‌లు, ప్రతి 20 నిమిషాలకు తనిఖీ.",
    footer: "ప్రతి శీర్షిక దాని ప్రచురణకర్తదే, అసలు వార్తకు లింక్ అవుతుంది. శీర్షికల్లోని పదాల పోలికతో వార్తలను ఒకే కథగా కలుపుతాం, కాబట్టి ఆ కలయిక తప్పు కావచ్చు.",
  },
};

// Topic and region names are shown in English in every language.
const label = (slug: string) =>
  ["uk", "usa", "uae", "ai", "tv"].includes(slug) ? slug.toUpperCase()
  : slug === "top" ? "Top stories" : slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
// "#2026-12-29" in the address is that day's saved edition; anything else is the live page
const dayInAddress = () => (/^#\d{4}-\d\d-\d\d$/.test(location.hash) ? location.hash.slice(1) : "");
const getJson = (path: string) =>
  fetch(path, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))));

// Search: every word must appear somewhere in the story. A word in the headline counts three times a word
// that is only in another outlet's headline, an outlet name or a tag; wide coverage breaks ties.
// ponytail: plain substring match, no stemming or typo tolerance. Swap in a real index if people miss stories.
function relevance(x: Story, words: string[]) {
  const title = x.title.toLowerCase();
  const rest = [...x.sources.map((src) => `${src.t ?? ""} ${src.o}`), ...x.topics, ...x.regions].join(" ").replace(/-/g, " ").toLowerCase();
  let total = 0;
  for (const w of words) {
    if (title.includes(w)) total += 3;
    else if (rest.includes(w)) total += 1;
    else return 0;
  }
  return total + Math.min(x.n, 10) / 10;
}

type TileProps = { story: Story; s: Record<string, string>; clock: (iso: string) => string; lead?: boolean; onTopic: (t: string) => void; onRegion: (r: string) => void; onAsk: (story: Story) => void };

function Tile({ story, s, clock, lead, onTopic, onRegion, onAsk }: TileProps) {
  const H = lead ? "h2" : "h3";
  const first = story.sources[0];
  const many = story.n > 1;
  return (
    // a story several outlets carry gets a colour block; a single report stays plain
    <article className={`story ${many ? `t${parseInt(story.id.slice(0, 4), 16) % 5}` : "plain"}${lead ? " lead" : ""}`}>
      <div className="top">
        <p className="status">
          {many && (
            // one dot per outlet that carried the story
            <span className="tally" aria-hidden="true">
              {Array.from({ length: Math.min(story.n, 8) }, (_, i) => <i key={i} />)}
            </span>
          )}
          {many ? s.outlets.replace("{n}", String(story.n)) : first.o}
        </p>
        <time className="at" dateTime={story.time}>{clock(story.time)}</time>
      </div>
      <H dir="auto">
        <a href={first.u} rel="noopener noreferrer" target="_blank">{story.title}</a>
      </H>
      <p className="tags">
        {story.topics.map((t) => <button key={t} onClick={() => onTopic(t)}>{label(t)}</button>)}
        {story.regions.filter((r) => !story.topics.includes(r)).map((r) => <button key={r} onClick={() => onRegion(r)}>{label(r)}</button>)}
        <button className="asks" onClick={() => onAsk(story)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H10l-5 4v-4H4z" /></svg>{s.ask}
        </button>
      </p>
      {many && (
        <ul className="sources">
          {story.sources.map((src) => (
            <li key={src.u} dir="auto">
              <span className="outlet">{src.o}</span>
              <a href={src.u} rel="noopener noreferrer" target="_blank">{src.t ?? story.title}</a>
              <time dateTime={src.ts}>{clock(src.ts)}</time>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

function App() {
  const [lang, setLang] = useState(() => localStorage.getItem("lang") ?? "en");
  const [day, setDay] = useState(dayInAddress);
  const [days, setDays] = useState<Days>({});
  const [data, setData] = useState<{ lang: string; day: string; meta: Meta; stories: Story[] } | null>(null);
  const [error, setError] = useState("");
  const [topic, setTopic] = useState("");
  const [region, setRegion] = useState("");
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [allTopics, setAllTopics] = useState(false);
  const [, tick] = useState(0);
  const [asking, setAsking] = useState<Story | null>(null);
  // index.html picks the theme before the first paint: the saved choice, else the system setting
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === "dark");
  const flip = () => {
    const next = !dark;
    document.documentElement.dataset.theme = next ? "dark" : "light";
    localStorage.setItem("theme", next ? "dark" : "light");
    setDark(next);
  };

  useEffect(() => {
    localStorage.setItem("lang", lang);
    document.documentElement.lang = lang;
    let stale = false;
    const load = () =>
      // a day with no edition in this language is an empty page, not an error
      Promise.all([getJson("data/meta.json"), day ? getJson(`data/archive/${day}/${lang}.json`).catch(() => ({ stories: [] })) : getJson(`data/${lang}.json`)])
        .then(([meta, file]) => { if (!stale) { setData({ lang, day, meta, stories: file.stories }); setError(""); } })
        // a failed refresh keeps the stories already on screen
        .catch((e: Error) => { if (!stale) setError(e.message); });
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => { stale = true; clearInterval(timer); };
  }, [lang, day]);

  useEffect(() => {
    getJson("data/archive/index.json").then((index: { days: Days }) => setDays(index.days)).catch(() => {}); // none saved yet
    const onHash = () => { setDay(dayInAddress()); setTopic(""); setRegion(""); setQuery(""); setShown(PAGE); scrollTo(0, 0); };
    addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  }, []);

  // "/" jumps to the search box, as on most news and code sites
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) return;
      e.preventDefault();
      document.querySelector<HTMLInputElement>(".find input")?.focus();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  // keeps "updated 12 minutes ago" moving between refreshes
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(timer);
  }, []);

  const s = { ...STRINGS.en, ...STRINGS[lang] };
  const ready = data?.lang === lang && data.day === day ? data : null;
  const noon = (d: string) => new Date(`${d}T12:00:00`); // midday, so no timezone can move the date
  const now = Date.now();
  // today: the time; an earlier day: the weekday too
  const clock = (iso: string) => {
    const d = new Date(iso);
    const today = d.toDateString() === new Date().toDateString();
    return d.toLocaleString(lang, { ...(today ? {} : { weekday: "short" }), hour: "numeric", minute: "2-digit" });
  };
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  const age = ready ? now - new Date(ready.meta.generated).getTime() : 0;
  const ago = age < 5_400_000 ? rtf.format(-Math.round(age / 60_000), "minute") : rtf.format(-Math.round(age / 3_600_000), "hour");
  const stopped = age > STALE_MS;

  const pick = (set: (v: string) => void) => (v: string) => { set(v); setShown(PAGE); };
  const pickTopic = pick(setTopic), pickRegion = pick(setRegion), pickQuery = pick(setQuery);
  const pickLang = (code: string) => { setLang(code); setTopic(""); setRegion(""); setQuery(""); setShown(PAGE); };

  const all = ready?.stories ?? [];
  const inRegion = region ? all.filter((x) => x.regions.includes(region)) : all;
  const count = (stories: Story[], field: "topics" | "regions") => {
    const tally = new Map<string, number>();
    for (const x of stories) for (const v of x[field]) tally.set(v, (tally.get(v) ?? 0) + 1);
    return [...tally].sort((a, b) => b[1] - a[1]);
  };
  const topics = count(inRegion, "topics");
  const regions = count(all, "regions");
  const needle = query.trim().toLowerCase();
  const words = needle.split(/\s+/).filter(Boolean);
  const inTopic = topic ? inRegion.filter((x) => x.topics.includes(topic)) : inRegion;
  const found = words.length
    ? inTopic.map((x) => [relevance(x, words), x] as const).filter(([r]) => r > 0)
        .sort((a, b) => b[0] - a[0] || b[1].time.localeCompare(a[1].time)).map(([, x]) => x)
    : inTopic;
  // Most covered: stories from the last day that the most outlets carry.
  const popular = (words.length ? [] : found)
    .filter((x) => x.n > 1 && (day || now - new Date(x.time).getTime() < DAY_MS))
    .sort((a, b) => b.n - a.n || b.time.localeCompare(a.time))
    .slice(0, 7);
  const lead = words.length ? undefined : popular[0] ?? found[0];  // a search shows its matches as one ranked list
  const rail = popular.slice(1);
  const river = found.filter((x) => x !== lead);
  const filtered = Boolean(topic || region || needle);
  const tile = { s, clock, onTopic: pickTopic, onRegion: pickRegion, onAsk: setAsking };

  return (
    <>
      {all.length > 0 && (
        // decorative repeat of headlines that are in the page below
        <div className="ticker" aria-hidden="true">
          <div>
            {[0, 1].map((copy) => (
              <span key={copy}>{(popular.length > 3 ? popular : found.slice(0, 12)).map((x) => <b key={x.id}>{x.title}</b>)}</span>
            ))}
          </div>
        </div>
      )}
      <main>
        <header className="mast">
          <div>
            <h1>{s.title}</h1>
            <p className="dateline">
              {(day ? noon(day) : new Date()).toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" })}
              {day && <span className="live stopped">{s.edition}</span>}
              {ready && !day && (
                <span className={`live${stopped ? " stopped" : ""}`}>
                  <i aria-hidden="true" />
                  {s.updated.replace("{t}", ago)}
                </span>
              )}
              <button className="theme" role="switch" aria-checked={dark} aria-label={s.dark} title={s.dark} onClick={flip}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  {dark
                    ? <path d="M20 14.2A8.2 8.2 0 0 1 9.8 4 8.2 8.2 0 1 0 20 14.2z" />
                    : <><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7" /></>}
                </svg>
              </button>
            </p>
          </div>
          <nav aria-label={s.language}>
            {Object.entries(LANG_NAMES)
              .filter(([code]) => !ready || ready.meta.langs[code])
              .map(([code, name]) => (
                <button key={code} lang={code} aria-pressed={code === lang} onClick={() => pickLang(code)}>{name}</button>
              ))}
          </nav>
        </header>

        {/* one sticker per saved day: the live page first, then yesterday and back */}
        <div className="days" role="group" aria-label={s.editions}>
          <a href="#" className="now" aria-current={day ? undefined : "page"}><small>{s.liveNow}</small><b>{s.today}</b></a>
          {Object.keys(days).sort().reverse().map((d) => (
            <a key={d} href={`#${d}`} aria-current={d === day ? "page" : undefined}>
              <small>{noon(d).toLocaleDateString(lang, { weekday: "short" })}</small>
              <b>{noon(d).getDate()}</b>
              <small>{noon(d).toLocaleDateString(lang, { month: "short" })}</small>
            </a>
          ))}
          {Object.keys(days).length === 0 && <p>{s.firstEdition}</p>}
        </div>

        {error && !day && <p role="alert" className="note">Could not refresh the headlines: {error}</p>}
        {ready && stopped && !day && <p role="status" className="note">{s.stale}</p>}

        {ready && (
          <div className="filters">
            <label className="find">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
              <input type="search" aria-label={s.search} placeholder={s.search} value={query} onChange={(e) => pickQuery(e.target.value)} />
              <kbd aria-hidden="true">/</kbd>
            </label>
            <select aria-label={s.region} value={region} onChange={(e) => pickRegion(e.target.value)}>
              <option value="">{s.everywhere}</option>
              {[false, true].map((world) => (
                <optgroup key={String(world)} label={world ? s.world : s.india}>
                  {regions.filter(([r]) => !ready.meta.india.includes(r) === world).map(([r, n]) => <option key={r} value={r}>{label(r)} ({n})</option>)}
                </optgroup>
              ))}
            </select>
            {filtered && <button className="clear" onClick={() => { pickTopic(""); setRegion(""); setQuery(""); }}>{s.clear}</button>}
          </div>
        )}
        {ready && (
          <div className="chips" role="group" aria-label={s.topic}>
            <button aria-pressed={!topic} onClick={() => pickTopic("")}>{s.allTopics} <b>{inRegion.length}</b></button>
            {topics.filter(([t], i) => allTopics || i < CHIPS || t === topic).map(([t, n]) => (
              <button key={t} aria-pressed={t === topic} onClick={() => pickTopic(t === topic ? "" : t)}>{label(t)} <b>{n}</b></button>
            ))}
            {topics.length > CHIPS && (
              <button className="fold" aria-expanded={allTopics} onClick={() => setAllTopics(!allTopics)}>
                {allTopics ? s.fewerTopics : s.moreTopics} {!allTopics && <b>{topics.length - CHIPS}</b>}
              </button>
            )}
          </div>
        )}
        {ready && found.length === 0 && <p className="empty">{day && all.length === 0 ? s.noEdition : s.empty}</p>}

        {lead && (
          <section className={`front${rail.length ? "" : " solo"}`}>
            <Tile story={lead} lead {...tile} />
            {rail.length > 0 && (
              <aside aria-label={day ? s.dayTop : s.popular}>
                <h2>{day ? s.dayTop : s.popular}</h2>
                <ol>
                  {rail.map((x) => (
                    <li key={x.id}>
                      <a href={x.sources[0].u} dir="auto" rel="noopener noreferrer" target="_blank">{x.title}</a>
                      <span>{s.outlets.replace("{n}", String(x.n))}</span>
                    </li>
                  ))}
                </ol>
              </aside>
            )}
          </section>
        )}

        {river.length > 0 && (
          <section className="river" aria-label={s.latest}>
            <h2>{words.length ? s.results.replace("{n}", String(found.length)).replace("{q}", query.trim()) : day ? s.dayList : s.latest}</h2>
            <div className="list">
              {river.slice(0, shown).map((x) => <Tile key={x.id} story={x} {...tile} />)}
            </div>
            {river.length > shown && (
              <button className="more" onClick={() => setShown(shown + PAGE)}>{s.more} <b>{river.length - shown}</b></button>
            )}
          </section>
        )}
        {asking && <Ask key={asking.id} story={asking} stories={all} lang={lang} s={s} clock={clock} onClose={() => setAsking(null)} />}
        <footer>
          {ready && <p>{s.counts.replace("{f}", String(ready.meta.feeds.ok)).replace("{o}", String(ready.meta.outlets))}</p>}
          <p>{s.footer}</p>
        </footer>
      </main>
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
