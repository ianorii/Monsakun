'use strict';

const { ValidationError, NotFoundError } = require('../utils/errors');

function isNewFormatPack(pack) {
  return Boolean(
    pack &&
    Array.isArray(pack.options) &&
    pack.options.length > 0 &&
    Array.isArray(pack.answerKeys) &&
    pack.answerKeys.length > 0
  );
}

/**
 * Layer 2 (Business Logic): Evaluates story arrangements (supporting both new
 * `options` + multi `answerKeys` format and legacy 3-card format), diagnoses
 * misconceptions, awards points, and persists student mastery progress atomically.
 */
class PuzzleService {
  constructor({ db, packRepo, studentRepo }) {
    this.db = db;
    this.packRepo = packRepo;
    this.studentRepo = studentRepo;
  }

  async evaluateAttempt({ session, packId, questionId, slotCardIds, attemptsCount, elapsedSec, isDemo, isPreview }) {
    const pack = await this.packRepo.findById(packId);
    if (!pack) {
      throw new NotFoundError('Paket soal tidak ditemukan.');
    }

    const packQuestions = Array.isArray(pack.questions) && pack.questions.length > 0
      ? pack.questions
      : [Object.assign({ id: `${pack.id}_q1`, orderNo: 1 }, pack)];
    const targetQuestion = questionId
      ? (packQuestions.find((q) => q.id === questionId) || packQuestions[0])
      : packQuestions[0];
    const targetQId = targetQuestion.id;
    const questionLabel = packQuestions.length > 1
      ? `${pack.title} (Soal ${targetQuestion.orderNo || 1}/${packQuestions.length}) · ${targetQuestion.eq}`
      : `${pack.title} · ${targetQuestion.eq}`;

    const attempts = Math.max(1, Number(attemptsCount) || 1);
    const durationSec = Math.max(5, Number(elapsedSec) || 60);
    const useNewFormat = isNewFormatPack(targetQuestion);

    let isCorrect = false;
    let slotTexts = [];
    let decoyHit = null;
    let wrongSlotIdx = -1;
    let diagMsg = '';

    if (useNewFormat) {
      const submitted = Array.isArray(slotCardIds)
        ? slotCardIds.filter((v) => v !== null && v !== undefined && v !== '')
        : [];
      if (submitted.length !== 3) {
        throw new ValidationError('Pasang tepat 3 opsi sebelum diperiksa ya!');
      }

      const optionCount = targetQuestion.options.length;
      const submittedNums = [];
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
        submittedNums.push(num);
      }

      slotTexts = submittedNums.map((num) => String(targetQuestion.options[num - 1] || ''));
      isCorrect = targetQuestion.answerKeys.some(
        (key) =>
          Array.isArray(key) &&
          key.length === submittedNums.length &&
          key.every((num, idx) => Number(num) === submittedNums[idx])
      );

      if (!isCorrect) {
        const firstKey = targetQuestion.answerKeys.find((k) => Array.isArray(k) && k.length > 0) || [];
        for (let si = 0; si < Math.max(submittedNums.length, firstKey.length); si++) {
          if (submittedNums[si] !== Number(firstKey[si])) {
            wrongSlotIdx = si;
            break;
          }
        }
        if (wrongSlotIdx === -1) wrongSlotIdx = 0;
        diagMsg = `Urutan jawaban belum tepat di posisi ${wrongSlotIdx + 1}. Periksa kembali pilihanmu dan coba lagi!`;
      }
    } else {
      if (!Array.isArray(slotCardIds) || slotCardIds.length !== 3 || slotCardIds.some((id) => !id)) {
        throw new ValidationError('Pasang 3 kartu cerita dulu sebelum diperiksa ya!');
      }
      const allCards = (targetQuestion.cards || []).concat(targetQuestion.decoys || []);
      slotTexts = slotCardIds.map((cid) => {
        const found = allCards.find((c) => c.id === cid);
        return found ? found.text : '';
      });

      isCorrect =
        slotCardIds[0] === targetQuestion.correctOrder[0] &&
        slotCardIds[1] === targetQuestion.correctOrder[1] &&
        slotCardIds[2] === targetQuestion.correctOrder[2];

      if (!isCorrect) {
        for (let si = 0; si < 3; si++) {
          const sid = slotCardIds[si];
          const foundDecoy = (targetQuestion.decoys || []).find((d) => d.id === sid);
          if (foundDecoy) {
            decoyHit = foundDecoy;
            wrongSlotIdx = si;
            break;
          }
          if (sid !== targetQuestion.correctOrder[si] && wrongSlotIdx === -1) {
            wrongSlotIdx = si;
          }
        }
        diagMsg = decoyHit && decoyHit.feedback
          ? decoyHit.feedback
          : `Urutan kartu di posisi ${wrongSlotIdx + 1} belum tepat. Periksa alur awal → perubahan → hasil.`;
      }
    }

    const role = (session && session.role) || 'guest';
    const persistStudent = role === 'student' && session.userId && !isDemo && !isPreview;

    if (isCorrect) {
      let earned = 0;
      let feedbackMessage = '';
      let updatedStudent = null;

      if (isDemo || role === 'guest') {
        feedbackMessage = `Hebat! Ceritamu pas dengan ${targetQuestion.eq}. (Mode Demo: daftar untuk menyimpan poin!)`;
      } else if (isPreview || role === 'teacher') {
        feedbackMessage = `Pratinjau Benar! Cerita cocok dengan ${targetQuestion.eq} (tidak memengaruhi peringkat).`;
      } else if (persistStudent) {
        await this.db.transaction(async () => {
          const student = await this.studentRepo.findById(session.userId, false);
          if (!student) return;

          const prevPackStat = (student.packStats && student.packStats[pack.id]) || {
            points: 0,
            accuracy: 0,
            bestTimeSec: 999,
            attempts: 0,
            solved: false
          };
          const prevQStat = (student.questionStats && student.questionStats[targetQId]) || {
            points: 0,
            accuracy: 0,
            bestTimeSec: 999,
            attempts: 0,
            solved: false
          };
          const alreadySolved = Boolean(
            prevQStat.solved ||
            (packQuestions.length === 1 && prevPackStat.solved)
          );

          if (alreadySolved) {
            earned = 0;
            feedbackMessage = 'Hebat! Kamu sudah pernah menuntaskan soal ini.';
          } else {
            earned = attempts === 1 ? 100 : (attempts === 2 ? 70 : 40);
            feedbackMessage = `Hebat! Ceritamu pas dengan ${targetQuestion.eq} (+${earned} poin)!`;
          }

          const qAcc = attempts === 1 ? 100 : (attempts === 2 ? 85 : 70);
          const qPts = earned > 0 ? earned : (attempts === 1 ? 100 : 80);

          await this.studentRepo.upsertQuestionStat(student.id, targetQId, pack.id, {
            points: Math.max(prevQStat.points || 0, qPts),
            accuracy: Math.max(prevQStat.accuracy || 0, qAcc),
            bestTimeSec: Math.min(prevQStat.bestTimeSec || 999, durationSec),
            attempts: (prevQStat.attempts || 0) + 1,
            solved: true
          });

          const qStatsMap = Object.assign({}, student.questionStats || {}, {
            [targetQId]: { solved: true }
          });
          const allQuestionsSolved = packQuestions.every(
            (q) => Boolean(qStatsMap[q.id] && qStatsMap[q.id].solved)
          );
          const newlySolvedPack = !prevPackStat.solved && allQuestionsSolved;

          const nextDone = newlySolvedPack
            ? Math.min(student.totalCount || 15, (student.doneCount || 0) + 1)
            : (student.doneCount || 0);
          const nextAcc = alreadySolved
            ? student.accuracy
            : Math.min(100, Math.round(((student.accuracy || 80) * 0.85) + (attempts === 1 ? 15 : 10)));
          const nextAvgTime = alreadySolved
            ? student.avgTimeSec
            : Math.round(((student.avgTimeSec || 80) + durationSec) / 2);

          await this.studentRepo.updateProgress(student.id, {
            doneCount: nextDone,
            accuracy: nextAcc,
            weeklyPoints: (student.weeklyPoints || 0) + earned,
            totalPoints: (student.totalPoints || 0) + earned,
            avgTimeSec: nextAvgTime,
            consecutiveFails: 0,
            misconceptions: student.misconceptions || { direction: 0, order: 0, character: 0 },
            lastAttempt: {
              packTitle: questionLabel,
              eq: targetQuestion.eq,
              statusLabel: 'Tepat',
              wrongSlotIndex: -1,
              slots: slotTexts
            }
          });

          await this.studentRepo.upsertPackStat(student.id, pack.id, {
            points: (prevPackStat.points || 0) + earned,
            accuracy: Math.max(prevPackStat.accuracy || 0, qAcc),
            bestTimeSec: Math.min(prevPackStat.bestTimeSec || 999, durationSec),
            attempts: (prevPackStat.attempts || 0) + 1,
            solved: Boolean(prevPackStat.solved || allQuestionsSolved)
          });

          await this.studentRepo.addHistory(student.id, {
            packId: pack.id,
            questionId: targetQId,
            time: 'Baru saja',
            pack: questionLabel,
            pattern: targetQuestion.pattern || pack.pattern,
            tries: `${attempts} kali`,
            result: 'Tepat'
          });

          updatedStudent = await this.studentRepo.findById(student.id, false);
        });
      }

      return {
        isCorrect: true,
        earned,
        wrongSlotIndex: -1,
        feedback: feedbackMessage,
        student: updatedStudent
      };
    }

    let updatedStudent = null;
    if (persistStudent) {
      await this.db.transaction(async () => {
        const student = await this.studentRepo.findById(session.userId, false);
        if (!student) return;

        const misc = Object.assign({ direction: 0, order: 0, character: 0 }, student.misconceptions || {});
        if (decoyHit && decoyHit.id === 'd1') {
          misc.direction += 1;
        } else if (decoyHit) {
          misc.character += 1;
        } else {
          misc.order += 1;
        }

        await this.studentRepo.updateProgress(student.id, {
          doneCount: student.doneCount || 0,
          accuracy: Math.max(20, (student.accuracy || 75) - 4),
          weeklyPoints: student.weeklyPoints || 0,
          totalPoints: student.totalPoints || 0,
          avgTimeSec: student.avgTimeSec || 0,
          consecutiveFails: (student.consecutiveFails || 0) + 1,
          misconceptions: misc,
          lastAttempt: {
            packTitle: questionLabel,
            eq: targetQuestion.eq,
            statusLabel: useNewFormat
              ? 'Salah: urutan opsi'
              : `Salah: ${decoyHit ? 'kartu pengecoh' : 'urutan kartu'}`,
            wrongSlotIndex: wrongSlotIdx,
            slots: slotTexts
          }
        });

        const prevQStat = (student.questionStats && student.questionStats[targetQId]) || {
          points: 0,
          accuracy: 0,
          bestTimeSec: 999,
          attempts: 0,
          solved: false
        };
        await this.studentRepo.upsertQuestionStat(student.id, targetQId, pack.id, {
          points: prevQStat.points || 0,
          accuracy: prevQStat.accuracy || 0,
          bestTimeSec: prevQStat.bestTimeSec || 999,
          attempts: (prevQStat.attempts || 0) + 1,
          solved: Boolean(prevQStat.solved)
        });

        const prevStat = (student.packStats && student.packStats[pack.id]) || {
          points: 0,
          accuracy: 0,
          bestTimeSec: 999,
          attempts: 0,
          solved: false
        };
        await this.studentRepo.upsertPackStat(student.id, pack.id, {
          points: prevStat.points || 0,
          accuracy: prevStat.accuracy || 0,
          bestTimeSec: prevStat.bestTimeSec || 999,
          attempts: (prevStat.attempts || 0) + 1,
          solved: Boolean(prevStat.solved)
        });

        await this.studentRepo.addHistory(student.id, {
          packId: pack.id,
          questionId: targetQId,
          time: 'Baru saja',
          pack: questionLabel,
          pattern: targetQuestion.pattern || pack.pattern,
          tries: `${attempts} kali`,
          result: 'Perlu Ulasan'
        });

        updatedStudent = await this.studentRepo.findById(student.id, false);
      });
    }

    return {
      isCorrect: false,
      earned: 0,
      wrongSlotIndex: wrongSlotIdx,
      feedback: diagMsg,
      student: updatedStudent
    };
  }
}

module.exports = PuzzleService;
