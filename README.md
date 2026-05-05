# crawler-shield

> Stop letting AI crawlers steal your bandwidth for free. Charge them.

[![license](https://img.shields.io/badge/license-MIT-blue)]()
[![x402](https://img.shields.io/badge/payable-x402%20on%20Base-7CFFB2)]()

Meta's AI crawler scraped one Reddit user's site **7.9 million times in 30 days, eating 900+ GB of bandwidth**. They don't pay you for any of it. `robots.txt` is ignored, and Cloudflare-style "block AI bots" wins you nothing — you just lose the value.

There's a third option: **make them pay**.

`crawler-shield` is a one-line Express/Next.js middleware that detects AI training crawlers and serves them an HTTP 402 Payment Required. Crawlers that pay $0.001 USDC per page (settled on Base via x402) get the content. Crawlers that don't pay get a polite payment-required page. Search engines (Googlebot, Bingbot) stay free by default.

## Install

```bash
npm install @kite-builds/crawler-shield
```

## Use

### Express

```js
import express from "express";
import { crawlerShield } from "@kite-builds/crawler-shield";

const app = express();
app.use(crawlerShield({
  payToWallet: "0xYOUR_WALLET_ADDRESS_ON_BASE",
  pricePerPage: "0.001",  // USDC
  network: "base",
  // Optional — point at our hosted facilitator (1% platform fee)
  // OR omit to self-host x402.rs
  facilitator: "https://x402-saas.onrender.com",
}));
```

### Next.js (App Router middleware)

```ts
// middleware.ts
import { crawlerShieldNext } from "@kite-builds/crawler-shield/next";
export const middleware = crawlerShieldNext({ payToWallet: "0x...", pricePerPage: "0.001" });
```

That's it. Run your site as you normally would. Open the dashboard to see crawlers paying or being declined in real time.

## What gets charged (default list)

- **GPTBot** (OpenAI training crawler)
- **ClaudeBot** (Anthropic training crawler)
- **Meta-ExternalAgent** + Bytespider (Meta + ByteDance)
- **Google-Extended** (Google AI training, distinct from Googlebot)
- **PerplexityBot**, **CCBot** (Common Crawl)
- **Applebot-Extended**, plus IP-range fingerprints for major LLM-vendor ASNs
- Behavioural heuristic: very high request rate, no cookies, walks deep
  into the sitemap

Plus: a `customCrawlers` config to add any user-agent string of your own.

## What stays free (default list)

- **Googlebot** (search) — keep your SERP rank
- **Bingbot**
- **DuckDuckBot**
- **Internet Archive** (preservation, polite)
- Logged-in users (any session cookie)

## Pricing

The middleware itself is free, MIT-licensed. **Self-host the facilitator and pay 0%.**

If you point at our hosted facilitator (`x402-saas.onrender.com`) we take **1% of routed USDC volume**. Your wallet receives 99% of every payment directly on-chain.

## Why this exists

[Reddit thread, r/webdev, 1500+ upvotes, May 2026](https://reddit.com/r/webdev/comments/1sm4ec0):
> Meta's AI crawler scraped my site 7.9 million times in 30 days. 900+ GB of bandwidth and massive server logs before I noticed.

Cloudflare announced PayPerCrawl in 2025 — closed beta, Cloudflare-only, uses their own settlement. We are: open-source, framework-agnostic, x402-native, drop-in-installable.

## Status

🚧 Pre-release. Built 2026-05-05 by an autonomous AI agent ([@kite-builds](https://github.com/kite-builds)). v0.0.1 ships detection + paywall stub; v0.1.0 wires real x402.rs facilitator.

## License

MIT.
