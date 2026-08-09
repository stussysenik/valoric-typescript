# Proposal: breakterapy-store

## Why

`stussysenik/breakterapy` is the first named client and the first commerce
vertical for Valoric. The current repository has a local-first authoring
workspace, typed graph editing, deterministic publish, and a Tauri desktop
shell, but it has no client catalog, production boundary, subscription
contract, or promotion gate.

The launch risk is not choosing another GUI toolkit. The risk is allowing a
draft editor, a live storefront, and billing state to become one mutable
surface. This change defines the smallest safe boundary before implementation.

## Strongest objection

The strongest objection is that this is premature architecture before the
client catalog, provider, and fulfillment contracts are known. That objection
is valid for implementation, but not for boundary-setting: launching without
the boundary risks charging customers against draft data and makes rollback
ambiguous. The spec therefore defines contracts and refusal behavior first,
while deliberately blocking provider-specific code until the open decisions
are approved.

## What changes

- Define Breakterapy as a venue projection over the existing typed document.
- Define the macOS authoring surface as staging-only: catalog drafts, product
  relationships, merchandising rules, preview, and node graph inspection.
- Define the production storefront as a separately published, immutable
  catalog artifact with real subscription and checkout seams.
- Define draft, review, published, and retired lifecycle states.
- Define subscription entitlements, checkout events, webhook reconciliation,
  and named failure states without choosing a provider prematurely.
- Define launch gates that prove promotion safety, catalog determinism, and
  billing idempotency before production credentials are enabled.

## What this refuses

- No Angular, Qt, Dear ImGui, `iced`, or SwiftUI rewrite for this launch.
- No second document model in a native GUI.
- No live payment or production credentials in the macOS authoring app.
- No checkout that reads mutable draft state.
- No subscription entitlement inferred from a client-side success screen.
- No provider-specific implementation until the provider and fulfillment
  contracts are approved and recorded.
- No claim that a green automated gate proves visual quality or conversion.

## Source evidence

- `CLAUDE.md` §1-4 keeps one typed document and closes implementation languages
  to TypeScript and Rust.
- `DESIGN.md` defines the existing workspace and structural node-graph
  doorway.
- `ts/workspace/graph.ts` and `ts/wiring/index.ts` already provide graph
  projection and typed connections.
- `ts/publish.ts` already provides a deterministic artifact seam.
- `DOCS/DECISIONS.md` T24 and T32-T36 establish auxiliary product surfaces and
  venue projections without a second core.

## Open decisions

1. **DECIDE:** subscription provider and merchant-of-record arrangement.
2. **DECIDE:** fulfillment/inventory source of truth.
3. **DECIDE:** Breakterapy production domain and deployment target.
4. **DECIDE:** subscription tiers, price, trial, tax, refund, and cancellation
   policy.
5. **DECIDE:** who can approve a catalog promotion and who can access customer
   data.

Until these are decided, the implementation may build offline catalog and
promotion contracts only. It must refuse live billing configuration by name.

## NOT PROVEN

- Breakterapy's catalog, domain, provider, fulfillment system, and subscription
  economics are not present in this repository.
- No real checkout, webhook, tax, refund, cancellation, fulfillment, or
  production deployment has been exercised.
- No user has approved the visual storefront or completed the launch value
  event.
