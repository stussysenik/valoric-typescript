// IR-5 headless runner. Reads the serialized App the TS seam wrote to the
// `@shared` resource, runs the canonical `Emit.project` (frame Html, skin
// Inline, ship Static) without a browser/canvas, and prints the resulting
// `Array<Unit>` as JSON on stdout. A refusal from Parse lands on stderr with
// exit 1, so the gate script can tell "the face refused this App" from "the
// face projected it" by the exit code alone.
import kernel.ir.Parse;
import kernel.emit.Emit;
import kernel.emit.targets.Html;
import kernel.emit.skins.Inline;
import kernel.emit.ships.Static;

class ProjectApp {
  static function main() {
    var bytes = haxe.Resource.getString("shared");
    if (bytes == null) {
      Sys.stderr().writeString("refusal: no @shared resource present\n");
      Sys.exit(1);
    }
    switch (Parse.parseApp(bytes)) {
      case PApp(app):
        var t = new Html();
        var k = new Inline();
        var s = new Static();
        var units = Emit.project(app, t, k, s);
        Sys.println(haxe.Json.stringify(units));
      case PRefusal(r):
        Sys.stderr().writeString("refusal: " + r.render() + "\n");
        Sys.exit(1);
    }
  }
}
