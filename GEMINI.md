# GEMINI.md: The Artisan-MTS Mandate (Local Extension)

This file contains the local developer mandate for Gemini, extending the global mandate located at `~/.gemini/GEMINI.md`.

---

## 1. Constructive Data Modeling (Positive Space)

As established in Alexis King's SSW 2026 presentation, *"The Unreasonable Effectiveness of Constructive Data Modeling"* (transcript at [`DOCS/transcript_alexis_king.md`](file:///Users/s3nik/Desktop/valoric-typescript/DOCS/transcript_alexis_king.md)), Valoric relies on positive-space types to guarantee safety, correctness, and deterministic convergence.

For a full specification of how these principles apply to the project, see the core design document: [`DOCS/CONSTRUCTIVE_MODELING.md`](file:///Users/s3nik/Desktop/valoric-typescript/DOCS/CONSTRUCTIVE_MODELING.md).

### Rules for New Specifications and Code:
1.  **Positive Space Only:** Design data models such that invalid states are physically unrepresentable by construction. Do not construct wide, permissive types and then rely on validations, assertions, or runtime checks to prune them down.
2.  **Parse at Boundaries:** Implement the *"Parse, Don't Validate"* paradigm at all system edges (e.g., UI inputs, file system reads, WASM bridge, Tauri IPC). Parse raw strings, floats, and arbitrary JSON objects immediately into structured domain models. Let all downstream components assume total structural validity.
3.  **Track Obligations with Types:** Express pre-conditions and invariants as compile-time checked type obligations rather than runtime boolean flags or error-throwing code.
4.  **No Floats for Layout:** Layout dimensions, positions, and offsets must be modeled using integer math (`i64`) to eliminate rounding drift, undefined operations (`NaN`), and platform-dependent float discrepancies.

---

## 2. Shared-Source Verification & Path Gating

- **Negative Space Refusal:** Any type or specification that relies on exceptions/panics to maintain invariants is a defect.
- **Verification Integrity:** The `verify.sh` gate must actively test that no target-specific code has leaked into the core, keeping the engine intermediate representation (IR) strictly platform-blind.
- **Audit Cadence:** During each development session, verify the local path mappings. Never assume paths are canonical without executing filesystem validation checks.
