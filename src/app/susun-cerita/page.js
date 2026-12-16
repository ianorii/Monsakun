import { Suspense } from 'react';
import ProtectedRoute from '@/components/common/ProtectedRoute';
import StoryPuzzleClient from '@/components/student/StoryPuzzleClient';

export const metadata = {
  title: 'Monsakun — Susun Cerita',
};

export default function StoryPuzzlePage() {
  return (
    <Suspense fallback={<div className="min-h-dvh stage-bg flex items-center justify-center p-6 font-label text-on-surface">Memuat...</div>}>
      <ProtectedRoute allowedRoles={['student', 'teacher']} allowDemo>
        <StoryPuzzleClient />
      </ProtectedRoute>
    </Suspense>
  );
}
