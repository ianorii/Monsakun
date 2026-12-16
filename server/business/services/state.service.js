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
    const allClasses = await this.classRepo.findAllAsMap();
    const allPacks = await this.packRepo.findAll();
    const allStudents = await this.studentRepo.findAllHydrated();

    let visibleClasses = allClasses;
    let visiblePacks = allPacks;
    let visibleStudents = allStudents;
    let sessionClassId = session ? session.classId : '2A';

    if (role === 'teacher' && session && session.userId) {
      visibleClasses = await this.classRepo.findAllAsMap(session.userId);
      const teacherClassIds = new Set(Object.keys(visibleClasses));
      if (!teacherClassIds.has(sessionClassId)) {
        sessionClassId = Object.keys(visibleClasses)[0] || '';
      }
      visiblePacks = allPacks.filter((p) => teacherClassIds.has(p.classId));
      visibleStudents = allStudents
        .filter((s) => (s.memberships || []).some((m) => teacherClassIds.has(m.classId)))
        .map((s) => {
          const scopedMemberships = (s.memberships || []).filter((m) => teacherClassIds.has(m.classId));
          const scopedClassId = teacherClassIds.has(s.classId)
            ? s.classId
            : (scopedMemberships[0] ? scopedMemberships[0].classId : '');
          const scopedStatus = (scopedMemberships.find((m) => m.classId === scopedClassId) || scopedMemberships[0] || {}).status || s.status;
          return Object.assign({}, s, {
            classId: scopedClassId,
            status: scopedStatus,
            memberships: scopedMemberships
          });
        });
    } else if (role === 'student') {
      const currentStu = allStudents.find((s) => s.id === session.userId);
      const approvedClassIds = currentStu
        ? (currentStu.memberships || []).filter((m) => m.status === 'approved').map((m) => m.classId)
        : [];
      const approvedSet = new Set(approvedClassIds);
      const approvedTeachers = new Set(
        approvedClassIds
          .map((cid) => allClasses[cid] && allClasses[cid].teacherId)
          .filter(Boolean)
      );
      const directPacks = allPacks.filter((p) => p.status === 'Siap' && approvedSet.has(p.classId));
      if (directPacks.length > 0) {
        visiblePacks = directPacks;
      } else if (approvedTeachers.has('teacher_ratna')) {
        visiblePacks = allPacks.filter((p) => {
          const cls = allClasses[p.classId];
          return p.status === 'Siap' && cls && cls.teacherId === 'teacher_ratna';
        });
      } else {
        visiblePacks = [];
      }
      visibleStudents = allStudents
        .filter((s) => {
          if (s.id === session.userId) return true;
          return (s.memberships || []).some((m) => m.status === 'approved' && approvedSet.has(m.classId));
        })
        .map((s) => Object.assign({}, s, { teacherNote: '' }));
    } else {
      visiblePacks = allPacks.filter((p) => {
        const cls = allClasses[p.classId];
        return p.status === 'Siap' && (!cls || cls.teacherId === 'teacher_ratna');
      });
      visibleStudents = allStudents
        .filter((s) => (s.memberships || []).some((m) => {
          const cls = allClasses[m.classId];
          return m.status === 'approved' && (!cls || cls.teacherId === 'teacher_ratna');
        }))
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
        classId: sessionClassId,
        demoMode: Boolean(session && session.demoMode)
      },
      classes: visibleClasses,
      students: visibleStudents,
      packs: visiblePacks,
      attemptLogs: []
    };
  }
}

module.exports = StateService;
