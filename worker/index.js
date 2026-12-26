// news.rishikas.cv: passes every request to the GitHub Pages site that the publish workflow rebuilds.
// It stores nothing. Deploy: cd worker && npx wrangler deploy
const ORIGIN = "https://rishi-466.github.io/tech-news-intelligence";

export default {
  async fetch(request) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405, headers: { allow: "GET, HEAD" } });
    }
    const url = new URL(request.url);
    return fetch(ORIGIN + url.pathname + url.search, { method: request.method });
  },
};
