/*
 * Project    : Monsakun
 * Filename   : page.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Halaman papan peringkat untuk siswa.
 */

import { Suspense } from 'react';
import ProtectedRoute from '@/components/common/ProtectedRoute';
import StudentLeaderboardClient from '@/components/student/StudentLeaderboardClient';

export const metadata = {
  title: 'Monsakun — Peringkat (Tampilan Siswa)',
};

export default function PeringkatSiswaPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh dash-bg flex items-center justify-center p-6 font-label text-on-surface">Memuat...</div>}>
      <ProtectedRoute allowedRoles={['student', 'teacher', 'guest']}>
        <StudentLeaderboardClient />
      </ProtectedRoute>
    </Suspense>
  );
}
