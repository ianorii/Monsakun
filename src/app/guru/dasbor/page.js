import { Suspense } from 'react';
import ProtectedRoute from '@/components/common/ProtectedRoute';
import GuruDashboardClient from '@/components/teacher/GuruDashboardClient';

export const metadata = {
  title: 'Monsakun — Dasbor Guru',
};

export default function GuruDashboardPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh dash-bg flex items-center justify-center p-6 font-label text-on-surface">Memuat...</div>}>
      <ProtectedRoute allowedRoles={['teacher']}>
        <GuruDashboardClient />
      </ProtectedRoute>
    </Suspense>
  );
}
