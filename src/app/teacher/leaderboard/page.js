/*
 * Project    : Monsakun
 * Filename   : page.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Halaman papan peringkat kelas untuk pemantauan guru.
 */

import { Suspense } from 'react';
import ProtectedRoute from '@/components/common/ProtectedRoute';
import TeacherLeaderboardClient from '@/components/teacher/TeacherLeaderboardClient';

export const metadata = {
  title: 'Monsakun — Peringkat (Tampilan Guru)',
};

export default function PeringkatGuruPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh dash-bg flex items-center justify-center p-6 font-label text-on-surface">Memuat...</div>}>
      <ProtectedRoute allowedRoles={['teacher']}>
        <TeacherLeaderboardClient />
      </ProtectedRoute>
    </Suspense>
  );
}
