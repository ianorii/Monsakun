import {
  calculatePackScoring,
  calculateOverallScoring,
  compareRankingRows,
} from './scoring';

export function getInitials(name) {
  const parts = String(name || 'S').trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return String(name || 'S').slice(0, 2).toUpperCase();
}

// Konversi path relatif gambar lama (`images/`, `../images/`) agar valid di public Next.js.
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

// Prioritaskan classId pada sesi, lalu kelas utama siswa, lalu kelas approved pertama.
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

// Cek dari ringkasan packStats/solvedProblemIds lebih dulu sebelum menghitung ulang dari attempts.
export function isStudentPackCompleted(student, pack) {
  if (!student || !pack) return false;
  const st = student.packStats && student.packStats[pack.id];
  if (st && st.solved) return true;
  if (student.solvedProblemIds && student.solvedProblemIds.includes(pack.id)) return true;
  const sc = calculatePackScoring({ pack, attempts: student.scoringAttempts || [] });
  return Boolean(sc.isCompleted);
}

export function getPacksForClassFromState(state, classId, includeDrafts) {
  if (!state || !classId) return [];
  const raw = state.packs || [];
  return raw.filter((p) => {
    const matchClass = p.classId === classId;
    const matchStatus = includeDrafts || p.status === 'Siap';
    return matchClass && matchStatus;
  });
}

// Hitung papan peringkat di sisi klien mengikuti aturan yang sama dengan LeaderboardService.
export function getLeaderboardFromState(state, classId, packId) {
  if (!state) return [];
  let targetClass = classId || '';
  if (state.session && state.session.role === 'student') {
    const currentStu = (state.students || []).find((s) => s.id === state.session.userId) || null;
    if (classId) {
      if (getMembershipStatus(currentStu, classId) !== 'approved') {
        return [];
      }
      targetClass = classId;
    } else {
      targetClass = getActiveStudentClassId(currentStu, state.session);
    }
  }
  if (!targetClass) return [];

  const approved = (state.students || []).filter(
    (s) => getMembershipStatus(s, targetClass) === 'approved'
  );

  const allPacks = state.packs || [];
  const classPacks = allPacks.filter((p) => p.classId === targetClass && p.status === 'Siap');
  const totalPublishedPacks = classPacks.length;

  if (!packId || packId === 'all' || packId === 'weekly') {
    return approved
      .map((s) => {
        const ov = calculateOverallScoring({ packs: classPacks, attempts: s.scoringAttempts || [] });
        if (ov.completedPacksCount === 0) return null;
        return {
          ...s,
          score: ov.totalScore,
          penalty: ov.totalPenalty,
          accuracy: ov.avgAccuracy !== null ? ov.avgAccuracy : 0,
          completedAt: ov.lastCompletedAt,
          completedPacksCount: ov.completedPacksCount,
          totalPublishedPacks,
          _displayScore: ov.totalScore,
          _displayPenalty: ov.totalPenalty,
          _displayAccuracy: ov.avgAccuracy !== null ? ov.avgAccuracy : 0,
        };
      })
      .filter(Boolean)
      .sort(compareRankingRows);
  }

  const targetPack = classPacks.find((p) => p.id === packId);
  if (!targetPack) return [];

  return approved
    .map((s) => {
      const sc = calculatePackScoring({ pack: targetPack, attempts: s.scoringAttempts || [] });
      if (!sc.isCompleted) return null;
      return {
        ...s,
        score: sc.score,
        penalty: sc.penalty,
        accuracy: sc.accuracy,
        completedAt: sc.completedAt,
        _displayScore: sc.score,
        _displayPenalty: sc.penalty,
        _displayAccuracy: sc.accuracy,
      };
    })
    .filter(Boolean)
    .sort(compareRankingRows);
}
