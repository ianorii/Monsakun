import { Suspense } from 'react';
import ProtectedRoute from '@/components/common/ProtectedRoute';
import BerandaSiswaClient from '@/components/student/BerandaSiswaClient';

export const metadata = {
  title: 'Monsakun — Beranda Siswa',
};

export default function BerandaSiswaPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh dash-bg flex items-center justify-center p-6 font-label text-on-surface">Memuat...</div>}>
      <ProtectedRoute allowedRoles={['student']}>
        <BerandaSiswaClient />
      </ProtectedRoute>
    </Suspense>
  );
}
