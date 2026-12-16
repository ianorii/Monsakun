'use strict';

const { ValidationError, NotFoundError } = require('../utils/errors');

/**
 * Layer 2 (Business Logic): Evaluates 3-card story arrangements, diagnoses misconceptions,
 * awards points, and persists student mastery progress atomically.
 */
class PuzzleService {
  constructor({ db, packRepo, studentRepo }) {
    this.db = db;
    this.packRepo = packRepo;
    this.studentRepo = studentRepo;
  }

  async evaluateAttempt({ session, packId, slotCardIds, attemptsCount, elapsedSec, isDemo, isPreview }) {
    if (!Array.isArray(slotCardIds) || slotCardIds.length !== 3 || slotCardIds.some((id) => !id)) {
      throw new ValidationError('Pasang 3 kartu cerita dulu sebelum diperiksa ya!');
    }
    const pack = await this.packRepo.findById(packId);
    if (!pack) {
      throw new NotFoundError('Paket soal tidak ditemukan.');
    }

    const attempts = Math.max(1, Number(attemptsCount) || 1);
    const durationSec = Math.max(5, Number(elapsedSec) || 60);
    const allCards = (pack.cards || []).concat(pack.decoys || []);
    const slotTexts = slotCardIds.map((cid) => {
      const found = allCards.find((c) => c.id === cid);
      return found ? found.text : '';
    });

    const isCorrect =
      slotCardIds[0] === pack.correctOrder[0] &&
      slotCardIds[1] === pack.correctOrder[1] &&
      slotCardIds[2] === pack.correctOrder[2];

    const role = (session && session.role) || 'guest';
    const persistStudent = role === 'student' && session.userId && !isDemo && !isPreview;

    if (isCorrect) {
      let earned = 0;
      let feedbackMessage = '';
      let updatedStudent = null;

      if (isDemo || role === 'guest') {
        feedbackMessage = `Hebat! Ceritamu pas dengan ${pack.eq}. (Mode Demo: daftar untuk menyimpan poin!)`;
      } else if (isPreview || role === 'teacher') {
        feedbackMessage = `Pratinjau Benar! Cerita cocok dengan ${pack.eq} (tidak memengaruhi peringkat).`;
      } else if (persistStudent) {
        await this.db.transaction(async () => {
          const student = await this.studentRepo.findById(session.userId, false);
          if (!student) return;

          const prevStat = (student.packStats && student.packStats[pack.id]) || {
            points: 0,
            accuracy: 0,
            bestTimeSec: 999,
            attempts: 0,
            solved: false
          };
          const alreadySolved = Boolean(
            prevStat.solved || (student.solvedProblemIds && student.solvedProblemIds.indexOf(pack.id) !== -1)
          );

          if (alreadySolved) {
            earned = 0;
            feedbackMessage = 'Hebat! Kamu sudah pernah menuntaskan soal ini.';
          } else {
            earned = attempts === 1 ? 100 : (attempts === 2 ? 70 : 40);
            feedbackMessage = `Hebat! Ceritamu pas dengan ${pack.eq} (+${earned} poin)!`;
          }

          const nextDone = alreadySolved
            ? student.doneCount
            : Math.min(student.totalCount || 15, (student.doneCount || 0) + 1);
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
              packTitle: `${pack.title} · ${pack.eq}`,
              eq: pack.eq,
              statusLabel: 'Tepat',
              wrongSlotIndex: -1,
              slots: slotTexts
            }
          });

          const packAcc = attempts === 1 ? 100 : (attempts === 2 ? 85 : 70);
          const packPts = earned > 0 ? earned : (attempts === 1 ? 100 : 80);
          await this.studentRepo.upsertPackStat(student.id, pack.id, {
            points: Math.max(prevStat.points || 0, packPts),
            accuracy: Math.max(prevStat.accuracy || 0, packAcc),
            bestTimeSec: Math.min(prevStat.bestTimeSec || 999, durationSec),
            attempts: (prevStat.attempts || 0) + 1,
            solved: true
          });

          await this.studentRepo.addHistory(student.id, {
            packId: pack.id,
            time: 'Baru saja',
            pack: `${pack.title} · ${pack.eq}`,
            pattern: pack.pattern,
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

    // Incorrect arrangement: run decoy & ordering diagnostic
    let decoyHit = null;
    let wrongSlotIdx = -1;
    for (let si = 0; si < 3; si++) {
      const sid = slotCardIds[si];
      const foundDecoy = (pack.decoys || []).find((d) => d.id === sid);
      if (foundDecoy) {
        decoyHit = foundDecoy;
        wrongSlotIdx = si;
        break;
      }
      if (sid !== pack.correctOrder[si] && wrongSlotIdx === -1) {
        wrongSlotIdx = si;
      }
    }

    const diagMsg = decoyHit && decoyHit.feedback
      ? decoyHit.feedback
      : `Urutan kartu di posisi ${wrongSlotIdx + 1} belum tepat. Periksa alur awal → perubahan → hasil.`;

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
            packTitle: `${pack.title} · ${pack.eq}`,
            eq: pack.eq,
            statusLabel: `Salah: ${decoyHit ? 'kartu pengecoh' : 'urutan kartu'}`,
            wrongSlotIndex: wrongSlotIdx,
            slots: slotTexts
          }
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
          time: 'Baru saja',
          pack: `${pack.title} · ${pack.eq}`,
          pattern: pack.pattern,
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
