import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import TeacherLayout from '../components/TeacherLayout';
import StudentAvatar from '../components/StudentAvatar';
import {
  computeLearningStatus,
  getMembershipStatus,
  useMonsakun
} from '../context/MonsakunContext';

function badgeStyle(status) {
  if (status === 'Tuntas') return { cls: 'bg-secondary-container text-on-secondary-container', icon: 'check_circle' };
  if (status === 'Berlatih') return { cls: 'bg-tertiary-container text-on-tertiary-container', icon: 'schedule' };
  return { cls: 'bg-error-container text-on-error-container', icon: 'warning' };
}

const FILTER_OPTIONS = [
  { key: 'semua', label: 'Semua' },
  { key: 'Tuntas', label: 'Tuntas' },
  { key: 'Berlatih', label: 'Berlatih' },
  { key: 'Perlu Bantuan', label: 'Perlu Bantuan' }
];

export default function DaftarSiswaPage() {
  const { state, addStudent, updateStudentStatus } = useMonsakun();
  const classes = state.classes || {};
  const classIds = Object.keys(classes);
  const initialClass =
    state.session && state.session.classId && classes[state.session.classId]
      ? state.session.classId
      : classIds[0] || '';

  const [activeClass, setActiveClass] = useState(initialClass);
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('semua');
  const [filterOpen, setFilterOpen] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState('');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newStudentName, setNewStudentName] = useState('');
  const [addError, setAddError] = useState('');
  const filterWrapRef = useRef(null);

  useEffect(() => {
    document.title = 'Monsakun — Daftar Siswa';
  }, []);

  useEffect(() => {
    if (!activeClass && initialClass) {
      setActiveClass(initialClass);
    } else if (activeClass && classIds.length && !classes[activeClass]) {
      setActiveClass(classIds[0] || '');
    }
  }, [initialClass, classIds.length]);

  useEffect(() => {
    function handleOutside(e) {
      if (filterWrapRef.current && !filterWrapRef.current.contains(e.target)) {
        setFilterOpen(false);
      }
    }
    document.addEventListener('click', handleOutside);
    return () => document.removeEventListener('click', handleOutside);
  }, []);

  const classLabel = (activeClass && classes[activeClass] && classes[activeClass].label) || (activeClass ? `Kelas ${activeClass}` : '—');
  const classCode = (activeClass && classes[activeClass] && classes[activeClass].code) || (activeClass ? `MONSA-${activeClass}` : '—');

  const pendingList = (state.students || []).filter(
    (s) => getMembershipStatus(s, activeClass) === 'pending'
  );
  const approvedList = (state.students || []).filter(
    (s) => getMembershipStatus(s, activeClass) === 'approved'
  );

  let tuntasCount = 0;
  let berlatihCount = 0;
  let helpCount = 0;
  approvedList.forEach((s) => {
    const st = computeLearningStatus(s);
    if (st === 'Tuntas') tuntasCount += 1;
    else if (st === 'Berlatih') berlatihCount += 1;
    else if (st === 'Perlu Bantuan') helpCount += 1;
  });

  const q = search.trim().toLowerCase();
  const filteredRows = approvedList.filter((s) => {
    const lStatus = computeLearningStatus(s);
    const matchStatus = activeFilter === 'semua' || lStatus === activeFilter;
    const matchSearch = !q || s.name.toLowerCase().includes(q) || String(s.nis || '').includes(q);
    return matchStatus && matchSearch;
  });

  const filterCounts = {
    semua: approvedList.length,
    Tuntas: tuntasCount,
    Berlatih: berlatihCount,
    'Perlu Bantuan': helpCount
  };

  function handleCopyCode() {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(classCode).catch(() => {});
    }
    setCopiedMsg(`Kode ${classCode} tersalin!`);
    setTimeout(() => setCopiedMsg(''), 2000);
  }

  async function handleApproval(studentId, status) {
    try {
      await updateStudentStatus(studentId, status, activeClass);
    } catch (_) {}
  }

  async function handleAddStudent(e) {
    e.preventDefault();
    const nm = newStudentName.trim();
    if (!nm) {
      setAddError('Nama lengkap siswa wajib diisi.');
      return;
    }
    try {
      await addStudent({ classId: activeClass, name: nm });
      setNewStudentName('');
      setAddError('');
      setAddModalOpen(false);
    } catch (err) {
      setAddError((err && err.message) || 'Gagal menambahkan siswa.');
    }
  }

  return (
    <TeacherLayout activeNav="students" activeClass={activeClass} onClassChange={setActiveClass}>
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
            Daftar Siswa · <span id="header-class-name">{classLabel}</span>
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

          <button
            id="add-student-btn"
            type="button"
            onClick={() => {
              setNewStudentName('');
              setAddError('');
              setAddModalOpen(true);
            }}
            className="sticker-btn inline-flex items-center justify-center gap-gutter-sm rounded-full bg-primary-container text-on-primary-container font-label px-gutter-lg py-2.5 transition-transform duration-press ease-press cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">person_add</span>
            <span>Tambah siswa</span>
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
                      {s.nis} · {s.joinedAgo || 'Baru saja'}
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
                placeholder="Cari nama atau NIS..."
                aria-label="Cari nama atau NIS siswa"
                className="rounded-full bg-surface-container-lowest border-2 border-ink pl-9 pr-4 py-2 min-h-[44px] font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:ring-0 focus:border-ink w-full sm:w-56"
              />
            </div>

            <div className="relative" ref={filterWrapRef}>
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={filterOpen ? 'true' : 'false'}
                onClick={() => setFilterOpen((v) => !v)}
                className="sticker-btn-sm inline-flex items-center gap-2 rounded-full bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-[14px] font-semibold px-4 py-2 min-h-[44px] cursor-pointer transition-transform duration-press"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">tune</span>
                <span>Filter: {FILTER_OPTIONS.find((f) => f.key === activeFilter)?.label || 'Semua'}</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">expand_more</span>
              </button>

              {filterOpen && (
                <div
                  role="listbox"
                  aria-label="Filter status siswa"
                  className="absolute right-0 mt-2 w-52 z-30 sticker-card bg-surface-container-lowest rounded-xl p-1.5 flex flex-col gap-1"
                >
                  {FILTER_OPTIONS.map((opt) => {
                    const active = opt.key === activeFilter;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        role="option"
                        aria-selected={active ? 'true' : 'false'}
                        onClick={() => {
                          setActiveFilter(opt.key);
                          setFilterOpen(false);
                        }}
                        className={`w-full text-left flex items-center justify-between rounded-lg px-3 py-2 min-h-[44px] font-label text-[14px] font-semibold cursor-pointer ${
                          active
                            ? 'bg-primary-container text-on-primary-container'
                            : 'text-on-surface hover:bg-surface-container-low'
                        }`}
                      >
                        <span>{opt.label}</span>
                        <span className="tabular-nums">{filterCounts[opt.key]}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="sticker-card bg-surface-container-lowest rounded-xl overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b-[3px] border-ink">
                <tr>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-body-md font-semibold text-on-surface">Nama siswa</th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-body-md font-semibold text-on-surface">NIS</th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-body-md font-semibold text-on-surface">Selesai</th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-body-md font-semibold text-on-surface">Akurasi</th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-body-md font-semibold text-on-surface">Status</th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-body-md font-semibold text-on-surface text-right">
                    <span className="sr-only">Aksi</span>
                  </th>
                </tr>
              </thead>
              <tbody id="student-tbody" className="divide-y divide-outline-variant text-body-lg">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-gutter-lg py-gutter-xl text-center font-body text-body-lg text-on-surface-variant">
                      Tidak ada siswa yang cocok dengan pencarian ini.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((s) => {
                    const lStatus = computeLearningStatus(s);
                    const b = badgeStyle(lStatus);
                    const totalCount = s.totalCount != null ? s.totalCount : 0;
                    const detailHref = `/guru-detail-siswa/DetailSiswa.html?nis=${encodeURIComponent(s.nis)}`;
                    return (
                      <tr key={s.id} className="hover:bg-surface-container-low/50 transition-colors">
                        <td className="px-gutter-lg py-gutter-md">
                          <div className="flex items-center gap-gutter-sm">
                            <StudentAvatar student={s} sizeClass="w-9 h-9 text-body-md" />
                            <span className="font-title text-body-lg font-semibold text-on-surface">{s.name}</span>
                          </div>
                        </td>
                        <td className="px-gutter-lg py-gutter-md font-body text-body-lg text-on-surface-variant tabular-nums">{s.nis}</td>
                        <td className="px-gutter-lg py-gutter-md font-body text-body-lg text-on-surface tabular-nums">
                          {s.doneCount || 0} / {totalCount}
                        </td>
                        <td className="px-gutter-lg py-gutter-md font-title text-body-lg font-semibold text-on-surface tabular-nums">
                          {s.accuracy || 0}%
                        </td>
                        <td className="px-gutter-lg py-gutter-md">
                          <span className={`inline-flex items-center gap-1.5 rounded-full border-2 border-ink px-3 py-0.5 font-label text-[14px] font-semibold ${b.cls}`}>
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">{b.icon}</span>
                            <span>{lStatus}</span>
                          </span>
                        </td>
                        <td className="px-gutter-lg py-gutter-md text-right">
                          <Link
                            to={detailHref}
                            className="sticker-btn-sm inline-flex items-center justify-center gap-1 rounded-full bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-[14px] font-semibold px-4 py-1.5 min-h-[44px] transition-transform duration-press"
                          >
                            <span>Detail</span>
                            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">chevron_right</span>
                          </Link>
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
                const lStatus = computeLearningStatus(s);
                const b = badgeStyle(lStatus);
                const totalCount = s.totalCount != null ? s.totalCount : 0;
                const detailHref = `/guru-detail-siswa/DetailSiswa.html?nis=${encodeURIComponent(s.nis)}`;
                return (
                  <li key={s.id} className="p-gutter-md flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <StudentAvatar student={s} sizeClass="w-10 h-10 text-body-md" />
                        <p className="font-title text-title-md text-on-surface truncate">{s.name}</p>
                      </div>
                      <span className="font-body text-[14px] text-on-surface tabular-nums shrink-0">
                        {s.doneCount || 0}/{totalCount} · <strong>{s.accuracy || 0}%</strong>
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`inline-flex items-center gap-1.5 rounded-full border-2 border-ink px-3 py-0.5 font-label text-[14px] font-semibold ${b.cls}`}>
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">{b.icon}</span>
                        <span>{lStatus}</span>
                      </span>
                    </div>
                    <Link
                      to={detailHref}
                      className="sticker-btn-sm w-full inline-flex items-center justify-center gap-1 rounded-full bg-surface-container-lowest text-on-surface font-label text-[14px] font-semibold px-4 py-2 min-h-[44px]"
                    >
                      <span>Lihat Detail</span>
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">chevron_right</span>
                    </Link>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      </section>

      {addModalOpen && (
        <div
          id="student-modal"
          className="fixed inset-0 z-50 bg-ink/50 flex items-center justify-center p-gutter-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-student-name"
        >
          <div className="sticker-card bg-surface-container-lowest rounded-xl max-w-lg w-full p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-start justify-between gap-gutter-md">
              <div>
                <h3 id="modal-student-name" className="font-headline text-headline-md text-on-surface">
                  Tambah Siswa ke {classLabel}
                </h3>
                <p className="font-body text-body-md text-on-surface-variant">
                  Siswa baru langsung berstatus disetujui
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup detail"
                onClick={() => setAddModalOpen(false)}
                className="w-10 h-10 rounded-full border-2 border-ink bg-surface-container-lowest hover:bg-surface-container-low flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleAddStudent} className="bg-surface-container-low border-2 border-ink rounded-lg p-gutter-md flex flex-col gap-gutter-sm">
              <label htmlFor="quick-stu-name" className="font-label text-label-md text-on-surface">Nama lengkap</label>
              <input
                id="quick-stu-name"
                type="text"
                value={newStudentName}
                onChange={(e) => {
                  setNewStudentName(e.target.value);
                  setAddError('');
                }}
                placeholder="Contoh: Rina Marlina"
                className="rounded-md bg-surface-container-lowest border-2 border-ink px-3 py-2 font-body text-body-md"
              />
              {addError && <p className="font-body text-[13px] text-error font-semibold">{addError}</p>}
              <button
                id="quick-stu-save"
                type="submit"
                className="sticker-btn-sm mt-2 rounded-full bg-lima text-ink font-label text-label-md px-4 py-2 min-h-[44px] cursor-pointer"
              >
                Tambahkan Siswa
              </button>
            </form>

            <div className="flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="sticker-btn-sm rounded-full bg-primary-container text-on-primary-container font-label text-body-md font-semibold px-gutter-lg py-2 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </TeacherLayout>
  );
}

