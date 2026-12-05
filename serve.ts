// MASHUP! — tiny static server for the game/ directory.
// Node standard library only (node:http, node:fs, node:path).
// Usage: node serve.ts [--port 8080]
// Serves game/index.html at / and refuses any path that escapes game/.
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { join, normalize, extname } from "node:path";

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

function pickPort(): number {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--port" && i + 1 < args.length) {
      const n = Number(args[i + 1]);
      if (Number.isInteger(n) && n > 0 && n < 65536) return n;
    }
  }
  return 8080;
}

const root = join(process.cwd(), "game");

const server = createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { "content-type": "text/plain" });
    res.end("method not allowed\n");
    return;
  }
  const raw = decodeURIComponent((req.url || "/").split("?")[0]);
  const rel = normalize(raw === "/" ? "/index.html" : raw).replace(/^[/\\]+/, "");
  const file = join(root, rel);

  // Refuse anything that climbs out of game/.
  if (!file.startsWith(root + "/") && file !== root) {
    res.writeHead(403, { "content-type": "text/plain" });
    res.end("forbidden\n");
    return;
  }
  if (!existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("not found\n");
    return;
  }

  res.writeHead(200, { "content-type": MIME[extname(file).toLowerCase()] ?? "application/octet-stream" });
  res.end(readFileSync(file));
});

const port = pickPort();
server.listen(port, () => {
  console.log(`MASHUP! serving game/ at http://localhost:${port}/`);
});
