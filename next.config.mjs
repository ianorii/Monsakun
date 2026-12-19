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
      { source: '/login/Masuk.html', destination: '/masuk', permanent: false },
      { source: '/siswa-home/BerandaSiswa.html', destination: '/siswa', permanent: false },
      { source: '/story-puzzle/StoryPuzzle.html', destination: '/susun-cerita', permanent: false },
      { source: '/peringkat-siswa/PeringkatSiswa.html', destination: '/peringkat-siswa', permanent: false },
      { source: '/profil-siswa/GantiFotoProfil.html', destination: '/profil', permanent: false },
      { source: '/guru-home/BerandaGuru.html', destination: '/guru', permanent: false },
      { source: '/guru-dashboard/GuruDashboard.html', destination: '/guru', permanent: false },
      { source: '/guru/dasbor', destination: '/guru', permanent: true },
      { source: '/guru-daftar-siswa/DaftarSiswa.html', destination: '/guru/siswa', permanent: false },
      { source: '/guru-detail-siswa/DetailSiswa.html', destination: '/guru/detail-siswa', permanent: false },
      { source: '/guru-susun-soal/WorkpageSusunSoal.html', destination: '/guru/susun-soal', permanent: false },
      { source: '/peringkat-guru/PeringkatGuru.html', destination: '/guru/peringkat', permanent: false },
    ];
  },
};

export default nextConfig;
