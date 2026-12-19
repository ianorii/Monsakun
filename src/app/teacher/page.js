/*
 * Project    : Monsakun
 * Filename   : page.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Halaman beranda guru yang menampilkan ringkasan kelas dan paket soal.
 */

import { Suspense } from 'react';
import ProtectedRoute from '@/components/common/ProtectedRoute';
import TeacherDashboardClient from '@/components/teacher/TeacherDashboardClient';

export const metadata = {
  title: 'Monsakun — Beranda Guru',
};

export default function BerandaGuruPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh dash-bg flex items-center justify-center p-6 font-label text-on-surface">Memuat...</div>}>
      <ProtectedRoute allowedRoles={['teacher']}>
        <TeacherDashboardClient />
      </ProtectedRoute>
    </Suspense>
  );
}
