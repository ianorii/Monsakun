/*
 * Project    : Monsakun
 * Filename   : StudentDashboardClient.jsx
 * Programmer : Muhammad Rian Anugrah
 * Email      : rian22anugrah@student.upi.edu
 * Description: Menampilkan beranda siswa, daftar paket soal, pindah kelas, dan form gabung kelas.
 */

'use client';

import { useState } from 'react';
import Link from 'next/link';
import StudentAvatar from '@/components/common/StudentAvatar';
import StudentLayout from '@/components/common/StudentLayout';
import { useMonsakun } from '@/context/MonsakunContext';
import { getActiveStudentClassId } from '@/utils/monsakunHelpers';
import { calculateOverallScoring, calculatePackScoring } from '@/utils/scoring';

function getRankBadgeClass(rank) {
  if (rank === 1) return 'bg-lemon text-ink';
  if (rank === 2) return 'bg-surface-container-low text-ink';
  if (rank === 3) return 'bg-tertiary-container text-ink';
  return 'bg-surface-container text-on-surface-variant';
}

export default function StudentDashboardClient() {
  const {
    state,
    currentStudent,
    setActiveClass,
    joinClass,
    getPacksForClass,
    getLeaderboard,
  } = useMonsakun();

  const stuClass = getActiveStudentClassId(currentStudent, state.session);
  const packs = stuClass ? getPacksForClass(stuClass, false) : [];

  const [currentFilter, setCurrentFilter] = useState('all');
  const [rawSelectedPackKey, setSelectedPackKey] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [joinStatus, setJoinStatus] = useState({ text: '', isError: false });

  function getPackScoring(pk) {
    if (!currentStudent || !pk) {
      const totalQuestions = pk && Array.isArray(pk.questions) ? pk.questions.length : 0;
      return {
        status: 'Belum mulai',
        isCompleted: false,
        score: null,
        accuracy: 0,
        penalty: 0,
        correctCount: 0,
        totalQuestions,
      };
    }
    return calculatePackScoring({ pack: pk, attempts: currentStudent.scoringAttempts || [] });
  }

  function isPackSolved(pk) {
    return getPackScoring(pk).isCompleted;
  }

  const solvedPacks = packs.filter(isPackSolved);
  const solvedCount = solvedPacks.length;
  const hasSolvedAnyPack = Boolean(stuClass && solvedCount > 0);
  // Hitung akurasi dari paket kelas aktif saja agar nilai tidak terbawa dari kelas lain.
  const classOverallScoring = calculateOverallScoring({
    packs,
    attempts: (currentStudent && currentStudent.scoringAttempts) || [],
  });
  const classAccuracy = classOverallScoring.avgAccuracy !== null ? classOverallScoring.avgAccuracy : 0;

  // Pertahankan pilihan filter paket selama paket tersebut masih tuntas di kelas aktif.
  const selectedPackKey =
    rawSelectedPackKey === 'all' ||
    rawSelectedPackKey === 'weekly' ||
    solvedPacks.some((pk) => pk.id === rawSelectedPackKey)
      ? (rawSelectedPackKey === 'weekly' ? 'all' : rawSelectedPackKey)
      : solvedPacks.length
        ? solvedPacks[0].id
        : 'all';

  async function handleSwitchClass(classId) {
    if (classId === stuClass) return;
    try {
      await setActiveClass(classId);
    } catch {}
  }

  // Kirim permintaan gabung kelas baru dengan kode kelas; status awal menunggu persetujuan guru.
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
    ? `/student/leaderboard?packId=${encodeURIComponent(activePackObj.id)}`
    : '/student/leaderboard';
  const leaderboardRows = hasSolvedAnyPack ? getLeaderboard(stuClass, selectedPackKey).slice(0, 5) : [];

  const classLabel =
    stuClass && state.classes && state.classes[stuClass] && state.classes[stuClass].label
      ? state.classes[stuClass].label
      : stuClass
        ? `Kelas ${stuClass}`
        : 'Belum ada kelas aktif';

  return (
    <StudentLayout activeNav="home" rankHref={rankHref}>
        <section className="sticker-card bg-surface-container-low rounded-xl p-gutter-lg lg:p-gutter-xl flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs max-w-2xl">
            <h1 className="font-display text-headline-lg-mobile md:text-headline-lg text-ink text-balance mt-1">
              {currentStudent ? currentStudent.name : 'Siswa'}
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
                {classAccuracy}%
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
          <section className="lg:col-span-12 flex flex-col gap-gutter-md" aria-labelledby="pack-list-heading">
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

            <div id="pack-cards-container" className="flex flex-col gap-3">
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
                  const sc = getPackScoring(pk);
                  const isCompleted = sc.isCompleted;
                  const isInProgress = !isCompleted && sc.status === 'Sedang mengerjakan';
                  const totalQ = sc.totalQuestions || (Array.isArray(pk.questions) ? pk.questions.length : 0);
                  const playUrl = `/student/story-puzzle?packId=${encodeURIComponent(pk.id)}`;
                  const showStats = isCompleted || isInProgress;

                  const actionLabel = isCompleted ? 'Lihat hasil' : isInProgress ? 'Lanjutkan' : 'Mulai';
                  const actionBg = isCompleted
                    ? 'bg-surface-container-low text-ink'
                    : isInProgress
                      ? 'bg-primary-container text-ink'
                      : 'bg-lima text-ink';

                  return (
                    <article
                      key={pk.id}
                      className="pack-card sticker-card bg-surface-container-lowest rounded-xl px-4 sm:px-5 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4"
                    >
                      <div className="flex items-center justify-between sm:justify-start gap-3 min-w-0 sm:flex-1">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {isCompleted ? (
                            <span
                              role="img"
                              aria-label="Selesai"
                              title="Selesai"
                              className="w-8 h-8 rounded-full bg-secondary-container border-2 border-ink text-on-secondary-container flex items-center justify-center shrink-0"
                            >
                              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">check</span>
                            </span>
                          ) : isInProgress ? (
                            <span
                              role="img"
                              aria-label="Sedang dikerjakan"
                              title="Sedang dikerjakan"
                              className="w-8 h-8 rounded-full bg-tertiary-container border-2 border-dashed border-ink text-on-tertiary-container flex items-center justify-center shrink-0"
                            >
                              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">schedule</span>
                            </span>
                          ) : (
                            <span
                              role="img"
                              aria-label="Belum dimulai"
                              title="Belum dimulai"
                              className="w-8 h-8 rounded-full bg-surface-container-lowest border-2 border-ink/50 shrink-0"
                            />
                          )}

                          <div className="min-w-0">
                            <h3
                              title={pk.title}
                              className="font-title text-[16px] leading-tight text-ink truncate"
                            >
                              {pk.title}
                            </h3>
                            <p className="font-body text-[12px] leading-tight text-on-surface-variant mt-0.5 tabular-nums">
                              {totalQ} soal
                            </p>
                          </div>
                        </div>

                        <Link
                          href={playUrl}
                          className={`sm:hidden sticker-btn-sm inline-flex items-center justify-center rounded-full px-3.5 min-h-[44px] font-label text-[13px] font-semibold whitespace-nowrap shrink-0 transition-transform duration-press ${actionBg}`}
                        >
                          {actionLabel}
                        </Link>
                      </div>

                      {showStats && (
                        <div className="grid grid-cols-3 sm:flex sm:items-center gap-2 sm:gap-5 border-t border-ink/15 pt-2.5 sm:border-t-0 sm:pt-0 shrink-0">
                          <div className="flex flex-col items-center justify-center px-2.5 sm:px-3.5">
                            <span className="font-label text-[10px] font-semibold tracking-wider text-on-surface-variant uppercase">
                              Skor
                            </span>
                            <span
                              className={`tabular-nums leading-tight mt-0.5 ${
                                isCompleted
                                  ? 'inline-flex items-center rounded-md bg-lemon/60 px-2 py-0.5 font-display text-[17px] text-ink'
                                  : 'font-display text-[15px] text-on-surface-variant'
                              }`}
                            >
                              {isCompleted && typeof sc.score === 'number' ? sc.score : '-'}
                            </span>
                          </div>

                          {isCompleted ? (
                            <div className="flex flex-col items-center justify-center px-2.5 sm:px-3.5">
                              <span className="font-label text-[10px] font-semibold tracking-wider text-on-surface-variant uppercase">
                                Akurasi
                              </span>
                              <span className="font-label text-[14px] font-bold text-on-surface tabular-nums leading-tight mt-0.5">
                                {sc.accuracy}%
                              </span>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center justify-center px-2.5 sm:px-3.5">
                              <span className="font-label text-[10px] font-semibold tracking-wider text-on-surface-variant uppercase">
                                Progres
                              </span>
                              <span className="font-label text-[14px] font-bold text-on-surface tabular-nums leading-tight mt-0.5 whitespace-nowrap">
                                {sc.correctCount}/{totalQ} soal
                              </span>
                            </div>
                          )}

                          <div className="flex flex-col items-center justify-center px-2.5 sm:px-3.5">
                            <span className="font-label text-[10px] font-semibold tracking-wider text-on-surface-variant uppercase">
                              Pinalti
                            </span>
                            <span className="font-label text-[14px] font-bold text-on-error-container tabular-nums leading-tight mt-0.5">
                              {sc.penalty}
                            </span>
                          </div>
                        </div>
                      )}

                      <Link
                        href={playUrl}
                        className={`hidden sm:inline-flex sticker-btn-sm items-center justify-center rounded-full px-4 h-[40px] min-w-[104px] font-label text-[13px] font-semibold whitespace-nowrap shrink-0 transition-transform duration-press ${actionBg}`}
                      >
                        {actionLabel}
                      </Link>
                    </article>
                  );
                })
              )}
            </div>
          </section>
        </div>
    </StudentLayout>
  );
}
