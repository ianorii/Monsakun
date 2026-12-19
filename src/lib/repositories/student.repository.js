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
 * Layer 3 (Data Access): CRUD and progress persistence for students, pack stats, and attempt history.
 */
class StudentRepository {
  constructor(db) {
    this.db = db;
  }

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
      packStats[pid].points = Math.max(packStats[pid].points, Number(qStat.points) || 0);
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
    const dto = {
      id: row.id,
      nis: row.nis,
      username: row.username || '',
      name: row.name,
      nickname: row.nickname,
      classId: row.sc_class_id || row.class_id || '',
      status: row.sc_status || row.status || 'approved',
      memberships,
      avatarType: row.avatar_type,
      avatarSrc: row.avatar_src,
      avatarBg: row.avatar_bg,
      doneCount: row.done_count,
      totalCount: row.total_count,
      accuracy: row.accuracy,
      weeklyPoints: row.weekly_points,
      totalPoints: row.total_points,
      avgTimeSec: row.avg_time_sec,
      consecutiveFails: row.consecutive_fails,
      solvedProblemIds,
      solvedQuestionIds,
      packStats,
      questionStats,
      scoringAttempts,
      misconceptions: {
        direction: row.misconception_direction,
        order: row.misconception_order,
        character: row.misconception_character
      },
      lastAttempt: safeJsonParse(row.last_attempt_json, null),
      teacherNote: row.teacher_note || '',
      joinedAgo: row.sc_joined_ago || row.joined_ago || 'Baru saja',
      history: historyByStudent[row.id] || []
    };
    if (includeAuth) {
      dto.pin = row.pin;
      dto.passwordHash = row.password_hash || '';
    }
    return dto;
  }

  async _loadMembershipsMap(studentId = null) {
    const sql = studentId
      ? `SELECT sc.student_id, sc.class_id, sc.status, sc.joined_ago, sc.created_at, c.code AS class_code, c.label AS class_label
         FROM student_classes sc
         JOIN classes c ON c.id = sc.class_id
         WHERE sc.student_id = ?
         ORDER BY sc.created_at ASC`
      : `SELECT sc.student_id, sc.class_id, sc.status, sc.joined_ago, sc.created_at, c.code AS class_code, c.label AS class_label
         FROM student_classes sc
         JOIN classes c ON c.id = sc.class_id
         ORDER BY sc.created_at ASC`;
    const rows = await this.db.all(sql, studentId ? [studentId] : []);
    const byStudent = {};
    for (const r of rows) {
      if (!byStudent[r.student_id]) byStudent[r.student_id] = [];
      byStudent[r.student_id].push({
        classId: r.class_id,
        classCode: r.class_code,
        classLabel: r.class_label,
        status: r.status,
        joinedAgo: r.joined_ago || 'Baru saja'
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
    const sql = studentId
      ? 'SELECT * FROM attempt_history WHERE student_id = ? ORDER BY created_at DESC, id DESC LIMIT 20'
      : 'SELECT * FROM attempt_history ORDER BY created_at DESC, id DESC';
    const rows = await this.db.all(sql, studentId ? [studentId] : []);
    const byStudent = {};
    for (const r of rows) {
      if (!byStudent[r.student_id]) byStudent[r.student_id] = [];
      if (byStudent[r.student_id].length < 20) {
        byStudent[r.student_id].push({
          time: r.time_label,
          pack: r.pack_label,
          pattern: r.pattern,
          tries: r.tries,
          result: r.result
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

  /** Returns all students ordered newest first, with pack stats, memberships, and history hydrated. */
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
      sql = `SELECT s.*, sc.class_id AS sc_class_id, sc.status AS sc_status, sc.joined_ago AS sc_joined_ago
             FROM students s
             JOIN student_classes sc ON sc.student_id = s.id
             ${where}
             ORDER BY sc.created_at DESC, s.created_at DESC`;
    } else {
      if (filters.status) {
        clauses.push('s.status = ?');
        params.push(filters.status);
      }
      const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
      sql = `SELECT s.* FROM students s ${where} ORDER BY s.created_at DESC`;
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

  async findByNis(nis) {
    if (!nis) return null;
    const row = await this.db.get('SELECT * FROM students WHERE nis = ?', [String(nis)]);
    if (!row) return null;
    const [questionStatsMap, packQuestionCounts, historyMap, scoringAttemptsMap, membershipsMap] = await Promise.all([
      this._loadQuestionStatsMap(row.id),
      this._loadPackQuestionCounts(),
      this._loadHistoryMap(row.id),
      this._loadScoringAttemptsMap(row.id),
      this._loadMembershipsMap(row.id)
    ]);
    return this._hydrateStudent(row, questionStatsMap, packQuestionCounts, historyMap, scoringAttemptsMap, membershipsMap, false);
  }

  async findByUsername(username) {
    const clean = String(username || '').trim().toLowerCase();
    if (!clean) return null;
    const row = await this.db.get('SELECT * FROM students WHERE LOWER(username) = ? LIMIT 1', [clean]);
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
    const clean = String(identifier || '').trim().toLowerCase();
    if (!clean) return null;
    const row = await this.db.get(
      `SELECT * FROM students
       WHERE LOWER(username) = ? OR LOWER(name) = ? OR LOWER(nickname) = ? OR LOWER(nis) = ?
       LIMIT 1`,
      [clean, clean, clean, clean]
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
       WHERE class_id = ? AND (LOWER(name) = ? OR LOWER(nickname) = ?)
       LIMIT 1`,
      [classId, clean, clean]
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

  async create(student) {
    const now = Date.now();
    await this.db.run(
      `INSERT INTO students (
        id, nis, username, password_hash, name, nickname, class_id, status, pin,
        avatar_type, avatar_src, avatar_bg,
        done_count, total_count, accuracy, weekly_points, total_points, avg_time_sec, consecutive_fails,
        misconception_direction, misconception_order, misconception_character,
        last_attempt_json, teacher_note, joined_ago, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        student.id, student.nis,
        String(student.username || '').trim().toLowerCase(),
        student.passwordHash || '',
        student.name, student.nickname, student.classId || '',
        student.status || 'approved', student.pin || '1234',
        student.avatarType || 'initial', student.avatarSrc || '', student.avatarBg || 'bg-lima',
        student.doneCount || 0, student.totalCount || 15, student.accuracy || 0,
        student.weeklyPoints || 0, student.totalPoints || 0, student.avgTimeSec || 0,
        student.consecutiveFails || 0,
        (student.misconceptions && student.misconceptions.direction) || 0,
        (student.misconceptions && student.misconceptions.order) || 0,
        (student.misconceptions && student.misconceptions.character) || 0,
        student.lastAttempt ? JSON.stringify(student.lastAttempt) : null,
        student.teacherNote || '', student.joinedAgo || 'Baru saja', now
      ]
    );
    if (student.classId) {
      await this.db.run(
        `INSERT INTO student_classes (student_id, class_id, status, joined_ago, created_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT DO NOTHING`,
        [student.id, student.classId, student.status || 'pending', student.joinedAgo || 'Baru saja', now]
      );
    }
    return this.findById(student.id);
  }

  async upsertMembership({ studentId, classId, status, joinedAgo }) {
    const now = Date.now();
    await this.db.run(
      `INSERT INTO student_classes (student_id, class_id, status, joined_ago, created_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(student_id, class_id) DO UPDATE SET
         status = excluded.status,
         joined_ago = excluded.joined_ago`,
      [studentId, classId, status, joinedAgo || 'Baru saja', now]
    );
    const stu = await this.db.get('SELECT class_id FROM students WHERE id = ?', [studentId]);
    if (stu) {
      if (status === 'approved' && !stu.class_id) {
        await this.db.run('UPDATE students SET class_id = ?, status = ? WHERE id = ?', [classId, 'approved', studentId]);
      } else if (stu.class_id === classId) {
        await this.db.run('UPDATE students SET status = ? WHERE id = ?', [status, studentId]);
      }
    }
    return this.findById(studentId);
  }

  async setPrimaryClass(studentId, classId) {
    await this.db.run('UPDATE students SET class_id = ?, status = ? WHERE id = ?', [classId, 'approved', studentId]);
    return this.findById(studentId);
  }

  async updateStatus(id, status, classId = null) {
    if (classId) {
      return this.upsertMembership({ studentId: id, classId, status, joinedAgo: 'Baru saja' });
    }
    const stu = await this.db.get('SELECT class_id FROM students WHERE id = ?', [id]);
    await this.db.run('UPDATE students SET status = ? WHERE id = ?', [status, id]);
    if (stu && stu.class_id) {
      await this.db.run('UPDATE student_classes SET status = ? WHERE student_id = ? AND class_id = ?', [status, id, stu.class_id]);
    }
    return this.findById(id);
  }

  async updateAvatar(id, avatarType, avatarSrc, avatarBg) {
    await this.db.run(
      'UPDATE students SET avatar_type = ?, avatar_src = ?, avatar_bg = ? WHERE id = ?',
      [avatarType, avatarSrc, avatarBg, id]
    );
    return this.findById(id);
  }

  /** Updates a student's display name and nickname. */
  async updateProfile(id, { name, nickname }) {
    await this.db.run(
      'UPDATE students SET name = ?, nickname = ? WHERE id = ?',
      [name, nickname, id]
    );
    return this.findById(id);
  }

  /** Updates a student's password hash. */
  async updatePassword(id, passwordHash) {
    await this.db.run(
      'UPDATE students SET password_hash = ? WHERE id = ?',
      [passwordHash, id]
    );
  }

  async updateTeacherNote(id, teacherNote) {
    await this.db.run('UPDATE students SET teacher_note = ? WHERE id = ?', [teacherNote, id]);
    return this.findById(id);
  }

  async updateProgress(id, patch) {
    await this.db.run(
      `UPDATE students SET
        done_count = ?, accuracy = ?, weekly_points = ?, total_points = ?,
        avg_time_sec = ?, consecutive_fails = ?,
        misconception_direction = ?, misconception_order = ?, misconception_character = ?,
        last_attempt_json = ?
       WHERE id = ?`,
      [
        patch.doneCount,
        patch.accuracy,
        patch.weeklyPoints,
        patch.totalPoints,
        patch.avgTimeSec,
        patch.consecutiveFails,
        patch.misconceptions.direction,
        patch.misconceptions.order,
        patch.misconceptions.character,
        patch.lastAttempt ? JSON.stringify(patch.lastAttempt) : null,
        id
      ]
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
        student_id, pack_id, question_id, attempt_no, answer_json, is_correct,
        pack_label, pattern, tries, result, time_label, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        studentId,
        entry.packId || '',
        entry.questionId || '',
        entry.attemptNo !== undefined && entry.attemptNo !== null ? Number(entry.attemptNo) : null,
        entry.answer !== undefined && entry.answer !== null ? JSON.stringify(entry.answer) : null,
        isCorrectVal,
        entry.pack,
        entry.pattern,
        entry.tries,
        entry.result,
        entry.time,
        createdAt
      ]
    );
  }

  async resetAllWeeklyPoints() {
    await this.db.run('UPDATE students SET weekly_points = 0');
  }
}

module.exports = StudentRepository;
