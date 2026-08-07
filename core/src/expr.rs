//! Expression trees as document data (v0.4.0, "the IR is document data").
//!
//! A tree is stored as paths and fields in the same generic state the fold produces —
//! no new event `Kind`, no change to the canonical format. `eval` is a pure, total,
//! deterministic second pass *beside* the fold. The clock is an input to `eval`, never
//! a read: nothing in this module consults a wall clock.
//!
//! ## Storage shape (`DOCS/FORMAT.md` §5)
//!
//! Every expression node is a path carrying a `kind` field: `0` Lit, `1` Ref,
//! `2` Call, `3` Clock.
//!
//! - Lit adds `value`. Clock adds nothing.
//! - Ref carries its target in a field key `target:<path>.<field>` (the same
//!   `path.field` spelling v0.3.0 wires use), split at the last `.`.
//! - Call adds `op` (`0` add, `1` sub, `2` mul, `3` div, `4` min, `5` max,
//!   `6` lerp) and its children at dense slot paths `<path>/<i>`.
//!
//! Wires and motion are re-read, not rewritten: an active `wire:<from>-><to>` node is a
//! `Ref` to `<to>`, and an active `motion:<target>` node is `lerp(start, end, Clock,
//! duration)` over its own fields.

use crate::fold::State;
use std::collections::BTreeMap;
use std::fmt;
use std::rc::Rc;

/// Evaluation depth bound. A reference cycle or an over-deep tree terminates with a
/// named `Cycle` error instead of looping (proposal: fixed bound, confidence 0.8).
pub const MAX_DEPTH: usize = 64;

/// The closed node set. A fifth kind is a decision, not a convenience.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Node {
    Lit(i64),
    Ref { path: String, field: String },
    Call(Operator, Vec<Node>),
    Clock,
}

/// The closed operator set for `Call`.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Operator {
    Add,
    Sub,
    Mul,
    Div,
    Min,
    Max,
    Lerp,
}

impl Operator {
    #[must_use]
    pub const fn arity(self) -> usize {
        match self {
            Self::Add | Self::Sub | Self::Mul | Self::Div | Self::Min | Self::Max => 2,
            Self::Lerp => 4,
        }
    }

    /// The wire spelling of the operator code stored in a Call's `op` field.
    fn code(self) -> i64 {
        match self {
            Self::Add => 0,
            Self::Sub => 1,
            Self::Mul => 2,
            Self::Div => 3,
            Self::Min => 4,
            Self::Max => 5,
            Self::Lerp => 6,
        }
    }

    fn from_code(code: i64) -> Option<Self> {
        Some(match code {
            0 => Self::Add,
            1 => Self::Sub,
            2 => Self::Mul,
            3 => Self::Div,
            4 => Self::Min,
            5 => Self::Max,
            6 => Self::Lerp,
            _ => return None,
        })
    }
}

impl fmt::Display for Operator {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(match self {
            Self::Add => "add",
            Self::Sub => "sub",
            Self::Mul => "mul",
            Self::Div => "div",
            Self::Min => "min",
            Self::Max => "max",
            Self::Lerp => "lerp",
        })
    }
}

/// A named evaluation failure. `eval` is total: every input produces either a value or
/// one of these, never a panic and never a wrong number.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum EvalError {
    /// The depth bound was exceeded — a reference cycle or an over-deep tree.
    Cycle { path: Option<String> },
    /// A node carried a `kind` field outside 0..=3.
    UnknownKind { path: String, kind: i64 },
    /// A Call carried an `op` field outside 0..=6.
    UnknownOp { path: String, op: i64 },
    /// A motion carried a `curve` field outside 0..=3 (the closed easing set).
    UnknownCurve { path: String, curve: i64 },
    /// A node with a `kind` field missing entirely.
    MissingKind { path: String },
    /// An `expr/` path that holds no node.
    MissingNode { path: String },
    /// A Call had the wrong number of arguments for its op.
    WrongArity { path: Option<String>, op: Operator, expected: usize, got: usize },
    /// A Ref named a field the document does not hold.
    MissingField { path: String, field: String },
    /// A Ref target key did not parse as `target:<path>.<field>`.
    MalformedRef { path: String },
    /// Division by zero, or a lerp duration that is not positive.
    DivByZero { path: Option<String> },
    /// An intermediate arithmetic result overflowed i64.
    Overflow { path: Option<String> },
    /// `eval_at` was asked to evaluate a path that is not a live expression.
    NotAnExpression { path: String },
}

impl fmt::Display for EvalError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let at = |p: &Option<String>| {
            p.as_ref().map_or_else(String::new, |p| format!(" at {p}"))
        };
        match self {
            Self::Cycle { path } => write!(f, "cycle (depth bound {MAX_DEPTH} exceeded){}", at(path)),
            Self::UnknownKind { path, kind } => write!(f, "unknown node kind {kind} at {path}"),
            Self::UnknownOp { path, op } => write!(f, "unknown operator {op} at {path}"),
            Self::UnknownCurve { path, curve } => write!(f, "unknown easing curve {curve} at {path}"),
            Self::MissingKind { path } => write!(f, "expression node without a kind at {path}"),
            Self::MissingNode { path } => write!(f, "no expression node at {path}"),
            Self::WrongArity { path, op, expected, got } => {
                write!(f, "{op} takes {expected} arguments, got {got}{}", at(path))
            }
            Self::MissingField { path, field } => {
                write!(f, "missing field {path}.{field}")
            }
            Self::MalformedRef { path } => write!(f, "malformed ref target at {path}"),
            Self::DivByZero { path } => write!(f, "division by zero{}", at(path)),
            Self::Overflow { path } => write!(f, "i64 overflow{}", at(path)),
            Self::NotAnExpression { path } => write!(f, "{path} is not an expression"),
        }
    }
}

/// Evaluate a tree. Pure, total, deterministic: same state and clock in, same value or
/// error out, on every leg.
pub fn eval(state: &State, expr: &Node, clock: i64) -> Result<i64, EvalError> {
    let wires = wire_map(state);
    eval_tree(state, expr, clock, 0, &wires)
}

/// Evaluate the expression living at a document path: an encoded `expr/` tree, a live
/// `wire:` node re-read as a `Ref`, or a live `motion:` node re-read as a lerp.
pub fn eval_at(state: &State, path: &str, clock: i64) -> Result<i64, EvalError> {
    if let Some(body) = path.strip_prefix("wire:") {
        let (_, to) = body
            .split_once("->")
            .ok_or_else(|| EvalError::MalformedRef { path: path.to_owned() })?;
        if state.field(path, "active") != Some(1) {
            return Err(EvalError::NotAnExpression { path: path.to_owned() });
        }
        let (to_path, to_field) = to
            .rsplit_once('.')
            .ok_or_else(|| EvalError::MalformedRef { path: path.to_owned() })?;
        let wires = wire_map(state);
        return resolve_field(state, to_path, to_field, 0, &wires);
    }
    if path.starts_with("motion:") {
        let fields = state
            .node(path)
            .ok_or_else(|| EvalError::MissingNode { path: path.to_owned() })?;
        if fields.get("active") != Some(&1) {
            return Err(EvalError::NotAnExpression { path: path.to_owned() });
        }
        let start = field(fields, path, "start")?;
        let end = field(fields, path, "end")?;
        let duration = field(fields, path, "duration")?;
        // The trigger and the curve are optional: absent means 0 — the motion
        // fires at the clock's zero with a linear ramp, so every v0.3.0 motion
        // evaluates exactly as it did before this section existed.
        let at = fields.get("at").copied().unwrap_or(0);
        let curve = fields.get("curve").copied().unwrap_or(0);
        return motion_value(start, end, at, curve, duration, clock, Some(path));
    }
    if path.starts_with("expr/") {
        let wires = wire_map(state);
        return eval_node(state, path, clock, 0, &wires);
    }
    Err(EvalError::NotAnExpression { path: path.to_owned() })
}

/// The projected document: every field resolved through the live wires, so a wire from
/// `a.x` to `b.x` makes `b.x` follow `a.x` with no propagation machinery and no
/// observer. `fold` is untouched; this is a second pure pass beside it.
pub fn evaluate(state: &State) -> Result<State, EvalError> {
    let wires = wire_map(state);
    let mut out = State::default();
    for (path, fields) in &state.nodes {
        let mut resolved = BTreeMap::new();
        for field in fields.keys() {
            resolved.insert(field.clone(), resolve_field(state, path, field, 0, &wires)?);
        }
        out.nodes.insert(path.clone(), Rc::new(resolved));
    }
    Ok(out)
}

/// Encode a tree into document data. The bytes are ordinary state: they round-trip
/// through the canonical serializer byte-identically, and the format does not change.
#[must_use]
pub fn encode_tree(node: &Node, root_id: &str) -> State {
    let mut state = State::default();
    encode_at(&mut state, node, &format!("expr/{root_id}"));
    state
}

/// Decode the tree rooted at an `expr/` path.
pub fn decode_tree(state: &State, root_path: &str) -> Result<Node, EvalError> {
    decode_at(state, root_path)
}

fn encode_at(state: &mut State, node: &Node, path: &str) {
    let fields = state
        .nodes
        .entry(path.to_owned())
        .or_insert_with(|| Rc::new(BTreeMap::new()));
    let fields = Rc::make_mut(fields);
    match node {
        Node::Lit(value) => {
            fields.insert("kind".to_owned(), 0);
            fields.insert("value".to_owned(), *value);
        }
        Node::Clock => {
            fields.insert("kind".to_owned(), 3);
        }
        Node::Ref { path: target, field: target_field } => {
            fields.insert("kind".to_owned(), 1);
            fields.insert(format!("target:{target}.{target_field}"), 1);
        }
        Node::Call(op, args) => {
            fields.insert("kind".to_owned(), 2);
            fields.insert("op".to_owned(), op.code());
            for (i, arg) in args.iter().enumerate() {
                encode_at(state, arg, &format!("{path}/{i}"));
            }
        }
    }
}

fn decode_at(state: &State, path: &str) -> Result<Node, EvalError> {
    let fields = state
        .node(path)
        .ok_or_else(|| EvalError::MissingNode { path: path.to_owned() })?;
    let kind = match fields.get("kind") {
        Some(kind) => *kind,
        None => return Err(EvalError::MissingKind { path: path.to_owned() }),
    };
    match kind {
        0 => Ok(Node::Lit(field(fields, path, "value")?)),
        1 => {
            let target = ref_target(fields, path)?;
            Ok(Node::Ref { path: target.0, field: target.1 })
        }
        2 => {
            let op = match fields.get("op") {
                Some(code) => Operator::from_code(*code)
                    .ok_or_else(|| EvalError::UnknownOp { path: path.to_owned(), op: *code })?,
                None => {
                    return Err(EvalError::MissingField { path: path.to_owned(), field: "op".to_owned() });
                }
            };
            let mut args = Vec::new();
            for i in 0.. {
                let child = format!("{path}/{i}");
                if state.node(&child).is_none() {
                    break;
                }
                args.push(decode_at(state, &child)?);
            }
            Ok(Node::Call(op, args))
        }
        3 => Ok(Node::Clock),
        other => Err(EvalError::UnknownKind { path: path.to_owned(), kind: other }),
    }
}

fn eval_tree(
    state: &State,
    expr: &Node,
    clock: i64,
    depth: usize,
    wires: &BTreeMap<String, String>,
) -> Result<i64, EvalError> {
    if depth > MAX_DEPTH {
        return Err(EvalError::Cycle { path: None });
    }
    match expr {
        Node::Lit(value) => Ok(*value),
        Node::Clock => Ok(clock),
        Node::Ref { path, field } => resolve_field(state, path, field, depth + 1, wires),
        Node::Call(op, args) => {
            let mut values = Vec::with_capacity(args.len());
            for arg in args {
                values.push(eval_tree(state, arg, clock, depth + 1, wires)?);
            }
            apply_op(*op, &values, None)
        }
    }
}

fn eval_node(
    state: &State,
    path: &str,
    clock: i64,
    depth: usize,
    wires: &BTreeMap<String, String>,
) -> Result<i64, EvalError> {
    if depth > MAX_DEPTH {
        return Err(EvalError::Cycle { path: Some(path.to_owned()) });
    }
    let fields = state
        .node(path)
        .ok_or_else(|| EvalError::MissingNode { path: path.to_owned() })?;
    let kind = match fields.get("kind") {
        Some(kind) => *kind,
        None => return Err(EvalError::MissingKind { path: path.to_owned() }),
    };
    match kind {
        0 => field(fields, path, "value"),
        1 => {
            let (target, target_field) = ref_target(fields, path)?;
            resolve_field(state, &target, &target_field, depth + 1, wires)
        }
        2 => {
            let op = match fields.get("op") {
                Some(code) => Operator::from_code(*code)
                    .ok_or_else(|| EvalError::UnknownOp { path: path.to_owned(), op: *code })?,
                None => {
                    return Err(EvalError::MissingField { path: path.to_owned(), field: "op".to_owned() });
                }
            };
            let mut values = Vec::new();
            for i in 0.. {
                let child = format!("{path}/{i}");
                if state.node(&child).is_none() {
                    break;
                }
                values.push(eval_node(state, &child, clock, depth + 1, wires)?);
            }
            apply_op(op, &values, Some(path))
        }
        3 => Ok(clock),
        other => Err(EvalError::UnknownKind { path: path.to_owned(), kind: other }),
    }
}

/// Resolve one field, following active wires to their `from` side. The wire map is
/// built once per evaluation pass; `depth` bounds chains, so a wire cycle terminates
/// with a named error instead of recursing forever.
fn resolve_field(
    state: &State,
    path: &str,
    field: &str,
    depth: usize,
    wires: &BTreeMap<String, String>,
) -> Result<i64, EvalError> {
    if depth > MAX_DEPTH {
        return Err(EvalError::Cycle { path: Some(format!("{path}.{field}")) });
    }
    let key = format!("{path}.{field}");
    if let Some(from) = wires.get(&key) {
        let (from_path, from_field) = from
            .rsplit_once('.')
            .ok_or_else(|| EvalError::MalformedRef { path: from.to_owned() })?;
        return resolve_field(state, from_path, from_field, depth + 1, wires);
    }
    state
        .field(path, field)
        .ok_or_else(|| EvalError::MissingField { path: path.to_owned(), field: field.to_owned() })
}

/// Active wires only, keyed by their `to` side (`<path>.<field>` -> `<from>`). Malformed
/// wire paths are skipped here and reported when the wire is evaluated directly.
fn wire_map(state: &State) -> BTreeMap<String, String> {
    let mut map = BTreeMap::new();
    for (path, fields) in &state.nodes {
        let Some(body) = path.strip_prefix("wire:") else { continue };
        if fields.get("active") != Some(&1) {
            continue;
        }
        if let Some((from, to)) = body.split_once("->") {
            map.insert(to.to_owned(), from.to_owned());
        }
    }
    map
}

/// `lerp(a, b, t, d) = a + (b - a) * clamp(t, 0, d) / d`, truncating toward zero. The
/// `Lerp` operator calls this with its own arguments.
fn lerp(a: i64, b: i64, t: i64, d: i64, path: Option<&str>) -> Result<i64, EvalError> {
    if d <= 0 {
        return Err(EvalError::DivByZero { path: path.map(str::to_owned) });
    }
    let span = b
        .checked_sub(a)
        .ok_or_else(|| EvalError::Overflow { path: path.map(str::to_owned) })?;
    let step = span
        .checked_mul(t.clamp(0, d))
        .and_then(|s| s.checked_div(d))
        .ok_or_else(|| EvalError::Overflow { path: path.map(str::to_owned) })?;
    a.checked_add(step).ok_or_else(|| EvalError::Overflow { path: path.map(str::to_owned) })
}

/// `FX` is the fixed-point scale of the easing curves: the phase fraction lives
/// on `[0, 4096]` (2^12), so every curve is exact i64 arithmetic, identical on
/// the native and wasm legs, with no float in the document model.
const FX: i64 = 4096;

/// Ease a fixed-point phase through one of the closed-set curves.
/// 0 linear, 1 ease_in (t^2), 2 ease_out (1 - (1-t)^2),
/// 3 ease_in_out (2t^2 under the midpoint, 1 - (2-2t)^2 / 2 above).
fn ease(fx: i64, curve: i64, path: &Option<String>) -> Result<i64, EvalError> {
    let fx2 = |v: i64, divisor: i64| -> Result<i64, EvalError> {
        v.checked_mul(v)
            .and_then(|s| s.checked_div(divisor))
            .ok_or_else(|| EvalError::Overflow { path: path.clone() })
    };
    match curve {
        0 => Ok(fx),
        1 => fx2(fx, FX),
        2 => Ok(FX - fx2(FX - fx, FX)?),
        3 => {
            if fx < FX / 2 {
                fx2(fx, FX / 2)
            } else {
                let u = 2 * FX - 2 * fx;
                Ok(FX - fx2(u, 2 * FX)?)
            }
        }
        _ => Err(EvalError::UnknownCurve {
            path: path.clone().unwrap_or_default(),
            curve,
        }),
    }
}

/// The typed motion re-read: a live `motion:` node evaluated at a clock. The
/// trigger `at` delays the ramp (the value holds at `start` before it), the
/// curve eases the phase, and `at + duration` is the settle point. Pure and
/// deterministic: same state and clock in, same value out, on every leg.
fn motion_value(
    start: i64,
    end: i64,
    at: i64,
    curve: i64,
    duration: i64,
    clock: i64,
    path: Option<&str>,
) -> Result<i64, EvalError> {
    let p = || path.map(str::to_owned);
    if duration <= 0 {
        return Err(EvalError::DivByZero { path: p() });
    }
    let phase = clock
        .checked_sub(at)
        .ok_or_else(|| EvalError::Overflow { path: p() })?
        .clamp(0, duration);
    let fx = phase
        .checked_mul(FX)
        .and_then(|v| v.checked_div(duration))
        .ok_or_else(|| EvalError::Overflow { path: p() })?;
    let eased = ease(fx, curve, &p())?;
    let span = end
        .checked_sub(start)
        .ok_or_else(|| EvalError::Overflow { path: p() })?;
    let step = span
        .checked_mul(eased)
        .and_then(|s| s.checked_div(FX))
        .ok_or_else(|| EvalError::Overflow { path: p() })?;
    start.checked_add(step).ok_or_else(|| EvalError::Overflow { path: p() })
}

fn apply_op(op: Operator, args: &[i64], path: Option<&str>) -> Result<i64, EvalError> {
    let p = || path.map(str::to_owned);
    if args.len() != op.arity() {
        return Err(EvalError::WrongArity {
            path: p(),
            op,
            expected: op.arity(),
            got: args.len(),
        });
    }
    match op {
        Operator::Add => args[0].checked_add(args[1]).ok_or_else(|| EvalError::Overflow { path: p() }),
        Operator::Sub => args[0].checked_sub(args[1]).ok_or_else(|| EvalError::Overflow { path: p() }),
        Operator::Mul => args[0].checked_mul(args[1]).ok_or_else(|| EvalError::Overflow { path: p() }),
        Operator::Div => args[0].checked_div(args[1]).ok_or_else(|| EvalError::DivByZero { path: p() }),
        Operator::Min => Ok(args[0].min(args[1])),
        Operator::Max => Ok(args[0].max(args[1])),
        Operator::Lerp => lerp(args[0], args[1], args[2], args[3], path),
    }
}

/// A required numeric field, named.
fn field(fields: &BTreeMap<String, i64>, path: &str, name: &str) -> Result<i64, EvalError> {
    fields
        .get(name)
        .copied()
        .ok_or_else(|| EvalError::MissingField { path: path.to_owned(), field: name.to_owned() })
}

/// The `target:` field key of a Ref node, split at the last `.` into path and field.
fn ref_target(fields: &BTreeMap<String, i64>, path: &str) -> Result<(String, String), EvalError> {
    let key = fields
        .keys()
        .find_map(|k| k.strip_prefix("target:"))
        .ok_or_else(|| EvalError::MalformedRef { path: path.to_owned() })?;
    let (target, target_field) = key
        .rsplit_once('.')
        .ok_or_else(|| EvalError::MalformedRef { path: path.to_owned() })?;
    Ok((target.to_owned(), target_field.to_owned()))
}
