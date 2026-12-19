/*
 * Project    : Monsakun
 * Filename   : page.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Halaman pengaturan profil, kata sandi, dan foto avatar siswa.
 */

import { Suspense } from 'react';
import ProtectedRoute from '@/components/common/ProtectedRoute';
import GantiFotoProfilClient from '@/components/student/GantiFotoProfilClient';

export const metadata = {
  title: 'Monsakun — Ganti Foto Profil',
};

export default function GantiFotoProfilPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh dash-bg flex items-center justify-center p-6 font-label text-on-surface">Memuat...</div>}>
      <ProtectedRoute allowedRoles={['student', 'teacher']}>
        <GantiFotoProfilClient />
      </ProtectedRoute>
    </Suspense>
  );
}
