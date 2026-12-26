import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/anek-latin/wdth.css";
import "@fontsource-variable/anek-devanagari";
import "@fontsource-variable/anek-telugu";
import "./style.css";

type Source = { outlet: string; kind: "news" | "official"; title: string; url: string; lang: string; time: string };
type Item = {
  id: number;
  updated: string;
  headline: string | null;
  explanation: string | null;
  text_lang: string;
  translation_pending: boolean;
  models: string[];
  status: { key: string; n: number; official: boolean; label: string };
  sources: Source[];
};
type Feed = { lang: string; langs: string[]; strings: Record<string, string>; checked: string | null; items: Item[] };
type Strings = Record<string, string>;

const LANG_NAMES: Record<string, string> = { en: "English", hi: "हिन्दी", te: "తెలుగు" };
const STALE_MS = 10 * 60_000; // the reader polls every 2 minutes; 10 minutes of silence means it has stopped

function Status({ item, s }: { item: Item; s: Strings }) {
  return (
    <p className={`status ${item.status.key}`}>
      {/* one bar per outlet that carried the story */}
      <span className="tally" aria-hidden="true">
        {Array.from({ length: Math.min(item.status.n, 6) }, (_, i) => <i key={i} />)}
      </span>
      {item.status.label}
      {item.status.official && <span className="official">{s.official}</span>}
    </p>
  );
}

function Story({ item, s, clock, lead, fresh }: { item: Item; s: Strings; clock: (iso: string) => string; lead?: boolean; fresh?: boolean }) {
  const H = lead ? "h2" : "h3";
  const first = item.sources[0];
  // With no checked summary the outlet's own headline stands in as the title, and the list shows the rest.
  const listed = item.headline ? item.sources : item.sources.slice(1);
  return (
    // a story with our own summary gets a colour block; an outlet headline alone stays plain
    <article id={`s-${item.id}`} className={`story ${item.headline ? `t${item.id % 5}` : "plain"}${lead ? " lead" : ""}${fresh ? " fresh" : ""}`}>
      <div className="body">
        <div className="top">
          <Status item={item} s={s} />
          <time className="at" dateTime={item.updated}>{clock(item.updated)}</time>
        </div>
        {item.headline ? (
          <>
            <H lang={item.text_lang}>{item.headline}</H>
            <p className="dek" lang={item.text_lang}>{item.explanation}</p>
            <p className="ai" title={`${s.ai_label} (${item.models.join(" + ")})`}>
              {s.ai_tag}
              {item.translation_pending && <>. {s.translation_pending}</>}
            </p>
          </>
        ) : (
          <>
            <H lang={first.lang}>
              <a href={first.url} rel="noopener noreferrer" target="_blank">{first.title}</a>
            </H>
            <p className="ai">{first.outlet}: {s.summary_pending}</p>
          </>
        )}
        {listed.length > 0 && (
          <ul className="sources" aria-label={s.sources}>
            {listed.map((src) => (
              <li key={src.url}>
                <span className="outlet">{src.outlet}{src.kind === "official" && <> ({s.official_tag})</>}</span>
                <a href={src.url} lang={src.lang} rel="noopener noreferrer" target="_blank">{src.title}</a>
                <time dateTime={src.time}>{clock(src.time)}</time>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}

function App() {
  const [lang, setLang] = useState(() => localStorage.getItem("lang") ?? "en");
  const [feed, setFeed] = useState<Feed | null>(null);
  const [error, setError] = useState("");
  const [several, setSeveral] = useState(false);
  const [fresh, setFresh] = useState<Set<number>>(new Set());
  const seen = useRef<Set<number> | null>(null);
  const [, tick] = useState(0);

  useEffect(() => {
    localStorage.setItem("lang", lang);
    document.documentElement.lang = lang;
    let stale = false;
    const load = () =>
      fetch(`/feed/${lang}.json`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
        .then((f: Feed) => {
          if (stale) return;
          const ids = new Set(f.items.map((i) => i.id));
          const arrived = seen.current ? [...ids].filter((id) => !seen.current!.has(id)) : [];
          if (arrived.length) setFresh(new Set(arrived));
          seen.current = ids;
          setFeed(f);
          setError("");
        })
        // a failed refresh keeps the stories already on screen
        .catch((e: Error) => { if (!stale) setError(e.message); });
    load();
    const timer = setInterval(load, 20_000); // the plan's fallback polling; the SSE stream is week 3
    return () => { stale = true; clearInterval(timer); };
  }, [lang]);

  // keeps "checked 40 seconds ago" moving between refreshes
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 5_000);
    return () => clearInterval(timer);
  }, []);

  const ready = feed?.lang === lang ? feed : null;
  const s: Strings = feed?.strings ?? {};
  // today: the time; an earlier day: the weekday too
  const clock = (iso: string) => {
    const d = new Date(iso);
    const today = d.toDateString() === new Date().toDateString();
    return d.toLocaleString(lang, { ...(today ? {} : { weekday: "short" }), hour: "numeric", minute: "2-digit" });
  };
  const day = (iso: string) => new Date(iso).toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" });
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  const age = ready?.checked ? Date.now() - new Date(ready.checked).getTime() : null;
  const ago = (ms: number) =>
    ms < 90_000 ? rtf.format(-Math.round(ms / 1000), "second")
    : ms < 5_400_000 ? rtf.format(-Math.round(ms / 60_000), "minute")
    : rtf.format(-Math.round(ms / 3_600_000), "hour");
  const stopped = age === null || age > STALE_MS;

  const all = ready?.items ?? [];
  const multi = all.filter((i) => i.status.key === "multi_source");
  const items = several ? multi : all;
  // Lead: the newest story that several outlets carry and that has a checked summary; then the next best.
  const lead = items.find((i) => i.headline && i.status.key === "multi_source") ?? items.find((i) => i.headline) ?? items[0];
  const rail = several ? [] : multi.filter((i) => i !== lead).slice(0, 6);
  const river = items.filter((i) => i !== lead);

  return (
    <>
    {all.length > 0 && (
      // decorative repeat of the newest headlines; the same stories are in the page below
      <div className="ticker" aria-hidden="true">
        <div>
          {[0, 1].map((copy) => (
            <span key={copy}>
              {all.slice(0, 12).map((i) => <b key={i.id}>{i.headline ?? i.sources[0].title}</b>)}
            </span>
          ))}
        </div>
      </div>
    )}
    <main>
      <header className="mast">
        <div>
          <h1>{s.title ?? "Tech News Intelligence"}</h1>
          <p className="dateline">
            {day(new Date().toISOString())}
            {ready && (
              <span className={`live${stopped ? " stopped" : ""}`}>
                <i aria-hidden="true" />
                {age !== null && s.checked ? s.checked.replace("{t}", ago(age)) : s.stale}
              </span>
            )}
          </p>
        </div>
        <nav aria-label="Language">
          {Object.entries(LANG_NAMES).map(([code, name]) => (
            <button key={code} lang={code} aria-pressed={code === lang} onClick={() => setLang(code)}>{name}</button>
          ))}
        </nav>
      </header>

      {error && <p role="alert" className="note">Could not refresh the feed: {error}</p>}
      {ready && stopped && age !== null && <p className="note">{s.stale}</p>}
      {ready && (
        <p className="note">
          {s.ai_label}
          {s.mt_notice && <> {s.mt_notice}</>}
        </p>
      )}

      {ready && (
        <div className="tabs" role="group" aria-label={s.sources}>
          <button aria-pressed={!several} onClick={() => setSeveral(false)}>{s.all} <b>{all.length}</b></button>
          <button aria-pressed={several} onClick={() => setSeveral(true)}>{s.several} <b>{multi.length}</b></button>
        </div>
      )}
      {ready && items.length === 0 && <p className="empty">{s.empty}</p>}

      {lead && (
        <section className={`front${rail.length ? "" : " solo"}`}>
          <Story item={lead} s={s} clock={clock} lead />
          {rail.length > 0 && (
            <aside aria-label={s.several}>
              <h2>{s.several}</h2>
              <ol>
                {rail.map((i) => (
                  <li key={i.id}>
                    <a href={`#s-${i.id}`} lang={i.headline ? i.text_lang : i.sources[0].lang}>{i.headline ?? i.sources[0].title}</a>
                    <span>{i.status.label}</span>
                  </li>
                ))}
              </ol>
            </aside>
          )}
        </section>
      )}

      {river.length > 0 && (
        <section className="river" aria-label={s.latest}>
          <h2>{s.latest}</h2>
          <div className="list">
            {river.map((item) => <Story key={item.id} item={item} s={s} clock={clock} fresh={fresh.has(item.id)} />)}
          </div>
        </section>
      )}
      <footer>{s.footer}</footer>
    </main>
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
