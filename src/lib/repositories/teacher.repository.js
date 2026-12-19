'use strict';

/**
 * Layer 3 (Data Access): Queries teacher credentials and profiles.
 */
class TeacherRepository {
  constructor(db) {
    this.db = db;
  }

  async findByEmail(email) {
    const clean = String(email || '').trim().toLowerCase();
    if (!clean) return null;
    return this.db.get('SELECT * FROM teachers WHERE LOWER(email) = ?', [clean]);
  }

  async findById(id) {
    if (!id) return null;
    return this.db.get('SELECT * FROM teachers WHERE id = ?', [id]);
  }

  /** Inserts a new teacher account and returns the stored row. */
  async create({ id, email, passwordHash, name, defaultClassId }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    await this.db.run(
      `INSERT INTO teachers (id, email, password_hash, name, default_class_id)
       VALUES (?, ?, ?, ?, ?)`,
      [id, cleanEmail, passwordHash, name, defaultClassId || '2A']
    );
    return this.findById(id);
  }

  /** Updates a teacher's name and email, returning the updated row. */
  async updateProfile(id, { name, email }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    await this.db.run(
      'UPDATE teachers SET name = ?, email = ? WHERE id = ?',
      [name, cleanEmail, id]
    );
    return this.findById(id);
  }

  /** Updates a teacher's password hash. */
  async updatePassword(id, passwordHash) {
    await this.db.run(
      'UPDATE teachers SET password_hash = ? WHERE id = ?',
      [passwordHash, id]
    );
  }
}

module.exports = TeacherRepository;
