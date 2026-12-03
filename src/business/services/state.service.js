'use strict';

const { getMondayKey } = require('../../data/seed');

/**
 * Layer 2 (Business Logic): Coordinates weekly reset policy and role-scoped bootstrap state.
 */
class StateService {
  constructor({ db, metaRepo, classRepo, studentRepo, packRepo }) {
    this.db = db;
    this.metaRepo = metaRepo;
    this.classRepo = classRepo;
    this.studentRepo = studentRepo;
    this.packRepo = packRepo;
  }

  /** Resets weeklyPoints every Monday 00:00 if the stored weekKey is stale. */
  async ensureWeeklyReset() {
    const currentWeek = getMondayKey(new Date());
    const storedWeek = await this.metaRepo.get('weekKey');
    if (storedWeek !== currentWeek) {
      await this.db.transaction(async () => {
        await this.studentRepo.resetAllWeeklyPoints();
        await this.metaRepo.set('weekKey', currentWeek);
      });
    }
    return currentWeek;
  }

  /**
   * Returns role-appropriate application state for bootstrapping the frontend presentation layer.
   */
  async getBootstrapState(session) {
    const weekKey = await this.ensureWeeklyReset();
    const role = (session && session.role) || 'guest';
    const [classes, allPacks, allStudents] = await Promise.all([
      this.classRepo.findAllAsMap(),
      this.packRepo.findAll(),
      this.studentRepo.findAllHydrated()
    ]);

    let visiblePacks = allPacks;
    let visibleStudents = allStudents;

    if (role === 'student') {
      visiblePacks = allPacks.filter((p) => p.status === 'Siap');
      visibleStudents = allStudents
        .filter((s) => s.id === session.userId || s.status === 'approved' || (s.memberships || []).some((m) => m.status === 'approved'))
        .map((s) => Object.assign({}, s, { teacherNote: '' }));
    } else if (role !== 'teacher') {
      visiblePacks = allPacks.filter((p) => p.status === 'Siap');
      visibleStudents = allStudents
        .filter((s) => s.status === 'approved')
        .map((s) => ({
          id: s.id,
          nis: s.nis,
          name: s.name,
          nickname: s.nickname,
          classId: s.classId,
          status: s.status,
          avatarType: s.avatarType,
          avatarSrc: s.avatarSrc,
          avatarBg: s.avatarBg,
          doneCount: s.doneCount,
          totalCount: s.totalCount,
          accuracy: s.accuracy,
          weeklyPoints: s.weeklyPoints,
          totalPoints: s.totalPoints,
          avgTimeSec: s.avgTimeSec,
          solvedProblemIds: s.solvedProblemIds,
          packStats: s.packStats
        }));
    }

    return {
      weekKey,
      session: {
        role: session ? session.role : 'guest',
        userId: session ? session.userId : null,
        name: session ? session.name : 'Tamu',
        classId: session ? session.classId : '2A',
        demoMode: Boolean(session && session.demoMode)
      },
      classes,
      students: visibleStudents,
      packs: visiblePacks,
      attemptLogs: []
    };
  }
}

module.exports = StateService;
