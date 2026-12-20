/*
 * Project    : Monsakun
 * Filename   : TeacherLayout.jsx
 * Programmer : Muhammad Rian Anugrah
 * Email      : rian22anugrah@student.upi.edu
 * Description: Menyediakan kerangka navigasi, bilah sisi, dan aksi keluar untuk halaman guru.
 */

'use client';

import Link from 'next/link';
import { useMonsakun } from '@/context/MonsakunContext';
import { getMembershipStatus } from '@/utils/monsakunHelpers';

const NAV_ITEMS = [
  { key: 'home', to: '/teacher', icon: 'home', mobileLabel: 'Beranda', label: 'Beranda Guru' },
  { key: 'students', to: '/teacher/students', icon: 'groups', mobileLabel: 'Siswa', label: 'Daftar Siswa', showPending: true },
  { key: 'leaderboard', to: '/teacher/leaderboard', icon: 'emoji_events', mobileLabel: 'Peringkat', label: 'Peringkat Kelas' },
];

export default function TeacherLayout({ activeNav, activeClass, children }) {
  const { state } = useMonsakun();

  const students = state.students || [];
  const teacherName =
    state.session && state.session.name && state.session.name !== 'Tamu'
      ? state.session.name
      : 'Guru';

  // Hitung siswa berstatus pending pada kelas aktif untuk lencana notifikasi di menu.
  const pendingCount = activeClass
    ? students.filter((s) => getMembershipStatus(s, activeClass) === 'pending').length
    : 0;

  // Gunakan reload penuh agar seluruh state memori dan cookie sesi bersih.
  async function handleLogout(e) {
    e.preventDefault();
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    window.location.assign('/');
  }

  return (
    <div className="dash-bg text-on-surface font-body antialiased min-h-dvh flex flex-col lg:flex-row">
      <aside className="w-full lg:w-64 shrink-0 sidebar-grad border-b-[3px] lg:border-b-0 lg:border-r-[3px] border-ink p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-gutter-md lg:gap-gutter-lg min-h-0 lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto">
        <div className="flex flex-col gap-gutter-md lg:gap-gutter-lg">
          <div className="flex lg:hidden items-center justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={handleLogout}
              className="sticker-btn-sm inline-flex items-center gap-1 rounded-full bg-beri text-ink px-3.5 py-1.5 min-h-[44px] font-label text-[14px]"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">logout</span>
              <span>Keluar</span>
            </button>
          </div>

          <nav aria-label="Navigasi Guru" className="grid grid-cols-3 lg:flex lg:flex-col gap-1 lg:gap-gutter-xs">
            {NAV_ITEMS.map((item) => {
              const isCurrent = activeNav === item.key;
              return (
                <Link
                  key={item.key}
                  href={item.to}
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
          <Link
            href="/teacher/profile"
            aria-label="Buka profil guru"
            aria-current={activeNav === 'profile' ? 'page' : undefined}
            className={`group flex items-center justify-between gap-gutter-sm rounded-xl border-[3px] border-ink p-3.5 shadow-[0_4px_0_#2E170D] transition-[transform,box-shadow,background-color] duration-press hover:-translate-y-0.5 hover:shadow-[0_6px_0_#2E170D] active:translate-y-[3px] active:shadow-[0_1px_0_#2E170D] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink ${
              activeNav === 'profile'
                ? 'bg-primary-container'
                : 'bg-surface-container-lowest hover:bg-surface-container-low'
            }`}
          >
            <div className="min-w-0 flex flex-col items-start gap-1.5">
              <p
                data-teacher-name
                title={teacherName}
                className="w-full font-display text-[17px] leading-tight font-extrabold text-on-surface truncate"
              >
                {teacherName}
              </p>
              <span
                className={`inline-flex items-center rounded-full border-2 border-ink px-2.5 py-0.5 font-label text-[11px] leading-none font-bold text-ink ${
                  activeNav === 'profile' ? 'bg-surface-container-lowest' : 'bg-primary-container'
                }`}
              >
                Guru
              </span>
            </div>
            <span
              className="material-symbols-outlined text-[20px] text-ink shrink-0 transition-transform duration-press group-hover:translate-x-0.5"
              aria-hidden="true"
            >
              chevron_right
            </span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="sticker-btn-sm w-full inline-flex items-center justify-center gap-2 rounded-full bg-beri text-ink px-4 py-2.5 min-h-[44px] font-label text-label-md transition-transform duration-press"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">logout</span>
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 p-gutter-md sm:p-gutter-lg lg:p-page-margin max-w-[1280px] mx-auto w-full flex flex-col gap-gutter-xl">
        {children}
      </main>
    </div>
  );
}
