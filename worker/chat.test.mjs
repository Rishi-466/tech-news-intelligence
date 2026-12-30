// node --test worker/
import assert from "node:assert/strict";
import { test } from "node:test";
import { chat, prompt } from "./chat.js";

const story = { title: "Bridge opens", n: 2, sources: [{ o: "A", ts: "2026-12-30T05:00:00+00:00" }, { o: "B", t: "New bridge opens early", ts: "2026-12-30T06:00:00+00:00" }] };
const post = (body, headers = {}) => new Request("https://news.example/api/chat", { method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) });
const ai = (run) => ({ AI: { run } });

test("the prompt carries every report and rejects a body with no question", () => {
  const messages = prompt({ story, related: [{ title: "Old bridge closes", outlets: "C" }], messages: [{ role: "user", content: "Is it open?" }] });
  assert.equal(messages.length, 2);
  assert.match(messages[0].content, /- A \(30 Dec, 10:30 am India time\): Bridge opens\n- B \(30 Dec, 11:30 am India time\): New bridge opens early/);
  assert.match(prompt({ story: { title: "x", sources: [{ o: "A", ts: "nonsense" }] }, messages: [{ role: "user", content: "?" }] })[0].content, /- A \(time unknown\): x/);
  assert.match(messages[0].content, /Old bridge closes \[C\]/);
  assert.match(messages[0].content, /Reply in English,/);
  assert.match(prompt({ story, lang: "te", messages: [{ role: "user", content: "?" }] })[0].content, /Reply in Telugu,/);
  assert.equal(prompt({ story, messages: [] }), "the last message must be the reader's question");
  assert.equal(prompt({ messages: [{ role: "user", content: "hi" }] }), "story.title is required");
  // long input is cut, and only the last six turns are sent
  const long = prompt({ story, messages: Array.from({ length: 9 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: "x".repeat(900) })) });
  assert.equal(long.length, 7);
  assert.equal(long[1].content.length, 600);
});

test("the endpoint answers, refuses other sites, and reports a spent allowance as 429", async () => {
  const body = { story, messages: [{ role: "user", content: "Is it open?" }] };
  const ok = await chat(post(body, { origin: "https://news.rishikas.cv" }), ai(async () => ({ response: " Yes, two outlets say so. " })));
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), { reply: "Yes, two outlets say so." });
  assert.equal(ok.headers.get("access-control-allow-origin"), "https://news.rishikas.cv");
  assert.equal((await chat(post(body, { origin: "https://evil.example" }), ai(async () => ({ response: "x" })))).status, 403);
  assert.equal((await chat(post(body), ai(async () => ({ choices: [{ message: { content: "ok" } }] })))).status, 200); // a phone app: no Origin
  assert.equal((await chat(post(body), ai(async () => { throw new Error("4006: you have used up your daily free allocation of 10,000 neurons"); }))).status, 429);
  assert.equal((await chat(post(body), ai(async () => { throw new Error("boom"); }))).status, 502);
  assert.equal((await chat(post("not json"), ai(async () => ({})))).status, 400);
  assert.equal((await chat(post("x".repeat(20000)), ai(async () => ({})))).status, 413);
  assert.equal((await chat(post(body), {})).status, 503);
  assert.equal((await chat(new Request("https://news.example/api/chat"), ai(async () => ({})))).status, 405);
});
