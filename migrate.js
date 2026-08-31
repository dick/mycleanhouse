// migrate.js — imports existing data.json into SQLite
// Run once with: npm run migrate

const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");

const DATA_FILE = path.join(__dirname, "data.json");
const DB_DIR = process.env.RAILWAY_VOLUME_MOUNT_PATH || __dirname;
const DB_FILE = path.join(DB_DIR, "data.db");

if (!fs.existsSync(DATA_FILE)) {
  console.log("No data.json found — nothing to migrate.");
  process.exit(0);
}

const raw = fs.readFileSync(DATA_FILE, "utf8");
let data;
try {
  data = JSON.parse(raw);
} catch (e) {
  console.error("data.json is invalid JSON:", e.message);
  process.exit(1);
}

const db = new DatabaseSync(DB_FILE);

db.exec(`
  CREATE TABLE IF NOT EXISTS store (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )
`);

const upsert = db.prepare("INSERT OR REPLACE INTO store (key, value) VALUES (?, ?)");

for (const [key, value] of Object.entries(data)) {
  upsert.run(key, JSON.stringify(value));
}

console.log("");
console.log("  Migration complete!");
console.log("  Keys imported : " + Object.keys(data).join(", "));
console.log("  Families      : " + Object.keys(data.families || {}).length);
console.log("  Saved to      : " + DB_FILE);
console.log("");
