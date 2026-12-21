/*
 * Project    : Monsakun
 * Filename   : student.repository.js
 * Programmer : Muhammad Hanif Muyassar
 * Email      : hanifmuyassar@student.upi.edu
 * Description: Mengelola data siswa, keanggotaan kelas, statistik per soal, dan riwayat percobaan.
 */

'use strict';

function safeJsonParse(raw, fallback) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch (_) {
    return fallback;
  }
}

function formatAttemptTimeLabel(createdAt) {
  const ts = Number(createdAt) || 0;
  if (!ts) return '-';
  const diffSec = Math.floor((Date.now() - ts) / 1000);
  if (diffSec < 60) return 'Baru saja';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay} hari lalu`;
  return new Date(ts).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

class StudentRepository {
  constructor(db) {
    this.db = db;
  }

  // Paket dianggap selesai hanya jika semua butir soal di dalamnya sudah terjawab benar.
  _derivePackStats(questionStats, scoringAttempts, packQuestionCounts) {
    const packStats = {};
    for (const qStat of Object.values(questionStats || {})) {
      const pid = qStat.packId;
      if (!pid) continue;
      if (!packStats[pid]) {
        packStats[pid] = {
          points: 0,
          accuracy: 0,
          bestTimeSec: 999,
          attempts: 0,
          solved: false,
          completedAt: null,
          _solvedCount: 0
        };
      }
      packStats[pid].points = Math.max(packStats[pid].points, Math.max(0, Number(qStat.points) || 0));
      packStats[pid].accuracy = Math.max(packStats[pid].accuracy, Number(qStat.accuracy) || 0);
      packStats[pid].bestTimeSec = Math.min(packStats[pid].bestTimeSec, Number(qStat.bestTimeSec) || 999);
      packStats[pid].attempts += Number(qStat.attempts) || 0;
      if (qStat.solved) packStats[pid]._solvedCount += 1;
    }

    const latestSolvedAtByPack = {};
    for (const a of (scoringAttempts || [])) {
      if (a && a.packId && a.isCorrect) {
        const ts = Number(a.createdAt) || 0;
        if (ts > (latestSolvedAtByPack[a.packId] || 0)) {
          latestSolvedAtByPack[a.packId] = ts;
        }
      }
    }

    for (const pid of Object.keys(packStats)) {
      const required = Math.max(1, (packQuestionCounts && packQuestionCounts[pid]) || 1);
      packStats[pid].solved = packStats[pid]._solvedCount >= required;
      if (packStats[pid].solved && latestSolvedAtByPack[pid]) {
        packStats[pid].completedAt = latestSolvedAtByPack[pid];
      }
      delete packStats[pid]._solvedCount;
    }
    return packStats;
  }

  _hydrateStudent(row, questionStatsByStudent, packQuestionCounts, historyByStudent, scoringAttemptsByStudent, membershipsByStudent, includeAuth = false) {
    if (!row) return null;
    const questionStats = questionStatsByStudent[row.id] || {};
    const scoringAttempts = scoringAttemptsByStudent[row.id] || [];
    const packStats = this._derivePackStats(questionStats, scoringAttempts, packQuestionCounts);
    const solvedProblemIds = Object.keys(packStats).filter((pid) => packStats[pid] && packStats[pid].solved);
    const solvedQuestionIds = Object.keys(questionStats).filter((qid) => questionStats[qid] && questionStats[qid].solved);
    const memberships = membershipsByStudent[row.id] || [];
    const history = historyByStudent[row.id] || [];
    const avatarSrc = row.avatar_src || '';
    const avatarType = avatarSrc ? (avatarSrc.startsWith('data:') ? 'upload' : 'preset') : 'initial';
    const primaryMembership = memberships.find((m) => m.classId === (row.sc_class_id || row.class_id)) || memberships[0] || null;
    const totalPoints = Object.values(packStats).reduce((sum, st) => sum + (Number(st.points) || 0), 0);
    const completedPacks = solvedProblemIds.length;
    const attemptedStats = Object.values(questionStats).filter((q) => Number(q.attempts) > 0);
    const accuracy = attemptedStats.length > 0
      ? Math.round(attemptedStats.reduce((sum, q) => sum + (Number(q.accuracy) || 0), 0) / attemptedStats.length)
      : 0;
    const totalPacks = Object.keys(packQuestionCounts || {}).length || 15;
    const dto = {
      id: row.id,
      nis: row.id,
      username: row.username || '',
      name: row.name,
      nickname: String(row.name || '').trim().split(/\s+/)[0] || '',
      classId: row.sc_class_id || row.class_id || (primaryMembership ? primaryMembership.classId : ''),
      status: row.sc_status || (primaryMembership ? primaryMembership.status : 'approved'),
      memberships,
      avatarType,
      avatarSrc,
      avatarBg: row.avatar_bg || 'bg-lima',
      completedPacks,
      score: totalPoints,
      doneCount: completedPacks,
      totalCount: totalPacks,
      accuracy,
      weeklyPoints: totalPoints,
      totalPoints,
      avgTimeSec: 0,
      consecutiveFails: 0,
      solvedProblemIds,
      solvedQuestionIds,
      packStats,
      questionStats,
      scoringAttempts,
      misconceptions: {
        direction: 0,
        order: 0,
        character: 0
      },
      lastAttempt: null,
      teacherNote: '',
      joinedAgo: 'Baru saja',
      history
    };
    if (includeAuth) {
      dto.passwordHash = row.password_hash || '';
    }
    return dto;
  }

  async _loadMembershipsMap(studentId = null) {
    const sql = studentId
      ? `SELECT sc.student_id, sc.class_id, sc.status, c.code AS class_code, c.label AS class_label
         FROM student_classes sc
         JOIN classes c ON c.id = sc.class_id
         WHERE sc.student_id = ?
         ORDER BY sc.class_id ASC`
      : `SELECT sc.student_id, sc.class_id, sc.status, c.code AS class_code, c.label AS class_label
         FROM student_classes sc
         JOIN classes c ON c.id = sc.class_id
         ORDER BY sc.class_id ASC`;
    const rows = await this.db.all(sql, studentId ? [studentId] : []);
    const byStudent = {};
    for (const r of rows) {
      if (!byStudent[r.student_id]) byStudent[r.student_id] = [];
      byStudent[r.student_id].push({
        classId: r.class_id,
        classCode: r.class_code,
        classLabel: r.class_label,
        status: r.status,
        joinedAgo: 'Baru saja'
      });
    }
    return byStudent;
  }

  async _loadPackQuestionCounts() {
    const rows = await this.db.all('SELECT pack_id, COUNT(*) AS cnt FROM pack_questions GROUP BY pack_id');
    const counts = {};
    for (const r of rows) {
      counts[r.pack_id] = Number(r.cnt) || 1;
    }
    return counts;
  }

  async _loadQuestionStatsMap(studentId = null) {
    const sql = studentId
      ? 'SELECT * FROM student_question_stats WHERE student_id = ?'
      : 'SELECT * FROM student_question_stats';
    const rows = await this.db.all(sql, studentId ? [studentId] : []);
    const byStudent = {};
    for (const r of rows) {
      if (!byStudent[r.student_id]) byStudent[r.student_id] = {};
      byStudent[r.student_id][r.question_id] = {
        packId: r.pack_id,
        points: r.points,
        accuracy: r.accuracy,
        bestTimeSec: r.best_time_sec,
        attempts: r.attempts,
        solved: Boolean(r.solved)
      };
    }
    return byStudent;
  }

  async _loadHistoryMap(studentId = null) {
    const baseSelect = `
      SELECT
        ah.student_id,
        ah.pack_id,
        ah.question_id,
        ah.attempt_no,
        ah.is_correct,
        ah.created_at,
        p.title AS pack_title,
        pq.order_no AS question_order_no,
        pq.eq AS question_eq,
        pq.pattern AS question_pattern
      FROM attempt_history ah
      LEFT JOIN packs p ON p.id = ah.pack_id
      LEFT JOIN pack_questions pq ON pq.id = ah.question_id
    `;
    const sql = studentId
      ? `${baseSelect} WHERE ah.student_id = ? ORDER BY ah.created_at DESC, ah.id DESC LIMIT 20`
      : `${baseSelect} ORDER BY ah.created_at DESC, ah.id DESC`;
    const rows = await this.db.all(sql, studentId ? [studentId] : []);
    const byStudent = {};
    for (const r of rows) {
      if (!byStudent[r.student_id]) byStudent[r.student_id] = [];
      if (byStudent[r.student_id].length < 20) {
        const packTitle = r.pack_title || r.pack_id || '';
        const packLabel = r.question_eq
          ? (r.question_order_no
              ? `${packTitle} (Soal ${r.question_order_no}) · ${r.question_eq}`
              : `${packTitle} · ${r.question_eq}`)
          : packTitle;
        const attemptNo = Number(r.attempt_no) || 0;
        const resultLabel = Number(r.is_correct) === 1
          ? 'Tepat'
          : Number(r.is_correct) === 0
            ? 'Salah'
            : '-';
        byStudent[r.student_id].push({
          time: formatAttemptTimeLabel(r.created_at),
          pack: packLabel,
          pattern: r.question_pattern || '',
          tries: attemptNo > 0 ? `Ke-${attemptNo}` : '-',
          result: resultLabel
        });
      }
    }
    return byStudent;
  }

  async _loadScoringAttemptsMap(studentId = null) {
    const sql = studentId
      ? 'SELECT id, student_id, pack_id, question_id, attempt_no, answer_json, is_correct, created_at FROM attempt_history WHERE student_id = ? AND is_correct IS NOT NULL ORDER BY created_at ASC, id ASC'
      : 'SELECT id, student_id, pack_id, question_id, attempt_no, answer_json, is_correct, created_at FROM attempt_history WHERE is_correct IS NOT NULL ORDER BY created_at ASC, id ASC';
    const rows = await this.db.all(sql, studentId ? [studentId] : []);
    const byStudent = {};
    for (const r of rows) {
      if (!byStudent[r.student_id]) byStudent[r.student_id] = [];
      byStudent[r.student_id].push({
        id: Number(r.id) || 0,
        packId: r.pack_id || '',
        questionId: r.question_id || '',
        attemptNo: Number(r.attempt_no) || 0,
        answer: safeJsonParse(r.answer_json, []),
        isCorrect: Number(r.is_correct) === 1,
        createdAt: Number(r.created_at) || 0
      });
    }
    return byStudent;
  }

  async getScoringAttempts(studentId, packId = null) {
    const sql = packId
      ? 'SELECT id, student_id, pack_id, question_id, attempt_no, answer_json, is_correct, created_at FROM attempt_history WHERE student_id = ? AND pack_id = ? AND is_correct IS NOT NULL ORDER BY created_at ASC, id ASC'
      : 'SELECT id, student_id, pack_id, question_id, attempt_no, answer_json, is_correct, created_at FROM attempt_history WHERE student_id = ? AND is_correct IS NOT NULL ORDER BY created_at ASC, id ASC';
    const rows = await this.db.all(sql, packId ? [studentId, packId] : [studentId]);
    return rows.map((r) => ({
      id: Number(r.id) || 0,
      packId: r.pack_id || '',
      questionId: r.question_id || '',
      attemptNo: Number(r.attempt_no) || 0,
      answer: safeJsonParse(r.answer_json, []),
      isCorrect: Number(r.is_correct) === 1,
      createdAt: Number(r.created_at) || 0
    }));
  }

  async findAllHydrated(filters = {}) {
    const clauses = [];
    const params = [];
    let sql = '';
    if (filters.classId) {
      clauses.push('sc.class_id = ?');
      params.push(filters.classId);
      if (filters.status) {
        clauses.push('sc.status = ?');
        params.push(filters.status);
      }
      const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
      sql = `SELECT s.*, sc.class_id AS sc_class_id, sc.status AS sc_status
             FROM students s
             JOIN student_classes sc ON sc.student_id = s.id
             ${where}
             ORDER BY s.id DESC`;
    } else {
      if (filters.status) {
        clauses.push('EXISTS (SELECT 1 FROM student_classes sc WHERE sc.student_id = s.id AND sc.status = ?)');
        params.push(filters.status);
      }
      const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
      sql = `SELECT s.* FROM students s ${where} ORDER BY s.id DESC`;
    }

    const [rows, questionStatsMap, packQuestionCounts, historyMap, scoringAttemptsMap, membershipsMap] = await Promise.all([
      this.db.all(sql, params),
      this._loadQuestionStatsMap(),
      this._loadPackQuestionCounts(),
      this._loadHistoryMap(),
      this._loadScoringAttemptsMap(),
      this._loadMembershipsMap()
    ]);
    return rows.map((row) => this._hydrateStudent(row, questionStatsMap, packQuestionCounts, historyMap, scoringAttemptsMap, membershipsMap, false));
  }

  async findById(id, includeAuth = false) {
    if (!id) return null;
    const row = await this.db.get('SELECT * FROM students WHERE id = ?', [id]);
    if (!row) return null;
    const [questionStatsMap, packQuestionCounts, historyMap, scoringAttemptsMap, membershipsMap] = await Promise.all([
      this._loadQuestionStatsMap(id),
      this._loadPackQuestionCounts(),
      this._loadHistoryMap(id),
      this._loadScoringAttemptsMap(id),
      this._loadMembershipsMap(id)
    ]);
    return this._hydrateStudent(row, questionStatsMap, packQuestionCounts, historyMap, scoringAttemptsMap, membershipsMap, includeAuth);
  }

  async findByUsername(username) {
    const clean = String(username || '').trim();
    if (!clean) return null;
    // Username bersifat case-sensitive sehingga dicocokkan persis tanpa LOWER().
    const row = await this.db.get('SELECT * FROM students WHERE username = ? LIMIT 1', [clean]);
    if (!row) return null;
    const [questionStatsMap, packQuestionCounts, historyMap, scoringAttemptsMap, membershipsMap] = await Promise.all([
      this._loadQuestionStatsMap(row.id),
      this._loadPackQuestionCounts(),
      this._loadHistoryMap(row.id),
      this._loadScoringAttemptsMap(row.id),
      this._loadMembershipsMap(row.id)
    ]);
    return this._hydrateStudent(row, questionStatsMap, packQuestionCounts, historyMap, scoringAttemptsMap, membershipsMap, true);
  }

  async findByIdentifier(identifier) {
    const clean = String(identifier || '').trim();
    if (!clean) return null;
    const row = await this.db.get(
      `SELECT * FROM students
       WHERE username = ? OR LOWER(name) = ?
       LIMIT 1`,
      [clean, clean.toLowerCase()]
    );
    if (!row) return null;
    const [questionStatsMap, packQuestionCounts, historyMap, scoringAttemptsMap, membershipsMap] = await Promise.all([
      this._loadQuestionStatsMap(row.id),
      this._loadPackQuestionCounts(),
      this._loadHistoryMap(row.id),
      this._loadScoringAttemptsMap(row.id),
      this._loadMembershipsMap(row.id)
    ]);
    return this._hydrateStudent(row, questionStatsMap, packQuestionCounts, historyMap, scoringAttemptsMap, membershipsMap, true);
  }

  async findByClassAndName(classId, nameOrNickname) {
    const clean = String(nameOrNickname || '').trim().toLowerCase();
    if (!clean) return null;
    const row = await this.db.get(
      `SELECT * FROM students
       WHERE class_id = ? AND LOWER(name) = ?
       LIMIT 1`,
      [classId, clean]
    );
    if (!row) return null;
    const [questionStatsMap, packQuestionCounts, historyMap, scoringAttemptsMap, membershipsMap] = await Promise.all([
      this._loadQuestionStatsMap(row.id),
      this._loadPackQuestionCounts(),
      this._loadHistoryMap(row.id),
      this._loadScoringAttemptsMap(row.id),
      this._loadMembershipsMap(row.id)
    ]);
    return this._hydrateStudent(row, questionStatsMap, packQuestionCounts, historyMap, scoringAttemptsMap, membershipsMap, true);
  }

  async countAll() {
    const row = await this.db.get('SELECT COUNT(*) AS cnt FROM students');
    return row ? Number(row.cnt) : 0;
  }

  // Menghasilkan ID siswa berurutan S001, S002, ..., S999, S1000, dst.
  async generateNextId() {
    const rows = await this.db.all('SELECT id FROM students');
    let maxNum = 0;
    for (const row of rows) {
      const m = /^S(\d+)$/i.exec(String(row.id || '').trim());
      if (m) {
        const num = Number(m[1]);
        if (Number.isInteger(num) && num > maxNum) {
          maxNum = num;
        }
      }
    }
    return 'S' + String(maxNum + 1).padStart(3, '0');
  }

  async create(student) {
    const now = Date.now();
    const cleanUsername = String(student.username || '').trim();
    await this.db.run(
      `INSERT INTO students (
        id, username, password_hash, name, class_id, avatar_src, avatar_bg
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        student.id,
        cleanUsername,
        student.passwordHash || '',
        student.name,
        student.classId || '',
        student.avatarSrc || '',
        student.avatarBg || 'bg-lima'
      ]
    );
    if (student.classId) {
      await this.db.run(
        `INSERT INTO student_classes (student_id, class_id, status)
         VALUES (?, ?, ?)
         ON CONFLICT DO NOTHING`,
        [student.id, student.classId, student.status || 'pending']
      );
    }
    return this.findById(student.id);
  }

  async upsertMembership({ studentId, classId, status }) {
    await this.db.run(
      `INSERT INTO student_classes (student_id, class_id, status)
       VALUES (?, ?, ?)
       ON CONFLICT(student_id, class_id) DO UPDATE SET
         status = excluded.status`,
      [studentId, classId, status]
    );
    const stu = await this.db.get('SELECT class_id FROM students WHERE id = ?', [studentId]);
    if (stu && status === 'approved' && !stu.class_id) {
      await this.db.run('UPDATE students SET class_id = ? WHERE id = ?', [classId, studentId]);
    }
    return this.findById(studentId);
  }

  async setPrimaryClass(studentId, classId) {
    await this.db.run('UPDATE students SET class_id = ? WHERE id = ?', [classId, studentId]);
    return this.findById(studentId);
  }

  async updateStatus(id, status, classId = null) {
    if (classId) {
      return this.upsertMembership({ studentId: id, classId, status, joinedAgo: 'Baru saja' });
    }
    const stu = await this.db.get('SELECT class_id FROM students WHERE id = ?', [id]);
    if (stu && stu.class_id) {
      await this.db.run('UPDATE student_classes SET status = ? WHERE student_id = ? AND class_id = ?', [status, id, stu.class_id]);
    }
    return this.findById(id);
  }

  // Hapus keanggotaan kelas saja tanpa menghapus akun siswa.
  async removeFromClass(studentId, classId) {
    await this.db.run(
      'DELETE FROM student_classes WHERE student_id = ? AND class_id = ?',
      [studentId, classId]
    );
    const stu = await this.db.get('SELECT class_id FROM students WHERE id = ?', [studentId]);
    if (stu && stu.class_id === classId) {
      const nextMembership = await this.db.get(
        `SELECT class_id FROM student_classes
         WHERE student_id = ? AND status = 'approved'
         ORDER BY class_id ASC
         LIMIT 1`,
        [studentId]
      );
      await this.db.run(
        'UPDATE students SET class_id = ? WHERE id = ?',
        [nextMembership ? nextMembership.class_id : '', studentId]
      );
    }
    return this.findById(studentId);
  }

  async updateAvatar(id, avatarType, avatarSrc, avatarBg) {
    const cleanSrc = avatarType === 'initial' ? '' : (avatarSrc || '');
    await this.db.run(
      'UPDATE students SET avatar_src = ?, avatar_bg = ? WHERE id = ?',
      [cleanSrc, avatarBg, id]
    );
    return this.findById(id);
  }

  async updateProfile(id, { name }) {
    await this.db.run(
      'UPDATE students SET name = ? WHERE id = ?',
      [name, id]
    );
    return this.findById(id);
  }

  async updatePassword(id, passwordHash) {
    await this.db.run(
      'UPDATE students SET password_hash = ? WHERE id = ?',
      [passwordHash, id]
    );
  }

  async upsertQuestionStat(studentId, questionId, packId, stat) {
    await this.db.run(
      `INSERT INTO student_question_stats (student_id, question_id, pack_id, points, accuracy, best_time_sec, attempts, solved)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(student_id, question_id) DO UPDATE SET
         pack_id = excluded.pack_id,
         points = excluded.points,
         accuracy = excluded.accuracy,
         best_time_sec = excluded.best_time_sec,
         attempts = excluded.attempts,
         solved = excluded.solved`,
      [studentId, questionId, packId, stat.points, stat.accuracy, stat.bestTimeSec, stat.attempts, stat.solved ? 1 : 0]
    );
  }

  async addHistory(studentId, entry) {
    const createdAt = entry.createdAt ? Number(entry.createdAt) : Date.now();
    const isCorrectVal = entry.isCorrect === undefined || entry.isCorrect === null
      ? null
      : (entry.isCorrect ? 1 : 0);
    await this.db.run(
      `INSERT INTO attempt_history (
        student_id, pack_id, question_id, attempt_no, answer_json, is_correct, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        studentId,
        entry.packId || '',
        entry.questionId || '',
        entry.attemptNo !== undefined && entry.attemptNo !== null ? Number(entry.attemptNo) : null,
        entry.answer !== undefined && entry.answer !== null ? JSON.stringify(entry.answer) : null,
        isCorrectVal,
        createdAt
      ]
    );
  }
}

module.exports = StudentRepository;
