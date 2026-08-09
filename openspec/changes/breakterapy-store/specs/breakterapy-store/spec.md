# Specification: Breakterapy Store

## ADDED Requirements

### Requirement: Authoring and production are separate surfaces

The system SHALL treat the macOS Tauri workspace as an authoring/staging
surface and the Breakterapy storefront as a production surface.

#### Scenario: Authoring opens a draft

- GIVEN a user opens Breakterapy in the macOS workspace
- WHEN the project is loaded
- THEN the workspace SHALL load a draft catalog and SHALL identify the
  environment as `staging`
- AND payment actions SHALL be unavailable

#### Scenario: Production opens a published catalog

- GIVEN a customer opens the production storefront
- WHEN the storefront loads
- THEN it SHALL render one immutable published catalog artifact
- AND it SHALL not read editor state, localStorage drafts, or a mutable graph

### Requirement: Catalog data is typed and deterministic

The catalog SHALL be represented by typed document data with stable product
identifiers, variants, prices, availability, media references, and subscription
entitlements. The same valid source document SHALL publish byte-identical
catalog artifacts.

#### Scenario: Invalid product data is refused

- GIVEN a product has a missing identifier, non-positive price, duplicate SKU,
  or variant without a size
- WHEN the catalog is validated
- THEN publication SHALL be refused with a named rule and path
- AND the source document SHALL remain byte-identical

#### Scenario: Valid catalog publishes deterministically

- GIVEN a grammar-valid Breakterapy catalog
- WHEN it is published twice at the same version
- THEN both artifacts SHALL have identical bytes
- AND reopening the artifact SHALL reconstruct the same catalog state

### Requirement: The node graph is an authoring tool, not a checkout dependency

The node graph SHALL expose product relationships, collection membership,
merchandising rules, and preview dependencies in the macOS workspace. The
production storefront SHALL consume the published projection and SHALL NOT
execute arbitrary graph logic or expose graph controls to customers.

#### Scenario: Author edits a product relationship

- GIVEN two valid product nodes exist in the staging document
- WHEN the author connects or disconnects a typed relationship
- THEN the operation SHALL be validated before append
- AND the operation SHALL be undoable, replayable, and visible in preview

#### Scenario: Production receives graph output

- GIVEN a reviewed graph-backed catalog is promoted
- WHEN production loads the published artifact
- THEN it SHALL receive resolved collections and merchandising outputs
- AND it SHALL not require the editor graph or a graph runtime

### Requirement: Promotion is explicit and reviewable

The system SHALL model promotion as `draft -> review -> published -> retired`.
Production SHALL only accept a reviewed artifact with a version, source head,
content hash, approver, and publication timestamp.

#### Scenario: Unreviewed draft cannot go live

- GIVEN a draft catalog has no approval record
- WHEN a user attempts promotion
- THEN promotion SHALL be refused as `catalog_not_approved`
- AND no production artifact SHALL be changed

#### Scenario: Retiring a catalog preserves history

- GIVEN version `v1` is published and version `v2` is approved
- WHEN `v2` is promoted
- THEN `v1` SHALL remain addressable for audit and rollback
- AND production SHALL switch atomically to `v2`

### Requirement: Subscription state comes from a server-side billing seam

The system SHALL represent subscription state as provider events reconciled by
an idempotent server-side seam. A browser redirect, client callback, or local
editor state SHALL NOT grant entitlement by itself.

#### Scenario: Successful checkout is reconciled

- GIVEN the provider sends a valid checkout completion event
- WHEN the event is accepted for the first time
- THEN the system SHALL record the provider event id
- AND it SHALL grant only the entitlement mapped to the purchased product

#### Scenario: Duplicate webhook is harmless

- GIVEN the provider sends the same event id twice
- WHEN the second event is processed
- THEN it SHALL be acknowledged without duplicating entitlement, order, or
  customer records

#### Scenario: Invalid or out-of-order event is named

- GIVEN a webhook has an unknown signature, unknown product, or stale version
- WHEN reconciliation runs
- THEN the event SHALL be refused by name and retained for inspection
- AND no entitlement mutation SHALL occur

### Requirement: Launch mode cannot accidentally use production billing

The system SHALL distinguish `staging` and `production` configuration at the
boundary and SHALL refuse to start a production billing path without an
explicit production configuration and health check.

#### Scenario: Staging checkout is safe

- GIVEN the app runs in staging
- WHEN a user tests checkout
- THEN it SHALL use the provider's test mode or a local fake seam
- AND the UI SHALL identify the order as a test transaction

#### Scenario: Production credentials are incomplete

- GIVEN production mode lacks a provider secret, webhook secret, or fulfillment
  mapping
- WHEN the commerce service starts
- THEN startup SHALL fail with a named configuration refusal
- AND no checkout endpoint SHALL be enabled

### Requirement: Customer and payment data stay outside the document log

The typed document log SHALL contain catalog and authoring facts only. Customer
profiles, payment tokens, provider secrets, and webhook payloads SHALL live
behind the commerce data seam and SHALL never be persisted in the editor log.

#### Scenario: Author publishes without customer data

- GIVEN a catalog contains customer-facing products and prices
- WHEN it is published
- THEN the artifact SHALL contain no payment token, provider secret, or raw
  webhook payload

## Non-functional launch gates

- `pnpm check` SHALL pass.
- Catalog validation, deterministic publish, promotion refusal, and webhook
  idempotency SHALL each have focused automated tests.
- The production artifact SHALL be reproducible from a pinned source head.
- The storefront SHALL be reviewed by a human at 320, 768, and 1440 pixels.
- Subscription price, tax, refund, cancellation, fulfillment, and provider
  behavior remain `NOT PROVEN` until the named decisions are approved and their
  integration tests pass.
