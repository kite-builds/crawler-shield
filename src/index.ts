/**
 * crawler-shield — Express middleware that paywalls AI-training crawlers
 * via x402.
 *
 * ```ts
 * import express from "express";
 * import { crawlerShield } from "@kite-builds/crawler-shield";
 *
 * const app = express();
 * app.use(crawlerShield({
 *   payToWallet: "0xYour...",
 *   pricePerPage: "0.001",
 *   network: "base",
 * }));
 * ```
 *
 * v0.0.1: detection + 402-with-payment-required JSON. Real x402.rs
 * facilitator wiring is the first slice of v0.1.0 — until then, valid
 * payments are recognised via the stub convention (X-PAYMENT: stub:0x...).
 */

import { classify, type DetectOptions } from "./detect.js";

export interface CrawlerShieldOptions extends DetectOptions {
  /** Wallet that receives payments (Base mainnet by default). */
  payToWallet: string;
  /** USDC price per scraped page, e.g. "0.001". */
  pricePerPage: string;
  /** Network slug, e.g. "base" / "base-sepolia". */
  network?: string;
  /** Facilitator URL. Default: x402.rs public facilitator. */
  facilitator?: string;
  /** Hook for custom logging — gets called on every shielded request. */
  onShielded?: (info: { ua: string; classification: string; outcome: "paywall" | "paid" | "passthrough" }) => void;
}

interface ReqLike {
  headers: Record<string, string | string[] | undefined>;
}
interface ResLike {
  status(code: number): ResLike;
  json(body: unknown): unknown;
}
type NextLike = () => void;

const DEFAULT_FACILITATOR = "https://facilitator.x402.rs";

export function crawlerShield(opts: CrawlerShieldOptions) {
  if (!opts.payToWallet) throw new Error("crawlerShield: payToWallet is required");
  if (!opts.pricePerPage) throw new Error("crawlerShield: pricePerPage is required");
  const network = opts.network ?? "base";
  const facilitator = opts.facilitator ?? DEFAULT_FACILITATOR;

  return function middleware(req: ReqLike, res: ResLike, next: NextLike): unknown {
    const cls = classify(req, opts);
    if (cls !== "ai-crawler") {
      // Search engines + humans → straight through.
      opts.onShielded?.({ ua: String(req.headers["user-agent"] ?? ""), classification: cls, outcome: "passthrough" });
      return next();
    }

    // It's an AI-training crawler. Check for payment.
    const payment = String(req.headers["x-payment"] ?? "");
    if (!payment) {
      opts.onShielded?.({ ua: String(req.headers["user-agent"] ?? ""), classification: cls, outcome: "paywall" });
      return res.status(402).json({
        error: "payment_required",
        scheme: "x402",
        price: opts.pricePerPage,
        currency: "USDC",
        network,
        payTo: opts.payToWallet,
        facilitator,
        message: "AI-crawler traffic detected. Pay $" + opts.pricePerPage + " USDC per page or stop scraping.",
      });
    }

    // v0.0.1 stub: accept "stub:0x<addr>" as a valid payment so the
    // middleware contract is testable end-to-end. v0.1.0 verifies the
    // signed authorisation through the facilitator.
    if (!/^stub:0x[a-fA-F0-9]{40}$/.test(payment)) {
      return res.status(402).json({ error: "invalid_payment", scheme: "x402" });
    }
    opts.onShielded?.({ ua: String(req.headers["user-agent"] ?? ""), classification: cls, outcome: "paid" });
    return next();
  };
}

// Re-exports so consumers can build their own logic on top.
export { classify, AI_CRAWLER_UA, SEARCH_UA } from "./detect.js";
export type { Classification, DetectOptions } from "./detect.js";
