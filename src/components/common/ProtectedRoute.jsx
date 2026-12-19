/*
 * Project    : Monsakun
 * Filename   : ProtectedRoute.jsx
 * Programmer : Muhammad Rian Anugrah
 * Email      : rian22anugrah@student.upi.edu
 * Description: Membatasi akses halaman berdasarkan peran pengguna dan dukungan mode demo.
 */

'use client';

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMonsakun } from '@/context/MonsakunContext';

export default function ProtectedRoute({ allowedRoles, allowDemo = false, children }) {
  const { state, ready } = useMonsakun();
  const router = useRouter();
  const searchParams = useSearchParams();

  const role = (state.session && state.session.role) || 'guest';
  const isDemoQuery =
    searchParams.get('demo') === '1' || Boolean(state.session && state.session.demoMode);
  const isAllowed = (allowDemo && isDemoQuery) || allowedRoles.includes(role);

  // Arahkan pengguna ke beranda perannya sendiri jika mencoba membuka halaman peran lain.
  useEffect(() => {
    if (!ready || isAllowed) return;
    if (role === 'student' && allowedRoles.includes('teacher') && !allowedRoles.includes('student')) {
      router.replace('/student');
      return;
    }
    if (role === 'teacher' && allowedRoles.includes('student') && !allowedRoles.includes('teacher')) {
      router.replace('/teacher');
      return;
    }
    router.replace('/login');
  }, [ready, isAllowed, role, allowedRoles, router]);

  if (!ready || !isAllowed) {
    return (
      <div className="min-h-dvh dash-bg flex items-center justify-center p-6 font-label text-on-surface">
        Memuat...
      </div>
    );
  }

  return children;
}
