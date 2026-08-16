//! Gate: B2B pricing pure functions. Price math, checkout node generation.
//! Run: node --experimental-strip-types --test ts/codex/test-pricing.ts

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  defaultPricing,
  effectivePrice,
  priceInCents,
  totalPrice,
  toCheckoutNode,
  formatPrice,
} from "./pricing.ts";

test("effectivePrice: annual applies discount", () => {
  const tier = defaultPricing.tiers[0]!; // Starter: $29, 17% off
  assert.equal(effectivePrice(tier, true), 24); // 29 * 0.83 = 24.07 → 24
  assert.equal(effectivePrice(tier, false), 29);
});

test("effectivePrice: enterprise gets 20% off", () => {
  const tier = defaultPricing.tiers[2]!; // Enterprise: $199, 20% off
  assert.equal(effectivePrice(tier, true), 159); // 199 * 0.80 = 159.2 → 159
});

test("priceInCents: converts dollars to cents", () => {
  assert.equal(priceInCents(29), 2900);
  assert.equal(priceInCents(0), 0);
});

test("totalPrice: seats × effective rate", () => {
  const tier = defaultPricing.tiers[1]!; // Pro: $79, 17% off → 66
  assert.equal(totalPrice(tier, 5, true), 330); // 66 × 5
  assert.equal(totalPrice(tier, 5, false), 395); // 79 × 5
});

test("toCheckoutNode: generates IR checkout node", () => {
  const tier = defaultPricing.tiers[1]!; // Pro
  const node = toCheckoutNode(tier, 10, true);
  assert.equal(node.k, "checkout");
  assert.ok(node.label.includes("Pro"));
  assert.ok(node.label.includes("10 seats"));
  assert.equal(node.list, "pricing-pro");
});

test("formatPrice: formats with per-seat suffix", () => {
  assert.equal(formatPrice(29), "$29/seat/mo");
  assert.equal(formatPrice(79, false), "$79");
});

test("defaultPricing: three tiers, pro highlighted", () => {
  assert.equal(defaultPricing.tiers.length, 3);
  assert.equal(defaultPricing.tiers[0]!.id, "starter");
  assert.equal(defaultPricing.tiers[1]!.id, "pro");
  assert.equal(defaultPricing.tiers[2]!.id, "enterprise");
  assert.equal(defaultPricing.tiers[1]!.highlighted, true);
  assert.equal(defaultPricing.annualDefault, true);
});
