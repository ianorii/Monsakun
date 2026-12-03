'use strict';

/**
 * Layer 3 (Data Access): Queries classroom definitions and join codes.
 */
class ClassRepository {
  constructor(db) {
    this.db = db;
  }

  /** Returns all classes as a dictionary keyed by class ID (`{ '2A': { code, label } }`). */
  async findAllAsMap() {
    const rows = await this.db.all('SELECT id, code, label FROM classes ORDER BY id ASC');
    const map = {};
    for (const row of rows) {
      map[row.id] = { code: row.code, label: row.label };
    }
    return map;
  }

  /** Returns a single class row by exact ID or join code. */
  async findByCodeOrId(rawCode) {
    const clean = String(rawCode || '').trim().toUpperCase();
    if (!clean) return null;
    const rows = await this.db.all('SELECT id, code, label FROM classes ORDER BY id ASC');
    for (const row of rows) {
      if (row.code.toUpperCase() === clean || row.id.toUpperCase() === clean || clean.indexOf(row.id.toUpperCase()) === 0) {
        return row;
      }
    }
    return null;
  }
}

module.exports = ClassRepository;
