'use strict';

function safeJsonParse(raw, fallback) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch (_) {
    return fallback;
  }
}

/**
 * Layer 3 (Data Access): CRUD persistence for Monsakun math story packs.
 */
class PackRepository {
  constructor(db) {
    this.db = db;
  }

  _mapRow(row) {
    if (!row) return null;
    return {
      id: row.id,
      title: row.title,
      classId: row.class_id,
      status: row.status,
      eq: row.eq,
      eqHtml: row.eq_html,
      pattern: row.pattern,
      instruction: row.instruction,
      hint: row.hint,
      correctOrder: safeJsonParse(row.correct_order_json, ['c1', 'c2', 'c3']),
      cards: safeJsonParse(row.cards_json, []),
      decoys: safeJsonParse(row.decoys_json, [])
    };
  }

  async findAll() {
    const rows = await this.db.all('SELECT * FROM packs ORDER BY created_at ASC');
    return rows.map((r) => this._mapRow(r));
  }

  async findById(id) {
    if (!id) return null;
    const row = await this.db.get('SELECT * FROM packs WHERE id = ?', [id]);
    return this._mapRow(row);
  }

  async create(pack) {
    const now = Date.now();
    await this.db.run(
      `INSERT INTO packs (id, title, class_id, status, eq, eq_html, pattern, instruction, hint, correct_order_json, cards_json, decoys_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        pack.id, pack.title, pack.classId, pack.status, pack.eq, pack.eqHtml,
        pack.pattern, pack.instruction, pack.hint,
        JSON.stringify(pack.correctOrder), JSON.stringify(pack.cards), JSON.stringify(pack.decoys),
        now, now
      ]
    );
    return this.findById(pack.id);
  }

  async update(id, pack) {
    await this.db.run(
      `UPDATE packs SET
        title = ?, class_id = ?, status = ?, eq = ?, eq_html = ?,
        pattern = ?, instruction = ?, hint = ?,
        correct_order_json = ?, cards_json = ?, decoys_json = ?, updated_at = ?
       WHERE id = ?`,
      [
        pack.title, pack.classId, pack.status, pack.eq, pack.eqHtml,
        pack.pattern, pack.instruction, pack.hint,
        JSON.stringify(pack.correctOrder), JSON.stringify(pack.cards), JSON.stringify(pack.decoys),
        Date.now(), id
      ]
    );
    return this.findById(id);
  }

  async remove(id) {
    await this.db.run('DELETE FROM packs WHERE id = ?', [id]);
  }
}

module.exports = PackRepository;
