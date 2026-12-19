/*
 * Project    : Monsakun
 * Filename   : page.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Halaman penyusunan dan penyuntingan paket soal cerita oleh guru.
 */

import { Suspense } from 'react';
import ProtectedRoute from '@/components/common/ProtectedRoute';
import WorkpageSusunSoalClient from '@/components/teacher/WorkpageSusunSoalClient';

export const metadata = {
  title: 'Monsakun — Workpage Susun Soal Guru',
};

export default function WorkpageSusunSoalPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh dash-bg flex items-center justify-center p-6 font-label text-on-surface">Memuat...</div>}>
      <ProtectedRoute allowedRoles={['teacher']}>
        <WorkpageSusunSoalClient />
      </ProtectedRoute>
    </Suspense>
  );
}
