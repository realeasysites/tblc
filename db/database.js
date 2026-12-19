// db/database.js
// SQLite database setup using better-sqlite3 (fast, synchronous, zero-config).
// The database file is created automatically on first run at db/tblc.db.

const path = require('path');
const Database = require('better-sqlite3');

// On Render, set DB_PATH to a file on a persistent disk (e.g. /var/data/leads.db).
// Without a disk, the file lives on the service's temporary filesystem and is
// wiped on every deploy and restart.
const fs = require('fs');
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'tblc.db');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new Database(DB_PATH);
if (!process.env.DB_PATH && process.env.RENDER) {
  console.warn('WARNING: DB_PATH is not set. Leads are saved to temporary storage and will be lost on the next deploy or restart. Add a disk and set DB_PATH.');
}

db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS leads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    address TEXT,
    service TEXT,
    property_size TEXT,
    message TEXT,
    status TEXT NOT NULL DEFAULT 'new',
    source TEXT DEFAULT 'website',
    ip_address TEXT
  );

  CREATE TABLE IF NOT EXISTS applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    town TEXT,
    position TEXT,
    experience TEXT,
    drivers_license TEXT,
    start_date TEXT,
    about TEXT,
    status TEXT NOT NULL DEFAULT 'new',
    ip_address TEXT
  );
`);

module.exports = db;
