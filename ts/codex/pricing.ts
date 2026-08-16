//! B2B pricing/checkout flow — levels.io / MicroConf model. Per-seat licensing,
//! three tiers, annual/monthly toggle. Emits IR checkout nodes as the canonical
//! representation (the projection target renders the actual payment UI).
//! Reference: ~/Desktop/valoric/ui/Shell.hx (SCheckout stub — this fills it).

export interface PricingTier {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly seatPrice: number; // USD per seat/month (annual)
  readonly annualDiscount: number; // 0.0–1.0 (e.g. 0.17 = 17% off)
  readonly features: ReadonlyArray<string>;
  readonly highlighted: boolean;
}

export interface PricingConfig {
  readonly tiers: ReadonlyArray<PricingTier>;
  readonly annualDefault: boolean;
}

export const defaultPricing: PricingConfig = {
  annualDefault: true,
  tiers: [
    {
      id: "starter",
      name: "Starter",
      description: "For small teams getting started",
      seatPrice: 29,
      annualDiscount: 0.17,
      features: [
        "Up to 10 seats",
        "Point · Describe · Rewind",
        "Local-first documents",
        "Email support",
      ],
      highlighted: false,
    },
    {
      id: "pro",
      name: "Pro",
      description: "For growing teams that ship",
      seatPrice: 79,
      annualDiscount: 0.17,
      features: [
        "Unlimited seats",
        "Everything in Starter",
        "Haxe projection + Svelte export",
        "Priority support",
        "Git-style branching",
      ],
      highlighted: true,
    },
    {
      id: "enterprise",
      name: "Enterprise",
      description: "For organizations at scale",
      seatPrice: 199,
      annualDiscount: 0.20,
      features: [
        "Everything in Pro",
        "SSO + SAML",
        "Audit log",
        "Dedicated success manager",
        "Custom integrations",
        "SLA",
      ],
      highlighted: false,
    },
  ],
};

/** Compute the effective per-seat price given billing cycle. */
export function effectivePrice(tier: PricingTier, annual: boolean): number {
  if (!annual) return tier.seatPrice;
  return Math.round(tier.seatPrice * (1 - tier.annualDiscount));
}

/** Format price in cents for Stripe-style APIs. */
export function priceInCents(priceUsd: number): number {
  return priceUsd * 100;
}

/** Compute total for N seats at the effective rate. */
export function totalPrice(
  tier: PricingTier,
  seats: number,
  annual: boolean,
): number {
  return effectivePrice(tier, annual) * seats;
}

/** Generate the IR checkout node for a chosen tier + seats. */
export function toCheckoutNode(
  tier: PricingTier,
  seats: number,
  annual: boolean,
): { k: "checkout"; label: string; list: string } {
  const billing = annual ? "annual" : "monthly";
  const total = totalPrice(tier, seats, annual);
  return {
    k: "checkout",
    label: `${tier.name} · ${seats} seats · $${total}/${billing}`,
    list: `pricing-${tier.id}`,
  };
}

/** Format a price for display: "$29" or "$29/seat/mo". */
export function formatPrice(price: number, perSeat: boolean = true): string {
  return perSeat ? `$${price}/seat/mo` : `$${price}`;
}
