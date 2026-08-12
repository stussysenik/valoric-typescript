package valoric

import scala.scalajs.js
import scala.scalajs.js.annotation._
import org.scalajs.dom

// Entry point. @JSExportTopLevel is the emit root Scala.js actually wires up
// under ESModule — a bare `def main` declared only through `mainClass` is not
// treated as reachable, so the emitter writes nothing. Keep mainClass as a
// fallback for non-ESM runners; the annotation is what makes main land.
//
// The boot surface (fold an empty log, prove the seam) lived here while the
// Scala.js↔WASM boundary was being de-risked. The seam is verified; Surface now
// owns the page. main just hands the #app element over and lets Surface await
// wasm and render.
object App {
  @JSExportTopLevel("main")
  def main(args: Array[String]): Unit = {
    val app = dom.document.getElementById("app")
    Surface.mount(app)
  }
}
