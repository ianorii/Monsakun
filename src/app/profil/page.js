import { Suspense } from 'react';
import ProtectedRoute from '@/components/common/ProtectedRoute';
import GantiFotoProfilClient from '@/components/student/GantiFotoProfilClient';

export const metadata = {
  title: 'Monsakun — Ganti Foto Profil',
};

export default function GantiFotoProfilPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh stage-bg flex items-center justify-center p-6 font-label text-on-surface">Memuat...</div>}>
      <ProtectedRoute allowedRoles={['student', 'teacher']}>
        <GantiFotoProfilClient />
      </ProtectedRoute>
    </Suspense>
  );
}
