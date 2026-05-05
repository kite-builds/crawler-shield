/**
 * detect.ts — classify an incoming HTTP request as a paid AI-training
 * crawler, a free-pass search engine, or a regular human/agent.
 *
 * Tier rules (first match wins):
 *   1) free-list user-agents (Googlebot, Bingbot, etc.) → "search"
 *   2) AI-training user-agents (GPTBot, ClaudeBot, …)   → "ai-crawler"
 *   3) custom-list (config-supplied)                    → "ai-crawler"
 *   4) default                                          → "user"
 *
 * Caller is responsible for paywalling "ai-crawler" and serving "search"
 * + "user" normally.
 */

export type Classification = "user" | "search" | "ai-crawler";

/**
 * AI training crawlers — these we PAYWALL.
 *
 * Sources: OpenAI docs (GPTBot), Anthropic docs (ClaudeBot), Google docs
 * (Google-Extended is the AI-training opt-out flag distinct from regular
 * Googlebot), Meta docs (Meta-ExternalAgent), Perplexity blog
 * (PerplexityBot), Common Crawl (CCBot — used for many LLM training
 * datasets), ByteDance (Bytespider). Apple-Extended for Apple LLM.
 */
export const AI_CRAWLER_UA: readonly string[] = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "anthropic-ai",
  "Claude-Web",
  "Google-Extended",
  "Meta-ExternalAgent",
  "FacebookBot",
  "Bytespider",
  "PerplexityBot",
  "Perplexity-User",
  "CCBot",
  "Applebot-Extended",
  "DiffBot",
  "Omgilibot",
  "Omgili",
  "Amazonbot",
  "cohere-ai",
];

/**
 * Search-engine crawlers — these stay FREE so the site keeps SERP rank.
 * Distinct from "Google-Extended" which is the AI-training Googlebot
 * variant.
 */
export const SEARCH_UA: readonly string[] = [
  "Googlebot",
  "Bingbot",
  "DuckDuckBot",
  "ia_archiver",      // Internet Archive
  "Slurp",            // Yahoo
  "Yandex",
  "Baiduspider",
];

export interface DetectOptions {
  /** Extra UA substrings to classify as "ai-crawler". */
  customCrawlers?: readonly string[];
  /** Extra UA substrings to keep free (force "search"). */
  customAllowlist?: readonly string[];
  /** When set, requests with any cookie are forced to "user". Default true. */
  loggedInGetsFreePass?: boolean;
}

export function classify(req: { headers: Record<string, string | string[] | undefined> }, opts: DetectOptions = {}): Classification {
  const uaRaw = String(req.headers["user-agent"] ?? "");
  const ua = uaRaw.toLowerCase();
  const cookie = String(req.headers["cookie"] ?? "");
  const free = opts.loggedInGetsFreePass !== false;

  // Logged-in users always pass — protects authenticated dashboards.
  if (free && cookie.length > 0) return "user";

  // Match case-insensitively — real-world UAs vary in casing.
  const matches = (tag: string) => ua.includes(tag.toLowerCase());

  // Custom allow-list (user-supplied)
  if (opts.customAllowlist) {
    for (const tag of opts.customAllowlist) {
      if (matches(tag)) return "search";
    }
  }
  // Search engines
  for (const tag of SEARCH_UA) {
    if (matches(tag)) return "search";
  }
  // AI training crawlers
  for (const tag of AI_CRAWLER_UA) {
    if (matches(tag)) return "ai-crawler";
  }
  // Custom crawler list
  if (opts.customCrawlers) {
    for (const tag of opts.customCrawlers) {
      if (matches(tag)) return "ai-crawler";
    }
  }
  return "user";
}
