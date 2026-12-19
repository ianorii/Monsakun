/*
 * Project    : Monsakun
 * Filename   : page.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Halaman beranda siswa yang dilindungi oleh pemeriksaan peran siswa.
 */

import { Suspense } from 'react';
import ProtectedRoute from '@/components/common/ProtectedRoute';
import StudentDashboardClient from '@/components/student/StudentDashboardClient';

export const metadata = {
  title: 'Monsakun — Beranda Siswa',
};

export default function BerandaSiswaPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh dash-bg flex items-center justify-center p-6 font-label text-on-surface">Memuat...</div>}>
      <ProtectedRoute allowedRoles={['student']}>
        <StudentDashboardClient />
      </ProtectedRoute>
    </Suspense>
  );
}
