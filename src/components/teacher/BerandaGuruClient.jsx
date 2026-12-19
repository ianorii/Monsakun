'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import TeacherLayout from '@/components/common/TeacherLayout';
import StudentAvatar from '@/components/common/StudentAvatar';
import { useMonsakun } from '@/context/MonsakunContext';
import { getMembershipStatus } from '@/utils/monsakunHelpers';

export default function BerandaGuruClient() {
  const { state, createPack, deletePack, getPacksForClass, getLeaderboard } = useMonsakun();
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

  const currentClass = selectedClass && classes[selectedClass] ? selectedClass : initialClass;

  const packs = currentClass ? getPacksForClass(currentClass, true) : [];
  const [rawSelectedPackId, setSelectedPackId] = useState('');
  const selectedPackId = packs.some((p) => p.id === rawSelectedPackId)
    ? rawSelectedPackId
    : packs.length
      ? packs[0].id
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
  const avgAcc = approved.length
    ? Math.round(approved.reduce((sum, s) => sum + (s.accuracy || 0), 0) / approved.length)
    : 0;

  const activePacksCount = packs.filter((p) => p.status === 'Siap').length;
  const filteredPacks = packs.filter((p) => statusFilter === 'all' || p.status === statusFilter);
  const top3Rows = currentClass ? getLeaderboard(currentClass, selectedPackId || 'weekly').slice(0, 3) : [];
  const fullRankTo = selectedPackId
    ? `/guru/peringkat?packId=${encodeURIComponent(selectedPackId)}`
    : '/guru/peringkat';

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
      router.push(`/guru/susun-soal?packId=${encodeURIComponent(created.id)}`);
    } catch (err) {
      setPackActionError((err && err.message) || 'Gagal membuat paket baru.');
      setCreatingPack(false);
    }
  }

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
            Halo, <span data-teacher-first-name>{firstName}</span>! · <span id="header-class-name">{clsInfo.label}</span>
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
          <p className="font-display text-headline-md text-ink tabular-nums">{avgAcc}%</p>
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
                (s) =>
                  (s.packStats && s.packStats[p.id] && s.packStats[p.id].solved) ||
                  (s.solvedProblemIds && s.solvedProblemIds.includes(p.id))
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
                      href={`/guru/susun-soal?packId=${encodeURIComponent(p.id)}`}
                      className="sticker-btn-sm col-span-2 inline-flex items-center justify-center gap-1.5 rounded-full bg-primary-container text-ink px-4 py-2 min-h-[44px] font-label text-[14px] transition-transform duration-press"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">edit</span>
                      <span>Edit Paket</span>
                    </Link>
                    <Link
                      href={`/susun-cerita?preview=1&packId=${encodeURIComponent(p.id)}`}
                      className="sticker-btn-sm inline-flex items-center justify-center gap-1.5 rounded-full bg-surface-container-lowest text-ink px-4 py-2 min-h-[44px] font-label text-[14px] transition-transform duration-press"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">visibility</span>
                      <span>Pratinjau</span>
                    </Link>
                    <Link
                      href={`/guru/peringkat?packId=${encodeURIComponent(p.id)}`}
                      className="sticker-btn-sm inline-flex items-center justify-center gap-1.5 rounded-full bg-lima text-ink px-4 py-2 min-h-[44px] font-label text-[14px] transition-transform duration-press"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">leaderboard</span>
                      <span>Peringkat</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ id: p.id, title: p.title || 'Paket tanpa nama', questionCount })}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-surface-container-lowest hover:bg-error-container text-on-error-container px-4 py-2 min-h-[44px] font-label text-[14px] cursor-pointer transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">delete</span>
                      <span>Hapus</span>
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </section>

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
                className="rounded-full border-2 border-ink bg-error-container text-on-error-container font-label text-[14px] font-semibold px-4 py-2 min-h-[44px] cursor-pointer disabled:opacity-50"
              >
                {deletingPack ? 'Menghapus...' : 'Ya, hapus paket'}
              </button>
            </div>
          </div>
        </div>
      )}

      <section aria-labelledby="widget-heading">
        <article className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-2">
              <span className="w-9 h-9 rounded-full bg-lemon border-2 border-ink flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px] text-ink" aria-hidden="true">emoji_events</span>
              </span>
              <h2 id="widget-heading" className="font-headline text-headline-md text-ink">Peringkat teratas</h2>
            </div>

            <select
              id="widget-pack-select"
              aria-label="Pilih paket soal untuk melihat peringkat"
              value={selectedPackId}
              onChange={(e) => setSelectedPackId(e.target.value)}
              className="rounded-full border-2 border-ink bg-surface-container-low px-4 py-2 min-h-[44px] font-label text-[14px] text-ink focus:outline-none focus:ring-0 focus:border-ink"
            >
              {packs.length === 0 ? (
                <option value="">Belum ada paket</option>
              ) : (
                packs.map((p) => (
                  <option key={p.id} value={p.id}>{p.title}</option>
                ))
              )}
            </select>
          </div>

          <ul id="top-3-list" className="flex flex-col gap-gutter-sm">
            {top3Rows.length === 0 ? (
              <li className="rounded-lg border-2 border-ink bg-surface px-4 py-3 text-center font-body text-body-md text-on-surface-variant">
                Belum ada siswa di kelas ini. Bagikan kode kelas agar siswa dapat bergabung.
              </li>
            ) : (
              top3Rows.map((row, idx) => {
                const rank = idx + 1;
                const rankClass =
                  rank === 1
                    ? 'bg-lemon text-ink'
                    : rank === 2
                      ? 'bg-surface-container-low text-ink'
                      : 'bg-tertiary-container text-ink';
                return (
                  <li key={row.id}>
                    <Link
                      href={`/guru/detail-siswa?nis=${encodeURIComponent(row.nis)}`}
                      className="rounded-lg border-2 border-ink bg-surface hover:bg-surface-container-low px-3.5 py-2.5 flex items-center justify-between gap-gutter-sm transition-colors"
                    >
                      <div className="flex items-center gap-gutter-sm min-w-0">
                        <span className={`w-7 h-7 rounded-full border-2 border-ink flex items-center justify-center font-display text-label-md shrink-0 ${rankClass}`}>
                          {rank}
                        </span>
                        <StudentAvatar student={row} sizeClass="w-9 h-9 text-label-sm" />
                        <span className="font-title text-title-md text-ink truncate">{row.name}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 tabular-nums">
                        <span className="hidden sm:inline font-body text-[14px] text-on-surface-variant">{row._displayAccuracy}%</span>
                        <span className="inline-flex items-center rounded-full bg-primary-container border-2 border-ink px-2.5 py-0.5 font-label text-[14px] text-ink">
                          {row._displayPoints} poin
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })
            )}
          </ul>

          <div className="flex justify-end">
            <Link
              href={fullRankTo}
              className="sticker-btn-sm inline-flex items-center gap-1.5 rounded-full bg-lemon text-ink px-5 py-2.5 min-h-[44px] font-label text-[14px] transition-transform duration-press"
            >
              <span>Lihat semua</span>
            </Link>
          </div>
        </article>
      </section>
    </TeacherLayout>
  );
}
