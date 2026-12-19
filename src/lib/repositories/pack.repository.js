/*
 * Project    : Monsakun
 * Filename   : pack.repository.js
 * Programmer : Muhammad Hanif Muyassar
 * Email      : hanifmuyassar@student.upi.edu
 * Description: Menangani operasi CRUD paket soal cerita Monsakun beserta sinkronisasi butir soal.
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

class PackRepository {
  constructor(db) {
    this.db = db;
  }

  _mapQuestionRow(row) {
    if (!row) return null;
    return {
      id: row.id,
      packId: row.pack_id,
      orderNo: Number(row.order_no) || 1,
      eq: row.eq || '',
      eqHtml: row.eq_html || '',
      pattern: row.pattern || '',
      instruction: row.instruction || '',
      hint: row.hint || '',
      options: safeJsonParse(row.options_json, []),
      answerKeys: safeJsonParse(row.answer_keys_json, []),
      correctOrder: safeJsonParse(row.correct_order_json, ['c1', 'c2', 'c3']),
      cards: safeJsonParse(row.cards_json, []),
      decoys: safeJsonParse(row.decoys_json, [])
    };
  }

  _mapPackRow(row, questions = []) {
    if (!row) return null;
    const mappedQuestions = Array.isArray(questions) && questions.length > 0
      ? questions
      : [{
          id: `${row.id}_q1`,
          packId: row.id,
          orderNo: 1,
          eq: row.eq || '',
          eqHtml: row.eq_html || '',
          pattern: row.pattern || '',
          instruction: row.instruction || '',
          hint: row.hint || '',
          options: safeJsonParse(row.options_json, []),
          answerKeys: safeJsonParse(row.answer_keys_json, []),
          correctOrder: safeJsonParse(row.correct_order_json, ['c1', 'c2', 'c3']),
          cards: safeJsonParse(row.cards_json, []),
          decoys: safeJsonParse(row.decoys_json, [])
        }];

    const primary = mappedQuestions[0];
    return {
      id: row.id,
      title: row.title,
      classId: row.class_id,
      status: row.status,
      // Field tingkat paket tetap disinkronkan dengan soal pertama agar tampilan lama tetap kompatibel.
      eq: primary.eq,
      eqHtml: primary.eqHtml,
      pattern: primary.pattern,
      instruction: primary.instruction,
      hint: primary.hint,
      options: primary.options,
      answerKeys: primary.answerKeys,
      correctOrder: primary.correctOrder,
      cards: primary.cards,
      decoys: primary.decoys,
      questionCount: mappedQuestions.length,
      questions: mappedQuestions
    };
  }

  async _loadQuestionsByPack(packId = null) {
    const rows = packId
      ? await this.db.all(
          'SELECT * FROM pack_questions WHERE pack_id = ? ORDER BY order_no ASC, created_at ASC',
          [packId]
        )
      : await this.db.all('SELECT * FROM pack_questions ORDER BY order_no ASC, created_at ASC');

    const byPack = {};
    for (const r of rows) {
      if (!byPack[r.pack_id]) byPack[r.pack_id] = [];
      byPack[r.pack_id].push(this._mapQuestionRow(r));
    }
    return byPack;
  }

  async _syncPackQuestions(packId, questions, now) {
    const existingRows = await this.db.all(
      'SELECT id, correct_order_json, cards_json, decoys_json FROM pack_questions WHERE pack_id = ?',
      [packId]
    );
    const existingMap = new Map(existingRows.map((r) => [r.id, r]));
    const incomingIds = new Set(questions.map((q) => q.id));

    for (const row of existingRows) {
      if (!incomingIds.has(row.id)) {
        await this.db.run('DELETE FROM pack_questions WHERE id = ? AND pack_id = ?', [row.id, packId]);
      }
    }

    // Geser order_no sementara ke nilai negatif agar penukaran urutan tidak melanggar UNIQUE(pack_id, order_no).
    if (existingRows.length > 0) {
      await this.db.run(
        'UPDATE pack_questions SET order_no = -order_no - 1000 WHERE pack_id = ?',
        [packId]
      );
    }

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const prev = existingMap.get(q.id);
      const orderNo = i + 1;
      if (prev) {
        await this.db.run(
          `UPDATE pack_questions SET
            order_no = ?, eq = ?, eq_html = ?, pattern = ?, instruction = ?, hint = ?,
            options_json = ?, answer_keys_json = ?, updated_at = ?
           WHERE id = ? AND pack_id = ?`,
          [
            orderNo, q.eq, q.eqHtml, q.pattern, q.instruction, q.hint,
            JSON.stringify(q.options || []), JSON.stringify(q.answerKeys || []),
            now, q.id, packId
          ]
        );
      } else {
        await this.db.run(
          `INSERT INTO pack_questions (
            id, pack_id, order_no, eq, eq_html, pattern, instruction, hint,
            options_json, answer_keys_json, correct_order_json, cards_json, decoys_json,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            q.id, packId, orderNo, q.eq, q.eqHtml, q.pattern, q.instruction, q.hint,
            JSON.stringify(q.options || []), JSON.stringify(q.answerKeys || []),
            '[]', '[]', '[]',
            now, now
          ]
        );
      }
    }
  }

  async findAll() {
    const [rows, questionsByPack] = await Promise.all([
      this.db.all('SELECT * FROM packs ORDER BY created_at ASC'),
      this._loadQuestionsByPack()
    ]);
    return rows.map((r) => this._mapPackRow(r, questionsByPack[r.id] || []));
  }

  async findById(id) {
    if (!id) return null;
    const [row, questionsByPack] = await Promise.all([
      this.db.get('SELECT * FROM packs WHERE id = ?', [id]),
      this._loadQuestionsByPack(id)
    ]);
    return this._mapPackRow(row, questionsByPack[id] || []);
  }

  async create(pack) {
    const now = Date.now();
    const questions = Array.isArray(pack.questions) && pack.questions.length > 0
      ? pack.questions
      : [{
          id: `${pack.id}_q1`,
          eq: pack.eq || '',
          eqHtml: pack.eqHtml || '',
          pattern: pack.pattern || '',
          instruction: pack.instruction || '',
          hint: pack.hint || '',
          options: pack.options || [],
          answerKeys: pack.answerKeys || []
        }];
    const primary = questions[0];

    await this.db.transaction(async () => {
      await this.db.run(
        `INSERT INTO packs (
          id, title, class_id, status, eq, eq_html, pattern, instruction, hint,
          options_json, answer_keys_json, correct_order_json, cards_json, decoys_json,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          pack.id, pack.title, pack.classId, pack.status,
          primary.eq, primary.eqHtml, primary.pattern, primary.instruction, primary.hint,
          JSON.stringify(primary.options || []), JSON.stringify(primary.answerKeys || []),
          '[]', '[]', '[]',
          now, now
        ]
      );
      await this._syncPackQuestions(pack.id, questions, now);
    });
    return this.findById(pack.id);
  }

  async update(id, pack) {
    const now = Date.now();
    const questions = Array.isArray(pack.questions) && pack.questions.length > 0
      ? pack.questions
      : [{
          id: `${id}_q1`,
          eq: pack.eq || '',
          eqHtml: pack.eqHtml || '',
          pattern: pack.pattern || '',
          instruction: pack.instruction || '',
          hint: pack.hint || '',
          options: pack.options || [],
          answerKeys: pack.answerKeys || []
        }];
    const primary = questions[0];

    await this.db.transaction(async () => {
      // Jangan timpa kolom lama (correct_order_json, cards_json, decoys_json) agar data lama tidak hilang diam-diam.
      await this.db.run(
        `UPDATE packs SET
          title = ?, class_id = ?, status = ?, eq = ?, eq_html = ?,
          pattern = ?, instruction = ?, hint = ?,
          options_json = ?, answer_keys_json = ?, updated_at = ?
         WHERE id = ?`,
        [
          pack.title, pack.classId, pack.status,
          primary.eq, primary.eqHtml, primary.pattern, primary.instruction, primary.hint,
          JSON.stringify(primary.options || []), JSON.stringify(primary.answerKeys || []),
          now, id
        ]
      );
      await this._syncPackQuestions(id, questions, now);
    });
    return this.findById(id);
  }

  async remove(id) {
    await this.db.run('DELETE FROM packs WHERE id = ?', [id]);
  }

  // Reset seluruh progres dan riwayat percobaan siswa untuk satu paket tanpa menghapus soal.
  async resetProgress(id) {
    await this.db.transaction(async () => {
      await this.db.run('DELETE FROM student_question_stats WHERE pack_id = ?', [id]);
      await this.db.run('DELETE FROM attempt_history WHERE pack_id = ?', [id]);
    });
  }
}

module.exports = PackRepository;
