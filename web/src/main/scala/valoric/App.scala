package valoric

import scala.concurrent.ExecutionContext.Implicits.global
import scala.concurrent.Future
import scala.scalajs.js
import scala.scalajs.js.annotation._
import org.scalajs.dom
import valoric.wasm._

// The boot surface. The first vertical slice proves the Scala.js <-> WASM
// seam: await the wasm init, fold an empty log through the Rust kernel, render
// the folded state into the page. When this reads back a real folded state the
// seam is de-risked and the three-verb surface (point / describe / rewind)
// can be layered on top of the same binding.

object App {
  // @JSExportTopLevel is the emit root Scala.js actually wires up under
  // ESModule — a bare `def main` declared only through `mainClass` is not
  // treated as reachable, so the emitter writes nothing. Keep mainClass as a
  // fallback for non-ESM runners; the annotation is what makes main land.
  @JSExportTopLevel("main")
  def main(args: Array[String]): Unit = {
    val app = dom.document.getElementById("app")

    // initWasm() is a js.Promise; lift it to a scala Future once, then chain
    // the synchronous kernel calls over Future so the for-comprehension holds.
    val done = initWasm().toFuture.flatMap { _ =>
      Future {
        render(app, "init ok — folding log…")
        val folded = foldEvents("[]")
        render(app, s"folded empty log → $folded")
        val log = new LogEngine
        // `t` is bigint (u64 on the wire); `w` and `kind` must be the kernel's
        // wire spellings or the glue throws "Unknown writer/kind".
        log.append(js.BigInt(1), "human", "set", "/root", "{\"x\":1}")
        render(app, s"log.len = ${log.len()} · events = ${log.events()}")
        val state = foldEvents(log.events())
        render(app, s"folded → $state")
      }
    }
    done.onComplete { t =>
      t.failed.foreach { ex =>
        render(app, s"BOOT FAIL: ${ex.getMessage}")
        ex.printStackTrace()
      }
    }
  }

  private def render(host: dom.Element, body: String): Unit = {
    host.textContent = body
  }
}
