import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getInitials, getMembershipStatus, useMonsakun } from '../context/MonsakunContext';

const NAV_ITEMS = [
  { key: 'home', to: '/guru-home/BerandaGuru.html', icon: 'home', mobileLabel: 'Beranda', label: 'Beranda Guru' },
  { key: 'dashboard', to: '/guru-dashboard/GuruDashboard.html', icon: 'dashboard', mobileLabel: 'Dasbor', label: 'Dasbor & Analitik' },
  { key: 'students', to: '/guru-daftar-siswa/DaftarSiswa.html', icon: 'groups', mobileLabel: 'Siswa', label: 'Daftar Siswa', showPending: true },
  { key: 'authoring', to: '/guru-susun-soal/WorkpageSusunSoal.html', icon: 'style', mobileLabel: 'Soal', label: 'Susun Paket Soal' },
  { key: 'leaderboard', to: '/peringkat-guru/PeringkatGuru.html', icon: 'emoji_events', mobileLabel: 'Peringkat', label: 'Peringkat Kelas' }
];

export default function TeacherLayout({ activeNav, activeClass, onClassChange, children }) {
  const { state, logout, setActiveClass } = useMonsakun();
  const navigate = useNavigate();

  const classes = state.classes || {};
  const classIds = Object.keys(classes);
  const students = state.students || [];
  const teacherName = (state.session && state.session.name && state.session.name !== 'Tamu')
    ? state.session.name
    : 'Guru';
  const teacherInitials = getInitials(teacherName);

  const pendingCount = activeClass
    ? students.filter((s) => getMembershipStatus(s, activeClass) === 'pending').length
    : 0;

  async function handleLogout(e) {
    e.preventDefault();
    try {
      await logout();
    } catch (_) {}
    navigate('/login/Masuk.html');
  }

  function handleSelectClass(e) {
    const nextClass = e.target.value;
    if (onClassChange) onClassChange(nextClass);
    setActiveClass(nextClass).catch(() => {});
  }

  return (
    <div className="dash-bg text-on-surface font-body antialiased min-h-dvh flex flex-col lg:flex-row">
      <aside className="w-full lg:w-64 shrink-0 sidebar-grad border-b-[3px] lg:border-b-0 lg:border-r-[3px] border-ink p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-gutter-md lg:gap-gutter-lg min-h-0 lg:min-h-dvh">
        <div className="flex flex-col gap-gutter-md lg:gap-gutter-lg">
          <div className="flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-2">
              <Link
                to="/"
                className="sticker-btn-sm inline-flex items-center rounded-full bg-surface-container-lowest px-3.5 py-1.5 min-h-[44px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink"
              >
                <span className="font-display text-title-lg text-ink tracking-tight">Monsakun</span>
              </Link>
              <span className="inline-flex items-center rounded-full bg-ink text-surface-container-lowest px-2.5 py-0.5 font-label text-[14px]">
                Guru
              </span>
            </div>
            <a
              href="/login/Masuk.html"
              onClick={handleLogout}
              className="lg:hidden sticker-btn-sm inline-flex items-center gap-1 rounded-full bg-beri text-ink px-3.5 py-1.5 min-h-[44px] font-label text-[14px]"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">logout</span>
              <span>Keluar</span>
            </a>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="class-select" className="font-label text-[14px] font-semibold text-on-primary-container">
              Kelas aktif
            </label>
            <select
              id="class-select"
              value={activeClass || ''}
              onChange={handleSelectClass}
              className="w-full rounded-md bg-surface-container-lowest text-on-surface border-[3px] border-ink font-title text-title-md px-3 py-2 min-h-[44px] focus:ring-0 focus:border-ink"
            >
              {classIds.map((cid) => {
                const cnt = students.filter((s) => getMembershipStatus(s, cid) === 'approved').length;
                const label = (classes[cid] && classes[cid].label) || `Kelas ${cid}`;
                return (
                  <option key={cid} value={cid}>
                    {label} · {cnt} siswa
                  </option>
                );
              })}
            </select>
          </div>

          <nav aria-label="Navigasi Guru" className="grid grid-cols-5 lg:flex lg:flex-col gap-1 lg:gap-gutter-xs">
            {NAV_ITEMS.map((item) => {
              const isCurrent = activeNav === item.key;
              return (
                <Link
                  key={item.key}
                  to={item.to}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={
                    isCurrent
                      ? 'sticker-btn-sm flex flex-col lg:flex-row items-center justify-center lg:justify-start gap-0.5 lg:gap-gutter-sm rounded-xl lg:rounded-full bg-surface-container-lowest text-on-surface px-1.5 lg:px-gutter-md py-2 lg:py-2.5 min-h-[44px] font-label text-[11px] lg:text-[15px] font-semibold text-center lg:text-left'
                      : 'relative flex flex-col lg:flex-row items-center justify-center lg:justify-between gap-0.5 lg:gap-gutter-sm rounded-xl lg:rounded-full text-on-primary-container hover:bg-surface-container-lowest/60 px-1.5 lg:px-gutter-md py-2 lg:py-2.5 min-h-[44px] font-label text-[11px] lg:text-[15px] font-semibold text-center lg:text-left transition-colors duration-press'
                  }
                >
                  <span className="flex flex-col lg:flex-row items-center gap-0.5 lg:gap-gutter-sm">
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{item.icon}</span>
                    <span className="leading-tight lg:hidden">{item.mobileLabel}</span>
                    <span className="hidden lg:inline">{item.label}</span>
                  </span>
                  {item.showPending && pendingCount > 0 && (
                    <span className="lg:static absolute -top-1 -right-0.5 inline-flex items-center justify-center rounded-full bg-error text-on-error border-2 border-ink px-1.5 lg:px-2 py-0.5 font-label text-[11px] lg:text-[13px] tabular-nums leading-none">
                      {pendingCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm bg-surface-container-lowest rounded-xl border-[3px] border-ink p-3">
            <div className="w-10 h-10 rounded-full bg-primary-container border-2 border-ink flex items-center justify-center font-title text-title-md text-on-primary-container shrink-0">
              {teacherInitials}
            </div>
            <div className="min-w-0">
              <p data-teacher-name className="font-title text-title-md text-on-surface truncate">{teacherName}</p>
              <p className="font-body text-body-md text-on-surface-variant truncate">Guru</p>
            </div>
          </div>
          <a
            href="/login/Masuk.html"
            onClick={handleLogout}
            className="sticker-btn-sm w-full inline-flex items-center justify-center gap-2 rounded-full bg-beri text-ink px-4 py-2.5 min-h-[44px] font-label text-label-md transition-transform duration-press"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">logout</span>
            <span>Keluar</span>
          </a>
        </div>
      </aside>

      <main className="flex-1 p-gutter-md sm:p-gutter-lg lg:p-page-margin max-w-[1280px] mx-auto w-full flex flex-col gap-gutter-xl">
        {children}
      </main>
    </div>
  );
}

