package valoric

import scala.concurrent.ExecutionContext.Implicits.global
import scala.concurrent.Future
import scala.scalajs.js
import scala.scalajs.js.annotation._
import org.scalajs.dom
import valoric.wasm._

// The three-verb surface: Point / Describe / Rewind.
//
// One typed document, projected two ways from one append-only event log:
//   - Describe  sets integer fields at a path        -> a "set:<path>" op
//   - Point     marks a location on the canvas        -> a "gesture:<path>" op
//   - Rewind    walks the undo/redo DAG by moving a cursor over the op list
//
// The kernel folds the applied ops into a document map; the surface reads that
// map back as the data tree. The canvas reads the gesture ops directly. Both are
// projections of the same log — the seam the product is built on.
//
// Model: Scala owns the event log (NDJSON lines) and an op cursor. Every render
// rebuilds a fresh HistoryEngine from coalesce(log).slice(0,cursor) — sound
// because op ids are prefix-stable (verified against the kernel).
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
    log = log :+ ev(clock, "human", "mark_open", p, emptyFields)
    log = log :+ ev(clock + 1, "human", "mark_close", p, emptyFields)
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
    log = log :+ ev(clock, "human", "set", path, fields)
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
      Rewind(cursor, ops.length) +
      History(branch, cursor) +
      Footer(log.length)
  }

  // --- JSON helpers ----------------------------------------------------------
  private val emptyFields: js.Dynamic = js.Dynamic.literal()

  private def ev(t: Long, w: String, kind: String, path: String, fields: js.Dynamic): String =
    js.JSON.stringify(js.Dynamic.literal(
      seq = log.length.asInstanceOf[js.Any],
      t = t.asInstanceOf[js.Any],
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

  private def Footer(events: Int): String =
    s"""<footer class='foot'><span>$events events in log</span></footer>"""

  // --- delegated controller --------------------------------------------------
  private object Controller {
    private def act(target: dom.Element): Option[(() => Unit)] =
      Option(target.getAttribute("data-action")).map {
        case "point"   => () => point(target.getAttribute("data-c").toInt, target.getAttribute("data-r").toInt)
        case "describe" => () => describe()
        case "undo"    => () => undo()
        case "redo"    => () => redo()
        case "jump"    => () => jump(target.getAttribute("data-idx").toInt)
        case _         => () => ()
      }

    def onClick(target: dom.Element): Unit =
      act(target).foreach(_())
  }
}
