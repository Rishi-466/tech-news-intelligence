import { useEffect, useRef, useState } from "react";
import type { Story } from "./main";

type Turn = { role: "user" | "assistant"; content: string };
type Props = { story: Story; stories: Story[]; lang: string; s: Record<string, string>; clock: (iso: string) => string; onClose: () => void };

// The Worker in worker/ answers at /api/chat on the news sites. GitHub Pages and a local preview have no Worker, so they ask the live one.
const API = /\.github\.io$|^localhost$|^127\./.test(location.hostname) ? (import.meta.env.VITE_API ?? "https://news.rishikas.cv") : "";

// Other stories on the page that share at least two longer words with this headline: sent along as context.
// ponytail: word overlap only. Use the builder's TF-IDF vectors if this picks unrelated stories.
function related(story: Story, stories: Story[]) {
  const words = new Set(story.title.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter((w) => w.length > 3));
  return stories
    .filter((x) => x.id !== story.id)
    .map((x) => [x.title.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter((w) => words.has(w)).length, x] as const)
    .filter(([shared]) => shared >= 2)
    .sort((a, b) => b[0] - a[0])
    .slice(0, 5)
    .map(([, x]) => ({ title: x.title, outlets: [...new Set(x.sources.map((src) => src.o))].join(", ") }));
}

export function Ask({ story, stories, lang, s, clock, onClose }: Props) {
  const box = useRef<HTMLDialogElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  useEffect(() => { box.current?.showModal(); }, []);
  useEffect(() => { log.current?.lastElementChild?.scrollIntoView({ block: "nearest" }); }, [turns, busy, problem]);

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || busy) return;
    const next: Turn[] = [...turns, { role: "user", content: question }];
    setTurns(next); setDraft(""); setProblem(""); setBusy(true);
    try {
      const r = await fetch(`${API}/api/chat`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lang, story, related: related(story, stories), messages: next }),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.reply) setTurns([...next, { role: "assistant", content: data.reply }]);
      else setProblem(r.status === 429 ? s.askQuota : s.askFailed);
    } catch {
      setProblem(s.askFailed);
    }
    setBusy(false);
  };

  // What the page itself can say about the reports, with no model involved.
  const shown = story.sources;
  const wordings = new Set(shown.map((src) => (src.t ?? story.title).toLowerCase())).size;
  const first = shown[0];

  return (
    <dialog ref={box} className="ask" aria-label={s.askTitle} onClose={onClose} onClick={(e) => { if (e.target === box.current) box.current?.close(); }}>
      <header>
        <p>{s.askTitle}</p>
        <button className="shut" aria-label={s.close} onClick={() => box.current?.close()}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </header>
      <div className="scroll">
        <h2 dir="auto">{story.title}</h2>

        <section className="check">
          <h3>{s.check}</h3>
          <ul>
            <li className={story.n > 1 ? "" : "warn"}>{story.n > 1 ? s.cOutlets.replace("{n}", String(story.n)) : s.cOne}</li>
            <li>{s.cFirst.replace("{o}", first.o).replace("{t}", clock(first.ts))}</li>
            {shown.length > 1 && <li>{s.cWord.replace("{k}", String(wordings)).replace("{m}", String(shown.length))}</li>}
          </ul>
        </section>

        <section>
          <h3>{s.who}</h3>
          <ul className="sources">
            {shown.map((src) => (
              <li key={src.u} dir="auto">
                <span className="outlet">{src.o}</span>
                <a href={src.u} rel="noopener noreferrer" target="_blank">{src.t ?? story.title}</a>
                <time dateTime={src.ts}>{clock(src.ts)}</time>
              </li>
            ))}
          </ul>
        </section>

        <div className="log" ref={log} aria-live="polite">
          {turns.map((t, i) => <p key={i} className={t.role} dir="auto">{t.content}</p>)}
          {busy && <p className="assistant wait">{s.thinking}</p>}
          {problem && <p className="problem" role="alert">{problem}</p>}
        </div>
      </div>

      <footer>
        <div className="quick">
          {[s.q1, s.q2, s.q3].map((q) => <button key={q} disabled={busy} onClick={() => send(q)}>{q}</button>)}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); send(draft); }}>
          <input aria-label={s.askPlaceholder} placeholder={s.askPlaceholder} maxLength={500} value={draft} onChange={(e) => setDraft(e.target.value)} />
          <button disabled={busy || !draft.trim()}>{s.send}</button>
        </form>
        <p className="fine">{s.askFine}</p>
      </footer>
    </dialog>
  );
}
