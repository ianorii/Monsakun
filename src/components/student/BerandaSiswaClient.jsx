'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import StudentAvatar from '@/components/common/StudentAvatar';
import { useMonsakun } from '@/context/MonsakunContext';
import { getActiveStudentClassId, isStudentPackCompleted } from '@/utils/monsakunHelpers';
import { calculateOverallScoring } from '@/utils/scoring';

function getRankBadgeClass(rank) {
  if (rank === 1) return 'bg-lemon text-ink';
  if (rank === 2) return 'bg-surface-container-low text-ink';
  if (rank === 3) return 'bg-tertiary-container text-ink';
  return 'bg-surface-container text-on-surface-variant';
}

export default function BerandaSiswaClient() {
  const {
    state,
    currentStudent,
    logout,
    setActiveClass,
    joinClass,
    getPacksForClass,
    getLeaderboard,
  } = useMonsakun();
  const router = useRouter();

  const stuClass = getActiveStudentClassId(currentStudent, state.session);
  const packs = stuClass ? getPacksForClass(stuClass, false) : [];

  const [currentFilter, setCurrentFilter] = useState('all');
  const [rawSelectedPackKey, setSelectedPackKey] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [joinStatus, setJoinStatus] = useState({ text: '', isError: false });

  function isPackSolved(pk) {
    return isStudentPackCompleted(currentStudent, pk);
  }

  const solvedPacks = packs.filter(isPackSolved);
  const solvedCount = solvedPacks.length;
  const hasSolvedAnyPack = Boolean(stuClass && solvedCount > 0);

  const selectedPackKey =
    rawSelectedPackKey === 'all' ||
    rawSelectedPackKey === 'weekly' ||
    solvedPacks.some((pk) => pk.id === rawSelectedPackKey)
      ? (rawSelectedPackKey === 'weekly' ? 'all' : rawSelectedPackKey)
      : solvedPacks.length
        ? solvedPacks[0].id
        : 'all';

  async function handleLogout(e) {
    e.preventDefault();
    try {
      await logout();
    } catch {}
    router.push('/masuk');
  }

  async function handleSwitchClass(classId) {
    if (classId === stuClass) return;
    try {
      await setActiveClass(classId);
    } catch {}
  }

  async function handleJoinSubmit(e) {
    e.preventDefault();
    const code = joinCode.trim();
    if (!code) {
      setJoinStatus({ text: 'Isi kode kelas dulu ya!', isError: true });
      return;
    }
    try {
      await joinClass(code);
      setJoinCode('');
      setJoinStatus({
        text: 'Permintaan gabung terkirim! Menunggu persetujuan Bapak/Ibu Guru.',
        isError: false,
      });
    } catch (err) {
      setJoinStatus({
        text: (err && err.message) || 'Gagal mengirim permintaan gabung kelas.',
        isError: true,
      });
    }
  }

  const nick = currentStudent
    ? currentStudent.nickname || currentStudent.name.split(' ')[0] || 'Siswa'
    : 'Siswa';
  const weeklyLb = hasSolvedAnyPack ? getLeaderboard(stuClass, 'all') : [];
  const myWeeklyRankIdx = currentStudent ? weeklyLb.findIndex((s) => s.id === currentStudent.id) : -1;

  const memberships =
    currentStudent && Array.isArray(currentStudent.memberships) && currentStudent.memberships.length > 0
      ? currentStudent.memberships
      : currentStudent && currentStudent.classId
        ? [{ classId: currentStudent.classId, classLabel: `Kelas ${currentStudent.classId}`, status: currentStudent.status || 'approved' }]
        : [];

  const visiblePacks = packs.filter((pk) => {
    const solved = isPackSolved(pk);
    if (currentFilter === 'done') return solved;
    if (currentFilter === 'pending') return !solved;
    return true;
  });

  const activePackObj = solvedPacks.find((p) => p.id === selectedPackKey);
  const rankHref = activePackObj
    ? `/peringkat-siswa?packId=${encodeURIComponent(activePackObj.id)}`
    : '/peringkat-siswa';
  const leaderboardRows = hasSolvedAnyPack ? getLeaderboard(stuClass, selectedPackKey).slice(0, 5) : [];

  const classLabel =
    stuClass && state.classes && state.classes[stuClass] && state.classes[stuClass].label
      ? state.classes[stuClass].label
      : stuClass
        ? `Kelas ${stuClass}`
        : 'Belum ada kelas aktif';

  const overallScoring = currentStudent
    ? calculateOverallScoring({ packs, attempts: currentStudent.scoringAttempts || [] })
    : { totalScore: 0 };

  return (
    <div className="min-h-dvh flex flex-col bg-surface text-on-surface font-body antialiased">
      <header className="bg-lemon border-b-[3px] border-ink">
        <div className="max-w-6xl mx-auto w-full px-gutter-md sm:px-gutter-lg py-3 flex items-center justify-between gap-gutter-sm flex-wrap">
          <Link
            href="/"
            className="sticker-btn-sm inline-flex items-center gap-2 rounded-full bg-surface-container-lowest px-3.5 py-2 min-h-[44px] text-ink transition-transform duration-press shrink-0"
          >
            <span className="w-7 h-7 rounded-full bg-lima border-2 border-ink flex items-center justify-center font-display text-title-md text-ink">
              M
            </span>
            <span className="font-display text-title-lg text-ink">Monsakun</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2 sm:gap-gutter-sm">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest border-[3px] border-ink px-3 py-1.5 min-h-[44px] font-label text-[14px] text-ink tabular-nums">
              <span
                className="material-symbols-outlined text-[18px] text-jeruk"
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                star
              </span>
              <span>{overallScoring.totalScore} skor</span>
            </span>

            <Link
              href="/profil"
              title="Ganti Foto Profil"
              aria-label="Ganti Foto Profil"
              className="sticker-btn-sm inline-flex items-center gap-2 rounded-full bg-surface-container-lowest pl-1.5 pr-2.5 sm:pr-3.5 py-1 min-h-[44px] text-ink transition-transform duration-press"
            >
              <StudentAvatar student={currentStudent} sizeClass="w-8 h-8 text-label-md" />
              <span className="hidden md:inline font-label text-[14px] text-ink">
                {currentStudent ? currentStudent.name : ''}
              </span>
              <span className="material-symbols-outlined text-[16px] text-on-surface-variant" aria-hidden="true">
                photo_camera
              </span>
            </Link>

            {hasSolvedAnyPack && (
              <Link
                href={rankHref}
                className="sticker-btn-sm inline-flex items-center gap-1.5 rounded-full bg-lima text-ink px-3 sm:px-3.5 py-2 min-h-[44px] font-label text-[14px] transition-transform duration-press"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">emoji_events</span>
                <span className="hidden sm:inline">Peringkat</span>
              </Link>
            )}

            <button
              id="logout-btn"
              type="button"
              onClick={handleLogout}
              className="sticker-btn-sm inline-flex items-center gap-1.5 rounded-full bg-beri text-ink px-3 sm:px-3.5 py-2 min-h-[44px] font-label text-[14px] transition-transform duration-press"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">logout</span>
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto w-full px-gutter-md sm:px-gutter-lg py-gutter-lg sm:py-gutter-xl flex flex-col gap-gutter-xl">
        <section className="sticker-card bg-surface-container-low rounded-xl p-gutter-lg lg:p-gutter-xl flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-ink text-surface-container-lowest border-2 border-ink px-3.5 py-1 font-label text-[14px]">
                {classLabel}
              </span>
            </div>
            <h1 className="font-display text-headline-lg-mobile md:text-headline-lg text-ink text-balance mt-1">
              {stuClass ? `Halo, ${nick}! Pilih paket hari ini.` : `Halo, ${nick}! Gabung kelas dulu.`}
            </h1>
          </div>

          <div className={`grid ${hasSolvedAnyPack ? 'grid-cols-3' : 'grid-cols-2'} gap-2 sm:gap-gutter-md shrink-0`}>
            <div className="sticker-card-sm bg-secondary-container rounded-lg px-2.5 sm:px-4 py-2.5 sm:py-3 flex flex-col justify-between gap-1 sm:min-w-[140px]">
              <span className="font-label text-[13px] sm:text-[14px] leading-tight text-on-secondary-container">Paket Tuntas</span>
              <span className="font-display text-title-lg sm:text-headline-md text-ink tabular-nums">
                {solvedCount} / {packs.length}
              </span>
            </div>
            <div className="sticker-card-sm bg-primary-container rounded-lg px-2.5 sm:px-4 py-2.5 sm:py-3 flex flex-col justify-between gap-1 sm:min-w-[140px]">
              <span className="font-label text-[13px] sm:text-[14px] leading-tight text-on-primary-container">Akurasi</span>
              <span className="font-display text-title-lg sm:text-headline-md text-ink tabular-nums">
                {(currentStudent && currentStudent.accuracy) || 0}%
              </span>
            </div>
            {hasSolvedAnyPack && (
              <div className="sticker-card-sm bg-tertiary-container rounded-lg px-2.5 sm:px-4 py-2.5 sm:py-3 flex flex-col justify-between gap-1 sm:min-w-[140px]">
                <span className="font-label text-[13px] sm:text-[14px] leading-tight text-on-tertiary-container">Peringkat</span>
                <span className="font-display text-title-lg sm:text-headline-md text-ink tabular-nums">
                  {myWeeklyRankIdx !== -1 ? `#${myWeeklyRankIdx + 1}` : '—'}
                </span>
              </div>
            )}
          </div>
        </section>

        <section aria-labelledby="my-classes-heading" className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
            <h2 id="my-classes-heading" className="font-headline text-headline-md text-ink">Kelas Saya</h2>

            <form id="join-class-form" onSubmit={handleJoinSubmit} noValidate className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
              <input
                id="join-class-code"
                type="text"
                value={joinCode}
                onChange={(e) => {
                  setJoinCode(e.target.value.toUpperCase());
                  if (joinStatus.text) setJoinStatus({ text: '', isError: false });
                }}
                placeholder="Kode kelas"
                aria-label="Masukkan kode kelas baru"
                className="rounded-full bg-surface-container-low border-2 border-ink px-4 py-2 min-h-[44px] font-body text-body-md text-on-surface placeholder:text-on-surface-variant/70 focus:ring-0 focus:border-ink sm:w-56"
              />
              <button
                type="submit"
                className="sticker-btn-sm inline-flex items-center justify-center gap-1.5 rounded-full bg-lima text-ink px-5 py-2 min-h-[44px] font-label text-[14px] whitespace-nowrap cursor-pointer transition-transform duration-press"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add_circle</span>
                <span>Tambah Kelas</span>
              </button>
            </form>
          </div>

          <div id="my-classes-list" className="flex flex-wrap items-center gap-2">
            {memberships.length === 0 ? (
              <p className="font-body text-[14px] text-on-surface-variant">
                Kamu belum bergabung ke kelas mana pun. Masukkan kode kelas dari Bapak/Ibu Guru di atas (misalnya <strong>MONSA-2A</strong>).
              </p>
            ) : (
              memberships.map((m) => {
                const label = m.classLabel || `Kelas ${m.classId}`;
                if (m.status === 'approved') {
                  const isCurrent = m.classId === stuClass;
                  return (
                    <button
                      key={m.classId}
                      type="button"
                      onClick={() => handleSwitchClass(m.classId)}
                      className={
                        isCurrent
                          ? 'sticker-btn-sm inline-flex items-center gap-1.5 rounded-full bg-ink text-surface-container-lowest px-4 py-2 min-h-[44px] font-label text-[14px] cursor-pointer'
                          : 'sticker-btn-sm inline-flex items-center gap-1.5 rounded-full bg-surface-container-low hover:bg-lemon text-ink px-4 py-2 min-h-[44px] font-label text-[14px] cursor-pointer transition-colors'
                      }
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        {isCurrent ? 'check_circle' : 'school'}
                      </span>
                      <span>{label}</span>
                    </button>
                  );
                }
                if (m.status === 'pending') {
                  return (
                    <span
                      key={m.classId}
                      className="inline-flex items-center gap-1.5 rounded-full bg-tertiary-container text-on-tertiary-container border-2 border-ink px-4 py-2 min-h-[44px] font-label text-[14px]"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">schedule</span>
                      <span>{label} · Menunggu ACC guru</span>
                    </span>
                  );
                }
                return (
                  <span
                    key={m.classId}
                    className="inline-flex items-center gap-1.5 rounded-full bg-error-container text-on-error-container border-2 border-ink px-4 py-2 min-h-[44px] font-label text-[14px]"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">cancel</span>
                    <span>{label} · Ditolak</span>
                  </span>
                );
              })
            )}
          </div>

          {joinStatus.text && (
            <p
              id="join-class-feedback"
              className={`font-body text-[14px] font-semibold ${joinStatus.isError ? 'text-ceri' : 'text-secondary'}`}
              role="status"
              aria-live="polite"
            >
              {joinStatus.text}
            </p>
          )}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          <section className={`${hasSolvedAnyPack ? 'lg:col-span-7' : 'lg:col-span-12'} flex flex-col gap-gutter-md`} aria-labelledby="pack-list-heading">
            <div className="flex flex-wrap items-center justify-between gap-gutter-md">
              <h2 id="pack-list-heading" className="font-headline text-headline-md text-ink">Paket Soal</h2>

              <div className="inline-flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter paket soal">
                {[
                  { key: 'all', label: 'Semua Paket' },
                  { key: 'pending', label: 'Belum Selesai' },
                  { key: 'done', label: 'Sudah Tuntas' },
                ].map((tab) => {
                  const active = currentFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setCurrentFilter(tab.key)}
                      aria-selected={active ? 'true' : 'false'}
                      className={`sticker-btn-sm rounded-full px-4 py-2 min-h-[44px] font-label text-[14px] transition-transform duration-press cursor-pointer ${
                        active ? 'bg-ink text-surface-container-lowest' : 'bg-surface-container-lowest text-ink'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div id="pack-cards-container" className="flex flex-col gap-7">
              {!stuClass ? (
                <div className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg text-center">
                  <p className="font-title text-title-lg text-ink">Belum ada kelas aktif</p>
                  <p className="font-body text-body-md text-on-surface-variant mt-1">
                    Masukkan kode kelas di bagian <strong>Kelas Saya</strong> di atas dan tunggu persetujuan guru untuk membuka paket soal.
                  </p>
                </div>
              ) : visiblePacks.length === 0 ? (
                <div className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg text-center">
                  <p className="font-title text-title-lg text-ink">Belum ada paket soal pada kategori ini.</p>
                  <p className="font-body text-body-md text-on-surface-variant mt-1">
                    Pilih tab &ldquo;Semua Paket&rdquo; untuk melihat paket lainnya.
                  </p>
                </div>
              ) : (
                visiblePacks.map((pk) => {
                  const solved = isPackSolved(pk);
                  const stat = currentStudent && currentStudent.packStats && currentStudent.packStats[pk.id];
                  const pts = stat ? stat.points || 0 : 0;
                  const rawInstr = (pk.instruction || '').trim();
                  const shortInstr = rawInstr === 'Susun 3 kartu cerita yang cocok dengan angka ini:' ? '' : rawInstr;
                  const playUrl = `/susun-cerita?packId=${encodeURIComponent(pk.id)}`;

                  return (
                    <article
                      key={pk.id}
                      className={`pack-card sticker-card relative bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col gap-gutter-md ${!solved ? 'mt-2' : ''}`}
                    >
                      {!solved && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-jeruk border-[3px] border-ink px-3 py-0.5 font-label text-[14px] text-ink absolute -top-3.5 right-5">
                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">local_fire_department</span>
                          Tantangan!
                        </span>
                      )}
                      <div className={`flex flex-wrap items-start justify-between gap-gutter-sm ${!solved ? 'pt-1' : ''}`}>
                        <div className="flex flex-col gap-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-gutter-xs">
                            {solved ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-secondary-container border-2 border-ink px-3 py-0.5 font-label text-[14px] text-on-secondary-container">
                                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">check_circle</span>
                                Tuntas · {pts} poin
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-tertiary-container border-2 border-ink px-3 py-0.5 font-label text-[14px] text-on-tertiary-container">
                                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">schedule</span>
                                Belum dicoba
                              </span>
                            )}
                          </div>
                          <h3 className="font-title text-title-lg text-ink mt-0.5">{pk.title}</h3>
                        </div>
                        <span className="inline-flex items-center rounded-md bg-lemon border-[3px] border-ink px-3.5 py-1.5 font-display text-title-lg text-ink tabular-nums shrink-0">
                          {pk.eq}
                        </span>
                      </div>

                      {shortInstr && <p className="font-body text-body-lg text-on-surface-variant">{shortInstr}</p>}

                      <div className="flex items-center justify-end pt-1">
                        {solved ? (
                          <Link
                            href={playUrl}
                            className="sticker-btn-sm w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-full bg-primary-container text-ink px-6 py-2.5 min-h-[44px] font-label text-label-md transition-transform duration-press"
                          >
                            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">replay</span>
                            <span>Mainkan Lagi</span>
                          </Link>
                        ) : (
                          <Link
                            href={playUrl}
                            className="sticker-btn w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-full bg-lima text-ink px-6 py-2.5 min-h-[48px] font-label text-label-md transition-transform duration-press"
                          >
                            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">play_arrow</span>
                            <span>Mulai Main</span>
                          </Link>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>

          {hasSolvedAnyPack && (
            <aside
              id="leaderboard-widget"
              className="lg:col-span-5 lg:sticky lg:top-6 sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col gap-gutter-md"
              aria-labelledby="widget-heading"
            >
              <div className="flex items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-2">
                  <span className="w-9 h-9 rounded-full bg-lemon border-2 border-ink flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[20px] text-ink" aria-hidden="true">emoji_events</span>
                  </span>
                  <h2 id="widget-heading" className="font-headline text-headline-md text-ink">
                    Peringkat Paket Soal
                  </h2>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="pack-rank-select" className="sr-only">Pilih paket untuk melihat peringkat</label>
                <select
                  id="pack-rank-select"
                  value={selectedPackKey}
                  onChange={(e) => setSelectedPackKey(e.target.value)}
                  className="w-full rounded-lg border-[3px] border-ink bg-surface-container-low px-3.5 py-2.5 min-h-[44px] font-label text-label-md text-ink focus:outline-none focus:ring-0 focus:border-ink"
                >
                  {solvedPacks.map((pk) => (
                    <option key={pk.id} value={pk.id}>
                      {pk.title} ({pk.eq})
                    </option>
                  ))}
                  <option value="all">Keseluruhan</option>
                </select>
              </div>

              <div className="flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between px-1">
                  <span className="font-label text-[14px] text-on-surface-variant">5 Besar</span>
                  <span className="font-label text-[14px] text-on-surface-variant">Skor</span>
                </div>

                <ul id="leaderboard-list" className="flex flex-col gap-gutter-sm">
                  {leaderboardRows.length === 0 ? (
                    <li className="rounded-lg border-2 border-ink bg-surface px-3 py-3 font-body text-[14px] text-on-surface-variant text-center">
                      Belum ada siswa yang menyelesaikan paket.
                    </li>
                  ) : (
                    leaderboardRows.map((row, idx) => {
                      const rank = idx + 1;
                      const isMe = currentStudent && row.id === currentStudent.id;
                      const scoreVal = typeof row._displayScore === 'number' ? row._displayScore : row.score || 0;
                      const accLabel = `${typeof row._displayAccuracy === 'number' ? row._displayAccuracy : row.accuracy || 0}%`;
                      return (
                        <li
                          key={row.id}
                          className={`rounded-lg border-2 border-ink ${isMe ? 'bg-secondary-container' : 'bg-surface'} px-3 py-2.5 flex items-center justify-between gap-2`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-7 h-7 rounded-full border-2 border-ink flex items-center justify-center font-display text-label-md shrink-0 ${getRankBadgeClass(rank)}`}
                            >
                              {rank}
                            </span>
                            <StudentAvatar student={row} sizeClass="w-9 h-9 text-label-sm" />
                            <span className="font-title text-title-md text-ink truncate">{row.name}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 tabular-nums">
                            <span className="hidden sm:inline font-body text-[14px] text-on-surface-variant">{accLabel}</span>
                            <span className="inline-flex items-center rounded-full bg-primary-container border-2 border-ink px-2.5 py-0.5 font-label text-[14px] text-ink">
                              {scoreVal} skor
                            </span>
                          </div>
                        </li>
                      );
                    })
                  )}
                </ul>
              </div>

              <Link
                href={rankHref}
                className="sticker-btn-sm w-full inline-flex items-center justify-center gap-2 rounded-full bg-lemon text-ink px-5 py-3 min-h-[44px] font-label text-label-md transition-transform duration-press"
              >
                <span>Lihat semua</span>
              </Link>
            </aside>
          )}
        </div>
      </main>
    </div>
  );
}
