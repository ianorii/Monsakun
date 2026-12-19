'use strict';

const { ValidationError, NotFoundError } = require('../utils/errors');
const {
  PENALTY_PER_WRONG_ATTEMPT,
  calculatePackScoring,
} = require('../utils/scoring');

function isNewFormatQuestion(q) {
  return Boolean(
    q &&
    Array.isArray(q.options) &&
    q.options.length > 0 &&
    Array.isArray(q.answerKeys) &&
    q.answerKeys.length > 0
  );
}

/**
 * Layer 2 (Business Logic): Server-side CP penalty grading.
 * Every wrong attempt adds +PENALTY_PER_WRONG_ATTEMPT (10).
 * Correct questions are locked and reject further attempts.
 */
class PuzzleService {
  constructor({ db, packRepo, studentRepo }) {
    this.db = db;
    this.packRepo = packRepo;
    this.studentRepo = studentRepo;
  }

  async evaluateAttempt({ session, packId, questionId, slotCardIds, elapsedSec, isDemo, isPreview }) {
    const pack = await this.packRepo.findById(packId);
    if (!pack) {
      throw new NotFoundError('Paket soal tidak ditemukan.');
    }

    const packQuestions = Array.isArray(pack.questions) && pack.questions.length > 0
      ? pack.questions
      : [Object.assign({ id: `${pack.id}_q1`, orderNo: 1 }, pack)];
    const targetQuestion = questionId
      ? (packQuestions.find((q) => q.id === questionId) || null)
      : packQuestions[0];
    if (!targetQuestion) {
      throw new NotFoundError('Soal tidak ditemukan di paket ini.');
    }

    const targetQId = targetQuestion.id;
    const questionLabel = packQuestions.length > 1
      ? `${pack.title} (Soal ${targetQuestion.orderNo || 1}/${packQuestions.length}) · ${targetQuestion.eq}`
      : `${pack.title} · ${targetQuestion.eq}`;
    const durationSec = Math.max(5, Number(elapsedSec) || 60);
    const useNewFormat = isNewFormatQuestion(targetQuestion);

    const role = (session && session.role) || 'guest';
    const persistStudent = role === 'student' && session.userId && !isDemo && !isPreview;

    // Cek penguncian soal & paket sebelum menilai (hanya untuk siswa yang tersimpan).
    let existingAttempts = [];
    if (persistStudent) {
      existingAttempts = await this.studentRepo.getScoringAttempts(session.userId, pack.id);
      const currentScoring = calculatePackScoring({ pack, attempts: existingAttempts });
      if (currentScoring.isCompleted) {
        throw new ValidationError('Paket ini sudah selesai dan tidak dapat dijawab ulang.');
      }
      const qState = currentScoring.questionStates[targetQId];
      if (qState && qState.isSolved) {
        throw new ValidationError('Soal ini sudah benar dan terkunci.');
      }
    }

    let isCorrect = false;
    let submittedAnswer = [];
    let slotTexts = [];

    if (useNewFormat) {
      const submitted = Array.isArray(slotCardIds)
        ? slotCardIds.filter((v) => v !== null && v !== undefined && v !== '')
        : [];
      if (submitted.length !== 3) {
        throw new ValidationError('Pasang tepat 3 opsi sebelum diperiksa ya!');
      }

      const optionCount = targetQuestion.options.length;
      const seen = new Set();
      for (const raw of submitted) {
        const num = Number(raw);
        if (!Number.isInteger(num) || num < 1 || num > optionCount) {
          throw new ValidationError(`Pilihan opsi berada di luar rentang 1–${optionCount}.`);
        }
        if (seen.has(num)) {
          throw new ValidationError(`Opsi ${num} tidak boleh dipilih dua kali.`);
        }
        seen.add(num);
        submittedAnswer.push(num);
      }

      slotTexts = submittedAnswer.map((num) => String(targetQuestion.options[num - 1] || ''));
      isCorrect = targetQuestion.answerKeys.some(
        (key) =>
          Array.isArray(key) &&
          key.length === submittedAnswer.length &&
          key.every((num, idx) => Number(num) === submittedAnswer[idx])
      );
    } else {
      if (!Array.isArray(slotCardIds) || slotCardIds.length !== 3 || slotCardIds.some((id) => !id)) {
        throw new ValidationError('Pasang 3 kartu cerita dulu sebelum diperiksa ya!');
      }
      submittedAnswer = slotCardIds.slice();
      const allCards = (targetQuestion.cards || []).concat(targetQuestion.decoys || []);
      slotTexts = slotCardIds.map((cid) => {
        const found = allCards.find((c) => c.id === cid);
        return found ? found.text : '';
      });
      isCorrect =
        slotCardIds[0] === targetQuestion.correctOrder[0] &&
        slotCardIds[1] === targetQuestion.correctOrder[1] &&
        slotCardIds[2] === targetQuestion.correctOrder[2];
    }

    const penaltyAdded = isCorrect ? 0 : PENALTY_PER_WRONG_ATTEMPT;
    const prevQAttempts = existingAttempts.filter((a) => a.questionId === targetQId);
    const attemptNo = prevQAttempts.length + 1;

    if (!persistStudent) {
      const feedback = isCorrect
        ? (isPreview || role === 'teacher'
            ? 'Pratinjau Benar! Jawaban cocok (tidak disimpan).'
            : 'Hebat! Jawabanmu benar.')
        : 'Belum tepat, coba lagi';
      return {
        isCorrect,
        locked: isCorrect,
        penaltyAdded,
        questionId: targetQId,
        submittedAnswer,
        feedback,
        student: null
      };
    }

    let nextScoring = null;
    let updatedStudent = null;
    const now = Date.now();

    await this.db.transaction(async () => {
      const student = await this.studentRepo.findById(session.userId, false);
      if (!student) return;

      await this.studentRepo.addHistory(student.id, {
        packId: pack.id,
        questionId: targetQId,
        attemptNo,
        answer: submittedAnswer,
        isCorrect,
        time: 'Baru saja',
        pack: questionLabel,
        pattern: targetQuestion.pattern || pack.pattern || '',
        tries: `Ke-${attemptNo}`,
        result: isCorrect ? 'Tepat' : 'Salah',
        createdAt: now
      });

      const allAttempts = existingAttempts.concat([{
        id: now,
        packId: pack.id,
        questionId: targetQId,
        attemptNo,
        answer: submittedAnswer,
        isCorrect,
        createdAt: now
      }]);
      nextScoring = calculatePackScoring({ pack, attempts: allAttempts });
      const qState = nextScoring.questionStates[targetQId] || {};

      await this.studentRepo.upsertQuestionStat(student.id, targetQId, pack.id, {
        points: isCorrect ? nextScoring.score : 0,
        accuracy: qState.firstTryCorrect ? 100 : 0,
        bestTimeSec: durationSec,
        attempts: qState.attemptsCount || attemptNo,
        solved: isCorrect
      });

      await this.studentRepo.upsertPackStat(student.id, pack.id, {
        points: nextScoring.isCompleted ? nextScoring.score : 0,
        accuracy: nextScoring.accuracy,
        bestTimeSec: durationSec,
        attempts: allAttempts.length,
        solved: nextScoring.isCompleted,
        completedAt: nextScoring.completedAt
      });

      const misc = Object.assign({ direction: 0, order: 0, character: 0 }, student.misconceptions || {});
      if (!isCorrect) misc.order += 1;

      await this.studentRepo.updateProgress(student.id, {
        doneCount: nextScoring.correctCount,
        accuracy: nextScoring.accuracy,
        weeklyPoints: nextScoring.isCompleted ? nextScoring.score : (student.weeklyPoints || 0),
        totalPoints: nextScoring.isCompleted ? nextScoring.score : (student.totalPoints || 0),
        avgTimeSec: Math.round(((student.avgTimeSec || durationSec) + durationSec) / 2),
        consecutiveFails: isCorrect ? 0 : (student.consecutiveFails || 0) + 1,
        misconceptions: misc,
        lastAttempt: {
          packTitle: questionLabel,
          eq: targetQuestion.eq,
          statusLabel: isCorrect ? 'Tepat' : 'Salah',
          wrongSlotIndex: -1,
          slots: slotTexts
        }
      });

      updatedStudent = await this.studentRepo.findById(student.id, false);
    });

    const feedback = isCorrect
      ? (nextScoring && nextScoring.isCompleted
          ? 'Hebat! Semua soal dalam paket sudah selesai!'
          : 'Hebat! Jawabanmu benar.')
      : 'Belum tepat, coba lagi';

    return {
      isCorrect,
      locked: isCorrect,
      penaltyAdded,
      penalty: nextScoring ? nextScoring.penalty : 0,
      accuracy: nextScoring ? nextScoring.accuracy : 0,
      score: nextScoring ? nextScoring.score : 0,
      status: nextScoring ? nextScoring.status : 'Sedang mengerjakan',
      isCompleted: Boolean(nextScoring && nextScoring.isCompleted),
      correctCount: nextScoring ? nextScoring.correctCount : 0,
      totalQuestions: nextScoring ? nextScoring.totalQuestions : packQuestions.length,
      questionId: targetQId,
      submittedAnswer,
      scoring: nextScoring,
      feedback,
      student: updatedStudent
    };
  }
}

module.exports = PuzzleService;
