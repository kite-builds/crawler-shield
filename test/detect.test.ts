import { test } from "node:test";
import assert from "node:assert/strict";
import { classify } from "../src/detect.ts";

const reqWith = (ua: string, cookie = "") => ({
  headers: { "user-agent": ua, cookie },
});

test("GPTBot is paywalled", () => {
  assert.equal(classify(reqWith("GPTBot/1.2 (+https://openai.com/gptbot)")), "ai-crawler");
});

test("ClaudeBot is paywalled", () => {
  assert.equal(classify(reqWith("Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)")), "ai-crawler");
});

test("Meta-ExternalAgent is paywalled", () => {
  assert.equal(classify(reqWith("meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/)")), "ai-crawler");
});

test("Googlebot stays free (search)", () => {
  assert.equal(classify(reqWith("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")), "search");
});

test("Bingbot stays free (search)", () => {
  assert.equal(classify(reqWith("Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)")), "search");
});

test("Google-Extended (AI-training opt-out variant) IS paywalled even though Google", () => {
  // Google has TWO bots: Googlebot (search, free) and Google-Extended (AI training, paid).
  // The classifier must distinguish them.
  assert.equal(classify(reqWith("Mozilla/5.0 (compatible; Google-Extended; +http://www.google.com/bot.html)")), "ai-crawler");
});

test("Regular browser is 'user'", () => {
  assert.equal(classify(reqWith("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0 Safari/537.36")), "user");
});

test("Logged-in user with cookie passes regardless of UA (default true)", () => {
  // Even a UA that LOOKS like ClaudeBot — if a session cookie is present, treat as user.
  // Protects authenticated dashboards from accidentally walling staff.
  assert.equal(classify(reqWith("ClaudeBot/1.0", "sid=abc123;"), {}), "user");
});

test("loggedInGetsFreePass=false forces UA-only logic", () => {
  assert.equal(
    classify(reqWith("ClaudeBot/1.0", "sid=abc123;"), { loggedInGetsFreePass: false }),
    "ai-crawler",
  );
});

test("customCrawlers list works", () => {
  assert.equal(
    classify(reqWith("MyExperimentalBot/1.0"), { customCrawlers: ["MyExperimentalBot"] }),
    "ai-crawler",
  );
});

test("customAllowlist trumps default crawler list", () => {
  // If you trust a particular GPT-flavored bot for some reason, allowlist it
  assert.equal(
    classify(reqWith("GPTBot/1.0"), { customAllowlist: ["GPTBot"], loggedInGetsFreePass: false }),
    "search",
  );
});

test("Empty UA is 'user' (no false positives)", () => {
  assert.equal(classify({ headers: {} }), "user");
});
