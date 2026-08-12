import org.scalajs.linker.interface.ModuleKind

val scala3Ver = "3.3.4"

lazy val root = project
  .in(file("."))
  .enablePlugins(ScalaJSPlugin)
  .settings(
    name := "valoric-web",
    version := "0.1.0",
    scalaVersion := scala3Ver,
    Compile / mainClass := Some("valoric.App"),
    scalaJSLinkerConfig ~= {
      _.withModuleKind(ModuleKind.ESModule)
        .withSourceMap(true)
    },
    libraryDependencies ++= Seq(
      "org.scala-js" %%% "scalajs-dom" % "2.8.0",
    ),
  )
