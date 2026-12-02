import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useMonsakun } from '../context/MonsakunContext';

export default function ProtectedRoute({ allowedRoles, allowDemo = false, children }) {
  const { state, ready } = useMonsakun();
  const location = useLocation();

  if (!ready) {
    return (
      <div className="min-h-dvh dash-bg flex items-center justify-center p-6 font-label text-on-surface">
        Memuat...
      </div>
    );
  }

  const role = (state.session && state.session.role) || 'guest';
  const params = new URLSearchParams(location.search || '');
  const isDemoQuery = params.get('demo') === '1' || Boolean(state.session && state.session.demoMode);

  if (allowDemo && isDemoQuery) {
    return children;
  }

  if (!allowedRoles.includes(role)) {
    if (role === 'student' && allowedRoles.includes('teacher') && !allowedRoles.includes('student')) {
      return <Navigate to="/siswa-home/BerandaSiswa.html" replace />;
    }
    if (role === 'teacher' && allowedRoles.includes('student') && !allowedRoles.includes('teacher')) {
      return <Navigate to="/guru-home/BerandaGuru.html" replace />;
    }
    return <Navigate to="/login/Masuk.html" replace />;
  }

  return children;
}

