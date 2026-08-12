#!/usr/bin/env bash
# start.sh — Linux/macOS terminal launcher. Serves the stick on :4173 and
# opens the browser. Offline.
cd "$(dirname "$0")"
PORT=4173
if command -v python3 >/dev/null 2>&1; then
  (python3 -m http.server "$PORT" >/dev/null 2>&1 &)
elif command -v node >/dev/null 2>&1; then
  node -e '
    const http = require("http"), fs = require("fs"), path = require("path");
    const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
    http.createServer((req, res) => {
      let p = decodeURIComponent((req.url || "/").split("?")[0]);
      if (p === "/") p = "/index.html";
      const file = path.join(process.cwd(), p);
      fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404); res.end("not found"); return; }
        res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
        res.end(data);
      });
    }).listen(process.env.PORT || 4173);
  '
else
  echo "need python3 or node to serve the stick"; exit 1
fi
sleep 1
xdg-open "http://localhost:$PORT/" 2>/dev/null || open "http://localhost:$PORT/" 2>/dev/null || true
