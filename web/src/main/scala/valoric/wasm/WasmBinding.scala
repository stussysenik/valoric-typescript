package valoric.wasm

import scala.scalajs.js
import scala.scalajs.js.annotation._

// ---------------------------------------------------------------------------
// Rust/WASM kernel boundary.
//
// The kernel is the wasm-pack *web* build in core/pkg-web, copied to public/wasm
// (see scripts/copy-wasm.mjs). It default-exports an async `init()` that fetches
// the .wasm, and named-exports the 12 free functions + the HistoryEngine /
// LogEngine classes. Every value crosses the boundary as a JSON string — the
// seam the product is built on. `init()` MUST be awaited once before any call
// below; App.scala owns that sequencing.
// ---------------------------------------------------------------------------

@js.native
@JSImport("/wasm/valoric_core.js", JSImport.Default)
def initWasm(): js.Promise[js.Any] = js.native

// --- free functions -------------------------------------------------------

@js.native
@JSImport("/wasm/valoric_core.js", "fold_events")
def foldEvents(logStr: String): String = js.native

@js.native
@JSImport("/wasm/valoric_core.js", "coalesce_events")
def coalesceEvents(logStr: String): String = js.native

@js.native
@JSImport("/wasm/valoric_core.js", "canonicalize_log")
def canonicalizeLog(logStr: String): String = js.native

@js.native
@JSImport("/wasm/valoric_core.js", "validate_state")
def validateState(stateJson: String): Unit = js.native

@js.native
@JSImport("/wasm/valoric_core.js", "validate_op_against_state")
def validateOpAgainstState(stateJson: String, opJson: String): Unit = js.native

@js.native
@JSImport("/wasm/valoric_core.js", "apply_op_to_state")
def applyOpToState(stateJson: String, opJson: String): String = js.native

@js.native
@JSImport("/wasm/valoric_core.js", "hash_op")
def hashOp(opJson: String): String = js.native

@js.native
@JSImport("/wasm/valoric_core.js", "invert_op")
def invertOp(opJson: String): String = js.native

@js.native
@JSImport("/wasm/valoric_core.js", "analyze_events")
def analyzeEvents(logStr: String): String = js.native

// --- HistoryEngine (undo/redo DAG) ----------------------------------------

@js.native
@JSImport("/wasm/valoric_core.js", "HistoryEngine")
class HistoryEngine extends js.Object {
  def commit(name: String, opJson: String): Unit = js.native
  def undo(): String = js.native
  def redo(): String = js.native
  def state(): String = js.native
  def stateAt(head: String): String = js.native
  def can_undo(): Boolean = js.native
  def can_redo(): Boolean = js.native
  def branch(): String = js.native
}

// --- LogEngine (append-only event log) ------------------------------------

@js.native
@JSImport("/wasm/valoric_core.js", "LogEngine")
class LogEngine extends js.Object {
  // `t` is u64 in the Rust kernel -> bigint on the wire. The glue throws on an
  // unknown `w` (writer: human/golem/import) or `kind` (set/mark_open/mark_close
  // /remove), so callers must pass the kernel's wire spellings exactly.
  def append(t: js.BigInt, w: String, kind: String, path: String, fields: String): Double = js.native
  def events(): String = js.native
  def len(): Double = js.native
  def isEmpty(): Boolean = js.native
}
