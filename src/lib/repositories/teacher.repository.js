/*
 * Project    : Monsakun
 * Filename   : teacher.repository.js
 * Programmer : Muhammad Hanif Muyassar
 * Email      : hanifmuyassar@student.upi.edu
 * Description: Menangani pencarian, pembuatan, dan pembaruan profil maupun kata sandi guru.
 */

'use strict';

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

  // Menghasilkan ID guru berurutan dengan format T001, T002, dst.
  async generateNextId() {
    const rows = await this.db.all('SELECT id FROM teachers');
    let maxNum = 0;
    for (const row of rows) {
      const m = /^T(\d+)$/i.exec(String(row.id || '').trim());
      if (m) {
        const num = Number(m[1]);
        if (Number.isInteger(num) && num > maxNum) {
          maxNum = num;
        }
      }
    }
    return 'T' + String(maxNum + 1).padStart(3, '0');
  }

  async create({ id, email, passwordHash, name, defaultClassId }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    await this.db.run(
      `INSERT INTO teachers (id, email, password_hash, name, default_class_id)
       VALUES (?, ?, ?, ?, ?)`,
      [id, cleanEmail, passwordHash, name, defaultClassId || '2A']
    );
    return this.findById(id);
  }

  async updateProfile(id, { name, email }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    await this.db.run(
      'UPDATE teachers SET name = ?, email = ? WHERE id = ?',
      [name, cleanEmail, id]
    );
    return this.findById(id);
  }

  async updatePassword(id, passwordHash) {
    await this.db.run(
      'UPDATE teachers SET password_hash = ? WHERE id = ?',
      [passwordHash, id]
    );
  }
}

module.exports = TeacherRepository;
