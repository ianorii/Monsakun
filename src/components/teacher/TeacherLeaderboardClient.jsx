/*
 * Project    : Monsakun
 * Filename   : TeacherLeaderboardClient.jsx
 * Programmer : Muhammad Rian Anugrah
 * Email      : rian22anugrah@student.upi.edu
 * Description: Menampilkan podium dan daftar peringkat siswa per kelas untuk pemantauan guru.
 */

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import TeacherLayout from '@/components/common/TeacherLayout';
import StudentAvatar from '@/components/common/StudentAvatar';
import { useMonsakun } from '@/context/MonsakunContext';

function TeacherPodiumCard({ rank, student, elevated }) {
  const router = useRouter();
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

  const scoreVal = student ? (typeof student._displayScore === 'number' ? student._displayScore : student.score || 0) : 0;
  const acc = student ? (typeof student._displayAccuracy === 'number' ? student._displayAccuracy : student.accuracy || 0) : 0;
  const meta = !student
    ? 'Belum ada siswa selesai'
    : `Akurasi ${acc}%`;
  const detailUrl = student ? `/teacher/student-detail?nis=${encodeURIComponent(student.nis)}` : null;

  return (
    <article
      onClick={() => detailUrl && router.push(detailUrl)}
      className={`sticker-card bg-surface-container-lowest rounded-xl flex flex-col items-center text-center gap-2 sm:gap-gutter-sm ${orderCls} ${
        student ? 'cursor-pointer hover:-translate-y-0.5 transition-transform' : 'opacity-50'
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
          {student ? (
            <Link href={detailUrl} onClick={(e) => e.stopPropagation()}>
              {student.name}
            </Link>
          ) : (
            '—'
          )}
        </h2>
        <p className="font-body text-[13px] sm:text-body-md text-on-surface-variant tabular-nums">{meta}</p>
      </div>
      <div className="flex items-center gap-1">
        <span
          className={`inline-flex items-center gap-1 rounded-full bg-primary-container border-2 border-ink ${
            elevated ? 'px-4 py-1 font-label text-label-lg' : 'px-3 py-1 font-label text-[14px]'
          } text-ink tabular-nums`}
        >
          {scoreVal} skor
        </span>
        <span className={`material-symbols-outlined ${elevated ? 'text-[20px]' : 'text-[18px]'} text-ink`} aria-hidden="true">
          chevron_right
        </span>
      </div>
    </article>
  );
}

export default function TeacherLeaderboardClient() {
  const { state, getPacksForClass, getLeaderboard } = useMonsakun();
  const searchParams = useSearchParams();
  const router = useRouter();

  const classes = state.classes || {};
  const classIds = Object.keys(classes);
  const initialClass =
    state.session && state.session.classId && classes[state.session.classId]
      ? state.session.classId
      : classIds[0] || '';

  const [selectedClass, setActiveClass] = useState('');
  const activeClass = selectedClass && classes[selectedClass] ? selectedClass : initialClass;
  const reqPackId = searchParams.get('packId') || 'all';
  const packs = activeClass ? getPacksForClass(activeClass, false) : [];
  const [rawSelectedPackId, setSelectedPackId] = useState(reqPackId);
  // Normalkan nilai `weekly` lama ke mode agregat keseluruhan (`all`).
  const selectedPackId =
    rawSelectedPackId === 'all' || rawSelectedPackId === 'weekly' || packs.some((p) => p.id === rawSelectedPackId)
      ? (rawSelectedPackId === 'weekly' ? 'all' : rawSelectedPackId)
      : 'all';

  const rows = activeClass ? getLeaderboard(activeClass, selectedPackId) : [];

  return (
    <TeacherLayout activeNav="leaderboard" activeClass={activeClass} onClassChange={setActiveClass}>
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
            Peringkat Kelas
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
          {classIds.length > 1 && (
            <div id="class-tabs" className="flex flex-wrap items-center gap-gutter-xs" role="group" aria-label="Pilih kelas">
              {classIds.map((cid) => {
                const active = cid === activeClass;
                const lbl = (classes[cid] && classes[cid].label) || `Kelas ${cid}`;
                return (
                  <button
                    key={cid}
                    type="button"
                    aria-pressed={active ? 'true' : 'false'}
                    onClick={() => setActiveClass(cid)}
                    className={
                      active
                        ? 'class-tab rounded-full border-2 border-ink bg-ink text-surface-container-lowest px-4 py-2 min-h-[44px] font-label text-[14px] cursor-pointer'
                        : 'class-tab rounded-full border-2 border-ink bg-surface-container-lowest text-on-surface px-4 py-2 min-h-[44px] font-label text-[14px] cursor-pointer'
                    }
                  >
                    {lbl}
                  </button>
                );
              })}
            </div>
          )}
          <select
            id="pack-filter-select"
            aria-label="Pilih paket soal"
            value={selectedPackId}
            onChange={(e) => setSelectedPackId(e.target.value)}
            className="w-full sm:w-auto max-w-full min-w-0 min-h-[44px] rounded-full border-2 border-ink bg-surface-container-lowest text-ink px-4 py-2 font-label text-[14px] cursor-pointer focus:outline-none"
          >
            <option value="all">Keseluruhan</option>
            {packs.map((pk) => (
              <option key={pk.id} value={pk.id}>
                {pk.title} ({pk.eq})
              </option>
            ))}
          </select>
        </div>
      </header>

      <section aria-label="Tiga besar" className="grid grid-cols-2 md:grid-cols-3 gap-gutter-sm sm:gap-gutter-lg items-end">
        <TeacherPodiumCard rank={2} student={rows[1]} />
        <TeacherPodiumCard rank={1} student={rows[0]} elevated />
        <TeacherPodiumCard rank={3} student={rows[2]} />
      </section>

      <section aria-label="Daftar peringkat lengkap" className="sticker-card bg-surface-container-lowest rounded-xl overflow-hidden">
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low border-b-[3px] border-ink">
              <tr>
                <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface">Peringkat</th>
                <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface">Nama siswa</th>
                <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface">Akurasi</th>
                <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface text-right">Skor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-gutter-lg py-gutter-lg text-center font-body text-body-md text-on-surface-variant">
                    Belum ada siswa yang menyelesaikan paket ini.
                  </td>
                </tr>
              ) : (
                rows.slice(3).map((r, idx) => {
                  const rankNum = idx + 4;
                  const detailUrl = `/teacher/student-detail?nis=${encodeURIComponent(r.nis)}`;
                  const scoreVal = typeof r._displayScore === 'number' ? r._displayScore : r.score || 0;
                  const acc = typeof r._displayAccuracy === 'number' ? r._displayAccuracy : r.accuracy || 0;
                  return (
                    <tr key={r.id} onClick={() => router.push(detailUrl)} className="hover:bg-surface-container-low/50 cursor-pointer">
                      <td className="px-gutter-lg py-gutter-md font-display text-title-lg text-on-surface tabular-nums">#{rankNum}</td>
                      <td className="px-gutter-lg py-gutter-md">
                        <Link
                          href={detailUrl}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-gutter-sm font-title text-title-md text-on-surface underline underline-offset-2"
                        >
                          <StudentAvatar student={r} sizeClass="w-9 h-9 text-label-md" />
                          <span>{r.name}</span>
                        </Link>
                      </td>
                      <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface tabular-nums">{acc}%</td>
                      <td className="px-gutter-lg py-gutter-md text-right font-label text-label-md text-on-surface tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          {scoreVal} skor
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">chevron_right</span>
                        </span>
                      </td>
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
              Belum ada siswa yang menyelesaikan paket ini.
            </li>
          ) : (
            rows.slice(3).map((r, idx) => {
              const rankNum = idx + 4;
              const detailUrl = `/teacher/student-detail?nis=${encodeURIComponent(r.nis)}`;
              const scoreVal = typeof r._displayScore === 'number' ? r._displayScore : r.score || 0;
              const acc = typeof r._displayAccuracy === 'number' ? r._displayAccuracy : r.accuracy || 0;
              return (
                <li key={r.id}>
                  <Link href={detailUrl} className="px-gutter-md py-3 min-h-[56px] flex items-center justify-between gap-2 hover:bg-surface-container-low/50">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-display text-title-md text-on-surface tabular-nums w-7 shrink-0">#{rankNum}</span>
                      <StudentAvatar student={r} sizeClass="w-9 h-9 text-label-md" />
                      <div className="min-w-0">
                        <p className="font-title text-title-md text-on-surface truncate underline underline-offset-2">{r.name}</p>
                        <p className="font-body text-[14px] text-on-surface-variant tabular-nums">Akurasi {acc}%</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="inline-flex items-center rounded-full bg-primary-container border-2 border-ink px-2.5 py-0.5 font-label text-[14px] text-ink tabular-nums">
                        {scoreVal} skor
                      </span>
                      <span className="material-symbols-outlined text-[20px] text-ink" aria-hidden="true">chevron_right</span>
                    </div>
                  </Link>
                </li>
              );
            })
          )}
        </ul>
      </section>
    </TeacherLayout>
  );
}
