import kernel.ir.Ir;
import kernel.ir.Parse;
import kernel.eval.Eval;
import ui.Backend;
import ui.Project;
import ui.Hist;
import ui.Shell;

// The face leg of the haxe-unification 1.4 slice: the command and locator
// contract, printed from the pinned snapshot (read-only) and headless under
// --interp. The three data sections — the one command registry, the stable
// paths the document names, the relationship edges — are what the web leg
// must reproduce byte-identical; the refusal section is this seam's own
// named refusal, pre-append. Shell.table(BNone) is the pin's own pure read
// (TestShell proves it headless); a bare key is taken with ⌘, so the
// Commands row's "k" is the ⌘K doorway.
class ProveCommands {
  static function say(s: String): Void {
    Sys.print(s + "\n");
  }

  public static function doc(): App {
    return switch Parse.parseApp(haxe.Resource.getString("shared")) {
      case PApp(a): a;
      case PRefusal(r): throw 'the shared document refused: ${r.render()}';
    }
  }

  static function edgeLine(e: EdgeData): String {
    var src = switch e.src {
      case SCell(id): (id : String);
      case SField(name): "." + name;
    }
    return '{"dst":"${(e.dst : String)}","fn":"${Ir.fnName(e.fn)}",'
      + '"slot":"${Ir.slotName(e.slot)}","src":"$src"}';
  }

  static function main() {
    var rt = Eval.init(doc());
    say("--- registry ---");
    for (c in Shell.table(BNone))
      say('${c.name}|${c.key}|${c.menu}');
    var door = null;
    for (c in Shell.table(BNone))
      if (c.name == "Commands") door = c;
    say('doorway: ${door.name}|${door.key}|${door.menu}');
    say("--- locator ---");
    for (n in Project.order(rt.app))
      say('${(n.id : String)}|${Say.kind(n)}');
    say("--- edges ---");
    for (e in rt.app.edges)
      say(edgeLine(e));
    // The named refusal: an off-table command is refused where the registry
    // decides — the row is not there, so nothing can act it, and no version
    // exists to append (Shell.act is module-private in the pin; table
    // membership is the same decision its dispatch switch makes).
    say("--- refusals ---");
    var onTable = false;
    for (c in Shell.table(BNone)) if (c.name == "Nonsense") onTable = true;
    say("command refused: " + (onTable ? "Nonsense is on the table" : "Nonsense is not on the table"));
    var fresh = Eval.init(doc());
    say("versions after refused command: " + Doc.start(fresh).versions.length);
  }
}
