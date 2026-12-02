import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import TeacherLayout from '../components/TeacherLayout';
import StudentAvatar from '../components/StudentAvatar';
import { computeLearningStatus, useMonsakun } from '../context/MonsakunContext';

const SLOT_TITLES = ['1 · Awal', '2 · Perubahan', '3 · Pertanyaan'];

export default function DetailSiswaPage() {
  const { state, updateStudentNote } = useMonsakun();
  const location = useLocation();
  const params = new URLSearchParams(location.search || '');
  const reqNis = params.get('nis') || '';

  const classes = state.classes || {};
  const classIds = Object.keys(classes);
  const approvedStudents = (state.students || []).filter((s) => s.status === 'approved');

  const initialStudent =
    (reqNis && approvedStudents.find((s) => s.nis === reqNis)) ||
    approvedStudents[0] ||
    (state.students && state.students[0]) ||
    null;

  const [selectedNis, setSelectedNis] = useState(initialStudent ? initialStudent.nis : '');
  const [activeClass, setActiveClass] = useState(
    (initialStudent && initialStudent.classId) ||
      (state.session && state.session.classId) ||
      classIds[0] ||
      ''
  );
  const [noteText, setNoteText] = useState((initialStudent && initialStudent.teacherNote) || '');
  const [noteStatus, setNoteStatus] = useState('');
  const [practiceSent, setPracticeSent] = useState(false);

  useEffect(() => {
    document.title = 'Monsakun — Detail Siswa';
  }, []);

  const activeStudent =
    (selectedNis && (state.students || []).find((s) => s.nis === selectedNis)) ||
    approvedStudents[0] ||
    (state.students && state.students[0]) ||
    null;

  useEffect(() => {
    if (reqNis && reqNis !== selectedNis) {
      setSelectedNis(reqNis);
    }
  }, [reqNis]);

  useEffect(() => {
    if (activeStudent) {
      setNoteText(activeStudent.teacherNote || '');
      if (activeStudent.classId) setActiveClass(activeStudent.classId);
    }
  }, [activeStudent && activeStudent.id]);

  async function handleSaveNote() {
    if (!activeStudent) return;
    try {
      await updateStudentNote(activeStudent.id, noteText.trim());
      setNoteStatus('Catatan tersimpan di database!');
      setTimeout(() => setNoteStatus(''), 2500);
    } catch (err) {
      setNoteStatus((err && err.message) || 'Gagal menyimpan catatan.');
    }
  }

  function handleSendPractice() {
    setPracticeSent(true);
    setTimeout(() => setPracticeSent(false), 2200);
  }

  const lStatus = activeStudent ? computeLearningStatus(activeStudent) : 'Berlatih';
  const pillCls =
    lStatus === 'Tuntas'
      ? 'bg-secondary-container text-on-secondary-container'
      : lStatus === 'Berlatih'
        ? 'bg-tertiary-container text-on-tertiary-container'
        : 'bg-error-container text-on-error-container';
  const pillIcon = lStatus === 'Tuntas' ? 'check_circle' : lStatus === 'Berlatih' ? 'schedule' : 'warning';

  const packStatValues =
    activeStudent && activeStudent.packStats
      ? Object.values(activeStudent.packStats).filter((ps) => ps && (ps.attempts || 0) > 0)
      : [];
  const avgTriesText = packStatValues.length
    ? `${(packStatValues.reduce((sum, ps) => sum + (ps.attempts || 1), 0) / packStatValues.length)
        .toFixed(1)
        .replace('.', ',')}x`
    : '—';

  const misc = (activeStudent && activeStudent.misconceptions) || { direction: 0, order: 0, character: 0 };
  const totalMisc = Math.max(1, (misc.direction || 0) + (misc.order || 0) + (misc.character || 0));

  let issueText = 'Tidak ada';
  if ((misc.direction || 0) >= (misc.order || 0) && (misc.direction || 0) > 0) {
    issueText = 'Arah operasi';
  } else if ((misc.order || 0) > 0) {
    issueText = 'Urutan kartu';
  } else if ((misc.character || 0) > 0) {
    issueText = 'Tokoh/benda';
  }

  const la = activeStudent ? activeStudent.lastAttempt : null;
  const histList = (activeStudent && activeStudent.history) || [];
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
            to="/guru-daftar-siswa/DaftarSiswa.html"
            className="sticker-btn-sm inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest hover:bg-surface-container-low text-on-surface px-4 py-2 font-label text-body-md font-semibold transition-transform duration-press"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
            <span>Kembali ke Daftar Siswa</span>
          </Link>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <select
              id="student-switcher"
              aria-label="Pilih siswa"
              value={activeStudent ? activeStudent.nis : ''}
              onChange={(e) => {
                setSelectedNis(e.target.value);
                setNoteStatus('');
              }}
              className="rounded-full bg-surface-container-lowest border-2 border-ink px-4 py-1.5 min-h-[44px] font-label text-body-md font-semibold text-on-surface focus:ring-0 focus:border-ink"
            >
              {approvedStudents.map((s) => (
                <option key={s.id} value={s.nis}>
                  {s.name} ({s.classId})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md min-w-0">
            {activeStudent && <StudentAvatar student={activeStudent} sizeClass="w-16 h-16 text-headline-md" />}
            <div className="flex flex-col gap-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <h1 id="detail-name" className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
                  {activeStudent ? activeStudent.name : 'Belum ada siswa'}
                </h1>
                {activeStudent && (
                  <span className={`inline-flex items-center gap-1.5 rounded-full border-2 border-ink px-3 py-0.5 font-label text-[14px] font-semibold ${pillCls}`}>
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">{pillIcon}</span>
                    <span>{lStatus}</span>
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span id="detail-meta" className="font-body text-[14px] sm:text-body-md text-on-surface-variant">
                  {activeStudent
                    ? `NIS ${activeStudent.nis} · ${studentClassLabel}`
                    : 'Setujui pendaftaran siswa atau tambahkan siswa di Daftar Siswa'}
                </span>
                <span className="inline-flex items-center rounded-full bg-surface-container-low border-2 border-ink px-3 py-0.5 font-label text-[14px] text-ink tabular-nums">
                  {(activeStudent && activeStudent.weeklyPoints) || 0} poin pekan ini
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
            <button
              id="send-practice-btn"
              type="button"
              onClick={handleSendPractice}
              disabled={!activeStudent}
              className="sticker-btn w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-primary-container text-on-primary-container font-label text-body-lg font-semibold px-gutter-lg py-2.5 min-h-[48px] cursor-pointer transition-transform duration-press"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">send</span>
              <span>{practiceSent ? 'Paket latihan terkirim!' : 'Kirim paket latihan'}</span>
            </button>
          </div>
        </div>
      </header>

      <section aria-label="Ringkasan belajar siswa" className="grid grid-cols-2 md:grid-cols-3 gap-gutter-sm sm:gap-gutter-lg items-stretch">
        <article className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-2 h-full">
          <h2 className="font-title text-title-md sm:text-title-lg text-on-surface">Akurasi</h2>
          <p id="metric-acc" className="font-display text-headline-lg-mobile sm:text-display-lg text-on-surface tabular-nums">
            {(activeStudent && activeStudent.accuracy) || 0}%
          </p>
          <p id="metric-done" className="font-body text-[14px] text-on-surface-variant tabular-nums">
            {(activeStudent && activeStudent.doneCount) || 0} / {activeStudent && activeStudent.totalCount != null ? activeStudent.totalCount : 0} soal tuntas
          </p>
        </article>

        <article className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-2 h-full">
          <h2 className="font-title text-title-md sm:text-title-lg text-on-surface">Percobaan</h2>
          <p id="metric-tries" className="font-display text-headline-lg-mobile sm:text-display-lg text-on-surface tabular-nums">
            {avgTriesText}
          </p>
          <p className="font-body text-[14px] text-on-surface-variant">per soal</p>
        </article>

        <article className="col-span-2 md:col-span-1 sticker-card bg-surface-container-lowest rounded-xl p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-2 h-full">
          <h2 className="font-title text-title-md sm:text-title-lg text-on-surface">Kendala utama</h2>
          <p id="metric-issue" className="font-headline text-headline-md text-error">
            {activeStudent ? issueText : '—'}
          </p>
        </article>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
        <article className="lg:col-span-5 sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col justify-start gap-gutter-lg h-full">
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-headline-md text-on-surface">Pola kesalahan</h2>
          </div>

          <div className="flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="font-title text-title-md text-on-surface">Arah hubungan terbalik</span>
                <span className="font-label text-body-md font-semibold text-error tabular-nums">{misc.direction || 0} kali</span>
              </div>
              <div className="w-full h-3.5 rounded-full bg-surface-container-low border-2 border-ink overflow-hidden">
                <div className="h-full bg-error" style={{ width: `${Math.round(((misc.direction || 0) / totalMisc) * 100)}%` }} />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="font-title text-title-md text-on-surface">Urutan kartu tertukar</span>
                <span className="font-label text-body-md font-semibold text-on-surface tabular-nums">{misc.order || 0} kali</span>
              </div>
              <div className="w-full h-3.5 rounded-full bg-surface-container-low border-2 border-ink overflow-hidden">
                <div className="h-full bg-jeruk" style={{ width: `${Math.round(((misc.order || 0) / totalMisc) * 100)}%` }} />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="font-title text-title-md text-on-surface">Tokoh cerita salah</span>
                <span className="font-label text-body-md font-semibold text-on-surface-variant tabular-nums">{misc.character || 0} kali</span>
              </div>
              <div className="w-full h-3.5 rounded-full bg-surface-container-low border-2 border-ink overflow-hidden">
                <div className="h-full bg-lima" style={{ width: `${Math.round(((misc.character || 0) / totalMisc) * 100)}%` }} />
              </div>
            </div>
          </div>
        </article>

        <article className="lg:col-span-7 sticker-card bg-surface-container-low rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md h-full">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">Susunan kartu terakhir</h2>
              <p className="font-body text-body-md text-on-surface-variant">
                {la ? la.packTitle || 'Paket latihan' : 'Belum ada percobaan tercatat'}
              </p>
            </div>
            {la ? (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border-2 border-ink px-3 py-0.5 font-label text-body-md font-semibold ${
                  la.wrongSlotIndex === -1
                    ? 'bg-secondary-container text-on-secondary-container'
                    : 'bg-error-container text-on-error-container'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {la.wrongSlotIndex === -1 ? 'check_circle' : 'error'}
                </span>
                <span>{la.statusLabel}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest text-on-surface border-2 border-ink px-3 py-0.5 font-label text-body-md font-semibold">
                Menunggu latihan
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-sm">
            {!la ? (
              <p className="col-span-full font-body text-body-md text-on-surface-variant">
                Siswa belum mengerjakan soal baru.
              </p>
            ) : (
              (la.slots || []).map((txt, idx) => {
                const isWrong = idx === la.wrongSlotIndex;
                return (
                  <div
                    key={idx}
                    className={
                      isWrong
                        ? 'bg-error-container border-2 border-ceri rounded-lg p-3 flex flex-col gap-1'
                        : 'bg-surface-container-lowest border-2 border-ink rounded-lg p-3 flex flex-col gap-1'
                    }
                  >
                    <span className={`font-label text-label-sm ${isWrong ? 'text-error' : 'text-on-surface-variant'}`}>
                      {SLOT_TITLES[idx] || `Kartu ${idx + 1}`}{isWrong ? ' · Salah' : ''}
                    </span>
                    <p className={`font-body text-body-md ${isWrong ? 'text-on-error-container font-semibold' : 'text-on-surface'}`}>
                      {txt}
                    </p>
                  </div>
                );
              })
            )}
          </div>

          <div className="bg-surface-container-lowest border-2 border-ink rounded-lg p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="teacher-note-input" className="font-label text-[14px] font-semibold text-on-surface">
                Catatan guru
              </label>
              <span className="font-body text-[14px] text-secondary font-medium">{noteStatus}</span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <textarea
                id="teacher-note-input"
                rows={4}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                disabled={!activeStudent}
                className="flex-1 rounded-md bg-surface-container-low border-2 border-ink p-2.5 font-body text-body-md text-on-surface focus:ring-0 focus:border-ink"
              />
              <button
                id="save-note-btn"
                type="button"
                disabled={!activeStudent}
                onClick={handleSaveNote}
                className="sticker-btn-sm w-full sm:w-auto sm:self-end rounded-full bg-lima text-ink font-label text-[14px] font-semibold px-4 py-2.5 min-h-[44px] cursor-pointer shrink-0"
              >
                Simpan catatan
              </button>
            </div>
          </div>
        </article>
      </section>

      <section className="flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-md text-on-surface">Riwayat</h2>

        <div className="sticker-card bg-surface-container-lowest rounded-xl overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b-[3px] border-ink">
                <tr>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-body-md font-semibold text-on-surface">Waktu</th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-body-md font-semibold text-on-surface">Paket &amp; Soal</th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-body-md font-semibold text-on-surface">Pola cerita</th>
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
                        <td className="px-gutter-lg py-gutter-md font-body text-body-lg text-on-surface">{h.pattern}</td>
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

