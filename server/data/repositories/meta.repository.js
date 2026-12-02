'use strict';

/**
 * Layer 3 (Data Access): Reads and updates application metadata keys (such as `weekKey`).
 */
class MetaRepository {
  constructor(db) {
    this.db = db;
  }

  get(key) {
    const row = this.db.get('SELECT value FROM app_meta WHERE key = ?', [key]);
    return row ? row.value : null;
  }

  set(key, value) {
    this.db.run(
      `INSERT INTO app_meta (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [key, String(value)]
    );
  }
}

module.exports = MetaRepository;
