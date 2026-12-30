// news.rishikas.cv: serves the GitHub Pages site, answers questions about a story (chat.js),
// and every 20 minutes asks GitHub to rebuild the site.
// GitHub's own schedule is kept in the workflow, but it did not fire for hours on this repo.
import { chat } from "./chat.js";

const ORIGIN = "https://rishi-466.github.io/tech-news-intelligence";
const DISPATCH = "https://api.github.com/repos/Rishi-466/tech-news-intelligence/actions/workflows/publish.yml/dispatches";

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === "/api/chat") return chat(request, env);
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405, headers: { allow: "GET, HEAD" } });
    }
    const url = new URL(request.url);
    return fetch(ORIGIN + url.pathname + url.search, { method: request.method });
  },

  // Needs the secret GH_TOKEN: a fine-grained token for this one repo with Actions read/write.
  async scheduled(event, env) {
    if (!env.GH_TOKEN) throw new Error("GH_TOKEN secret is not set");
    const r = await fetch(DISPATCH, {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.GH_TOKEN}`,
        accept: "application/vnd.github+json",
        "user-agent": "news-refresh",
      },
      body: JSON.stringify({ ref: "main" }),
    });
    if (r.status !== 204) throw new Error(`GitHub answered ${r.status}`);
  },
};
