import { Suspense } from 'react';
import ProtectedRoute from '@/components/common/ProtectedRoute';
import PeringkatSiswaClient from '@/components/student/PeringkatSiswaClient';

export const metadata = {
  title: 'Monsakun — Peringkat (Tampilan Siswa)',
};

export default function PeringkatSiswaPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh stage-bg flex items-center justify-center p-6 font-label text-on-surface">Memuat...</div>}>
      <ProtectedRoute allowedRoles={['student', 'teacher', 'guest']}>
        <PeringkatSiswaClient />
      </ProtectedRoute>
    </Suspense>
  );
}
