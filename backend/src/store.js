'use strict';
/**
 * Hazard-report persistence using the built-in node:sqlite module
 * (Node.js >= 22.5; verified on Node 24). Zero external dependencies.
 *
 * Database management is Ch. 4 of the course text; data input & editing
 * (community hazard reports) is Ch. 5. The seed network itself is static
 * reference data in data.js — only user reports are stored here.
 */
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

function openStore(dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS hazards (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      lat        REAL NOT NULL,
      lng        REAL NOT NULL,
      type       TEXT NOT NULL,
      note       TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const rowToHazard = (row) => ({
    id: row.id,
    lat: row.lat,
    lng: row.lng,
    type: row.type,
    note: row.note,
    createdAt: row.created_at,
  });

  return {
    listHazards() {
      return db
        .prepare('SELECT id, lat, lng, type, note, created_at FROM hazards ORDER BY id')
        .all()
        .map(rowToHazard);
    },
    addHazard({ lat, lng, type, note = '' }) {
      const info = db
        .prepare('INSERT INTO hazards (lat, lng, type, note) VALUES (?, ?, ?, ?)')
        .run(lat, lng, type, note);
      return rowToHazard(
        db
          .prepare('SELECT id, lat, lng, type, note, created_at FROM hazards WHERE id = ?')
          .get(Number(info.lastInsertRowid)),
      );
    },
    deleteHazard(id) {
      const info = db.prepare('DELETE FROM hazards WHERE id = ?').run(id);
      return Number(info.changes) > 0;
    },
    countHazards() {
      return Number(db.prepare('SELECT COUNT(*) AS n FROM hazards').get().n);
    },
    close() {
      db.close();
    },
  };
}

module.exports = { openStore };
