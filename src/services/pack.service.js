/*
 * Project    : Monsakun
 * Filename   : pack.service.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Memvalidasi dan mengelola operasi baca, simpan, dan hapus paket soal oleh guru.
 */

'use strict';

const { ValidationError, ForbiddenError, NotFoundError } = require('../utils/errors');

const MIN_OPTIONS = 5;
const MAX_OPTIONS = 7;
const ANSWER_KEY_LENGTH = 3;
const MIN_QUESTIONS_PER_PACK = 5;
const MAX_QUESTIONS_PER_PACK = 10;

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Escape karakter HTML sebelum tanda `?` diganti menjadi span badge.
function buildEqHtml(eqVal) {
  const safe = escapeHtml(eqVal);
  return safe.replace('?', '<span class="inline-block bg-primary-container border-[3px] border-ink rounded-md px-3">?</span>');
}

// Validasi ketat hanya berlaku saat paket diterbitkan (status "Siap"); draf boleh belum lengkap.
function normalizeOptions(rawOptions, isStrict) {
  const arr = Array.isArray(rawOptions)
    ? rawOptions.map((item) => String(item ?? '').trim())
    : [];

  if (arr.length > MAX_OPTIONS) {
    throw new ValidationError(`Jumlah opsi maksimal ${MAX_OPTIONS}.`);
  }

  if (isStrict) {
    if (arr.length < MIN_OPTIONS) {
      throw new ValidationError(`Opsi belum lengkap (minimal ${MIN_OPTIONS} terisi).`);
    }
    const hasEmpty = arr.some((opt) => !opt);
    if (hasEmpty) {
      throw new ValidationError(`Opsi belum lengkap (minimal ${MIN_OPTIONS} terisi).`);
    }
  }

  return arr;
}

// Pastikan tiap kunci jawaban berisi 3 nomor opsi unik dalam rentang valid dan tanpa duplikat.
function normalizeAnswerKeys(rawKeys, optionCount, isStrict) {
  const list = Array.isArray(rawKeys) ? rawKeys : [];
  const cleaned = [];
  const seenSignatures = new Set();

  for (let i = 0; i < list.length; i++) {
    const rawKey = list[i];
    if (!Array.isArray(rawKey)) {
      if (isStrict) {
        throw new ValidationError(`Kunci jawaban #${i + 1} tidak valid.`);
      }
      continue;
    }

    const key = [];
    const seenInKey = new Set();
    for (const rawNum of rawKey) {
      const num = Number(rawNum);
      const validInt = Number.isInteger(num) && num >= 1 && num <= optionCount;
      if (!validInt) {
        if (isStrict) {
          throw new ValidationError(`Nomor opsi pada kunci jawaban #${i + 1} berada di luar rentang 1–${optionCount}.`);
        }
        continue;
      }
      if (seenInKey.has(num)) {
        if (isStrict) {
          throw new ValidationError(`Nomor ${num} tidak boleh muncul dua kali dalam kunci jawaban #${i + 1}.`);
        }
        continue;
      }
      seenInKey.add(num);
      key.push(num);
    }

    if (key.length === 0) {
      if (isStrict) {
        throw new ValidationError('Kunci jawaban belum diisi.');
      }
      continue;
    }

    if (key.length !== ANSWER_KEY_LENGTH) {
      if (isStrict) {
        throw new ValidationError(`Kunci jawaban #${i + 1} harus berisi tepat ${ANSWER_KEY_LENGTH} nomor opsi.`);
      }
      cleaned.push(key.slice(0, ANSWER_KEY_LENGTH));
      continue;
    }

    const signature = key.join(',');
    if (seenSignatures.has(signature)) {
      if (isStrict) {
        throw new ValidationError(`Kunci jawaban duplikat (${key.join(' → ')}) tidak diperbolehkan.`);
      }
      continue;
    }
    seenSignatures.add(signature);
    cleaned.push(key);
  }

  if (isStrict && cleaned.length === 0) {
    throw new ValidationError('Kunci jawaban belum diisi.');
  }

  return cleaned;
}

class PackService {
  constructor({ packRepo, classRepo }) {
    this.packRepo = packRepo;
    this.classRepo = classRepo;
  }

  async getPacksForClass({ classId, includeDrafts }) {
    const raw = await this.packRepo.findAll();
    const filtered = raw.filter((p) => {
      const matchClass = !classId || p.classId === classId;
      const matchStatus = Boolean(includeDrafts) || p.status === 'Siap';
      return matchClass && matchStatus;
    });
    if (filtered.length || !classId) return filtered;
    const cls = await this.classRepo.findByCodeOrId(classId);
    // Fallback ke paket milik guru seed jika kelas default belum punya paket sendiri.
    if (cls && cls.teacherId === 'teacher_ratna') {
      const ownedMap = await this.classRepo.findAllAsMap('teacher_ratna');
      return raw.filter((p) => Boolean(ownedMap[p.classId]) && (Boolean(includeDrafts) || p.status === 'Siap'));
    }
    return [];
  }

  async savePack({ session, id, title, classId, status, eq, pattern, instruction, hint, options, answerKeys, questions }) {
    if (!session || session.role !== 'teacher') {
      throw new ForbiddenError('Hanya guru yang dapat mengelola paket soal.');
    }

    const cleanStatus = status === 'Siap' ? 'Siap' : 'Draf';
    const isStrict = cleanStatus === 'Siap';

    // Verifikasi kepemilikan kelas agar guru tidak dapat mengubah paket milik guru lain.
    const cls = await this.classRepo.findByCodeOrId(classId || session.classId || '');
    if (!cls || cls.teacherId !== session.userId) {
      throw new ValidationError('Kelas paket soal tidak valid atau bukan milik Anda.');
    }
    const existing = id ? await this.packRepo.findById(id) : null;
    if (existing) {
      const existingCls = await this.classRepo.findByCodeOrId(existing.classId);
      if (existingCls && existingCls.teacherId !== session.userId) {
        throw new ForbiddenError('Anda tidak memiliki akses untuk mengubah paket soal ini.');
      }
    }

    let packId = existing ? existing.id : await this.packRepo.generateNextPackId();
    if (!existing) {
      while (await this.packRepo.findById(packId)) {
        const num = Number(packId.slice(1)) || 0;
        packId = 'P' + String(num + 1).padStart(3, '0');
      }
    }
    const rawQuestions = Array.isArray(questions) && questions.length > 0
      ? questions
      : [{ id: '', eq, pattern, instruction, hint, options, answerKeys }];

    if (rawQuestions.length > MAX_QUESTIONS_PER_PACK) {
      throw new ValidationError(`Maksimal ${MAX_QUESTIONS_PER_PACK} soal per paket.`);
    }

    const rawTitle = String(title ?? '').trim();
    if (isStrict && !rawTitle) {
      throw new ValidationError('Nama paket belum diisi.');
    }
    if (isStrict && rawQuestions.length < MIN_QUESTIONS_PER_PACK) {
      throw new ValidationError(`Paket minimal berisi ${MIN_QUESTIONS_PER_PACK} soal sebelum diterbitkan.`);
    }

    const existingQuestionIds = new Set(
      (existing && Array.isArray(existing.questions) ? existing.questions : []).map((q) => q.id)
    );
    const newQuestionCount = rawQuestions.filter((rawQ) => {
      const rawId = String((rawQ && rawQ.id) || '').trim();
      return !rawId || !existingQuestionIds.has(rawId);
    }).length;
    const nextQuestionIds = newQuestionCount > 0
      ? await this.packRepo.generateNextQuestionIds(newQuestionCount)
      : [];
    let nextQCursor = 0;

    const cleanQuestions = rawQuestions.map((rawQ, idx) => {
      const qNum = idx + 1;
      const prefix = `Soal #${qNum}: `;
      const qEq = String((rawQ && rawQ.eq) || '').trim();
      if (isStrict && !qEq) {
        throw new ValidationError(`${prefix}Persamaan target belum diisi.`);
      }
      let cleanOptions;
      let cleanAnswerKeys;
      try {
        cleanOptions = normalizeOptions(rawQ && rawQ.options, isStrict);
        cleanAnswerKeys = normalizeAnswerKeys(rawQ && rawQ.answerKeys, cleanOptions.length, isStrict);
      } catch (err) {
        if (err instanceof ValidationError) {
          throw new ValidationError(`${prefix}${err.message}`);
        }
        throw err;
      }

      const rawId = String((rawQ && rawQ.id) || '').trim();
      const qId = rawId && existingQuestionIds.has(rawId)
        ? rawId
        : nextQuestionIds[nextQCursor++];
      const qInstruction = String((rawQ && rawQ.instruction) || '').trim();
      return {
        id: qId,
        orderNo: qNum,
        eq: qEq,
        eqHtml: buildEqHtml(qEq),
        pattern: String((rawQ && rawQ.pattern) || pattern || '').trim() || 'Penjumlahan gabung (a + b = ?)',
        instruction: qInstruction,
        hint: String((rawQ && rawQ.hint) || qInstruction || '').trim(),
        options: cleanOptions,
        answerKeys: cleanAnswerKeys
      };
    });

    const primary = cleanQuestions[0];
    const cleanTitle = rawTitle || (existing ? existing.title : 'Paket tanpa nama') || 'Paket tanpa nama';

    const packData = {
      id: packId,
      title: cleanTitle,
      classId: cls.id,
      status: cleanStatus,
      eq: primary.eq,
      eqHtml: primary.eqHtml,
      pattern: primary.pattern,
      instruction: primary.instruction,
      hint: primary.hint,
      options: primary.options,
      answerKeys: primary.answerKeys,
      questions: cleanQuestions
    };

    return existing
      ? this.packRepo.update(existing.id, packData)
      : this.packRepo.create(packData);
  }

  async deletePack({ session, packId }) {
    if (!session || session.role !== 'teacher') {
      throw new ForbiddenError('Hanya guru yang dapat menghapus paket soal.');
    }
    const existing = await this.packRepo.findById(packId);
    if (!existing) {
      throw new NotFoundError('Paket soal tidak ditemukan.');
    }
    const existingCls = await this.classRepo.findByCodeOrId(existing.classId);
    if (existingCls && existingCls.teacherId !== session.userId) {
      throw new ForbiddenError('Anda tidak memiliki akses untuk menghapus paket soal ini.');
    }
    await this.packRepo.remove(packId);
    return { deletedId: packId };
  }

  // Reset seluruh progres siswa pada paket agar bisa dikerjakan ulang dari awal.
  async resetPackProgress({ session, packId }) {
    if (!session || session.role !== 'teacher') {
      throw new ForbiddenError('Hanya guru yang dapat mereset progres paket soal.');
    }
    const existing = await this.packRepo.findById(packId);
    if (!existing) {
      throw new NotFoundError('Paket soal tidak ditemukan.');
    }
    const existingCls = await this.classRepo.findByCodeOrId(existing.classId);
    if (existingCls && existingCls.teacherId !== session.userId) {
      throw new ForbiddenError('Anda tidak memiliki akses untuk mereset paket soal ini.');
    }
    await this.packRepo.resetProgress(packId);
    return { resetId: packId };
  }
}

module.exports = PackService;
