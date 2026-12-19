/*
 * Project    : Monsakun
 * Filename   : StudentDetailClient.jsx
 * Programmer : Muhammad Rian Anugrah
 * Email      : rian22anugrah@student.upi.edu
 * Description: Menampilkan rincian progres belajar dan riwayat percobaan soal untuk satu siswa.
 */

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import TeacherLayout from '@/components/common/TeacherLayout';
import StudentAvatar from '@/components/common/StudentAvatar';
import { useMonsakun } from '@/context/MonsakunContext';
import { calculateOverallScoring } from '@/utils/scoring';

export default function StudentDetailClient() {
  const { state } = useMonsakun();
  const searchParams = useSearchParams();
  const reqNis = searchParams.get('nis') || '';

  const classes = state.classes || {};
  const classIds = Object.keys(classes);
  const approvedStudents = (state.students || []).filter((s) => s.status === 'approved');

  const [selectedClass, setActiveClass] = useState('');

  // Ambil siswa berdasarkan parameter ?nis; jika tidak cocok, fallback ke siswa approved pertama.
  const activeStudent =
    (reqNis && (state.students || []).find((s) => s.nis === reqNis)) ||
    approvedStudents[0] ||
    (state.students && state.students[0]) ||
    null;

  const activeClass =
    selectedClass && classes[selectedClass]
      ? selectedClass
      : (activeStudent && activeStudent.classId) ||
        (state.session && state.session.classId) ||
        classIds[0] ||
        '';

  const histList = (activeStudent && activeStudent.history) || [];
  const overallScoring = activeStudent
    ? calculateOverallScoring({ packs: state.packs || [], attempts: activeStudent.scoringAttempts || [] })
    : { totalScore: 0 };
  const studentClassLabel =
    activeStudent && activeStudent.classId && classes[activeStudent.classId] && classes[activeStudent.classId].label
      ? classes[activeStudent.classId].label
      : activeStudent && activeStudent.classId
        ? `Kelas ${activeStudent.classId}`
        : '';

  return (
    <TeacherLayout activeNav="students" activeClass={activeClass} onClassChange={setActiveClass}>
      <header className="flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <Link
            href="/teacher/students"
            className="sticker-btn-sm inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest hover:bg-surface-container-low text-on-surface px-4 py-2 font-label text-body-md font-semibold transition-transform duration-press"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
            <span>Kembali ke Daftar Siswa</span>
          </Link>
        </div>

        <div className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md min-w-0">
            {activeStudent && <StudentAvatar student={activeStudent} sizeClass="w-16 h-16 text-headline-md" />}
            <div className="flex flex-col gap-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <h1 id="detail-name" className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
                  {activeStudent ? activeStudent.name : 'Belum ada siswa'}
                </h1>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-surface-container-low border-2 border-ink px-3 py-0.5 font-label text-[14px] text-ink tabular-nums">
                  {overallScoring.totalScore} skor
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <section className="flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-md text-on-surface">Riwayat</h2>

        <div className="sticker-card bg-surface-container-lowest rounded-xl overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b-[3px] border-ink">
                <tr>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-body-md font-semibold text-on-surface">Waktu</th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-body-md font-semibold text-on-surface">Paket &amp; Soal</th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-body-md font-semibold text-on-surface">Percobaan</th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-body-md font-semibold text-on-surface">Hasil</th>
                </tr>
              </thead>
              <tbody id="history-tbody" className="divide-y divide-outline-variant text-body-lg">
                {histList.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-gutter-lg py-gutter-lg text-center font-body text-body-md text-on-surface-variant">
                      {activeStudent ? 'Belum ada riwayat pengerjaan terbaru.' : 'Belum ada siswa di kelas ini.'}
                    </td>
                  </tr>
                ) : (
                  histList.map((h, i) => {
                    const ok = h.result === 'Tepat';
                    return (
                      <tr key={i}>
                        <td className="px-gutter-lg py-gutter-md font-body text-body-lg text-on-surface-variant tabular-nums">{h.time}</td>
                        <td className="px-gutter-lg py-gutter-md font-title text-body-lg font-semibold text-on-surface tabular-nums">{h.pack}</td>
                        <td className="px-gutter-lg py-gutter-md font-body text-body-lg text-on-surface tabular-nums">{h.tries}</td>
                        <td className="px-gutter-lg py-gutter-md">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full ${
                              ok ? 'bg-secondary-container text-on-secondary-container' : 'bg-error-container text-on-error-container'
                            } border-2 border-ink px-3 py-0.5 font-label text-[14px] font-semibold`}
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              {ok ? 'check_circle' : 'warning'}
                            </span>
                            <span>{h.result}</span>
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <ul id="history-mobile-list" className="md:hidden divide-y-2 divide-outline-variant">
            {histList.length === 0 ? (
              <li className="px-gutter-md py-gutter-lg text-center font-body text-body-md text-on-surface-variant">
                {activeStudent ? 'Belum ada riwayat pengerjaan terbaru.' : 'Belum ada siswa di kelas ini.'}
              </li>
            ) : (
              histList.map((h, i) => {
                const ok = h.result === 'Tepat';
                return (
                  <li key={i} className="p-gutter-md flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-title text-title-md text-on-surface">{h.pack}</p>
                        <p className="font-body text-[14px] text-on-surface-variant">{h.pattern}</p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full ${
                          ok ? 'bg-secondary-container text-on-secondary-container' : 'bg-error-container text-on-error-container'
                        } border-2 border-ink px-2.5 py-0.5 font-label text-[13px] font-semibold shrink-0`}
                      >
                        <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                          {ok ? 'check_circle' : 'warning'}
                        </span>
                        <span>{h.result}</span>
                      </span>
                    </div>
                    <p className="font-body text-[14px] text-on-surface-variant tabular-nums">
                      {h.time} · {h.tries}
                    </p>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      </section>
    </TeacherLayout>
  );
}
