import { Suspense } from 'react';
import ProtectedRoute from '@/components/common/ProtectedRoute';
import DetailSiswaClient from '@/components/teacher/DetailSiswaClient';

export const metadata = {
  title: 'Monsakun — Detail Siswa',
};

export default function DetailSiswaPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh dash-bg flex items-center justify-center p-6 font-label text-on-surface">Memuat...</div>}>
      <ProtectedRoute allowedRoles={['teacher']}>
        <DetailSiswaClient />
      </ProtectedRoute>
    </Suspense>
  );
}
