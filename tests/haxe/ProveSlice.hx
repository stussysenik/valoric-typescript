import kernel.ir.Ir;
import kernel.ir.Parse;
import kernel.eval.Eval;
import ui.Backend;
import ui.Project;
import ui.Hist;

// The face leg of the haxe-unification 1.3 slice: the Haxe surface, compiled
// from the pinned snapshot (read-only), opens the shared document — the App
// bytes the Rust kernel's folded event log projects to — renders the counter,
// accepts one typed edit, and refuses an invalid edit before any version
// appends. The sections before "--- slice edits ---" mirror ui/tests/Golden.hx
// so the pin's golden frame gate applies to our bytes unchanged.
class ProveSlice {
  static final VW = 960;
  static final VH = 600;

  static function say(s: String): Void {
    Sys.print(s + "\n");
  }

  // The shared document arrives as bytes and goes through the kernel's own
  // gate — the face never sees an App that was not parsed.
  public static function doc(): App {
    return switch Parse.parseApp(haxe.Resource.getString("shared")) {
      case PApp(a): a;
      case PRefusal(r): throw 'the shared document refused: ${r.render()}';
    }
  }

  static function cellStr(rt: Rt, id: CellId): String {
    return switch Eval.cellVal(rt, id) {
      case VInt(i): Std.string(i);
      case null: "?";
      default: "?";
    }
  }

  static function main() {
    var rt = Eval.init(doc());
    var m = Project.stub();
    say("--- frame: no selection ---");
    say(Frame.ser(Project.project(rt, null, VW, VH, m).frame));
    say("--- frame: button selected ---");
    say(Frame.ser(Project.project(rt, "inc", VW, VH, m).frame));
    say("--- hits ---");
    for (h in Project.project(rt, null, VW, VH, m).hits)
      say('${(h.id : String)} ${h.x} ${h.y} ${h.w} ${h.h}');

    // the app after three presses: the same document, a different frame
    var run = rt;
    for (i in 0...3) switch Eval.press(run, "inc") {
      case SOk(next): run = next;
      case SRefusal(r): say("refused: " + r.render());
    }
    say("--- frame: after three presses ---");
    say(Frame.ser(Project.project(run, null, VW, VH, m).frame));
    say("--- vocabulary ---");
    for (n in Project.order(run.app)) {
      say(Say.kind(n) + " " + Say.val(run, n));
      for (r in Say.rows(run, n)) say("  " + r.name + " " + r.val);
    }
    say("--- graph: logic ---");
    say(Frame.ser(Project.graph(rt, null, VW, VH, m).frame));

    // --- slice edits: the shared document accepts one typed edit, and
    // refuses an invalid one — both before any version appends. The Hist is
    // started before the press so the step commits exactly one version.
    say("--- slice edits ---");
    var fresh = Eval.init(doc());
    var h = Doc.start(fresh);
    switch Eval.press(fresh, "inc") {
      case SOk(next):
        say("press inc: ok value=" + cellStr(next, "count"));
        fresh = next;
      case SRefusal(r): say("press inc: refused " + r.render());
    }
    h = Doc.step(h, fresh, "incr");
    say("step incr: versions=" + h.versions.length);

    var probe = Eval.init(doc());
    switch Eval.press(probe, "cnt") {
      case SOk(_): say("press cnt: ok");
      case SRefusal(r): say("press cnt: refused " + r.render());
    }
    say("versions after refusal: " + Doc.start(probe).versions.length);
  }
}
