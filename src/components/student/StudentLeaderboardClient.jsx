/*
 * Project    : Monsakun
 * Filename   : StudentLeaderboardClient.jsx
 * Programmer : Muhammad Rian Anugrah
 * Email      : rian22anugrah@student.upi.edu
 * Description: Menampilkan podium dan tabel papan peringkat siswa dengan filter kelas dan paket soal.
 */

'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import StudentAvatar from '@/components/common/StudentAvatar';
import StudentLayout from '@/components/common/StudentLayout';
import { useMonsakun } from '@/context/MonsakunContext';
import { getActiveStudentClassId } from '@/utils/monsakunHelpers';

function PodiumCard({ rank, student, isMe, elevated }) {
  const sizeClass =
    rank === 1
      ? 'w-16 h-16 text-headline-md'
      : 'w-12 h-12 sm:w-14 sm:h-14 text-title-lg sm:text-headline-md';
  const orderCls =
    rank === 1
      ? 'col-span-2 md:col-span-1 md:pb-12 order-1 md:order-2 p-gutter-lg sm:p-gutter-xl'
      : rank === 2
        ? 'order-2 md:order-1 p-gutter-md sm:p-gutter-lg'
        : 'order-3 p-gutter-md sm:p-gutter-lg';
  const bgCls = isMe ? 'bg-lemon/40' : 'bg-surface-container-lowest';

  const scoreVal = student ? (typeof student._displayScore === 'number' ? student._displayScore : student.score || 0) : 0;
  const penaltyVal = student ? (typeof student._displayPenalty === 'number' ? student._displayPenalty : student.penalty || 0) : 0;
  const acc = student ? (typeof student._displayAccuracy === 'number' ? student._displayAccuracy : student.accuracy || 0) : 0;
  const meta = !student
    ? 'Belum ada siswa selesai'
    : `Akurasi ${acc}% · Pinalti ${penaltyVal}`;

  return (
    <article
      className={`sticker-card ${bgCls} rounded-xl flex flex-col items-center text-center gap-2 sm:gap-gutter-sm ${orderCls} ${
        !student ? 'opacity-50' : ''
      }`}
    >
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {elevated ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-lima border-2 border-ink px-3 py-0.5 font-label text-[14px] text-ink">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">emoji_events</span>
            Juara 1
          </span>
        ) : (
          <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-surface-container-low border-2 border-ink flex items-center justify-center font-display text-title-md sm:text-title-lg text-ink">
            {rank}
          </span>
        )}
        {isMe && (
          <span className="inline-flex items-center rounded-full bg-lemon border-2 border-ink px-2.5 py-0.5 font-label text-[12px] font-bold text-ink">
            Kamu
          </span>
        )}
      </div>
      <div className="flex items-center justify-center">
        {student && <StudentAvatar student={student} sizeClass={sizeClass} />}
      </div>
      <div className="min-w-0 w-full">
        <h2 className={`${elevated ? 'font-headline text-headline-md' : 'font-title text-title-md sm:text-title-lg'} text-on-surface truncate`}>
          {student ? student.name : '—'}
        </h2>
        <p className="font-body text-[13px] sm:text-body-md text-on-surface-variant tabular-nums">{meta}</p>
      </div>
      <span
        className={`inline-flex items-center gap-1 rounded-full bg-primary-container border-2 border-ink ${
          elevated ? 'px-4 py-1 font-label text-label-lg' : 'px-3 py-1 font-label text-[14px]'
        } text-ink tabular-nums`}
      >
        {student ? `${scoreVal} skor` : '-'}
      </span>
    </article>
  );
}

function EmptyLeaderboardState({ description }) {
  return (
    <section
      aria-label="Peringkat belum tersedia"
      className="sticker-card bg-primary-container/60 rounded-xl p-gutter-xl max-w-xl mx-auto w-full flex flex-col items-center text-center gap-gutter-md"
    >
      <span className="w-16 h-16 rounded-full bg-lemon border-[3px] border-ink flex items-center justify-center shadow-[0_3px_0_#2E170D]">
        <span className="material-symbols-outlined text-[34px] text-ink" aria-hidden="true">
          emoji_events
        </span>
      </span>
      <span className="inline-flex items-center rounded-full bg-surface-container-lowest border-2 border-ink px-3.5 py-0.5 font-label text-[13px] font-bold text-ink">
        Segera hadir
      </span>
      <div className="flex flex-col gap-1.5">
        <h2 className="font-headline text-headline-md text-ink">
          Peringkat belum tersedia
        </h2>
        <p className="font-body text-body-md text-on-surface-variant">
          {description}
        </p>
      </div>
    </section>
  );
}

export default function StudentLeaderboardClient() {
  const { state, ready, currentStudent, getPacksForClass, getLeaderboard } = useMonsakun();
  const searchParams = useSearchParams();
  const router = useRouter();

  const role = (state.session && state.session.role) || 'guest';
  const isStudent = role === 'student';

  const approvedClasses = useMemo(() => {
    const classesMap = state.classes || {};
    if (isStudent && currentStudent) {
      const memberships = Array.isArray(currentStudent.memberships) && currentStudent.memberships.length > 0
        ? currentStudent.memberships.filter((m) => m.status === 'approved')
        : (currentStudent.classId && currentStudent.status === 'approved'
            ? [{ classId: currentStudent.classId, classLabel: (classesMap[currentStudent.classId] && classesMap[currentStudent.classId].label) || `Kelas ${currentStudent.classId}`, status: 'approved' }]
            : []);
      const seen = new Set();
      return memberships
        .filter((m) => {
          if (!m.classId || seen.has(m.classId)) return false;
          seen.add(m.classId);
          return true;
        })
        .map((m) => ({
          id: m.classId,
          label: m.classLabel || (classesMap[m.classId] && classesMap[m.classId].label) || `Kelas ${m.classId}`,
        }));
    }
    const fallbackClassId = (state.session && state.session.classId) || Object.keys(classesMap)[0] || '';
    if (!fallbackClassId) return [];
    return [
      {
        id: fallbackClassId,
        label: (classesMap[fallbackClassId] && classesMap[fallbackClassId].label) || `Kelas ${fallbackClassId}`,
      },
    ];
  }, [isStudent, currentStudent, state.classes, state.session]);

  const defaultClassId = useMemo(() => {
    const active = currentStudent
      ? getActiveStudentClassId(currentStudent, state.session)
      : (state.session && state.session.classId) || '';
    if (active && approvedClasses.some((c) => c.id === active)) return active;
    return approvedClasses[0] ? approvedClasses[0].id : '';
  }, [currentStudent, state.session, approvedClasses]);

  const urlClassId = searchParams.get('classId') || searchParams.get('kelas') || '';
  const urlPackRaw = searchParams.get('packId') || searchParams.get('paket') || 'all';
  const urlPackId = urlPackRaw === 'semua' || urlPackRaw === 'weekly' ? 'all' : urlPackRaw;

  const selectedClassId = useMemo(() => {
    if (urlClassId && approvedClasses.some((c) => c.id === urlClassId)) {
      return urlClassId;
    }
    return defaultClassId;
  }, [urlClassId, approvedClasses, defaultClassId]);

  const packs = useMemo(
    () => (selectedClassId ? getPacksForClass(selectedClassId, false) : []),
    [selectedClassId, getPacksForClass]
  );

  const selectedPackId = useMemo(() => {
    if (urlPackId === 'all' || packs.some((p) => p.id === urlPackId)) {
      return urlPackId;
    }
    return 'all';
  }, [urlPackId, packs]);

  const hasNoClass = ready && approvedClasses.length === 0;
  const hasNoPublishedPacks = Boolean(selectedClassId && packs.length === 0);
  const showEmptyState = hasNoClass || hasNoPublishedPacks;

  const classLabel = useMemo(() => {
    const found = approvedClasses.find((c) => c.id === selectedClassId);
    if (found) return found.label;
    if (selectedClassId) return `Kelas ${selectedClassId}`;
    return 'Belum ada kelas';
  }, [approvedClasses, selectedClassId]);

  const isPackMode = selectedPackId !== 'all';
  const packObj = packs.find((p) => p.id === selectedPackId) || null;
  const packTitle = packObj && packObj.title ? packObj.title : '';

  const [serverRows, setServerRows] = useState(null);
  const [loadingRows, setLoadingRows] = useState(false);

  const localRows = useMemo(
    () => (!showEmptyState && selectedClassId ? getLeaderboard(selectedClassId, selectedPackId) : []),
    [showEmptyState, selectedClassId, selectedPackId, getLeaderboard]
  );

  useEffect(() => {
    if (!ready || showEmptyState || !selectedClassId) {
      return undefined;
    }
    let cancelled = false;
    const controller = new AbortController();
    const query = new URLSearchParams({
      classId: selectedClassId,
      packId: selectedPackId,
    });
    const fetchRows = async () => {
      setLoadingRows(true);
      try {
        const res = await fetch(`/api/leaderboard?${query.toString()}`, {
          credentials: 'same-origin',
          signal: controller.signal,
        });
        if (!res.ok) {
          if (!cancelled) setServerRows([]);
          return;
        }
        const data = await res.json();
        if (!cancelled) {
          setServerRows(Array.isArray(data.leaderboard) ? data.leaderboard : []);
        }
      } catch {
        // Abort or transient error: fall back to state-derived rows.
      } finally {
        if (!cancelled) setLoadingRows(false);
      }
    };
    fetchRows();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [ready, showEmptyState, selectedClassId, selectedPackId]);

  const rows = serverRows !== null ? serverRows : localRows;
  const tableRows = rows.slice(3);

  // Sinkronkan filter kelas dan paket ke query URL agar tautan dapat dibagikan.
  function updateUrl(nextClassId, nextPackId) {
    const params = new URLSearchParams();
    if (nextClassId) params.set('classId', nextClassId);
    params.set('packId', nextPackId || 'all');
    router.replace(`/student/leaderboard?${params.toString()}`, { scroll: false });
  }

  // Saat pindah kelas, reset pilihan paket ke agregat keseluruhan.
  function handleClassChange(e) {
    const nextClass = e.target.value;
    setServerRows(null);
    updateUrl(nextClass, 'all');
  }

  function handlePackChange(e) {
    const nextPack = e.target.value;
    setServerRows(null);
    updateUrl(selectedClassId, nextPack);
  }

  // Gunakan reload penuh agar seluruh state memori dan cookie sesi bersih.
  async function handleLogout(e) {
    e.preventDefault();
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    window.location.assign('/login');
  }

  const myId = currentStudent ? currentStudent.id : null;
  const columnCount = isPackMode ? 5 : 6;
  const scopeSubtitle = isPackMode && packTitle
    ? `${classLabel} · ${packTitle}`
    : `${classLabel} · Keseluruhan`;

  const pageContent = (
    <>
        <section className="flex flex-col gap-gutter-md">
          <div className="flex items-start sm:items-center gap-gutter-md">
            <img
              src="/images/teman_monsa_juara.png"
              alt=""
              className="w-14 h-14 sm:w-24 sm:h-24 rounded-xl border-[3px] border-ink object-cover bg-surface-container-lowest shrink-0"
            />
            <div className="flex-1 min-w-0 flex flex-col gap-1">
              <h1 className="font-display text-headline-lg-mobile md:text-display-lg text-ink text-balance">
                Peringkat Penyusun Cerita
              </h1>
              {!hasNoClass && selectedClassId && (
                <p
                  id="rank-scope-badge"
                  title={scopeSubtitle}
                  className="font-label text-[14px] text-ink/90 truncate"
                >
                  {hasNoPublishedPacks ? classLabel : scopeSubtitle}
                </p>
              )}
            </div>
          </div>

          {!hasNoClass && approvedClasses.length > 0 && (
            <div className="w-full flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-end gap-gutter-sm">
              <div className="flex flex-col gap-1 w-full sm:w-auto sm:min-w-[200px]">
                <label htmlFor="class-filter-select" className="font-label text-[13px] font-semibold text-ink px-1">
                  Kelas
                </label>
                <select
                  id="class-filter-select"
                  aria-label="Pilih kelas"
                  value={selectedClassId}
                  disabled={approvedClasses.length <= 1}
                  onChange={handleClassChange}
                  className="w-full sm:w-auto max-w-full sm:max-w-[260px] min-w-0 min-h-[44px] rounded-full border-2 border-ink bg-surface-container-lowest text-ink px-4 py-2 font-label text-[14px] sm:text-label-md truncate cursor-pointer disabled:opacity-75 disabled:cursor-default focus:outline-none focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink"
                >
                  {approvedClasses.map((cls) => (
                    <option key={cls.id} value={cls.id} title={cls.label}>
                      {cls.label}
                    </option>
                  ))}
                </select>
              </div>

              {!hasNoPublishedPacks && (
                <div className="flex flex-col gap-1 w-full sm:w-auto sm:min-w-[220px]">
                  <label htmlFor="pack-filter-select" className="font-label text-[13px] font-semibold text-ink px-1">
                    Peringkat
                  </label>
                  <select
                    id="pack-filter-select"
                    aria-label="Pilih peringkat"
                    value={selectedPackId}
                    title={isPackMode && packTitle ? packTitle : 'Keseluruhan'}
                    onChange={handlePackChange}
                    className="w-full sm:w-auto max-w-full sm:max-w-[340px] min-w-0 min-h-[44px] rounded-full border-2 border-ink bg-surface-container-lowest text-ink px-4 py-2 font-label text-[14px] sm:text-label-md truncate cursor-pointer focus:outline-none focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink"
                  >
                    <option value="all">Keseluruhan</option>
                    {packs.map((pk) => (
                      <option key={pk.id} value={pk.id} title={pk.title}>
                        {pk.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {loadingRows && !showEmptyState && (
                <span className="font-label text-[13px] text-on-surface-variant pb-2" role="status" aria-live="polite">
                  Memuat peringkat...
                </span>
              )}
            </div>
          )}
        </section>

        {showEmptyState ? (
          <EmptyLeaderboardState
            description={
              hasNoClass
                ? 'Bergabung ke kelas dulu untuk melihat peringkat.'
                : 'Peringkat akan muncul setelah guru menerbitkan paket soal pertama di kelas ini.'
            }
          />
        ) : (
          <>
            <section aria-label="Tiga besar" className="grid grid-cols-2 md:grid-cols-3 gap-gutter-sm sm:gap-gutter-lg items-end">
              <PodiumCard rank={2} student={rows[1]} isMe={Boolean(rows[1] && rows[1].id === myId)} />
              <PodiumCard rank={1} student={rows[0]} isMe={Boolean(rows[0] && rows[0].id === myId)} elevated />
              <PodiumCard rank={3} student={rows[2]} isMe={Boolean(rows[2] && rows[2].id === myId)} />
            </section>

            <section aria-label="Daftar peringkat lengkap" className="sticker-card bg-surface-container-lowest rounded-xl overflow-hidden w-full">
              <div className="w-full overflow-x-auto">
                <table className="w-full min-w-[560px] text-left border-collapse">
                  <thead className="bg-surface-container-low border-b-[3px] border-ink">
                    <tr>
                      <th scope="col" className="px-gutter-md sm:px-gutter-lg py-gutter-md font-label text-label-md text-on-surface whitespace-nowrap">
                        Peringkat
                      </th>
                      <th scope="col" className="px-gutter-md sm:px-gutter-lg py-gutter-md font-label text-label-md text-on-surface whitespace-nowrap">
                        Nama siswa
                      </th>
                      {!isPackMode && (
                        <th scope="col" className="px-gutter-md sm:px-gutter-lg py-gutter-md font-label text-label-md text-on-surface whitespace-nowrap">
                          Paket selesai
                        </th>
                      )}
                      <th scope="col" className="px-gutter-md sm:px-gutter-lg py-gutter-md font-label text-label-md text-on-surface whitespace-nowrap">
                        Akurasi
                      </th>
                      <th scope="col" className="px-gutter-md sm:px-gutter-lg py-gutter-md font-label text-label-md text-on-surface whitespace-nowrap">
                        Pinalti
                      </th>
                      <th scope="col" className="px-gutter-md sm:px-gutter-lg py-gutter-md font-label text-label-md text-on-surface text-right whitespace-nowrap">
                        Skor
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {tableRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={columnCount}
                          className="px-gutter-lg py-gutter-lg text-center font-body text-body-md text-on-surface-variant"
                        >
                          {rows.length === 0
                            ? 'Belum ada siswa yang menyelesaikan paket.'
                            : 'Semua siswa yang sudah selesai tampil di podium di atas.'}
                        </td>
                      </tr>
                    ) : (
                      tableRows.map((r, idx) => {
                        const rankNum = idx + 4;
                        const isMe = r.id === myId;
                        const scoreVal = typeof r._displayScore === 'number' ? r._displayScore : r.score || 0;
                        const penaltyVal = typeof r._displayPenalty === 'number' ? r._displayPenalty : r.penalty || 0;
                        const acc = typeof r._displayAccuracy === 'number' ? r._displayAccuracy : r.accuracy || 0;
                        const donePacks = typeof r.completedPacksCount === 'number' ? r.completedPacksCount : 0;
                        const totalPacks = typeof r.totalPublishedPacks === 'number' ? r.totalPublishedPacks : packs.length;
                        return (
                          <tr key={r.id} className={isMe ? 'bg-lemon/40' : 'hover:bg-surface-container-low/50'}>
                            <td className="px-gutter-md sm:px-gutter-lg py-gutter-md font-display text-title-lg text-on-surface tabular-nums whitespace-nowrap">
                              #{rankNum}
                            </td>
                            <td className="px-gutter-md sm:px-gutter-lg py-gutter-md whitespace-nowrap">
                              <div className="flex items-center gap-gutter-sm">
                                <StudentAvatar student={r} sizeClass="w-9 h-9 text-label-md" />
                                <span className="font-title text-title-md text-on-surface">{r.name}</span>
                                {isMe && (
                                  <span className="inline-flex items-center rounded-full bg-lemon border-2 border-ink px-2 py-0.5 font-label text-[12px] font-bold text-ink">
                                    Kamu
                                  </span>
                                )}
                              </div>
                            </td>
                            {!isPackMode && (
                              <td className="px-gutter-md sm:px-gutter-lg py-gutter-md font-body text-body-md text-on-surface tabular-nums whitespace-nowrap">
                                {donePacks}/{totalPacks}
                              </td>
                            )}
                            <td className="px-gutter-md sm:px-gutter-lg py-gutter-md font-body text-body-md text-on-surface tabular-nums whitespace-nowrap">
                              {acc}%
                            </td>
                            <td className="px-gutter-md sm:px-gutter-lg py-gutter-md font-body text-body-md text-on-error-container tabular-nums whitespace-nowrap">
                              {penaltyVal}
                            </td>
                            <td className="px-gutter-md sm:px-gutter-lg py-gutter-md text-right font-label text-label-md text-on-surface tabular-nums whitespace-nowrap">
                              {scoreVal} skor
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
    </>
  );

  if (isStudent) {
    return (
      <StudentLayout activeNav="leaderboard" classId={selectedClassId}>
        {pageContent}
      </StudentLayout>
    );
  }

  return (
    <div className="bg-primary-container text-on-surface font-body antialiased stage-bg min-h-dvh flex flex-col justify-between p-gutter-md sm:p-gutter-lg lg:p-page-margin gap-gutter-lg sm:gap-gutter-xl">
      <header className="max-w-5xl mx-auto w-full flex flex-wrap items-center justify-between gap-2">
        <Link
          href={currentStudent ? '/student' : '/'}
          className="sticker-btn-sm inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest text-ink px-4 py-2 min-h-[44px] font-label text-[14px] transition-transform duration-press"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
          <span>{currentStudent ? 'Beranda Siswa' : 'Beranda'}</span>
        </Link>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center rounded-full bg-surface-container-lowest border-2 border-ink px-3.5 py-1.5 min-h-[44px] font-label text-[14px] text-ink">
            {classLabel}
          </span>
          <button
            type="button"
            onClick={handleLogout}
            className="sticker-btn-sm inline-flex items-center gap-1.5 rounded-full bg-beri text-ink px-4 py-2 min-h-[44px] font-label text-[14px] transition-transform duration-press"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">logout</span>
            <span>Keluar</span>
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto w-full flex flex-col gap-gutter-lg sm:gap-gutter-xl my-auto">
        {pageContent}
      </main>
    </div>
  );
}
