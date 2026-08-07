//! The `theme` node: the parametric token map as integer fields.
//!
//! design-system 2.1: a `theme` node carries one field per token — a packed
//! color `0xRRGGBB`, a type/radius size in px, a motion duration in ms — plus
//! `active`, the index of the live palette in the closed registry. The token
//! set is closed: a new token is a decision (a change to `TOKENS`), never a
//! document convenience. Switching theme is one op: `set theme:active`,
//! journaled, undoable, replayable like every other document write.
//!
//! This module is self-contained (no `crate::` imports) so the closed-set law
//! is testable before the grammar routes `theme` nodes through it.

use std::collections::BTreeMap;

/// The theme node's path in the document: `set theme:active` is one op
/// (design-system 2.1). Named so the gate can pin the pointer path, and so
/// the surface never spells it.
pub const ACTIVE_PATH: &str = "theme:active";

/// The closed palette registry. A new palette is a decision (design-system
/// proposal, open question 3 — the working set is dark-first).
pub const PALETTES: &[&str] = &["dark"];

/// The value domain of a token. Bounds are constructive invariants, not style:
/// a color is packed RGB so 24 bits is the ceiling; px and ms cannot be
/// negative. Upper bounds for px/ms are deliberately unbounded — the scale is
/// the working set, the document tunes.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kind {
    /// Packed `0xRRGGBB`, `0x0 ..= 0xFF_FFFF`.
    Color,
    /// Integer px, `>= 0`.
    Px,
    /// Integer ms, `>= 0`.
    Ms,
}

/// One token in the closed set.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Token {
    pub name: &'static str,
    pub kind: Kind,
}

/// The closed token set — DESIGN.md "Token scales", names verbatim.
pub const TOKENS: &[Token] = &[
    Token { name: "color:bg", kind: Kind::Color },
    Token { name: "color:surface", kind: Kind::Color },
    Token { name: "color:surface-2", kind: Kind::Color },
    Token { name: "color:border", kind: Kind::Color },
    Token { name: "color:border-strong", kind: Kind::Color },
    Token { name: "color:text", kind: Kind::Color },
    Token { name: "color:text-dim", kind: Kind::Color },
    Token { name: "color:text-faint", kind: Kind::Color },
    Token { name: "color:accent", kind: Kind::Color },
    Token { name: "color:accent-hover", kind: Kind::Color },
    Token { name: "color:accent-pressed", kind: Kind::Color },
    Token { name: "color:danger", kind: Kind::Color },
    Token { name: "type:display", kind: Kind::Px },
    Token { name: "type:title", kind: Kind::Px },
    Token { name: "type:heading", kind: Kind::Px },
    Token { name: "type:body", kind: Kind::Px },
    Token { name: "type:label", kind: Kind::Px },
    Token { name: "type:caption", kind: Kind::Px },
    Token { name: "radius:control", kind: Kind::Px },
    Token { name: "radius:card", kind: Kind::Px },
    Token { name: "radius:panel", kind: Kind::Px },
    Token { name: "radius:dialog", kind: Kind::Px },
    Token { name: "radius:pill", kind: Kind::Px },
    Token { name: "motion:instant", kind: Kind::Ms },
    Token { name: "motion:fast", kind: Kind::Ms },
    Token { name: "motion:base", kind: Kind::Ms },
    Token { name: "motion:slow", kind: Kind::Ms },
    Token { name: "motion:deliberate", kind: Kind::Ms },
];

/// The closed spacing scale — DESIGN.md "Spacing", values verbatim. Layouts
/// compose from this set only; a half-step is a new token (a decision).
pub const SPACING: &[i64] = &[2, 4, 8, 12, 16, 24, 32, 48, 64];

/// The working set — DESIGN.md "Token scales", values verbatim. The map a
/// fresh document is served with; the seam resolves absent tokens to it.
pub const WORKING_SET: &[(&str, i64)] = &[
    ("color:bg", 0x0E0E10),
    ("color:surface", 0x17171C),
    ("color:surface-2", 0x1F1F26),
    ("color:border", 0x2C2C35),
    ("color:border-strong", 0x3A3A45),
    ("color:text", 0xEDEDF0),
    ("color:text-dim", 0x9A9AA6),
    ("color:text-faint", 0x63636E),
    ("color:accent", 0x5C7CFF),
    ("color:accent-hover", 0x7192FF),
    ("color:accent-pressed", 0x4665E0),
    ("color:danger", 0xFF5C5C),
    ("type:display", 28),
    ("type:title", 20),
    ("type:heading", 15),
    ("type:body", 13),
    ("type:label", 12),
    ("type:caption", 11),
    ("radius:control", 2),
    ("radius:card", 4),
    ("radius:panel", 6),
    ("radius:dialog", 8),
    ("radius:pill", 999),
    ("motion:instant", 0),
    ("motion:fast", 90),
    ("motion:base", 150),
    ("motion:slow", 240),
    ("motion:deliberate", 360),
];

/// A named refusal. Mirrors `grammar::Refusal`'s shape so the wiring adapter
/// (grammar routes `theme` nodes through this module) is a field copy.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Refusal {
    pub rule: String,
    pub path: String,
}

impl Refusal {
    #[must_use]
    pub fn new(rule: &str, path: &str) -> Self {
        Self { rule: rule.to_owned(), path: path.to_owned() }
    }
}

/// Validate one `theme` node's fields against the closed set.
///
/// Rules, all refused before any append:
/// - every field is `active` or a closed token (`unknown_theme_token`);
/// - a color is packed RGB (`invalid_theme_color`);
/// - px and ms are non-negative (`invalid_theme_px`, `invalid_theme_duration`);
/// - `active` indexes the closed palette registry; absent = 0 (dark)
///   (`unknown_theme`).
pub fn validate(fields: &BTreeMap<String, i64>) -> Result<(), Refusal> {
    for (name, value) in fields {
        if name == "active" {
            if !(0..PALETTES.len() as i64).contains(value) {
                return Err(Refusal::new("unknown_theme", "theme"));
            }
            continue;
        }
        let Some(token) = TOKENS.iter().find(|t| t.name == name) else {
            return Err(Refusal::new("unknown_theme_token", "theme"));
        };
        match token.kind {
            Kind::Color if !(0..=0xFF_FFFF).contains(value) => {
                return Err(Refusal::new("invalid_theme_color", "theme"));
            }
            Kind::Px if *value < 0 => {
                return Err(Refusal::new("invalid_theme_px", "theme"));
            }
            Kind::Ms if *value < 0 => {
                return Err(Refusal::new("invalid_theme_duration", "theme"));
            }
            _ => {}
        }
    }
    Ok(())
}

/// The working set as a field map — `WORKING_SET` with its names as keys.
#[must_use]
pub fn working_set_map() -> BTreeMap<String, i64> {
    WORKING_SET.iter().map(|(name, value)| ((*name).to_owned(), *value)).collect()
}
