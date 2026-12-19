/*
 * Project    : Monsakun
 * Filename   : page.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Halaman detail progres, riwayat percobaan, dan catatan guru untuk seorang siswa.
 */

import { Suspense } from 'react';
import ProtectedRoute from '@/components/common/ProtectedRoute';
import StudentDetailClient from '@/components/teacher/StudentDetailClient';

export const metadata = {
  title: 'Monsakun — Detail Siswa',
};

export default function DetailSiswaPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh dash-bg flex items-center justify-center p-6 font-label text-on-surface">Memuat...</div>}>
      <ProtectedRoute allowedRoles={['teacher']}>
        <StudentDetailClient />
      </ProtectedRoute>
    </Suspense>
  );
}
