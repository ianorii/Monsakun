import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MonsakunProvider } from './context/MonsakunContext';
import ProtectedRoute from './components/ProtectedRoute';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import BerandaSiswaPage from './pages/BerandaSiswaPage';
import StoryPuzzlePage from './pages/StoryPuzzlePage';
import PeringkatSiswaPage from './pages/PeringkatSiswaPage';
import GantiFotoProfilPage from './pages/GantiFotoProfilPage';
import BerandaGuruPage from './pages/BerandaGuruPage';
import GuruDashboardPage from './pages/GuruDashboardPage';
import DaftarSiswaPage from './pages/DaftarSiswaPage';
import DetailSiswaPage from './pages/DetailSiswaPage';
import WorkpageSusunSoalPage from './pages/WorkpageSusunSoalPage';
import PeringkatGuruPage from './pages/PeringkatGuruPage';

export default function App() {
  const siswaRoute = (
    <ProtectedRoute allowedRoles={['student']}>
      <BerandaSiswaPage />
    </ProtectedRoute>
  );
  const puzzleRoute = (
    <ProtectedRoute allowedRoles={['student', 'teacher']} allowDemo>
      <StoryPuzzlePage />
    </ProtectedRoute>
  );
  const profilRoute = (
    <ProtectedRoute allowedRoles={['student', 'teacher']}>
      <GantiFotoProfilPage />
    </ProtectedRoute>
  );
  const peringkatSiswaRoute = (
    <ProtectedRoute allowedRoles={['student', 'teacher', 'guest']}>
      <PeringkatSiswaPage />
    </ProtectedRoute>
  );
  const guruHomeRoute = (
    <ProtectedRoute allowedRoles={['teacher']}>
      <BerandaGuruPage />
    </ProtectedRoute>
  );
  const guruDashRoute = (
    <ProtectedRoute allowedRoles={['teacher']}>
      <GuruDashboardPage />
    </ProtectedRoute>
  );
  const guruStudentsRoute = (
    <ProtectedRoute allowedRoles={['teacher']}>
      <DaftarSiswaPage />
    </ProtectedRoute>
  );
  const guruDetailRoute = (
    <ProtectedRoute allowedRoles={['teacher']}>
      <DetailSiswaPage />
    </ProtectedRoute>
  );
  const guruAuthorRoute = (
    <ProtectedRoute allowedRoles={['teacher']}>
      <WorkpageSusunSoalPage />
    </ProtectedRoute>
  );
  const guruRankRoute = (
    <ProtectedRoute allowedRoles={['teacher']}>
      <PeringkatGuruPage />
    </ProtectedRoute>
  );

  return (
    <MonsakunProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/index.html" element={<LandingPage />} />

          <Route path="/masuk" element={<LoginPage />} />
          <Route path="/login/Masuk.html" element={<LoginPage />} />

          <Route path="/siswa" element={siswaRoute} />
          <Route path="/siswa-home/BerandaSiswa.html" element={siswaRoute} />

          <Route path="/susun-cerita" element={puzzleRoute} />
          <Route path="/story-puzzle/StoryPuzzle.html" element={puzzleRoute} />

          <Route path="/peringkat-siswa" element={peringkatSiswaRoute} />
          <Route path="/peringkat-siswa/PeringkatSiswa.html" element={peringkatSiswaRoute} />

          <Route path="/profil" element={profilRoute} />
          <Route path="/profil-siswa/GantiFotoProfil.html" element={profilRoute} />

          <Route path="/guru" element={guruHomeRoute} />
          <Route path="/guru-home/BerandaGuru.html" element={guruHomeRoute} />

          <Route path="/guru/dasbor" element={guruDashRoute} />
          <Route path="/guru-dashboard/GuruDashboard.html" element={guruDashRoute} />

          <Route path="/guru/siswa" element={guruStudentsRoute} />
          <Route path="/guru-daftar-siswa/DaftarSiswa.html" element={guruStudentsRoute} />

          <Route path="/guru/detail-siswa" element={guruDetailRoute} />
          <Route path="/guru-detail-siswa/DetailSiswa.html" element={guruDetailRoute} />

          <Route path="/guru/susun-soal" element={guruAuthorRoute} />
          <Route path="/guru-susun-soal/WorkpageSusunSoal.html" element={guruAuthorRoute} />

          <Route path="/guru/peringkat" element={guruRankRoute} />
          <Route path="/peringkat-guru/PeringkatGuru.html" element={guruRankRoute} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </MonsakunProvider>
  );
}

