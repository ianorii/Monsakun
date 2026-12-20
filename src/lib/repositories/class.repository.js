/*
 * Project    : Monsakun
 * Filename   : class.repository.js
 * Programmer : Muhammad Hanif Muyassar
 * Email      : hanifmuyassar@student.upi.edu
 * Description: Menangani akses data tabel kelas termasuk pencarian berdasarkan kode atau ID.
 */

'use strict';

class ClassRepository {
  constructor(db) {
    this.db = db;
  }

  // Kembalikan peta kelas dengan kunci class ID; opsional disaring per guru.
  async findAllAsMap(teacherId = null) {
    const rows = teacherId
      ? await this.db.all('SELECT id, code, label, teacher_id AS "teacherId" FROM classes WHERE teacher_id = ? ORDER BY id ASC', [teacherId])
      : await this.db.all('SELECT id, code, label, teacher_id AS "teacherId" FROM classes ORDER BY id ASC');
    const map = {};
    for (const row of rows) {
      map[row.id] = { code: row.code, label: row.label, teacherId: row.teacherId };
    }
    return map;
  }

  async findByTeacherId(teacherId) {
    if (!teacherId) return [];
    return this.db.all(
      'SELECT id, code, label, teacher_id AS "teacherId" FROM classes WHERE teacher_id = ? ORDER BY id ASC',
      [teacherId]
    );
  }

  // Cocokkan kode/ID secara persis lebih dulu, lalu izinkan kecocokan awalan untuk ID non-personal.
  async findByCodeOrId(rawCode) {
    const clean = String(rawCode || '').trim().toUpperCase();
    if (!clean) return null;
    const rows = await this.db.all('SELECT id, code, label, teacher_id AS "teacherId" FROM classes ORDER BY id ASC');
    for (const row of rows) {
      if (row.code.toUpperCase() === clean || row.id.toUpperCase() === clean) {
        return row;
      }
    }
    for (const row of rows) {
      if (clean.indexOf(row.id.toUpperCase()) === 0 && !row.id.startsWith('c_') && !/^C\d+$/i.test(row.id)) {
        return row;
      }
    }
    return null;
  }

  // Menghasilkan ID kelas berurutan dengan format C001, C002, dst.
  async generateNextId() {
    const rows = await this.db.all('SELECT id FROM classes');
    let maxNum = 0;
    for (const row of rows) {
      const m = /^C(\d+)$/i.exec(String(row.id || '').trim());
      if (m) {
        const num = Number(m[1]);
        if (Number.isInteger(num) && num > maxNum) {
          maxNum = num;
        }
      }
    }
    return 'C' + String(maxNum + 1).padStart(3, '0');
  }

  async create({ id, code, label, teacherId }) {
    await this.db.run(
      'INSERT INTO classes (id, code, label, teacher_id) VALUES (?, ?, ?, ?)',
      [id, code, label, teacherId]
    );
    return this.db.get(
      'SELECT id, code, label, teacher_id AS "teacherId" FROM classes WHERE id = ?',
      [id]
    );
  }
  async updateLabel(id, label) {
    await this.db.run(
      'UPDATE classes SET label = ? WHERE id = ?',
      [label, id]
    );
    return this.db.get(
      'SELECT id, code, label, teacher_id AS "teacherId" FROM classes WHERE id = ?',
      [id]
    );
  }
}

module.exports = ClassRepository;
