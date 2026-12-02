import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

const MonsakunContext = createContext(null);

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
      const stat = s.packStats && s.packStats[packId] ? s.packStats[packId] : null;
      return {
        ...s,
        _displayPoints: stat ? stat.points || 0 : 0,
        _displayAccuracy: stat ? stat.accuracy || 0 : 0,
        _packTimeSec: stat ? stat.bestTimeSec || 999 : 999,
        _packSolved: Boolean(stat && stat.solved)
      };
    })
    .sort((a, b) => {
      if (b._displayPoints !== a._displayPoints) return b._displayPoints - a._displayPoints;
      if (b._displayAccuracy !== a._displayAccuracy) return b._displayAccuracy - a._displayAccuracy;
      if (a._packSolved !== b._packSolved) return a._packSolved ? -1 : 1;
      return a._packTimeSec - b._packTimeSec;
    });
}

async function requestJson(url, options = {}) {
  const opts = {
    method: 'GET',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  };
  if (opts.body && typeof opts.body !== 'string') {
    opts.body = JSON.stringify(opts.body);
  }
  const res = await fetch(url, opts);
  let data = {};
  try {
    data = await res.json();
  } catch (_) {
    data = {};
  }
  if (!res.ok) {
    const err = new Error(data.error || `Permintaan gagal (${res.status})`);
    err.status = res.status;
    err.code = data.code;
    throw err;
  }
  return data;
}

const EMPTY_STATE = {
  weekKey: '',
  session: { role: 'guest', userId: null, name: 'Tamu', classId: '', demoMode: false },
  classes: {},
  students: [],
  packs: [],
  attemptLogs: []
};

export function MonsakunProvider({ children }) {
  const initial = typeof window !== 'undefined' && window.__MONSAKUN_STATE__
    ? window.__MONSAKUN_STATE__
    : null;

  const [state, setState] = useState(initial || EMPTY_STATE);
  const [ready, setReady] = useState(Boolean(initial));

  const refreshState = useCallback(async () => {
    const next = await requestJson('/api/state');
    setState(next);
    setReady(true);
    return next;
  }, []);

  useEffect(() => {
    if (!initial) {
      refreshState().catch(() => setReady(true));
    }
  }, [initial, refreshState]);

  const mergeStudent = useCallback((student) => {
    if (!student) return;
    setState((prev) => {
      const exists = (prev.students || []).some((s) => s.id === student.id);
      const nextStudents = exists
        ? prev.students.map((s) => (s.id === student.id ? student : s))
        : [...(prev.students || []), student];
      return { ...prev, students: nextStudents };
    });
  }, []);

  const mergePack = useCallback((pack) => {
    if (!pack) return;
    setState((prev) => {
      const exists = (prev.packs || []).some((p) => p.id === pack.id);
      const nextPacks = exists
        ? prev.packs.map((p) => (p.id === pack.id ? pack : p))
        : [...(prev.packs || []), pack];
      return { ...prev, packs: nextPacks };
    });
  }, []);

  const loginStudent = useCallback(async (payload) => {
    const data = await requestJson('/api/auth/login-student', { method: 'POST', body: payload });
    await refreshState();
    return data;
  }, [refreshState]);

  const registerStudent = useCallback(async (payload) => {
    const data = await requestJson('/api/auth/register-student', { method: 'POST', body: payload });
    await refreshState();
    return data;
  }, [refreshState]);

  const loginTeacher = useCallback(async (payload) => {
    const data = await requestJson('/api/auth/login-teacher', { method: 'POST', body: payload });
    await refreshState();
    return data;
  }, [refreshState]);

  const registerTeacher = useCallback(async (payload) => {
    const data = await requestJson('/api/auth/register-teacher', { method: 'POST', body: payload });
    await refreshState();
    return data;
  }, [refreshState]);

  const enterDemo = useCallback(async () => {
    const data = await requestJson('/api/auth/demo', { method: 'POST', body: {} });
    await refreshState();
    return data;
  }, [refreshState]);

  const logout = useCallback(async () => {
    await requestJson('/api/auth/logout', { method: 'POST', body: {} });
    await refreshState();
  }, [refreshState]);

  const setActiveClass = useCallback(async (classId) => {
    const data = await requestJson('/api/auth/class', { method: 'PUT', body: { classId } });
    if (data.session) {
      setState((prev) => ({ ...prev, session: data.session }));
    }
    return data.session;
  }, []);

  const joinClass = useCallback(async (classCode) => {
    const data = await requestJson('/api/students/join-class', {
      method: 'POST',
      body: { classCode }
    });
    if (data.student) mergeStudent(data.student);
    return data.student;
  }, [mergeStudent]);

  const addStudent = useCallback(async (payload) => {
    const data = await requestJson('/api/students', { method: 'POST', body: payload });
    if (data.student) mergeStudent(data.student);
    return data.student;
  }, [mergeStudent]);

  const updateStudentStatus = useCallback(async (studentId, status, classId) => {
    const data = await requestJson(`/api/students/${encodeURIComponent(studentId)}/status`, {
      method: 'PATCH',
      body: { status, classId }
    });
    if (data.student) mergeStudent(data.student);
    return data.student;
  }, [mergeStudent]);

  const updateStudentNote = useCallback(async (studentId, note) => {
    const data = await requestJson(`/api/students/${encodeURIComponent(studentId)}/note`, {
      method: 'PUT',
      body: { note }
    });
    if (data.student) mergeStudent(data.student);
    return data.student;
  }, [mergeStudent]);

  const updateStudentAvatar = useCallback(async (studentId, payload) => {
    const data = await requestJson(`/api/students/${encodeURIComponent(studentId)}/avatar`, {
      method: 'PUT',
      body: payload
    });
    if (data.student) mergeStudent(data.student);
    return data.student;
  }, [mergeStudent]);

  const createPack = useCallback(async (payload) => {
    const data = await requestJson('/api/packs', { method: 'POST', body: payload });
    if (data.pack) mergePack(data.pack);
    return data.pack;
  }, [mergePack]);

  const updatePack = useCallback(async (packId, payload) => {
    const data = await requestJson(`/api/packs/${encodeURIComponent(packId)}`, {
      method: 'PUT',
      body: payload
    });
    if (data.pack) mergePack(data.pack);
    return data.pack;
  }, [mergePack]);

  const deletePack = useCallback(async (packId) => {
    const data = await requestJson(`/api/packs/${encodeURIComponent(packId)}`, {
      method: 'DELETE'
    });
    setState((prev) => ({
      ...prev,
      packs: (prev.packs || []).filter((p) => p.id !== packId)
    }));
    return data;
  }, []);

  const submitAttempt = useCallback(async (packId, payload) => {
    const data = await requestJson(`/api/packs/${encodeURIComponent(packId)}/attempt`, {
      method: 'POST',
      body: payload
    });
    if (data.student) mergeStudent(data.student);
    return data;
  }, [mergeStudent]);

  const currentStudent =
    state.session && state.session.role === 'student' && state.session.userId
      ? (state.students || []).find((s) => s.id === state.session.userId) || null
      : null;

  const value = {
    state,
    ready,
    currentStudent,
    refreshState,
    loginStudent,
    registerStudent,
    loginTeacher,
    registerTeacher,
    enterDemo,
    logout,
    setActiveClass,
    joinClass,
    addStudent,
    updateStudentStatus,
    updateStudentNote,
    updateStudentAvatar,
    createPack,
    updatePack,
    deletePack,
    submitAttempt,
    getPacksForClass: (classId, includeDrafts) =>
      getPacksForClassFromState(state, classId, includeDrafts),
    getLeaderboard: (classId, packId) =>
      getLeaderboardFromState(state, classId, packId)
  };

  return (
    <MonsakunContext.Provider value={value}>
      {children}
    </MonsakunContext.Provider>
  );
}

export function useMonsakun() {
  const ctx = useContext(MonsakunContext);
  if (!ctx) throw new Error('useMonsakun must be used inside MonsakunProvider');
  return ctx;
}

