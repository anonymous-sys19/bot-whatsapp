const sqlite3 = require("sqlite3").verbose();

const bibleDb = new sqlite3.Database(
  "rvr1960.sqlite",
  sqlite3.OPEN_READONLY,
  (err) => {
    if (err) console.error("Error abriendo rvr1960.sqlite:", err.message);
    else console.log("Conexión a rvr1960.sqlite exitosa");
  }
);

const historyDb = new sqlite3.Database("history.sqlite", (err) => {
  if (err) console.error("Error abriendo history.sqlite:", err.message);
  else {
    console.log("Conexión a history.sqlite exitosa");
    historyDb.run(`CREATE TABLE IF NOT EXISTS history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      command TEXT,
      result TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    historyDb.run(`CREATE TABLE IF NOT EXISTS subscriptions (
      chat_id TEXT PRIMARY KEY,
      active INTEGER DEFAULT 0
    )`);
  }
});

module.exports = { bibleDb, historyDb };
