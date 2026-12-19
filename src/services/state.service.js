/*
 * Project    : Monsakun
 * Filename   : state.service.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Menyusun data awal aplikasi sesuai peran pengguna untuk bootstrap frontend.
 */

'use strict';

const { sanitizePackForClient } = require('../utils/scoring');

class StateService {
  constructor({ db, classRepo, studentRepo, packRepo }) {
    this.db = db;
    this.classRepo = classRepo;
    this.studentRepo = studentRepo;
    this.packRepo = packRepo;
  }

  async getBootstrapState(session) {
    const role = (session && session.role) || 'guest';
    const allClasses = await this.classRepo.findAllAsMap();
    const allPacks = await this.packRepo.findAll();
    const allStudents = await this.studentRepo.findAllHydrated();

    let visibleClasses = allClasses;
    let visiblePacks = allPacks;
    let visibleStudents = allStudents;
    let sessionClassId = session ? session.classId : '2A';

    // Ruang lingkup guru: batasi kelas, paket, dan keanggotaan siswa hanya pada kelas miliknya.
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
    // Ruang lingkup siswa: sembunyikan catatan guru dan tampilkan teman satu kelas yang approved.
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
    // Ruang lingkup tamu/demo: kirim hanya field publik yang aman dari kelas default.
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

    // Buang kunci jawaban dari payload sebelum dikirim ke non-guru.
    const sanitizedPacks = visiblePacks.map((p) => sanitizePackForClient(p, role));

    return {
      weekKey: '',
      session: {
        role: session ? session.role : 'guest',
        userId: session ? session.userId : null,
        name: session ? session.name : 'Tamu',
        classId: sessionClassId,
        demoMode: Boolean(session && session.demoMode)
      },
      classes: visibleClasses,
      students: visibleStudents,
      packs: sanitizedPacks,
      attemptLogs: []
    };
  }
}

module.exports = StateService;
