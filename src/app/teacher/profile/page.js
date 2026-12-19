/*
 * Project    : Monsakun
 * Filename   : page.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Halaman pengaturan profil dan kata sandi akun guru.
 */

import { Suspense } from 'react';
import ProtectedRoute from '@/components/common/ProtectedRoute';
import TeacherProfileClient from '@/components/teacher/TeacherProfileClient';

export const metadata = {
  title: 'Monsakun — Profil Guru',
};

export default function ProfilGuruPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh stage-bg flex items-center justify-center p-6 font-label text-on-surface">Memuat...</div>}>
      <ProtectedRoute allowedRoles={['teacher']}>
        <TeacherProfileClient />
      </ProtectedRoute>
    </Suspense>
  );
}
