/*
 * Project    : Monsakun
 * Filename   : leaderboard.service.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Menghitung papan peringkat keseluruhan dan per paket soal berdasarkan kelas aktif.
 */

'use strict';

const {
  calculatePackScoring,
  calculateOverallScoring,
  compareRankingRows,
} = require('../utils/scoring');

// Hanya siswa yang sudah menuntaskan paket yang dimasukkan ke peringkat.
class LeaderboardService {
  constructor({ studentRepo, packRepo, classRepo }) {
    this.studentRepo = studentRepo;
    this.packRepo = packRepo;
    this.classRepo = classRepo;
  }

  async getLeaderboard({ session, classId, packId }) {
    // Batasi targetClass sesuai keanggotaan approved (siswa) atau kelas milik sendiri (guru).
    let targetClass = classId || '';
    if (session && session.role === 'student' && session.userId) {
      const currentStu = await this.studentRepo.findById(session.userId, false);
      const approved = currentStu ? (currentStu.memberships || []).filter((m) => m.status === 'approved') : [];
      if (classId) {
        if (!approved.some((m) => m.classId === classId)) {
          return [];
        }
        targetClass = classId;
      } else if (session.classId && approved.some((m) => m.classId === session.classId)) {
        targetClass = session.classId;
      } else if (approved.length > 0) {
        targetClass = approved[0].classId;
      } else {
        targetClass = '';
      }
    } else if (session && session.role === 'teacher' && session.userId && this.classRepo) {
      const owned = await this.classRepo.findByTeacherId(session.userId);
      const ownedIds = new Set(owned.map((c) => c.id));
      if (!targetClass) {
        targetClass = (session.classId && ownedIds.has(session.classId)) ? session.classId : (owned[0] ? owned[0].id : '');
      } else if (!ownedIds.has(targetClass)) {
        return [];
      }
    } else if (!targetClass) {
      targetClass = '2A';
    }

    if (!targetClass) {
      return [];
    }

    const approved = await this.studentRepo.findAllHydrated({ classId: targetClass, status: 'approved' });
    const allPacks = await this.packRepo.findAll();
    const classPacks = allPacks.filter((p) => p.classId === targetClass && p.status === 'Siap');
    const totalPublishedPacks = classPacks.length;
    const isPack = Boolean(packId && packId !== 'all' && packId !== 'weekly');

    // Mode keseluruhan: hanya sertakan siswa dengan minimal satu paket tuntas.
    if (!isPack) {
      return approved
        .map((s) => {
          const ov = calculateOverallScoring({ packs: classPacks, attempts: s.scoringAttempts || [] });
          if (ov.completedPacksCount === 0) return null;
          return Object.assign({}, s, {
            teacherNote: '',
            score: ov.totalScore,
            penalty: ov.totalPenalty,
            accuracy: ov.avgAccuracy !== null ? ov.avgAccuracy : 0,
            completedAt: ov.lastCompletedAt,
            completedPacksCount: ov.completedPacksCount,
            totalPublishedPacks,
            _displayScore: ov.totalScore,
            _displayPenalty: ov.totalPenalty,
            _displayAccuracy: ov.avgAccuracy !== null ? ov.avgAccuracy : 0,
          });
        })
        .filter(Boolean)
        .sort(compareRankingRows);
    }

    // Mode per paket: hanya sertakan siswa yang sudah menyelesaikan paket target.
    const targetPack = classPacks.find((p) => p.id === packId);
    if (!targetPack) return [];

    return approved
      .map((s) => {
        const sc = calculatePackScoring({ pack: targetPack, attempts: s.scoringAttempts || [] });
        if (!sc.isCompleted) return null;
        return Object.assign({}, s, {
          teacherNote: '',
          score: sc.score,
          penalty: sc.penalty,
          accuracy: sc.accuracy,
          completedAt: sc.completedAt,
          _displayScore: sc.score,
          _displayPenalty: sc.penalty,
          _displayAccuracy: sc.accuracy,
        });
      })
      .filter(Boolean)
      .sort(compareRankingRows);
  }
}

module.exports = LeaderboardService;
