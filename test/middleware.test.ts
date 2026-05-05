import { test } from "node:test";
import assert from "node:assert/strict";
import { crawlerShield } from "../dist/index.js";

function fakeRes() {
  let _status = 200;
  let _body: unknown = null;
  return {
    status(code: number) { _status = code; return this; },
    json(body: unknown) { _body = body; return body; },
    get statusCode() { return _status; },
    get body() { return _body; },
  };
}

test("Express-style: GPTBot without payment → 402 with payment-required JSON", () => {
  const mw = crawlerShield({ payToWallet: "0xfee" + "0".repeat(37), pricePerPage: "0.001", network: "base" });
  const req = { headers: { "user-agent": "GPTBot/1.2" } };
  const res = fakeRes();
  let nextCalled = false;
  mw(req, res, () => { nextCalled = true; });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 402);
  const body = res.body as Record<string, unknown>;
  assert.equal(body.error, "payment_required");
  assert.equal(body.price, "0.001");
  assert.equal(body.currency, "USDC");
  assert.equal(body.scheme, "x402");
});

test("Express-style: Googlebot passes straight through", () => {
  const mw = crawlerShield({ payToWallet: "0xfee" + "0".repeat(37), pricePerPage: "0.001" });
  const req = { headers: { "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1)" } };
  const res = fakeRes();
  let nextCalled = false;
  mw(req, res, () => { nextCalled = true; });
  assert.equal(nextCalled, true, "Googlebot must pass through");
});

test("Express-style: stub payment unlocks the page", () => {
  const mw = crawlerShield({ payToWallet: "0xfee" + "0".repeat(37), pricePerPage: "0.001" });
  const req = { headers: { "user-agent": "ClaudeBot/1.0", "x-payment": "stub:0x" + "a".repeat(40) } };
  const res = fakeRes();
  let nextCalled = false;
  mw(req, res, () => { nextCalled = true; });
  assert.equal(nextCalled, true, "Valid stub payment must call next()");
});

test("Express-style: malformed payment → 402 invalid_payment", () => {
  const mw = crawlerShield({ payToWallet: "0xfee" + "0".repeat(37), pricePerPage: "0.001" });
  const req = { headers: { "user-agent": "ClaudeBot/1.0", "x-payment": "garbage" } };
  const res = fakeRes();
  mw(req, res, () => {});
  assert.equal(res.statusCode, 402);
  assert.equal((res.body as Record<string, unknown>).error, "invalid_payment");
});

test("onShielded hook fires with classification + outcome", () => {
  const events: { classification: string; outcome: string }[] = [];
  const mw = crawlerShield({
    payToWallet: "0xfee" + "0".repeat(37),
    pricePerPage: "0.001",
    onShielded: (info) => events.push({ classification: info.classification, outcome: info.outcome }),
  });
  // Three flavours of request
  mw({ headers: { "user-agent": "GPTBot/1" } }, fakeRes(), () => {});
  mw({ headers: { "user-agent": "Mozilla/5.0 Mac" } }, fakeRes(), () => {});
  mw({ headers: { "user-agent": "Googlebot/2.1" } }, fakeRes(), () => {});
  assert.equal(events[0].outcome, "paywall");
  assert.equal(events[1].outcome, "passthrough");
  assert.equal(events[2].outcome, "passthrough");
  assert.equal(events[0].classification, "ai-crawler");
  assert.equal(events[2].classification, "search");
});

test("Throws if payToWallet missing", () => {
  assert.throws(() => crawlerShield({ payToWallet: "", pricePerPage: "0.001" }), /payToWallet/);
});

test("Throws if pricePerPage missing", () => {
  assert.throws(() => crawlerShield({ payToWallet: "0xabc", pricePerPage: "" }), /pricePerPage/);
});
