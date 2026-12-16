'use strict';

/**
 * Layer 2 (Business Logic): Computes class-scoped weekly and pack-specific leaderboards.
 */
class LeaderboardService {
  constructor({ studentRepo, packRepo, classRepo }) {
    this.studentRepo = studentRepo;
    this.packRepo = packRepo;
    this.classRepo = classRepo;
  }

  async getLeaderboard({ session, classId, packId }) {
    let targetClass = classId || '';
    if (session && session.role === 'student' && session.userId) {
      const currentStu = await this.studentRepo.findById(session.userId, false);
      const approved = currentStu ? (currentStu.memberships || []).filter((m) => m.status === 'approved') : [];
      if (session.classId && approved.some((m) => m.classId === session.classId)) {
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
    const isPack = Boolean(packId && packId !== 'all' && packId !== 'weekly');

    if (!isPack) {
      return approved
        .map((s) => Object.assign({}, s, {
          teacherNote: '',
          _displayPoints: s.weeklyPoints || 0,
          _displayAccuracy: s.accuracy || 0,
          _packSolved: (s.doneCount || 0) > 0
        }))
        .sort((a, b) => {
          if (b._displayPoints !== a._displayPoints) return b._displayPoints - a._displayPoints;
          if (b._displayAccuracy !== a._displayAccuracy) return b._displayAccuracy - a._displayAccuracy;
          return (a.avgTimeSec || 999) - (b.avgTimeSec || 999);
        });
    }

    return approved
      .map((s) => {
        const stat = (s.packStats && s.packStats[packId]) ? s.packStats[packId] : null;
        return Object.assign({}, s, {
          teacherNote: '',
          _displayPoints: stat ? (stat.points || 0) : 0,
          _displayAccuracy: stat ? (stat.accuracy || 0) : 0,
          _packTimeSec: stat ? (stat.bestTimeSec || 999) : 999,
          _packSolved: Boolean(stat && stat.solved)
        });
      })
      .sort((a, b) => {
        if (b._displayPoints !== a._displayPoints) return b._displayPoints - a._displayPoints;
        if (b._displayAccuracy !== a._displayAccuracy) return b._displayAccuracy - a._displayAccuracy;
        if (a._packSolved !== b._packSolved) return a._packSolved ? -1 : 1;
        return a._packTimeSec - b._packTimeSec;
      });
  }
}

module.exports = LeaderboardService;
