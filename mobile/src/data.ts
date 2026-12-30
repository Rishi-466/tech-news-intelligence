// The same files the website reads (written by tni/static.py) and the same chat endpoint (worker/chat.js).
export const SITE = process.env.EXPO_PUBLIC_SITE ?? "https://news.rishikas.cv";

export type Source = { o: string; t?: string; u: string; ts: string }; // t is absent when it equals the story title
export type Story = { id: string; title: string; time: string; n: number; topics: string[]; regions: string[]; sources: Source[] };
export type Meta = { generated: string; langs: Record<string, number>; feeds: { total: number; ok: number }; outlets: number };
export type Days = Record<string, Record<string, number>>;
export type Turn = { role: "user" | "assistant"; content: string };

export const LANG_NAMES: Record<string, string> = {
  en: "English", hi: "हिन्दी", te: "తెలుగు", ta: "தமிழ்", kn: "ಕನ್ನಡ", ml: "മലയാളം",
  mr: "मराठी", bn: "বাংলা", gu: "ગુજરાતી", pa: "ਪੰਜਾਬੀ", or: "ଓଡ଼ିଆ", as: "অসমীয়া", ne: "नेपाली", ur: "اردو",
};

export const label = (slug: string) =>
  ["uk", "usa", "uae", "ai", "tv"].includes(slug) ? slug.toUpperCase()
  : slug === "top" ? "Top stories" : slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export async function getJson<T>(path: string): Promise<T> {
  const r = await fetch(`${SITE}/${path}`, { cache: "no-cache" }); // no custom header: that would need a CORS preflight on the web build
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

// Every word must appear somewhere in the story; a word in the headline counts three times one that is only
// in another outlet's headline, an outlet name or a tag. Same rule as the website.
export function relevance(x: Story, words: string[]) {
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

// Other stories that share at least two longer words with this headline: sent to the model as context.
export function related(story: Story, stories: Story[]) {
  const split = (t: string) => t.toLowerCase().split(/[\s\-–—:;,.!?"'“”‘’()\[\]|/]+/).filter((w) => w.length > 3);
  const words = new Set(split(story.title));
  return stories
    .filter((x) => x.id !== story.id)
    .map((x) => [split(x.title).filter((w) => words.has(w)).length, x] as const)
    .filter(([shared]) => shared >= 2)
    .sort((a, b) => b[0] - a[0])
    .slice(0, 5)
    .map(([, x]) => ({ title: x.title, outlets: [...new Set(x.sources.map((src) => src.o))].join(", ") }));
}

// "ok" with the reply, "quota" when the day's free answers are used up, "failed" for anything else.
export async function ask(lang: string, story: Story, stories: Story[], messages: Turn[]): Promise<{ kind: "ok"; reply: string } | { kind: "quota" | "failed" }> {
  try {
    const r = await fetch(`${SITE}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lang, story, related: related(story, stories), messages }),
    });
    const data = await r.json().catch(() => ({}));
    if (r.ok && data.reply) return { kind: "ok", reply: data.reply };
    return { kind: r.status === 429 ? "quota" : "failed" };
  } catch {
    return { kind: "failed" };
  }
}

export function clock(iso: string) {
  const d = new Date(iso);
  const today = d.toDateString() === new Date().toDateString();
  const time = d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  return today ? time : `${d.toLocaleDateString("en-IN", { weekday: "short" })} ${time}`;
}
