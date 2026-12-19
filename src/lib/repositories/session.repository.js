/*
 * Project    : Monsakun
 * Filename   : session.repository.js
 * Programmer : Muhammad Hanif Muyassar
 * Email      : hanifmuyassar@student.upi.edu
 * Description: Menyimpan, membaca, dan menghapus data sesi login pengguna di PostgreSQL.
 */

'use strict';

class SessionRepository {
  constructor(db) {
    this.db = db;
  }

  async findBySid(sid) {
    if (!sid) return null;
    const row = await this.db.get('SELECT * FROM sessions WHERE sid = ?', [sid]);
    if (!row) return null;
    return {
      sid: row.sid,
      role: row.role,
      userId: row.user_id || null,
      name: row.name,
      classId: row.class_id,
      demoMode: Boolean(row.demo_mode),
      updatedAt: Number(row.updated_at)
    };
  }

  async upsert(session) {
    await this.db.run(
      `INSERT INTO sessions (sid, role, user_id, name, class_id, demo_mode, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(sid) DO UPDATE SET
         role = excluded.role,
         user_id = excluded.user_id,
         name = excluded.name,
         class_id = excluded.class_id,
         demo_mode = excluded.demo_mode,
         updated_at = excluded.updated_at`,
      [
        session.sid,
        session.role || 'guest',
        session.userId || null,
        session.name || 'Tamu',
        session.classId !== undefined && session.classId !== null ? String(session.classId) : '2A',
        session.demoMode ? 1 : 0,
        Date.now()
      ]
    );
    return this.findBySid(session.sid);
  }

  async deleteBySid(sid) {
    if (!sid) return;
    await this.db.run('DELETE FROM sessions WHERE sid = ?', [sid]);
  }

  // Pertahankan keepSid agar sesi aktif saat ini tidak ikut keluar saat ganti kata sandi.
  async deleteOtherByUser({ role, userId, keepSid }) {
    if (!role || !userId) return;
    if (keepSid) {
      await this.db.run(
        'DELETE FROM sessions WHERE role = ? AND user_id = ? AND sid <> ?',
        [role, userId, keepSid]
      );
    } else {
      await this.db.run(
        'DELETE FROM sessions WHERE role = ? AND user_id = ?',
        [role, userId]
      );
    }
  }
}

module.exports = SessionRepository;
