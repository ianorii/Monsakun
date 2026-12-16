export function getInitials(name) {
  const parts = String(name || 'S').trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return String(name || 'S').slice(0, 2).toUpperCase();
}

export function normalizeImageSrc(src) {
  const s = String(src || '').trim();
  if (!s) return '';
  if (s.startsWith('data:') || s.startsWith('http://') || s.startsWith('https://') || s.startsWith('/')) {
    return s;
  }
  if (s.startsWith('../images/')) {
    return '/' + s.slice(3);
  }
  if (s.startsWith('images/')) {
    return '/' + s;
  }
  return s;
}

export function computeLearningStatus(student) {
  if (!student) return 'Berlatih';
  if ((student.accuracy || 0) < 60 || (student.consecutiveFails || 0) >= 3) return 'Perlu Bantuan';
  if ((student.doneCount || 0) >= (student.totalCount || 15)) return 'Tuntas';
  return 'Berlatih';
}

export function getMembershipStatus(student, classId) {
  if (!student || !classId) return null;
  if (Array.isArray(student.memberships) && student.memberships.length > 0) {
    const found = student.memberships.find((m) => m.classId === classId);
    return found ? found.status : null;
  }
  return student.classId === classId ? (student.status || 'approved') : null;
}

export function getActiveStudentClassId(student, session) {
  if (!student) return (session && session.classId) || '';
  const approved = (student.memberships || []).filter((m) => m.status === 'approved');
  if (session && session.classId && approved.some((m) => m.classId === session.classId)) {
    return session.classId;
  }
  if (student.classId && approved.some((m) => m.classId === student.classId)) {
    return student.classId;
  }
  if (approved.length > 0) return approved[0].classId;
  if (!Array.isArray(student.memberships) && student.status === 'approved' && student.classId) {
    return student.classId;
  }
  return '';
}

export function getPacksForClassFromState(state, classId, includeDrafts) {
  if (!state || !classId) return [];
  const raw = state.packs || [];
  const filtered = raw.filter((p) => {
    const matchClass = !classId || p.classId === classId;
    const matchStatus = includeDrafts || p.status === 'Siap';
    return matchClass && matchStatus;
  });
  if (filtered.length) return filtered;
  const clsInfo = state.classes && state.classes[classId];
  if (clsInfo && (!clsInfo.teacherId || clsInfo.teacherId === 'teacher_ratna')) {
    return raw.filter((p) => includeDrafts || p.status === 'Siap');
  }
  return [];
}

export function getLeaderboardFromState(state, classId, packId) {
  if (!state) return [];
  let targetClass = classId;
  if (state.session && state.session.role === 'student') {
    const currentStu = (state.students || []).find((s) => s.id === state.session.userId) || null;
    targetClass = getActiveStudentClassId(currentStu, state.session);
  }
  if (!targetClass) return [];

  const approved = (state.students || []).filter(
    (s) => getMembershipStatus(s, targetClass) === 'approved'
  );

  if (!packId || packId === 'all' || packId === 'weekly') {
    return approved
      .map((s) => ({
        ...s,
        _displayPoints: s.weeklyPoints || 0,
        _displayAccuracy: s.accuracy || 0,
        _packSolved: (s.doneCount || 0) > 0,
      }))
      .sort((a, b) => {
        if (b._displayPoints !== a._displayPoints) return b._displayPoints - a._displayPoints;
        if (b._displayAccuracy !== a._displayAccuracy) return b._displayAccuracy - a._displayAccuracy;
        return (a.avgTimeSec || 999) - (b.avgTimeSec || 999);
      });
  }

  return approved
    .map((s) => {
      const stat = s.packStats && s.packStats[packId] ? s.packStats[packId] : null;
      return {
        ...s,
        _displayPoints: stat ? stat.points || 0 : 0,
        _displayAccuracy: stat ? stat.accuracy || 0 : 0,
        _packTimeSec: stat ? stat.bestTimeSec || 999 : 999,
        _packSolved: Boolean(stat && stat.solved),
      };
    })
    .sort((a, b) => {
      if (b._displayPoints !== a._displayPoints) return b._displayPoints - a._displayPoints;
      if (b._displayAccuracy !== a._displayAccuracy) return b._displayAccuracy - a._displayAccuracy;
      if (a._packSolved !== b._packSolved) return a._packSolved ? -1 : 1;
      return a._packTimeSec - b._packTimeSec;
    });
}
