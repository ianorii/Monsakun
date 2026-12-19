'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import StudentAvatar from '@/components/common/StudentAvatar';
import StudentLayout from '@/components/common/StudentLayout';
import { useMonsakun } from '@/context/MonsakunContext';
import { getActiveStudentClassId, isStudentPackCompleted } from '@/utils/monsakunHelpers';

function PodiumCard({ rank, student, isMe, isPackMode, elevated }) {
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
  const bgCls = isMe ? 'bg-secondary-container' : 'bg-surface-container-lowest';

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
        {scoreVal} skor
      </span>
    </article>
  );
}

export default function PeringkatSiswaClient() {
  const { state, ready, currentStudent, getPacksForClass, getLeaderboard } = useMonsakun();
  const searchParams = useSearchParams();
  const router = useRouter();

  const studentClass = currentStudent
    ? getActiveStudentClassId(currentStudent, state.session)
    : (state.session && state.session.classId) || '';

  const packs = studentClass ? getPacksForClass(studentClass, false) : [];
  const selectablePacks = currentStudent
    ? packs.filter((pk) => isStudentPackCompleted(currentStudent, pk))
    : packs;
  const canViewLeaderboard = !currentStudent || Boolean(studentClass && selectablePacks.length > 0);

  useEffect(() => {
    if (ready && currentStudent && !canViewLeaderboard) {
      router.replace('/siswa');
    }
  }, [ready, currentStudent, canViewLeaderboard, router]);
  const classLabel =
    studentClass && state.classes && state.classes[studentClass] && state.classes[studentClass].label
      ? state.classes[studentClass].label
      : studentClass
        ? `Kelas ${studentClass}`
        : 'Belum ada kelas';

  const reqPackId = searchParams.get('packId') || 'all';

  const [rawSelectedPackId, setSelectedPackId] = useState(reqPackId);
  const selectedPackId =
    rawSelectedPackId === 'all' ||
    rawSelectedPackId === 'weekly' ||
    selectablePacks.some((p) => p.id === rawSelectedPackId)
      ? (rawSelectedPackId === 'weekly' ? 'all' : rawSelectedPackId)
      : 'all';

  async function handleLogout(e) {
    e.preventDefault();
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    window.location.assign('/masuk');
  }

  const role = (state.session && state.session.role) || 'guest';
  const isStudent = role === 'student';
  const isPackMode = selectedPackId !== 'all';
  const packObj = selectablePacks.find((p) => p.id === selectedPackId);
  const rows = studentClass ? getLeaderboard(studentClass, selectedPackId) : [];
  const myId = currentStudent ? currentStudent.id : null;
  const myRankIdx = myId ? rows.findIndex((r) => r.id === myId) : -1;

  if (ready && currentStudent && !canViewLeaderboard) {
    return (
      <div className="min-h-dvh dash-bg flex items-center justify-center p-6 font-label text-on-surface">
        Memuat...
      </div>
    );
  }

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
              <p id="rank-scope-badge" className="font-label text-[14px] text-ink/90">
                {!studentClass
                  ? 'Belum ada kelas aktif'
                  : isPackMode && packObj
                    ? `${classLabel} · ${packObj.title} (${packObj.eq})`
                    : `${classLabel} · Reset tiap Senin`}
              </p>
            </div>
          </div>

          <div className="w-full flex flex-wrap items-center gap-gutter-sm">
            <select
              id="pack-filter-select"
              aria-label="Pilih paket soal"
              value={selectedPackId}
              onChange={(e) => setSelectedPackId(e.target.value)}
              className="w-full sm:w-auto max-w-full min-w-0 min-h-[44px] rounded-full border-2 border-ink bg-surface-container-lowest text-ink px-4 py-2 font-label text-[14px] sm:text-label-md cursor-pointer focus:outline-none"
            >
              <option value="all">Keseluruhan</option>
              {selectablePacks.map((pk) => (
                <option key={pk.id} value={pk.id}>
                  {pk.title} ({pk.eq})
                </option>
              ))}
            </select>
          </div>
        </section>

        <section aria-label="Tiga besar" className="grid grid-cols-2 md:grid-cols-3 gap-gutter-sm sm:gap-gutter-lg items-end">
          <PodiumCard rank={2} student={rows[1]} isMe={Boolean(rows[1] && rows[1].id === myId)} isPackMode={isPackMode} />
          <PodiumCard rank={1} student={rows[0]} isMe={Boolean(rows[0] && rows[0].id === myId)} isPackMode={isPackMode} elevated />
          <PodiumCard rank={3} student={rows[2]} isMe={Boolean(rows[2] && rows[2].id === myId)} isPackMode={isPackMode} />
        </section>

        <section aria-label="Daftar peringkat lengkap" className="sticker-card bg-surface-container-lowest rounded-xl overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b-[3px] border-ink">
                <tr>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface">Peringkat</th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface">Nama siswa</th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface">Akurasi</th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface">Pinalti</th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface text-right">Skor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-gutter-lg py-gutter-lg text-center font-body text-body-md text-on-surface-variant">
                      {studentClass ? 'Belum ada siswa yang menyelesaikan paket ini.' : 'Gabung ke kelas terlebih dahulu untuk melihat peringkat.'}
                    </td>
                  </tr>
                ) : (
                  rows.slice(3).map((r, idx) => {
                    const rankNum = idx + 4;
                    const isMe = r.id === myId;
                    const scoreVal = typeof r._displayScore === 'number' ? r._displayScore : r.score || 0;
                    const penaltyVal = typeof r._displayPenalty === 'number' ? r._displayPenalty : r.penalty || 0;
                    const acc = typeof r._displayAccuracy === 'number' ? r._displayAccuracy : r.accuracy || 0;
                    return (
                      <tr key={r.id} className={isMe ? 'bg-secondary-container/70' : 'hover:bg-surface-container-low/50'}>
                        <td className="px-gutter-lg py-gutter-md font-display text-title-lg text-on-surface tabular-nums">#{rankNum}</td>
                        <td className="px-gutter-lg py-gutter-md">
                          <div className="flex items-center gap-gutter-sm">
                            <StudentAvatar student={r} sizeClass="w-9 h-9 text-label-md" />
                            <span className="font-title text-title-md text-on-surface">{r.name}</span>
                          </div>
                        </td>
                        <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface tabular-nums">{acc}%</td>
                        <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-error-container tabular-nums">{penaltyVal}</td>
                        <td className="px-gutter-lg py-gutter-md text-right font-label text-label-md text-on-surface tabular-nums">{scoreVal} skor</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <ul className="md:hidden divide-y-2 divide-outline-variant">
            {rows.length === 0 ? (
              <li className="px-gutter-md py-gutter-lg text-center font-body text-body-md text-on-surface-variant">
                {studentClass ? 'Belum ada siswa yang menyelesaikan paket ini.' : 'Gabung ke kelas terlebih dahulu untuk melihat peringkat.'}
              </li>
            ) : (
              rows.slice(3).map((r, idx) => {
                const rankNum = idx + 4;
                const isMe = r.id === myId;
                const scoreVal = typeof r._displayScore === 'number' ? r._displayScore : r.score || 0;
                const penaltyVal = typeof r._displayPenalty === 'number' ? r._displayPenalty : r.penalty || 0;
                const acc = typeof r._displayAccuracy === 'number' ? r._displayAccuracy : r.accuracy || 0;
                return (
                  <li key={r.id} className={`px-gutter-md py-3 flex items-center justify-between gap-2 ${isMe ? 'bg-secondary-container/70' : ''}`}>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-display text-title-md text-on-surface tabular-nums w-7 shrink-0">#{rankNum}</span>
                      <StudentAvatar student={r} sizeClass="w-9 h-9 text-label-md" />
                      <div className="min-w-0">
                        <p className="font-title text-title-md text-on-surface truncate">{r.name}</p>
                        <p className="font-body text-[14px] text-on-surface-variant tabular-nums">Akurasi {acc}% · Pinalti {penaltyVal}</p>
                      </div>
                    </div>
                    <span className="inline-flex items-center rounded-full bg-primary-container border-2 border-ink px-2.5 py-0.5 font-label text-[14px] text-ink tabular-nums shrink-0">
                      {scoreVal} skor
                    </span>
                  </li>
                );
              })
            )}
          </ul>
        </section>

        {currentStudent && myRankIdx >= 3 && (
          <div className="sticky bottom-4 z-20 sticker-card rounded-xl bg-secondary-container px-gutter-lg py-3 flex items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-sm min-w-0">
              <span className="font-display text-title-lg text-ink tabular-nums shrink-0">#{myRankIdx + 1}</span>
              <span className="font-title text-title-md text-ink truncate">Peringkat kamu · {currentStudent.name}</span>
            </div>
            <span className="inline-flex items-center rounded-full bg-primary-container border-2 border-ink px-3 py-0.5 font-label text-[14px] text-ink tabular-nums shrink-0">
              {rows[myRankIdx]._displayScore || 0} skor
            </span>
          </div>
        )}

        {studentClass && (
          <div className="flex justify-center">
            <Link
              href="/susun-cerita"
              className="sticker-btn w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-lima text-ink px-gutter-xl py-3 min-h-[48px] font-label text-label-lg transition-transform duration-press"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">play_arrow</span>
              <span>Main lagi</span>
            </Link>
          </div>
        )}
    </>
  );

  if (isStudent) {
    return <StudentLayout activeNav="leaderboard">{pageContent}</StudentLayout>;
  }

  return (
    <div className="bg-primary-container text-on-surface font-body antialiased stage-bg min-h-dvh flex flex-col justify-between p-gutter-md sm:p-gutter-lg lg:p-page-margin gap-gutter-lg sm:gap-gutter-xl">
      <header className="max-w-5xl mx-auto w-full flex flex-wrap items-center justify-between gap-2">
        <Link
          href={currentStudent ? '/siswa' : '/'}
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
