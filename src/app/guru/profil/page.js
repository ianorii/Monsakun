import { Suspense } from 'react';
import ProtectedRoute from '@/components/common/ProtectedRoute';
import ProfilGuruClient from '@/components/teacher/ProfilGuruClient';

export const metadata = {
  title: 'Monsakun — Profil Guru',
};

export default function ProfilGuruPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh stage-bg flex items-center justify-center p-6 font-label text-on-surface">Memuat...</div>}>
      <ProtectedRoute allowedRoles={['teacher']}>
        <ProfilGuruClient />
      </ProtectedRoute>
    </Suspense>
  );
}
