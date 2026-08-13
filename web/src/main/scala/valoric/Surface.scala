package valoric

import scala.concurrent.ExecutionContext.Implicits.global
import scala.concurrent.Future
import scala.scalajs.js
import scala.scalajs.js.annotation._
import org.scalajs.dom
import valoric.wasm._

// The verb surface: Point / Describe / Rewind / Propose.
//
// One typed document, projected two ways from one append-only event log:
//   - Describe  sets integer fields at a path        -> a "set:<path>" op
//   - Point     marks a location on the canvas        -> a "gesture:<path>" op
//   - Rewind    walks the undo/redo DAG by moving a cursor over the op list
//   - Propose   the AI (writer "golem") drafts edits that land only on approval
//
// The kernel folds the applied ops into a document map; the surface reads that
// map back as the data tree. The canvas reads the gesture ops directly. Both are
// projections of the same log — the seam the product is built on.
//
// Model: Scala owns the event log (NDJSON lines) and an op cursor. Every render
// rebuilds a fresh HistoryEngine from coalesce(log).slice(0,cursor) — sound
// because op ids are prefix-stable (verified against the kernel).
//
// Proposals: the golem writer's edits never touch the log unilaterally. They enter
// a pending queue; each shows its marginal document diff (fold with/without it);
// approve appends its events, reject drops it. The grammar still refuses any event
// that violates the kernel's wire rules — approval is a policy gate, not a bypass.
object Surface {
  private val CELL = 32
  private val COLS = 15
  private val ROWS = 10

  private var log: Vector[String] = Vector.empty
  private var cursor: Int = 0
  private var clock: Long = 1000L
  private var path: String = "/root"
  private var field: String = "x"
  private var value: String = "1"

  // --- golem (AI) proposal queue --------------------------------------------
  // The AI proposes edits as golem-writer events; nothing lands in the log until
  // a human approves it. Each proposal carries its source text (what was asked)
  // and the NDJSON events it would append. The diff the user approves is the
  // marginal document change of that proposal against the committed state.
  private case class Proposal(src: String, events: Vector[String])
  private var pending: Vector[Proposal] = Vector.empty
  private var chatInput: String = ""
  private var chatError: String = ""
  private var focusedPath: String = "/root"

  // --- permissions matrix -----------------------------------------------------
  // The explicit trust model the product is built on. Every edit has a writer
  // (the kernel knows {human, golem, import}); each writer's edits either apply
  // to the log directly (Auto) or enter the approval queue (Gate). human/import
  // default to Auto (the user's own edits, trusted imports); golem defaults to
  // Gate (AI proposals wait for a human). The user can toggle any row at runtime.
  // An unknown writer defaults to Gate — the safe end of the spectrum.
  private sealed trait Policy
  private case object Auto extends Policy
  private case object Gate extends Policy
  private val writers: Seq[String] = Seq("human", "golem", "import")
  private var policies: Map[String, Policy] =
    Map("human" -> Auto, "golem" -> Gate, "import" -> Auto)

  private def policyFor(w: String): Policy = policies.getOrElse(w, Gate)

  // One-shot: await wasm, mount the surface, attach the delegated controller.
  def mount(app: dom.Element): Unit = {
    app.innerHTML = "<div class='loading'>booting kernel…</div>"
    initWasm().toFuture.flatMap { _ =>
      render()
      Future.unit
    }.failed.foreach { ex =>
      app.innerHTML = s"<div class='err'>BOOT FAIL: ${esc(ex.getMessage)}</div>"
      ex.printStackTrace()
    }
    app.addEventListener("click", (e: dom.MouseEvent) =>
      Controller.onClick(e.target.asInstanceOf[dom.Element])
    )
  }

  // --- actions (called by the controller) ------------------------------------
  private def point(c: Int, r: Int): Unit = {
    forkIfBehind()
    val p = s"/p/$c/$r"
    focusedPath = p
    log = log :+ ev(log.length, clock, "human", "mark_open", p, emptyFields)
    log = log :+ ev(log.length, clock + 1, "human", "mark_close", p, emptyFields)
    clock += 1000
    cursor = ops.length
    render()
  }

  private def describe(): Unit = {
    forkIfBehind()
    path = readInput("f-path", path)
    field = readInput("f-field", field)
    value = readInput("f-value", value)
    val v = value.toIntOption.getOrElse(1)
    val fields = js.Dynamic.literal()
    fields.updateDynamic(field)(v.asInstanceOf[js.Any])
    log = log :+ ev(log.length, clock, "human", "set", path, fields)
    clock += 1000
    cursor = ops.length
    render()
  }

  private def undo(): Unit = if (cursor > 0) { cursor -= 1; render() }
  private def redo(): Unit = if (cursor < ops.length) { cursor += 1; render() }
  private def jump(idx: Int): Unit = {
    cursor = Math.max(0, Math.min(ops.length, idx + 1)); render()
  }

  // A new action while the cursor is behind (after undo) forks: discard the
  // redoable future by truncating the log to the events the applied ops used.
  private def forkIfBehind(): Unit = {
    if (cursor < ops.length) {
      log =
        if (cursor == 0) Vector.empty
        else log.slice(0, ops(cursor - 1).to.asInstanceOf[Int] + 1)
    }
  }

  // --- golem proposals: draft, diff, approve, reject -------------------------
  // The "AI" here is an honest stub: it parses a tiny command grammar into a
  // golem-writer event. It is NOT a black-box that guesses. The real LLM plugs in
  // at this same seam later; the policy gate (approve/reject) stays regardless of
  // how the proposal was generated.
  private def propose(): Unit = {
    val input = readInput("f-chat", "").trim
    if (input.isEmpty) return
    chatError = ""
    parseGolem(input) match {
      case Left(err) =>
        chatError = err; render()
      case Right(events) =>
        policyFor("golem") match {
          case Auto =>
            // Auto-apply writer: append directly, exactly as an approved proposal
            // would, but without queuing. The diff preview is skipped because the
            // change is already in the log.
            forkIfBehind(); log = log ++ events; clock += 1000
            cursor = ops.length; render()
          case Gate =>
            pending = pending :+ Proposal(input, events); render()
        }
    }
  }

  private def approve(i: Int): Unit = {
    if (i >= 0 && i < pending.length) {
      forkIfBehind()
      log = log ++ pending(i).events
      clock += 1000
      pending = pending.patch(i, Nil, 1)
      cursor = ops.length
      render()
    }
  }

  private def reject(i: Int): Unit = {
    if (i >= 0 && i < pending.length) {
      pending = pending.patch(i, Nil, 1)
      render()
    }
  }

  // Flip a writer between Auto and Gate. data-action='perm' data-w='<writer>'.
  private def togglePolicy(w: String): Unit = {
    if (writers.contains(w)) {
      policies = policies.updated(w, policyFor(w) match {
        case Auto => Gate
        case Gate => Auto
      })
      render()
    }
  }

  // Marginal document diff of applying `events` after the committed log.
  // Returns (before, after) parsed document maps. Empty log folds to {}.
  private def diff(events: Vector[String]): (String, String) = {
    val before = foldEvents(log.mkString("\n"))
    val after = foldEvents((log ++ events).mkString("\n"))
    (before, after)
  }

  // --- derived state ---------------------------------------------------------
  private def ops: Seq[js.Dynamic] =
    if (log.isEmpty) Seq.empty
    else js.JSON.parse(coalesceEvents(log.mkString("\n")))
      .asInstanceOf[js.Array[js.Dynamic]].toSeq

  private def appliedOps: Seq[js.Dynamic] = ops.slice(0, cursor)

  private def rebuild(): HistoryEngine = {
    val he = new HistoryEngine
    appliedOps.foreach { o =>
      he.commit(o.name.asInstanceOf[String], js.JSON.stringify(o.asInstanceOf[js.Any]))
    }
    he
  }

  // Stub "AI": a deterministic parser, not a guesser. Grammar (whitespace-flexible):
  //   set <path> <field> <int>   -> one set event at path
  //   set <field> <int>          -> one set event at the focused path
  //   point <c> <r>              -> a gesture (mark_open + mark_close)
  // Returns the NDJSON event lines, or a human-readable error. seq is assigned from
  // log.length + pending so ordering stays monotonic as proposals stack up.
  private def parseGolem(input: String): Either[String, Vector[String]] = {
    val tok = input.trim.split("\\s+").filter(_.nonEmpty).toVector
    val seq0 = log.length + pending.length
    tok.toList match {
      case "set" :: p :: f :: v :: Nil =>
        forE(v).map { vi =>
          val fields = js.Dynamic.literal()
          fields.updateDynamic(f)(vi.asInstanceOf[js.Any])
          Vector(ev(seq0, clock, "golem", "set", p, fields))
        }
      case "set" :: f :: v :: Nil =>
        focusedPath match {
          case "" => Left("no focused path — tap a cell or use 'set <path> <field> <int>'")
          case fp =>
            forE(v).map { vi =>
              val fields = js.Dynamic.literal()
              fields.updateDynamic(f)(vi.asInstanceOf[js.Any])
              Vector(ev(seq0, clock, "golem", "set", fp, fields))
            }
        }
      case "point" :: c :: r :: Nil =>
        val p = s"/p/$c/$r"
        Right(Vector(
          ev(seq0, clock, "golem", "mark_open", p, emptyFields),
          ev(seq0 + 1, clock + 1, "golem", "mark_close", p, emptyFields)
        ))
      case _ => Left("try: set <path> <field> <int>  ·  point <c> <r>")
    }
  }

  private def forE(s: String): Either[String, Int] =
    s.toIntOption.toRight(s"'$s' is not an integer — the kernel only holds integers")

  // --- render ----------------------------------------------------------------
  private def render(): Unit = {
    val app = dom.document.getElementById("app")
    val all = ops
    val he = rebuild()
    val stateJson = he.state()
    val branchJson = he.branch()
    val dataTree = parseState(stateJson)
    val branch = parseBranch(branchJson)
    val gestures = gestureCells(all.slice(0, cursor))

    app.innerHTML = Header(cursor, all.length) +
      Canvas(gestures) +
      DescribeForm(path, field, value) +
      DataTree(dataTree) +
      ChatPanel +
      Pending +
      Permissions +
      Rewind(cursor, ops.length) +
      History(branch, cursor) +
      Footer(log.length, pending.length)
  }

  // --- JSON helpers ----------------------------------------------------------
  private val emptyFields: js.Dynamic = js.Dynamic.literal()

  private def ev(seq: Int, t: Long, w: String, kind: String, path: String, fields: js.Dynamic): String =
    js.JSON.stringify(js.Dynamic.literal(
      seq = seq.asInstanceOf[js.Any],
      // Scala Long is a hi/lo object in JS, NOT a number — JSON.stringify would
      // emit "{}" and the Rust parser would reject "t". Timestamps are small, so
      // toDouble is exact; cast the Long to a JS number at the boundary.
      t = t.toDouble.asInstanceOf[js.Any],
      w = w, kind = kind,
      payload = js.Dynamic.literal(path = path, fields = fields)
    ))

  private def parseState(s: String): Seq[(String, Seq[(String, Int)])] = {
    val obj = js.JSON.parse(s).asInstanceOf[js.Dynamic]
    js.Object.keys(obj.asInstanceOf[js.Object]).toArray.map { p =>
      val node = obj.selectDynamic(p).asInstanceOf[js.Dynamic]
      p -> js.Object.keys(node.asInstanceOf[js.Object]).toArray.map(f =>
        f -> node.selectDynamic(f).asInstanceOf[Int]
      ).toSeq
    }.toSeq
  }

  private def parseBranch(s: String): Seq[(String, String)] =
    js.JSON.parse(s).asInstanceOf[js.Array[js.Array[String]]].toSeq.map(a =>
      (a(0), a(2)) // (version_id, op_name)
    )

  private def gestureCells(applied: Seq[js.Dynamic]): Set[(Int, Int)] =
    applied.filter(_.name.asInstanceOf[String].startsWith("gesture:")).flatMap { o =>
      val parts = o.name.asInstanceOf[String].stripPrefix("gesture:").split("/").filter(_.nonEmpty)
      if (parts.length == 3) Some((parts(1).toInt, parts(2).toInt)) else None
    }.toSet

  private def readInput(id: String, default: String): String =
    Option(dom.document.getElementById(id)).map(_.asInstanceOf[dom.HTMLInputElement].value).filter(_.nonEmpty).getOrElse(default)

  private def esc(s: String): String =
    Option(s).getOrElse("").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

  // --- HTML fragments --------------------------------------------------------
  private def dot(c: Int, r: Int): String =
    s"""<div class='dot' style='left:${c * CELL}px;top:${r * CELL}px'></div>"""

  private def Canvas(gestures: Set[(Int, Int)]): String =
    s"""<section class='panel canvas-panel'>
       |  <h2>Point</h2>
       |  <p class='hint'>click a cell to mark it</p>
       |  <div class='canvas' style='width:${COLS * CELL}px;height:${ROWS * CELL}px'>
       |    <div class='grid'>${(for (r <- 0 until ROWS; c <- 0 until COLS) yield
         s"""<div class='cell' data-action='point' data-c='$c' data-r='$r'></div>""").mkString}</div>
       |    <div class='dots'>${gestures.toSeq.map { case (c, r) => dot(c, r) }.mkString}</div>
       |  </div>
       |</section>""".stripMargin

  private def DescribeForm(p: String, f: String, v: String): String =
    s"""<section class='panel'>
       |  <h2>Describe</h2>
       |  <form class='describe' onsubmit='event.preventDefault()'>
       |    <label>path<input id='f-path' value='$p' /></label>
       |    <label>field<input id='f-field' value='$f' /></label>
       |    <label>value<input id='f-value' value='$v' /></label>
       |    <button data-action='describe' type='submit'>set</button>
       |  </form>
       |</section>""".stripMargin

  private def DataTree(tree: Seq[(String, Seq[(String, Int)])]): String = {
    val rows =
      if (tree.isEmpty) """<div class='muted'>∅ empty document</div>"""
      else tree.map { case (p, fields) =>
        val fs = fields.map { case (k, v) => s"<div class='field'><span class='k'>$k</span><span class='v'>$v</span></div>" }.mkString
        s"<div class='node'><div class='path'>$p</div>$fs</div>"
      }.mkString
    s"""<section class='panel'><h2>Document</h2><div class='tree'>$rows</div></section>"""
  }

  private def Rewind(cur: Int, total: Int): String =
    s"""<section class='panel rewind'>
       |  <h2>Rewind</h2>
       |  <div class='rewind-bar'>
       |    <button data-action='undo' ${if (cur == 0) "disabled" else ""}>⟲ undo</button>
       |    <button data-action='redo' ${if (cur == total) "disabled" else ""}>redo ⟳</button>
       |    <span class='pos'>$cur / $total ops</span>
       |  </div>
       |</section>""".stripMargin

  private def History(branch: Seq[(String, String)], cursor: Int): String = {
    val items = branch.zipWithIndex.map { case ((vid, name), i) =>
      val cls = if (i == cursor - 1) "head" else "past"
      val mark = if (i == cursor - 1) "◉" else "○"
      s"""<li class='$cls' data-action='jump' data-idx='$i'>
         |<span class='mark'>$mark</span><span class='op'>$name</span><span class='vid'>${vid.take(6)}</span></li>""".stripMargin
    }.mkString
    s"""<section class='panel'><h2>History</h2><ol class='branch'>$items</ol></section>"""
  }

  private def Header(cur: Int, total: Int): String =
    s"""<header class='bar'><div class='brand'>VALORIC</div>
       |<div class='status'><span class='badge'>scala·rust</span><span>$total ops</span></div></header>""".stripMargin

  private def Footer(events: Int, pending: Int): String =
    s"""<footer class='foot'><span>$events events in log</span>${if (pending > 0) s"<span class='pend'>$pending pending</span>" else ""}</footer>"""

  // The chat input. The focused path is the context the golem edits — tap a cell to
  // point it, then "set field int" targets it. A stub parses the command; the real
  // LLM replaces only parseGolem, not this panel or the gate.
  private def ChatPanel: String =
    s"""<section class='panel chat'>
       |  <h2>Propose <span class='hint'>golem writer — edits wait for approval</span></h2>
       |  <form class='describe' onsubmit='event.preventDefault()'>
       |    <label class='grow'>command<input id='f-chat' value='$chatInput' placeholder='set /root x 5   ·   point 2 3' /></label>
       |    <button data-action='propose' type='submit'>propose</button>
       |  </form>
       |  <p class='hint'>editing: <code>$focusedPath</code></p>
       |  ${if (chatError.nonEmpty) s"<p class='err'>${esc(chatError)}</p>" else ""}
       |</section>""".stripMargin

  // The pending queue: each proposal shows its marginal diff and an approve/reject
  // gate. Empty queue renders nothing.
  private def Pending: String = {
    if (pending.isEmpty) ""
    else {
      val items = pending.zipWithIndex.map { case (prop, i) =>
        val (before, after) = diff(prop.events)
        val d = renderDiff(before, after)
        s"""<li class='proposal'>
           |  <div class='prop-head'><span class='src'>${esc(prop.src)}</span>
           |    <span class='gates'><button data-action='approve' data-idx='$i'>✓ approve</button>
           |    <button data-action='reject' data-idx='$i'>✕ reject</button></span></div>
           |  <div class='diff'>$d</div></li>""".stripMargin
      }.mkString
      s"""<section class='panel pending'><h2>Proposals</h2><ol class='proposals'>$items</ol></section>"""
    }
  }

  // The permissions matrix: one row per writer, showing its policy and a toggle.
  private def Permissions: String = {
    val rows = writers.map { w =>
      val p = policyFor(w)
      val label = p match { case Auto => "auto-apply"; case Gate => "approval required" }
      val next = p match { case Auto => "require approval"; case Gate => "auto-apply" }
      s"""<li class='perm-row'>
         |  <span class='perm-w'>$w</span>
         |  <span class='perm-p ${p match { case Auto => "auto"; case Gate => "gate" }}'>$label</span>
         |  <button data-action='perm' data-w='$w'>$next</button></li>""".stripMargin
    }.mkString
    s"""<section class='panel permissions'>
       |  <h2>Permissions</h2>
       |  <p class='hint'>per-writer trust — auto-apply writes the log directly; approval required queues for review</p>
       |  <ul class='perm-list'>$rows</ul>
       |</section>""".stripMargin
  }

  // Render the before/after document diff as inline +/− lines. parseState folds a
  // document map to (path,(field,value)); we compare field-by-field.
  private def renderDiff(before: String, after: String): String = {
    val b = parseState(before).toMap.view.mapValues(_.toMap).toMap
    val a = parseState(after).toMap.view.mapValues(_.toMap).toMap
    val paths = (b.keySet ++ a.keySet).toSeq.sorted
    val lines = paths.flatMap { p =>
      val bf = b.getOrElse(p, Map.empty)
      val af = a.getOrElse(p, Map.empty)
      val fields = (bf.keySet ++ af.keySet).toSeq.sorted
      fields.flatMap { f =>
        val ov = bf.get(f)
        val nv = af.get(f)
        if (ov != nv) Some((p, f, ov, nv)) else None
      }
    }
    if (lines.isEmpty) "<div class='muted'>no change</div>"
    else lines.map { case (p, f, ov, nv) =>
      val desc = (ov, nv) match {
        case (None, Some(v)) => s"+ $p.$f = $v"
        case (Some(v), None) => s"− $p.$f (was $v)"
        case (Some(o), Some(n)) => s"~ $p.$f: $o → $n"
        case _ => ""
      }
      val cls = if (ov.isEmpty) "add" else if (nv.isEmpty) "del" else "chg"
      s"<div class='diff-line $cls'>$desc</div>"
    }.mkString
  }

  // --- delegated controller --------------------------------------------------
  private object Controller {
    private def act(target: dom.Element): Option[(() => Unit)] =
      Option(target.getAttribute("data-action")).map {
        case "point"    => () => point(target.getAttribute("data-c").toInt, target.getAttribute("data-r").toInt)
        case "describe"  => () => describe()
        case "propose"   => () => propose()
        case "approve"   => () => approve(target.getAttribute("data-idx").toInt)
        case "reject"    => () => reject(target.getAttribute("data-idx").toInt)
        case "perm"      => () => togglePolicy(target.getAttribute("data-w"))
        case "undo"     => () => undo()
        case "redo"     => () => redo()
        case "jump"     => () => jump(target.getAttribute("data-idx").toInt)
        case _          => () => ()
      }

    def onClick(target: dom.Element): Unit =
      act(target).foreach(_())
  }
}
