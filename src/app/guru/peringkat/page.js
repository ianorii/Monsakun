import { Suspense } from 'react';
import ProtectedRoute from '@/components/common/ProtectedRoute';
import PeringkatGuruClient from '@/components/teacher/PeringkatGuruClient';

export const metadata = {
  title: 'Monsakun — Peringkat (Tampilan Guru)',
};

export default function PeringkatGuruPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh stage-bg flex items-center justify-center p-6 font-label text-on-surface">Memuat...</div>}>
      <ProtectedRoute allowedRoles={['teacher']}>
        <PeringkatGuruClient />
      </ProtectedRoute>
    </Suspense>
  );
}
