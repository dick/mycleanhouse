// MyCleanHouse.org — Node.js server with SQLite storage
// Local:   npm start  →  http://localhost:3000
// Railway: deployed automatically via npm start

const http = require("http");
const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");

const PORT = process.env.PORT || 3000;

// On Railway, store the DB in the mounted volume; otherwise next to server.js
const DB_DIR = process.env.RAILWAY_VOLUME_MOUNT_PATH || __dirname;
const DB_FILE = path.join(DB_DIR, "data.db");

// ── Database setup ──────────────────────────────────────────────────────────

const db = new DatabaseSync(DB_FILE);

db.exec(`
  CREATE TABLE IF NOT EXISTS store (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )
`);

// Seed empty structure on first run
db.prepare("INSERT OR IGNORE INTO store (key, value) VALUES (?, ?)").run("families", "{}");
db.prepare("INSERT OR IGNORE INTO store (key, value) VALUES (?, ?)").run("passwords", "{}");

// ── Read / write helpers ────────────────────────────────────────────────────

function readData() {
  const rows = db.prepare("SELECT key, value FROM store").all();
  const result = {};
  for (const row of rows) {
    try { result[row.key] = JSON.parse(row.value); }
    catch (e) { result[row.key] = row.value; }
  }
  return result;
}

const upsert = db.prepare("INSERT OR REPLACE INTO store (key, value) VALUES (?, ?)");

function writeData(data) {
  for (const [key, value] of Object.entries(data)) {
    upsert.run(key, JSON.stringify(value));
  }
}

// ── HTTP server ─────────────────────────────────────────────────────────────

const server = http.createServer(function (req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(200);
    res.end();
    return;
  }

  // GET /api/data — return all data as JSON
  if (req.method === "GET" && req.url === "/api/data") {
    const data = readData();
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
    return;
  }

  // POST /api/data — save all data
  if (req.method === "POST" && req.url === "/api/data") {
    let body = "";
    req.on("data", function (chunk) { body += chunk; });
    req.on("end", function () {
      try {
        const data = JSON.parse(body);
        writeData(data);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true }));
      } catch (e) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Invalid JSON" }));
      }
    });
    return;
  }

  // Serve static files
  let filePath = req.url === "/" ? "/index.html" : req.url.split("?")[0];
  filePath = path.join(__dirname, filePath);

  const ext = path.extname(filePath);
  const contentTypes = {
    ".html": "text/html",
    ".css": "text/css",
    ".js": "application/javascript",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".ico": "image/x-icon",
    ".svg": "image/svg+xml"
  };

  fs.readFile(filePath, function (err, content) {
    if (err) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    res.writeHead(200, { "Content-Type": contentTypes[ext] || "text/plain" });
    res.end(content);
  });
});

server.listen(PORT, "0.0.0.0", function () {
  console.log("");
  console.log("  MyCleanHouse.org is running!");
  console.log("  Database: " + DB_FILE);
  console.log("");
  console.log("  http://localhost:" + PORT);

  const os = require("os");
  const nets = os.networkInterfaces();
  for (const name in nets) {
    for (const iface of nets[name]) {
      if (iface.family === "IPv4" && !iface.internal) {
        console.log("  http://" + iface.address + ":" + PORT);
      }
    }
  }
  console.log("");
});
