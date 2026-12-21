/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['pg'],
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  async redirects() {
    return [
      { source: '/index.html', destination: '/', permanent: false },
      { source: '/login/Masuk.html', destination: '/login', permanent: false },
      { source: '/siswa-home/BerandaSiswa.html', destination: '/student', permanent: false },
      { source: '/story-puzzle/StoryPuzzle.html', destination: '/student/story-puzzle', permanent: false },
      { source: '/leaderboard/PeringkatSiswa.html', destination: '/student/leaderboard', permanent: false },
      { source: '/profil-siswa/GantiFotoProfil.html', destination: '/student/profile', permanent: false },
      { source: '/story-puzzle', destination: '/student/story-puzzle', permanent: true },
      { source: '/leaderboard', destination: '/student/leaderboard', permanent: true },
      { source: '/profile', destination: '/student/profile', permanent: true },
      { source: '/guru-home/BerandaGuru.html', destination: '/teacher', permanent: false },
      { source: '/guru-dashboard/GuruDashboard.html', destination: '/teacher', permanent: false },
      { source: '/teacher/dasbor', destination: '/teacher', permanent: true },
      { source: '/guru-daftar-siswa/DaftarSiswa.html', destination: '/teacher/students', permanent: false },
      { source: '/guru-detail-siswa/DetailSiswa.html', destination: '/teacher/student-detail', permanent: false },
      { source: '/guru-susun-soal/WorkpageSusunSoal.html', destination: '/teacher/question-editor', permanent: false },
      { source: '/peringkat-guru/PeringkatGuru.html', destination: '/teacher/leaderboard', permanent: false },
    ];
  },
};

export default nextConfig;
