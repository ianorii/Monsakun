/*
 * Project    : Monsakun
 * Filename   : StudentListClient.jsx
 * Programmer : Muhammad Rian Anugrah
 * Email      : rian22anugrah@student.upi.edu
 * Description: Mengelola tampilan daftar siswa, salin kode kelas, persetujuan, dan pengeluaran siswa.
 */

'use client';

import { useState } from 'react';
import Link from 'next/link';
import TeacherLayout from '@/components/common/TeacherLayout';
import StudentAvatar from '@/components/common/StudentAvatar';
import { useMonsakun } from '@/context/MonsakunContext';
import { getMembershipStatus } from '@/utils/monsakunHelpers';

export default function StudentListClient() {
  const { state, updateStudentStatus, refreshState } = useMonsakun();
  const classes = state.classes || {};
  const classIds = Object.keys(classes);
  const initialClass =
    state.session && state.session.classId && classes[state.session.classId]
      ? state.session.classId
      : classIds[0] || '';

  const [selectedClass, setActiveClass] = useState('');
  const [search, setSearch] = useState('');
  const [copiedMsg, setCopiedMsg] = useState('');
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [actionError, setActionError] = useState('');

  const activeClass = selectedClass && classes[selectedClass] ? selectedClass : initialClass;

  const classLabel = (activeClass && classes[activeClass] && classes[activeClass].label) || (activeClass ? `Kelas ${activeClass}` : '—');
  const classCode = (activeClass && classes[activeClass] && classes[activeClass].code) || (activeClass ? `MONSA-${activeClass}` : '—');

  const pendingList = (state.students || []).filter(
    (s) => getMembershipStatus(s, activeClass) === 'pending'
  );
  const approvedList = (state.students || []).filter(
    (s) => getMembershipStatus(s, activeClass) === 'approved'
  );

  const q = search.trim().toLowerCase();
  const filteredRows = approvedList
    .filter((s) => !q || s.name.toLowerCase().includes(q))
    .slice()
    .sort((a, b) =>
      String(a.name || '').localeCompare(String(b.name || ''), 'id', { sensitivity: 'base' })
    );

  // Salin kode gabung kelas ke papan klip dan tampilkan umpan balik singkat.
  function handleCopyCode() {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(classCode).catch(() => {});
    }
    setCopiedMsg(`Kode ${classCode} tersalin!`);
    setTimeout(() => setCopiedMsg(''), 2000);
  }

  // Perbarui status persetujuan siswa (approved/rejected) untuk kelas aktif.
  async function handleApproval(studentId, status) {
    try {
      await updateStudentStatus(studentId, status, activeClass);
    } catch {}
  }

  // Keluarkan siswa dari kelas aktif tanpa menghapus akunnya.
  async function handleConfirmRemove() {
    if (!removeTarget || removing) return;
    setRemoving(true);
    setActionError('');
    try {
      const res = await fetch(
        `/api/students/${encodeURIComponent(removeTarget.id)}/status?classId=${encodeURIComponent(activeClass)}`,
        {
          method: 'DELETE',
          credentials: 'same-origin',
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengeluarkan siswa dari kelas.');
      }
      setRemoveTarget(null);
      await refreshState();
    } catch (err) {
      setActionError((err && err.message) || 'Gagal mengeluarkan siswa dari kelas.');
      setRemoveTarget(null);
    } finally {
      setRemoving(false);
    }
  }

  return (
    <TeacherLayout activeNav="students" activeClass={activeClass} onClassChange={setActiveClass}>
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
            Daftar Siswa
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-md shrink-0">
          <button
            id="copy-code-btn"
            type="button"
            onClick={handleCopyCode}
            className="sticker-btn-sm inline-flex items-center justify-center gap-gutter-sm rounded-full bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-body-lg font-semibold px-gutter-lg py-2.5 transition-transform duration-press cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">content_copy</span>
            <span>{copiedMsg || `Kode kelas: ${classCode}`}</span>
          </button>
        </div>
      </header>

      <section aria-label="Permintaan bergabung ke kelas" className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-md text-on-surface">Permintaan bergabung</h2>
          <span className="font-body text-[14px] text-on-surface-variant">Kode kelas {classCode}</span>
        </div>

        <div id="pending-grid" className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          {pendingList.length === 0 ? (
            <p className="col-span-full font-body text-body-md text-on-surface-variant py-2">
              Tidak ada permintaan bergabung di kelas ini.
            </p>
          ) : (
            pendingList.map((s) => (
              <div
                key={s.id}
                className="pending-card bg-surface-container-low border-2 border-ink rounded-xl p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm"
              >
                <div className="flex items-center gap-gutter-sm min-w-0">
                  <StudentAvatar student={s} sizeClass="w-10 h-10 text-title-md" />
                  <div className="min-w-0">
                    <p className="font-title text-title-md text-on-surface truncate">{s.name}</p>
                    <p className="font-body text-[14px] text-on-surface-variant truncate">
                      {s.joinedAgo || 'Baru saja'}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => handleApproval(s.id, 'approved')}
                    className="approve-btn sticker-btn-sm rounded-full bg-lima text-ink font-label text-[14px] font-semibold px-4 py-2 min-h-[44px] cursor-pointer"
                  >
                    Setujui
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApproval(s.id, 'rejected')}
                    className="reject-btn rounded-full border-2 border-ink bg-surface-container-lowest hover:bg-error-container text-on-surface font-label text-[14px] font-semibold px-4 py-2 min-h-[44px] cursor-pointer"
                  >
                    Tolak
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="flex flex-col gap-gutter-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
          <div>
            <h2 id="members-heading" className="font-headline text-headline-md text-on-surface">
              Anggota ({approvedList.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <div className="relative flex-1 sm:flex-initial">
              <span className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true">
                search
              </span>
              <input
                id="student-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama siswa..."
                aria-label="Cari nama siswa"
                className="rounded-full bg-surface-container-lowest border-2 border-ink pl-9 pr-4 py-2 min-h-[44px] font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:ring-0 focus:border-ink w-full sm:w-56"
              />
            </div>
          </div>
        </div>

        {actionError && (
          <p className="rounded-md bg-error-container border-2 border-ceri px-3 py-2 font-body text-[14px] text-on-error-container font-semibold" role="alert">
            {actionError}
          </p>
        )}

        <div className="sticker-card bg-surface-container-lowest rounded-xl overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b-[3px] border-ink">
                <tr>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-body-md font-semibold text-on-surface">Nama siswa</th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-body-md font-semibold text-on-surface text-right">
                    <span className="sr-only">Aksi</span>
                  </th>
                </tr>
              </thead>
              <tbody id="student-tbody" className="divide-y divide-outline-variant text-body-lg">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={2} className="px-gutter-lg py-gutter-xl text-center font-body text-body-lg text-on-surface-variant">
                      Tidak ada siswa yang cocok dengan pencarian ini.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((s) => {
                    const detailHref = `/teacher/student-detail?nis=${encodeURIComponent(s.nis)}`;
                    return (
                      <tr key={s.id} className="hover:bg-surface-container-low/50 transition-colors">
                        <td className="px-gutter-lg py-gutter-md">
                          <div className="flex items-center gap-gutter-sm">
                            <StudentAvatar student={s} sizeClass="w-9 h-9 text-body-md" />
                            <span className="font-title text-body-lg font-semibold text-on-surface">{s.name}</span>
                          </div>
                        </td>
                        <td className="px-gutter-lg py-gutter-md text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            <Link
                              href={detailHref}
                              className="sticker-btn-sm inline-flex items-center justify-center gap-1 rounded-full bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-[14px] font-semibold px-4 py-1.5 min-h-[44px] transition-transform duration-press"
                            >
                              <span>Detail</span>
                              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">chevron_right</span>
                            </Link>
                            <button
                              type="button"
                              onClick={() => setRemoveTarget({ id: s.id, name: s.name })}
                              className="sticker-btn-sm inline-flex items-center justify-center gap-1.5 rounded-full bg-[#F0546C] hover:bg-[#C41E3A] text-on-error font-label text-[14px] font-semibold px-4 py-1.5 min-h-[44px] cursor-pointer transition-[transform,background-color] duration-press"
                            >
                              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">person_remove</span>
                              <span>Keluarkan</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <ul id="student-mobile-list" className="md:hidden divide-y-2 divide-outline-variant">
            {filteredRows.length === 0 ? (
              <li className="px-gutter-md py-gutter-lg text-center font-body text-body-lg text-on-surface-variant">
                Tidak ada siswa yang cocok dengan pencarian ini.
              </li>
            ) : (
              filteredRows.map((s) => {
                const detailHref = `/teacher/student-detail?nis=${encodeURIComponent(s.nis)}`;
                return (
                  <li key={s.id} className="p-gutter-md flex flex-col gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <StudentAvatar student={s} sizeClass="w-10 h-10 text-body-md" />
                      <p className="font-title text-title-md text-on-surface truncate">{s.name}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Link
                        href={detailHref}
                        className="sticker-btn-sm w-full inline-flex items-center justify-center gap-1 rounded-full bg-surface-container-lowest text-on-surface font-label text-[14px] font-semibold px-4 py-2 min-h-[44px]"
                      >
                        <span>Detail</span>
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">chevron_right</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => setRemoveTarget({ id: s.id, name: s.name })}
                        className="sticker-btn-sm w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#F0546C] hover:bg-[#C41E3A] text-on-error font-label text-[14px] font-semibold px-4 py-2 min-h-[44px] cursor-pointer transition-[transform,background-color] duration-press"
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">person_remove</span>
                        <span>Keluarkan</span>
                      </button>
                    </div>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      </section>

      {removeTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="remove-student-title"
        >
          <div className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg max-w-md w-full flex flex-col gap-gutter-md">
            <h2 id="remove-student-title" className="font-headline text-headline-md text-on-surface">
              Keluarkan siswa?
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              <strong className="text-on-surface">{removeTarget.name}</strong> akan dikeluarkan dari{' '}
              <strong className="text-on-surface">{classLabel}</strong>. Akun siswa tetap aman dan bisa bergabung lagi dengan kode kelas.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={removing}
                onClick={() => setRemoveTarget(null)}
                className="sticker-btn-sm rounded-full bg-surface-container-lowest text-on-surface font-label text-[14px] font-semibold px-4 py-2 min-h-[44px] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={removing}
                onClick={handleConfirmRemove}
                className="sticker-btn-sm rounded-full bg-[#F0546C] hover:bg-[#C41E3A] text-on-error font-label text-[14px] font-semibold px-4 py-2 min-h-[44px] cursor-pointer transition-[transform,background-color] duration-press disabled:opacity-50"
              >
                {removing ? 'Mengeluarkan...' : 'Ya, keluarkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </TeacherLayout>
  );
}
