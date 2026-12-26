import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

// Store database in the project data folder
const DATA_DIR = path.join(process.cwd(), "data");

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, "twiggy.db");

export const db = new Database(DB_PATH);

// Enable safer database settings
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

// Create persistent tables
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    profile TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS carts (
    user_id TEXT PRIMARY KEY,
    items TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS orders (
    order_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    items TEXT NOT NULL,
    total REAL NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );
`);

console.log("Twiggy SQLite database initialized.");