import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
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
type Feed = { lang: string; langs: string[]; strings: Record<string, string>; items: Item[] };

const LANG_NAMES: Record<string, string> = { en: "English", hi: "हिन्दी", te: "తెలుగు" };

function App() {
  const [lang, setLang] = useState(() => localStorage.getItem("lang") ?? "en");
  const [feed, setFeed] = useState<Feed | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    localStorage.setItem("lang", lang);
    document.documentElement.lang = lang;
    let stale = false;
    const load = () =>
      fetch(`/feed/${lang}.json`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
        .then((f: Feed) => { if (!stale) { setFeed(f); setError(""); } })
        .catch((e: Error) => { if (!stale) setError(e.message); });
    load();
    const timer = setInterval(load, 20_000); // the plan's fallback polling; the SSE stream is week 3
    return () => { stale = true; clearInterval(timer); };
  }, [lang]);

  const s = feed?.strings ?? {};
  const time = (iso: string) => new Date(iso).toLocaleString(lang, { dateStyle: "medium", timeStyle: "short" });

  return (
    <main>
      <header>
        <h1>{s.title ?? "Tech News Intelligence"}</h1>
        <nav aria-label="Language">
          {Object.entries(LANG_NAMES).map(([code, name]) => (
            <button key={code} lang={code} aria-pressed={code === lang} onClick={() => setLang(code)}>
              {name}
            </button>
          ))}
        </nav>
      </header>
      {error && <p role="alert" className="note">Could not load the feed: {error}</p>}
      {feed?.lang === lang && s.mt_notice && <p className="note">{s.mt_notice}</p>}
      {feed?.lang === lang && feed.items.length === 0 && <p>{s.empty}</p>}
      {feed?.lang === lang && feed.items.map((item) => (
        <article key={item.id}>
          <p className="meta">
            <span className={`chip ${item.status.key}`}>{item.status.label}</span>
            {item.status.official && <span className="chip official">{s.official}</span>}
            <time dateTime={item.updated}>{time(item.updated)}</time>
          </p>
          {item.headline ? (
            <>
              <h2 lang={item.text_lang}>{item.headline}</h2>
              <p lang={item.text_lang}>{item.explanation}</p>
              <p className="ai" title={item.models.join(" + ")}>
                {s.ai_label}
                {item.translation_pending && <> {s.translation_pending}</>}
              </p>
            </>
          ) : (
            <p className="ai">{s.summary_pending}</p>
          )}
          <h3>{s.sources}</h3>
          <ul>
            {item.sources.map((src) => (
              <li key={src.url}>
                <a href={src.url} lang={src.lang} rel="noopener noreferrer" target="_blank">{src.title}</a>
                <span className="outlet">
                  {" "}{src.outlet}{src.kind === "official" && <> ({s.official_tag})</>} · {time(src.time)}
                </span>
              </li>
            ))}
          </ul>
        </article>
      ))}
      <footer>{s.footer}</footer>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
