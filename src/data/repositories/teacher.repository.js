'use strict';

/**
 * Layer 3 (Data Access): Queries teacher credentials and profiles.
 */
class TeacherRepository {
  constructor(db) {
    this.db = db;
  }

  findByEmail(email) {
    const clean = String(email || '').trim().toLowerCase();
    if (!clean) return null;
    return this.db.get('SELECT * FROM teachers WHERE LOWER(email) = ?', [clean]);
  }

  findById(id) {
    if (!id) return null;
    return this.db.get('SELECT * FROM teachers WHERE id = ?', [id]);
  }
}

module.exports = TeacherRepository;
