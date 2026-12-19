'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  getPacksForClassFromState,
  getLeaderboardFromState,
} from '@/utils/monsakunHelpers';

export {
  getInitials,
  normalizeImageSrc,
  computeLearningStatus,
  getMembershipStatus,
  getActiveStudentClassId,
  getPacksForClassFromState,
  getLeaderboardFromState,
} from '@/utils/monsakunHelpers';

const MonsakunContext = createContext(null);

// Wrapper fetch JSON dengan pengiriman cookie same-origin dan error berstatus HTTP.
async function requestJson(url, options = {}) {
  const opts = {
    method: 'GET',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  };
  if (opts.body && typeof opts.body !== 'string') {
    opts.body = JSON.stringify(opts.body);
  }
  const res = await fetch(url, opts);
  let data = {};
  try {
    data = await res.json();
  } catch {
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
  attemptLogs: [],
};

export function MonsakunProvider({ children }) {
  const [state, setState] = useState(EMPTY_STATE);
  const [ready, setReady] = useState(false);

  const refreshState = useCallback(async () => {
    const next = await requestJson('/api/state');
    setState(next);
    setReady(true);
    return next;
  }, []);

  // Muat state awal dari server; abaikan pembaruan jika provider sudah unmount.
  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const next = await requestJson('/api/state');
        if (!cancelled) {
          setState(next);
          setReady(true);
        }
      } catch {
        if (!cancelled) setReady(true);
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  // Perbarui satu entri siswa di state lokal tanpa refetch penuh.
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

  // Perbarui satu paket soal di state lokal tanpa refetch penuh.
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

  const loginStudent = useCallback(
    async (payload) => {
      const data = await requestJson('/api/auth/login-student', { method: 'POST', body: payload });
      await refreshState();
      return data;
    },
    [refreshState]
  );

  const registerStudent = useCallback(
    async (payload) => {
      const data = await requestJson('/api/auth/register-student', { method: 'POST', body: payload });
      await refreshState();
      return data;
    },
    [refreshState]
  );

  const loginTeacher = useCallback(
    async (payload) => {
      const data = await requestJson('/api/auth/login-teacher', { method: 'POST', body: payload });
      await refreshState();
      return data;
    },
    [refreshState]
  );

  const registerTeacher = useCallback(
    async (payload) => {
      const data = await requestJson('/api/auth/register-teacher', { method: 'POST', body: payload });
      await refreshState();
      return data;
    },
    [refreshState]
  );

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

  const joinClass = useCallback(
    async (classCode) => {
      const data = await requestJson('/api/students/join-class', {
        method: 'POST',
        body: { classCode },
      });
      if (data.student) mergeStudent(data.student);
      return data.student;
    },
    [mergeStudent]
  );

  const addStudent = useCallback(
    async (payload) => {
      const data = await requestJson('/api/students', { method: 'POST', body: payload });
      if (data.student) mergeStudent(data.student);
      return data.student;
    },
    [mergeStudent]
  );

  const updateStudentStatus = useCallback(
    async (studentId, status, classId) => {
      const data = await requestJson(`/api/students/${encodeURIComponent(studentId)}/status`, {
        method: 'PATCH',
        body: { status, classId },
      });
      if (data.student) mergeStudent(data.student);
      return data.student;
    },
    [mergeStudent]
  );

  const updateStudentNote = useCallback(
    async (studentId, note) => {
      const data = await requestJson(`/api/students/${encodeURIComponent(studentId)}/note`, {
        method: 'PUT',
        body: { note },
      });
      if (data.student) mergeStudent(data.student);
      return data.student;
    },
    [mergeStudent]
  );

  const updateStudentAvatar = useCallback(
    async (studentId, payload) => {
      const data = await requestJson(`/api/students/${encodeURIComponent(studentId)}/avatar`, {
        method: 'PUT',
        body: payload,
      });
      if (data.student) mergeStudent(data.student);
      return data.student;
    },
    [mergeStudent]
  );

  const createPack = useCallback(
    async (payload) => {
      const data = await requestJson('/api/packs', { method: 'POST', body: payload });
      if (data.pack) mergePack(data.pack);
      return data.pack;
    },
    [mergePack]
  );

  const updatePack = useCallback(
    async (packId, payload) => {
      const data = await requestJson(`/api/packs/${encodeURIComponent(packId)}`, {
        method: 'PUT',
        body: payload,
      });
      if (data.pack) mergePack(data.pack);
      return data.pack;
    },
    [mergePack]
  );

  const deletePack = useCallback(async (packId) => {
    const data = await requestJson(`/api/packs/${encodeURIComponent(packId)}`, {
      method: 'DELETE',
    });
    setState((prev) => ({
      ...prev,
      packs: (prev.packs || []).filter((p) => p.id !== packId),
    }));
    return data;
  }, []);

  // Muat ulang state setelah reset agar seluruh statistik siswa ikut diperbarui.
  const resetPackProgress = useCallback(
    async (packId) => {
      const data = await requestJson(`/api/packs/${encodeURIComponent(packId)}/reset`, {
        method: 'POST',
      });
      await refreshState();
      return data;
    },
    [refreshState]
  );

  const submitAttempt = useCallback(
    async (packId, payload) => {
      const data = await requestJson(`/api/packs/${encodeURIComponent(packId)}/attempt`, {
        method: 'POST',
        body: payload,
      });
      if (data.student) mergeStudent(data.student);
      return data;
    },
    [mergeStudent]
  );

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
    resetPackProgress,
    submitAttempt,
    getPacksForClass: (classId, includeDrafts) =>
      getPacksForClassFromState(state, classId, includeDrafts),
    getLeaderboard: (classId, packId) =>
      getLeaderboardFromState(state, classId, packId),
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
