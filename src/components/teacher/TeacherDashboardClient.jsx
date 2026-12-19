/*
 * Project    : Monsakun
 * Filename   : TeacherDashboardClient.jsx
 * Programmer : Muhammad Rian Anugrah
 * Email      : rian22anugrah@student.upi.edu
 * Description: Menampilkan dasbor guru, manajemen paket soal, dan ekspor rekap nilai ke CSV.
 */

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import TeacherLayout from '@/components/common/TeacherLayout';
import StudentAvatar from '@/components/common/StudentAvatar';
import { useMonsakun } from '@/context/MonsakunContext';
import { getMembershipStatus } from '@/utils/monsakunHelpers';
import { calculatePackScoring, calculateOverallScoring } from '@/utils/scoring';

function slugifyFilename(str, fallback = 'data') {
  const cleaned = String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || fallback;
}

export default function TeacherDashboardClient() {
  const { state, createPack, deletePack, resetPackProgress, getPacksForClass } = useMonsakun();
  const router = useRouter();
  const classes = state.classes || {};
  const classIds = Object.keys(classes);
  const initialClass =
    state.session && state.session.classId && classes[state.session.classId]
      ? state.session.classId
      : classIds[0] || '';

  const [selectedClass, setCurrentClass] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [creatingPack, setCreatingPack] = useState(false);
  const [packActionError, setPackActionError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletingPack, setDeletingPack] = useState(false);
  const [resetTarget, setResetTarget] = useState(null);
  const [resettingPack, setResettingPack] = useState(false);

  const currentClass = selectedClass && classes[selectedClass] ? selectedClass : initialClass;

  const packs = currentClass ? getPacksForClass(currentClass, true) : [];
  const defaultReadyPack = packs.find((p) => p.status === 'Siap') || packs[0] || null;
  const [rawSelectedPackId, setSelectedPackId] = useState('');
  const selectedPackId = packs.some((p) => p.id === rawSelectedPackId)
    ? rawSelectedPackId
    : defaultReadyPack
      ? defaultReadyPack.id
      : '';

  const teacherName = (state.session && state.session.name) || 'Guru';
  const firstName = teacherName.trim().split(/\s+/)[0] || 'Guru';
  const clsInfo = (currentClass && classes[currentClass]) || {
    code: currentClass ? `MONSA-${currentClass}` : '—',
    label: currentClass ? `Kelas ${currentClass}` : 'Belum ada kelas',
  };

  const approved = (state.students || []).filter(
    (s) => getMembershipStatus(s, currentClass) === 'approved'
  );
  // Rata-rata Akurasi dihitung HANYA dari siswa yang sudah Selesai (minimal 1 paket).
  const completedAccValues = approved
    .map((s) => calculateOverallScoring({ packs, attempts: s.scoringAttempts || [] }))
    .filter((ov) => ov.completedPacksCount > 0 && ov.avgAccuracy !== null)
    .map((ov) => ov.avgAccuracy);
  const avgAccDisplay = completedAccValues.length > 0
    ? `${Math.round(completedAccValues.reduce((sum, v) => sum + v, 0) / completedAccValues.length)}%`
    : '-';

  const activePacksCount = packs.filter((p) => p.status === 'Siap').length;
  const filteredPacks = packs.filter((p) => statusFilter === 'all' || p.status === statusFilter);
  const selectedPackObj = packs.find((p) => p.id === selectedPackId) || null;

  const recapRows = selectedPackObj
    ? approved
        .map((s) => {
          const sc = calculatePackScoring({
            pack: selectedPackObj,
            attempts: s.scoringAttempts || [],
          });
          return {
            id: s.id,
            nis: s.nis,
            name: s.name || '',
            avatarType: s.avatarType,
            avatarSrc: s.avatarSrc,
            avatarBg: s.avatarBg,
            correctCount: sc.correctCount,
            totalCount: sc.totalQuestions,
            accuracy: sc.accuracy,
            penalty: sc.penalty,
            score: sc.isCompleted ? sc.score : null,
            status: sc.status,
            isCompleted: sc.isCompleted,
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name, 'id', { sensitivity: 'base' }))
    : [];

  // Ekspor rekap nilai kelas aktif ke file CSV dengan karakter aman untuk Excel.
  function handleDownloadRecapCsv() {
    if (!selectedPackObj || recapRows.length === 0) return;
    const csvEscape = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    const packLabel = selectedPackObj.title && selectedPackObj.title.trim()
      ? selectedPackObj.title.trim()
      : 'Paket tanpa nama';
    const rows = [['Nama', 'Kelas', 'Paket', 'Soal Benar', 'Total Soal', 'Akurasi (%)', 'Pinalti', 'Skor', 'Status']];
    recapRows.forEach((row) => {
      rows.push([
        row.name,
        clsInfo.label,
        packLabel,
        row.correctCount,
        row.totalCount,
        row.accuracy,
        row.penalty,
        row.isCompleted ? row.score : '-',
        row.status,
      ]);
    });
    const csv = rows.map((r) => r.map(csvEscape).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rekap-${slugifyFilename(clsInfo.label, 'kelas')}-${slugifyFilename(packLabel, 'paket')}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // Buat draf paket soal baru di kelas aktif lalu arahkan ke editor soal.
  async function handleCreatePack() {
    if (!currentClass || creatingPack) return;
    setCreatingPack(true);
    setPackActionError('');
    try {
      const created = await createPack({
        title: 'Paket baru',
        classId: currentClass,
        status: 'Draf',
        questions: [
          {
            eq: '',
            instruction: '',
            options: ['', '', '', '', ''],
            answerKeys: [],
          },
        ],
      });
      router.push(`/teacher/question-editor?packId=${encodeURIComponent(created.id)}`);
    } catch (err) {
      setPackActionError((err && err.message) || 'Gagal membuat paket baru.');
      setCreatingPack(false);
    }
  }

  // Hapus paket soal setelah dikonfirmasi melalui dialog.
  async function handleConfirmDeletePack() {
    if (!deleteTarget || deletingPack) return;
    setDeletingPack(true);
    setPackActionError('');
    try {
      await deletePack(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setPackActionError((err && err.message) || 'Gagal menghapus paket.');
    } finally {
      setDeletingPack(false);
    }
  }

  // Reset seluruh progres siswa pada paket setelah dikonfirmasi melalui dialog.
  async function handleConfirmResetPack() {
    if (!resetTarget || resettingPack) return;
    setResettingPack(true);
    setPackActionError('');
    try {
      await resetPackProgress(resetTarget.id);
      setResetTarget(null);
    } catch (err) {
      setPackActionError((err && err.message) || 'Gagal mereset progres paket.');
    } finally {
      setResettingPack(false);
    }
  }

  return (
    <TeacherLayout activeNav="home" activeClass={currentClass} onClassChange={setCurrentClass}>
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-surface-container-low border-2 border-ink px-3 py-0.5 font-label text-[14px] text-ink tabular-nums">
              Kode: {clsInfo.code}
            </span>
          </div>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
            {clsInfo.label}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
          <button
            type="button"
            disabled={!currentClass || creatingPack}
            onClick={handleCreatePack}
            className="sticker-btn inline-flex items-center justify-center gap-1.5 rounded-full bg-lima text-ink px-5 py-2.5 min-h-[48px] font-label text-[15px] transition-transform duration-press cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">add_circle</span>
            <span>{creatingPack ? 'Membuat...' : 'Paket baru'}</span>
          </button>
        </div>
      </header>

      {packActionError && (
        <p className="rounded-md bg-error-container border-2 border-ceri px-3 py-2 font-body text-[14px] text-on-error-container font-semibold" role="alert">
          {packActionError}
        </p>
      )}

      <section aria-label="Ringkasan kelas" className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
        <div className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-md flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="font-body text-[14px] text-on-surface-variant">Paket aktif</span>
            <span className="w-8 h-8 rounded-full bg-lemon border-2 border-ink flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px] text-ink" aria-hidden="true">style</span>
            </span>
          </div>
          <p className="font-display text-headline-md text-ink tabular-nums">{activePacksCount}</p>
        </div>

        <div className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-md flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="font-body text-[14px] text-on-surface-variant">Siswa</span>
            <span className="w-8 h-8 rounded-full bg-secondary-container border-2 border-ink flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px] text-ink" aria-hidden="true">groups</span>
            </span>
          </div>
          <p className="font-display text-headline-md text-ink tabular-nums">{approved.length}</p>
        </div>

        <div className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-md flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="font-body text-[14px] text-on-surface-variant">Rata-rata Akurasi</span>
            <span className="w-8 h-8 rounded-full bg-primary-container border-2 border-ink flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px] text-ink" aria-hidden="true">target</span>
            </span>
          </div>
          <p className="font-display text-headline-md text-ink tabular-nums">{avgAccDisplay}</p>
        </div>
      </section>

      <section aria-labelledby="packs-heading" className="flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <h2 id="packs-heading" className="font-headline text-headline-md text-ink">Paket Soal</h2>

          <div className="inline-flex items-center gap-1.5" role="tablist" aria-label="Filter status paket">
            {[
              { key: 'all', label: 'Semua' },
              { key: 'Siap', label: 'Siap' },
              { key: 'Draf', label: 'Draf' },
            ].map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  aria-selected={active ? 'true' : 'false'}
                  className={`rounded-full border-2 border-ink px-3.5 py-1.5 min-h-[44px] font-label text-[14px] cursor-pointer ${
                    active ? 'bg-ink text-surface-container-lowest' : 'bg-surface-container-lowest text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div id="packs-grid" className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
          {filteredPacks.length === 0 ? (
            <div className="col-span-full sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg text-center flex flex-col items-center gap-3">
              <p className="font-body text-body-lg text-on-surface-variant">Belum ada paket soal di kelas ini.</p>
              <button
                type="button"
                disabled={!currentClass || creatingPack}
                onClick={handleCreatePack}
                className="sticker-btn-sm inline-flex items-center gap-1.5 rounded-full bg-lima text-ink px-4 py-2 min-h-[44px] font-label text-[14px] cursor-pointer disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add_circle</span>
                <span>Buat Paket Baru</span>
              </button>
            </div>
          ) : (
            filteredPacks.map((p) => {
              const isSiap = p.status === 'Siap';
              const questionCount = (p.questions && p.questions.length) || p.questionCount || 0;
              const statusBadgeClass = isSiap
                ? 'bg-secondary-container text-on-secondary-container'
                : 'bg-surface-container text-on-surface-variant';
              const solved = approved.filter(
                (s) => calculatePackScoring({ pack: p, attempts: s.scoringAttempts || [] }).isCompleted
              );
              const pct = approved.length ? Math.round((solved.length / approved.length) * 100) : 0;

              return (
                <article key={p.id} className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md">
                  <div className="flex flex-col gap-gutter-sm">
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <div className="flex flex-col gap-1.5 min-w-0">
                        <span className={`inline-flex items-center self-start rounded-full border-2 border-ink px-2.5 py-0.5 font-label text-[14px] shrink-0 ${statusBadgeClass}`}>
                          {p.status}
                        </span>
                        <h3 className="font-title text-title-lg text-ink min-w-0">
                          {p.title && p.title.trim() ? p.title : 'Paket tanpa nama'}
                        </h3>
                      </div>
                      <span className="inline-flex items-center rounded-md bg-lemon border-[3px] border-ink px-3 py-1 font-display text-title-md text-ink tabular-nums shrink-0">
                        {questionCount} soal
                      </span>
                    </div>

                    <div className="rounded-lg bg-surface-container-low border-2 border-ink px-3.5 py-2.5 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-body text-[14px] text-on-surface-variant">Tuntas</span>
                        <span className="font-label text-[14px] text-ink tabular-nums">
                          {solved.length} / {approved.length} ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-3 rounded-full bg-surface-container-lowest border-2 border-ink overflow-hidden" aria-hidden="true">
                        <div className="h-full bg-lima" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 pt-1">
                    <Link
                      href={`/teacher/question-editor?packId=${encodeURIComponent(p.id)}`}
                      className="sticker-btn-sm col-span-2 inline-flex items-center justify-center gap-1.5 rounded-full bg-primary-container text-ink px-4 py-2 min-h-[44px] font-label text-[14px] transition-transform duration-press"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">edit</span>
                    </Link>
                    <Link
                      href={`/story-puzzle?preview=1&packId=${encodeURIComponent(p.id)}`}
                      className="sticker-btn-sm inline-flex items-center justify-center gap-1.5 rounded-full bg-surface-container-lowest text-ink px-4 py-2 min-h-[44px] font-label text-[14px] transition-transform duration-press"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">visibility</span>
                    </Link>
                    <Link
                      href={`/teacher/leaderboard?packId=${encodeURIComponent(p.id)}`}
                      className="sticker-btn-sm inline-flex items-center justify-center gap-1.5 rounded-full bg-lima text-ink px-4 py-2 min-h-[44px] font-label text-[14px] transition-transform duration-press"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">leaderboard</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => setResetTarget({ id: p.id, title: p.title || 'Paket tanpa nama', solvedCount: solved.length })}
                      className="sticker-btn-sm inline-flex items-center justify-center gap-1.5 rounded-full bg-tertiary-container hover:bg-lemon text-ink px-4 py-2 min-h-[44px] font-label text-[14px] cursor-pointer transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">restart_alt</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ id: p.id, title: p.title || 'Paket tanpa nama', questionCount })}
                      aria-label="Hapus paket"
                      className="sticker-btn-sm inline-flex items-center justify-center gap-1.5 rounded-full bg-ceri hover:bg-error text-on-error px-4 py-2 min-h-[44px] font-label text-[14px] cursor-pointer transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">delete</span>
                      {/* <span>Hapus</span> */}
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </section>

      {resetTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-pack-title"
        >
          <div className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg max-w-md w-full flex flex-col gap-gutter-md">
            <h2 id="reset-pack-title" className="font-headline text-headline-md text-on-surface">
              Restart paket?
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              Seluruh progres, skor, dan riwayat percobaan siswa pada paket{' '}
              <strong className="text-on-surface">{resetTarget.title}</strong> akan direset. Semua siswa akan ditandai{' '}
              <strong className="text-on-surface">belum mengerjakan</strong> dan dapat mengerjakan ulang dari awal.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={resettingPack}
                onClick={() => setResetTarget(null)}
                className="sticker-btn-sm rounded-full bg-surface-container-lowest text-on-surface font-label text-[14px] font-semibold px-4 py-2 min-h-[44px] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={resettingPack}
                onClick={handleConfirmResetPack}
                className="sticker-btn-sm rounded-full bg-tertiary-container hover:bg-lemon text-ink font-label text-[14px] font-semibold px-4 py-2 min-h-[44px] cursor-pointer disabled:opacity-50"
              >
                {resettingPack ? 'Mereset...' : 'Ya, restart paket'}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-pack-title"
        >
          <div className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg max-w-md w-full flex flex-col gap-gutter-md">
            <h2 id="delete-pack-title" className="font-headline text-headline-md text-on-surface">
              Hapus paket?
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              Paket <strong className="text-on-surface">{deleteTarget.title}</strong> beserta seluruh{' '}
              <strong className="text-on-surface">{deleteTarget.questionCount} soal</strong> di dalamnya akan ikut terhapus permanen.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={deletingPack}
                onClick={() => setDeleteTarget(null)}
                className="sticker-btn-sm rounded-full bg-surface-container-lowest text-on-surface font-label text-[14px] font-semibold px-4 py-2 min-h-[44px] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingPack}
                onClick={handleConfirmDeletePack}
                className="sticker-btn-sm rounded-full bg-ceri hover:bg-error text-on-error font-label text-[14px] font-semibold px-4 py-2 min-h-[44px] cursor-pointer transition-colors disabled:opacity-50"
              >
                {deletingPack ? 'Menghapus...' : 'Ya, hapus paket'}
              </button>
            </div>
          </div>
        </div>
      )}

      <section aria-labelledby="widget-heading">
        <article className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-2">
              <h2 id="widget-heading" className="font-headline text-headline-md text-ink">Rekap Nilai</h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                id="widget-pack-select"
                aria-label="Pilih paket soal untuk melihat rekap nilai"
                value={selectedPackId}
                onChange={(e) => setSelectedPackId(e.target.value)}
                className="rounded-full border-2 border-ink bg-surface-container-low px-4 py-2 min-h-[44px] font-label text-[14px] text-ink focus:outline-none focus:ring-0 focus:border-ink"
              >
                {packs.length === 0 ? (
                  <option value="">Belum ada paket</option>
                ) : (
                  packs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title && p.title.trim() ? p.title : 'Paket tanpa nama'}
                    </option>
                  ))
                )}
              </select>

              <button
                id="download-report-btn"
                type="button"
                disabled={!selectedPackObj || recapRows.length === 0}
                onClick={handleDownloadRecapCsv}
                className="sticker-btn-sm inline-flex items-center gap-1.5 rounded-full bg-primary-container text-ink px-4 py-2 min-h-[44px] font-label text-[14px] cursor-pointer transition-transform duration-press disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">download</span>
                <span>Unduh laporan</span>
              </button>
            </div>
          </div>

          {!selectedPackObj ? (
            <p className="rounded-lg border-2 border-ink bg-surface px-4 py-4 text-center font-body text-body-md text-on-surface-variant">
              Belum ada paket soal di kelas ini. Klik &ldquo;Paket baru&rdquo; untuk mulai membuat paket.
            </p>
          ) : recapRows.length === 0 ? (
            <p className="rounded-lg border-2 border-ink bg-surface px-4 py-4 text-center font-body text-body-md text-on-surface-variant">
              Belum ada siswa di kelas ini. Bagikan kode kelas agar siswa dapat bergabung.
            </p>
          ) : (
            <div className="max-h-[420px] overflow-auto rounded-lg border-2 border-ink bg-surface">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-surface-container-low border-b-2 border-ink z-10">
                  <tr>
                    <th scope="col" className="px-3.5 py-2.5 font-label text-[13px] font-semibold text-on-surface">Nama siswa</th>
                    <th scope="col" className="px-3.5 py-2.5 font-label text-[13px] font-semibold text-on-surface text-center whitespace-nowrap">Soal benar</th>
                    <th scope="col" className="px-3.5 py-2.5 font-label text-[13px] font-semibold text-on-surface text-center whitespace-nowrap">Akurasi</th>
                    <th scope="col" className="px-3.5 py-2.5 font-label text-[13px] font-semibold text-on-surface text-center whitespace-nowrap">Pinalti</th>
                    <th scope="col" className="px-3.5 py-2.5 font-label text-[13px] font-semibold text-on-surface text-center whitespace-nowrap">Skor</th>
                    <th scope="col" className="px-3.5 py-2.5 font-label text-[13px] font-semibold text-on-surface text-right whitespace-nowrap">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/15">
                  {recapRows.map((row) => {
                    const statusCls =
                      row.status === 'Selesai'
                        ? 'bg-secondary-container text-on-secondary-container'
                        : row.status === 'Sedang mengerjakan'
                          ? 'bg-tertiary-container text-on-tertiary-container'
                          : 'bg-surface-container text-on-surface-variant';
                    return (
                      <tr key={row.id} className="hover:bg-surface-container-low/70 transition-colors">
                        <td className="px-3.5 py-2.5">
                          <Link
                            href={`/teacher/student-detail?nis=${encodeURIComponent(row.nis)}`}
                            className="inline-flex items-center gap-gutter-sm min-w-0 hover:underline underline-offset-2"
                          >
                            <StudentAvatar student={row} sizeClass="w-8 h-8 text-label-sm" />
                            <span className="font-title text-title-md text-ink truncate">{row.name}</span>
                          </Link>
                        </td>
                        <td className="px-3.5 py-2.5 text-center font-label text-[14px] text-ink tabular-nums whitespace-nowrap">
                          {row.correctCount}/{row.totalCount}
                        </td>
                        <td className="px-3.5 py-2.5 text-center font-body text-[14px] text-on-surface tabular-nums whitespace-nowrap">
                          {row.accuracy}%
                        </td>
                        <td className="px-3.5 py-2.5 text-center font-body text-[14px] text-on-error-container tabular-nums whitespace-nowrap">
                          {row.penalty}
                        </td>
                        <td className="px-3.5 py-2.5 text-center whitespace-nowrap">
                          <span className="inline-flex items-center rounded-full bg-primary-container border-2 border-ink px-2.5 py-0.5 font-label text-[13px] text-ink tabular-nums">
                            {row.isCompleted ? row.score : '-'}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                          <span className={`inline-flex items-center rounded-full border-2 border-ink px-2.5 py-0.5 font-label text-[13px] ${statusCls}`}>
                            {row.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </article>
      </section>
    </TeacherLayout>
  );
}
