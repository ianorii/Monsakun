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
  const [selectedPackId, setSelectedPackId] = useState('');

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

  const allPacks = state.packs || [];
  const scoringAttempts = (activeStudent && activeStudent.scoringAttempts) || [];

  const attemptPackIds = new Set(scoringAttempts.map((a) => a.packId).filter(Boolean));
  const packOptions = [];
  const seenPackIds = new Set();
  for (const p of allPacks) {
    if (!p || !p.id || seenPackIds.has(p.id)) continue;
    if (!activeClass || p.classId === activeClass || attemptPackIds.has(p.id)) {
      seenPackIds.add(p.id);
      packOptions.push(p);
    }
  }
  for (const pid of attemptPackIds) {
    if (!seenPackIds.has(pid)) {
      seenPackIds.add(pid);
      packOptions.push({ id: pid, title: pid, questions: [] });
    }
  }

  const activePackId =
    selectedPackId && packOptions.some((p) => p.id === selectedPackId)
      ? selectedPackId
      : (packOptions.find((p) => attemptPackIds.has(p.id)) || packOptions[0] || {}).id || '';

  const activePack = packOptions.find((p) => p.id === activePackId) || null;
  const questionOrderMap = {};
  if (activePack && Array.isArray(activePack.questions)) {
    activePack.questions.forEach((q, idx) => {
      if (q && q.id) {
        questionOrderMap[q.id] = Number(q.orderNo) || idx + 1;
      }
    });
  }

  const filteredAttempts = scoringAttempts
    .filter((a) => (!activePackId || a.packId === activePackId))
    .map((a) => {
      const qNo = questionOrderMap[a.questionId] || null;
      const isOk = a.isCorrect === true || a.isCorrect === 1 || a.isCorrect === '1';
      return {
        id: `${a.id || ''}_${a.questionId}_${a.attemptNo}`,
        questionNo: qNo,
        attemptNo: Number(a.attemptNo) || 1,
        isCorrect: isOk,
        result: isOk ? 'Tepat' : 'Salah',
      };
    })
    .sort((a, b) => {
      const qDiff = (a.questionNo || 9999) - (b.questionNo || 9999);
      if (qDiff !== 0) return qDiff;
      return a.attemptNo - b.attemptNo;
    });

  const overallScoring = activeStudent
    ? calculateOverallScoring({ packs: allPacks, attempts: scoringAttempts })
    : { totalScore: 0 };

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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-md text-on-surface">Riwayat</h2>
          {packOptions.length > 0 && (
            <select
              id="history-pack-select"
              aria-label="Pilih paket soal"
              value={activePackId}
              onChange={(e) => setSelectedPackId(e.target.value)}
              className="w-full sm:w-auto max-w-full min-w-0 min-h-[44px] rounded-full border-2 border-ink bg-surface-container-lowest text-ink px-4 py-2 font-label text-[14px] cursor-pointer focus:outline-none"
            >
              {packOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title || p.id}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="sticker-card bg-surface-container-lowest rounded-xl overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full table-fixed text-left border-collapse">
              <thead className="bg-surface-container-low border-b-[3px] border-ink">
                <tr>
                  <th scope="col" className="w-1/3 px-gutter-lg py-gutter-md font-label text-body-md font-semibold text-on-surface">Soal</th>
                  <th scope="col" className="w-1/3 px-gutter-lg py-gutter-md font-label text-body-md font-semibold text-on-surface">Percobaan</th>
                  <th scope="col" className="w-1/3 px-gutter-lg py-gutter-md font-label text-body-md font-semibold text-on-surface">Hasil</th>
                </tr>
              </thead>
              <tbody id="history-tbody" className="divide-y divide-outline-variant text-body-lg">
                {filteredAttempts.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-gutter-lg py-gutter-lg text-center font-body text-body-md text-on-surface-variant">
                      {activeStudent ? 'Belum ada riwayat pengerjaan untuk paket ini.' : 'Belum ada siswa di kelas ini.'}
                    </td>
                  </tr>
                ) : (
                  filteredAttempts.map((h) => {
                    const ok = h.isCorrect;
                    return (
                      <tr key={h.id}>
                        <td className="px-gutter-lg py-gutter-md font-title text-body-lg font-semibold text-on-surface tabular-nums">
                          {h.questionNo != null ? h.questionNo : '—'}
                        </td>
                        <td className="px-gutter-lg py-gutter-md font-body text-body-lg text-on-surface tabular-nums">
                          Ke-{h.attemptNo}
                        </td>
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
            {filteredAttempts.length === 0 ? (
              <li className="px-gutter-md py-gutter-lg text-center font-body text-body-md text-on-surface-variant">
                {activeStudent ? 'Belum ada riwayat pengerjaan untuk paket ini.' : 'Belum ada siswa di kelas ini.'}
              </li>
            ) : (
              filteredAttempts.map((h) => {
                const ok = h.isCorrect;
                return (
                  <li key={h.id} className="p-gutter-md flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-title text-title-md text-on-surface tabular-nums">
                        Soal {h.questionNo != null ? h.questionNo : '—'}
                      </p>
                      <p className="font-body text-[14px] text-on-surface-variant tabular-nums">
                        Percobaan Ke-{h.attemptNo}
                      </p>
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
