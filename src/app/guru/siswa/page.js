/*
 * Project    : Monsakun
 * Filename   : page.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Halaman daftar siswa dan pengelolaan keanggotaan kelas bagi guru.
 */

import { Suspense } from 'react';
import ProtectedRoute from '@/components/common/ProtectedRoute';
import DaftarSiswaClient from '@/components/teacher/DaftarSiswaClient';

export const metadata = {
  title: 'Monsakun — Daftar Siswa',
};

export default function DaftarSiswaPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh dash-bg flex items-center justify-center p-6 font-label text-on-surface">Memuat...</div>}>
      <ProtectedRoute allowedRoles={['teacher']}>
        <DaftarSiswaClient />
      </ProtectedRoute>
    </Suspense>
  );
}
