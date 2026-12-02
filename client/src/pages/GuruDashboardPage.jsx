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

export default function GuruDashboardPage() {
  const { state, getPacksForClass } = useMonsakun();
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
  const filterWrapRef = useRef(null);

  useEffect(() => {
    document.title = 'Monsakun — Dasbor Guru';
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
  const list = (state.students || []).filter((s) => getMembershipStatus(s, activeClass) === 'approved');

  let tuntasCount = 0;
  let berlatihCount = 0;
  let attentionCount = 0;
  let accSum = 0;
  let timeSum = 0;
  let timeCount = 0;
  const miscTotals = { direction: 0, order: 0, character: 0 };

  list.forEach((s) => {
    const st = computeLearningStatus(s);
    if (st === 'Tuntas') tuntasCount += 1;
    else if (st === 'Berlatih') berlatihCount += 1;
    else if (st === 'Perlu Bantuan') attentionCount += 1;
    accSum += s.accuracy || 0;
    if ((s.avgTimeSec || 0) > 0) {
      timeSum += s.avgTimeSec;
      timeCount += 1;
    }
    const m = s.misconceptions || {};
    miscTotals.direction += m.direction || 0;
    miscTotals.order += m.order || 0;
    miscTotals.character += m.character || 0;
  });

  const masteryPct = list.length ? Math.round((tuntasCount / list.length) * 100) : 0;
  const avgAcc = list.length ? Math.round(accSum / list.length) : 0;
  const avgTimeSec = timeCount ? Math.round(timeSum / timeCount) : 0;
  const mins = Math.floor(avgTimeSec / 60);
  const secs = avgTimeSec % 60;

  const totalMisc = miscTotals.direction + miscTotals.order + miscTotals.character;
  let topIssueText = 'Belum tercatat';
  if (totalMisc > 0) {
    if (miscTotals.direction >= miscTotals.order && miscTotals.direction >= miscTotals.character) {
      topIssueText = `arah operasi (${miscTotals.direction}×)`;
    } else if (miscTotals.order >= miscTotals.character) {
      topIssueText = `urutan kartu (${miscTotals.order}×)`;
    } else {
      topIssueText = `tokoh/benda (${miscTotals.character}×)`;
    }
  }

  const packs = activeClass ? getPacksForClass(activeClass, true) : [];
  const q = search.trim().toLowerCase();
  const filteredRows = list.filter((s) => {
    const lStatus = computeLearningStatus(s);
    const matchStatus = activeFilter === 'semua' || lStatus === activeFilter;
    const matchSearch = !q || s.name.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const filterCounts = {
    semua: list.length,
    Tuntas: tuntasCount,
    Berlatih: berlatihCount,
    'Perlu Bantuan': attentionCount
  };

  function handleDownloadCsv() {
    const csvEscape = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    const rows = [['NIS', 'Nama', 'Kelas', 'Paket Terakhir', 'Selesai', 'Total', 'Akurasi (%)', 'Poin Pekanan', 'Status']];
    list.forEach((s) => {
      const pkgLabel = s.lastAttempt && s.lastAttempt.packTitle ? s.lastAttempt.packTitle : 'Belum ada aktivitas';
      rows.push([
        s.nis,
        s.name,
        activeClass,
        pkgLabel,
        s.doneCount || 0,
        s.totalCount != null ? s.totalCount : 0,
        s.accuracy || 0,
        s.weeklyPoints || 0,
        computeLearningStatus(s)
      ]);
    });
    const csv = rows.map((r) => r.map(csvEscape).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-monsakun-${(activeClass || 'kelas').toLowerCase()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return (
    <TeacherLayout activeNav="dashboard" activeClass={activeClass} onClassChange={setActiveClass}>
      <header id="ringkasan" className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
            Dasbor Guru · <span id="header-class-name">{classLabel}</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-md shrink-0">
          <button
            id="download-report-btn"
            type="button"
            onClick={handleDownloadCsv}
            className="sticker-btn inline-flex items-center justify-center gap-gutter-sm rounded-full bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-body-lg font-semibold px-gutter-lg py-2.5 transition-transform duration-press ease-press cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">download</span>
            <span>Unduh laporan</span>
          </button>
        </div>
      </header>

      <section aria-label="Ringkasan kelas" className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
        <article className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md h-full">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-title text-title-lg text-on-surface">Ketuntasan kelas</h2>
            {!list.length ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-surface-container text-on-surface-variant border-2 border-ink px-2.5 py-0.5 font-label text-[14px] font-semibold shrink-0 whitespace-nowrap">
                Belum ada siswa
              </span>
            ) : masteryPct >= 75 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-secondary-container text-on-secondary-container border-2 border-ink px-2.5 py-0.5 font-label text-[14px] font-semibold shrink-0 whitespace-nowrap">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">trending_up</span>
                <span>Baik</span>
              </span>
            ) : masteryPct >= 45 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary-container text-on-primary-container border-2 border-ink px-2.5 py-0.5 font-label text-[14px] font-semibold shrink-0 whitespace-nowrap">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">schedule</span>
                <span>Cukup</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-error-container text-on-error-container border-2 border-ink px-2.5 py-0.5 font-label text-[14px] font-semibold shrink-0 whitespace-nowrap">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">priority_high</span>
                <span>Perlu Fokus</span>
              </span>
            )}
          </header>
          <div className="flex items-center gap-gutter-sm">
            <p id="kpi-mastery" className="font-display text-display-lg text-on-surface tabular-nums">{masteryPct}%</p>
            <span id="kpi-mastery-sub" className="font-body text-[14px] text-on-surface-variant tabular-nums">
              {tuntasCount} dari {list.length} siswa
            </span>
          </div>
          <div className="w-full h-3.5 rounded-full bg-surface-container-low border-2 border-ink overflow-hidden" aria-hidden="true">
            <div className="h-full bg-lima" style={{ width: `${masteryPct}%` }} />
          </div>
        </article>

        <article className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md h-full">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-title text-title-lg text-on-surface">Akurasi susunan</h2>
          </header>
          <div className="flex items-center gap-gutter-sm">
            <p id="kpi-accuracy" className="font-display text-display-lg text-on-surface tabular-nums">{avgAcc}%</p>
          </div>
          <p className="font-body text-[14px] text-on-surface-variant text-balance">
            {timeCount > 0 ? (
              <>
                Rata-rata <strong className="text-on-surface tabular-nums">{mins} mnt {secs} dtk</strong>/soal
              </>
            ) : (
              <strong className="text-on-surface">Belum ada waktu tercatat</strong>
            )}
          </p>
        </article>

        <article className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md h-full">
          <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-gutter-sm">
            <h2 className="font-title text-title-lg text-on-surface">Perlu pendampingan</h2>
            <span className="inline-flex items-center self-start sm:self-auto rounded-full bg-error-container text-on-error-container border-2 border-ink px-2.5 py-0.5 font-label text-[14px] font-semibold shrink-0">
              Prioritas
            </span>
          </header>
          <div className="flex items-center gap-gutter-sm">
            <p id="kpi-attention" className="font-display text-display-lg text-error tabular-nums">{attentionCount}</p>
            <span className="font-body text-[14px] text-on-surface-variant">siswa belum tuntas</span>
          </div>
          <p className="font-body text-[14px] text-on-surface-variant text-balance">
            Kendala terbanyak: <strong id="kpi-top-issue" className="text-on-surface">{topIssueText}</strong>
          </p>
        </article>
      </section>

      <section id="topik-cerita" className="grid grid-cols-1 gap-gutter-lg">
        <article className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-lg h-full">
          <header className="flex items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">Penguasaan per topik paket</h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Siswa {classLabel} yang menuntaskan tiap paket
              </p>
            </div>
          </header>

          <div id="topic-progress-list" className="flex flex-col gap-gutter-md">
            {packs.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-variant">Belum ada paket soal untuk kelas ini.</p>
            ) : (
              packs.map((p) => {
                const solvedCount = list.filter(
                  (s) =>
                    (s.packStats && s.packStats[p.id] && s.packStats[p.id].solved) ||
                    (s.solvedProblemIds && s.solvedProblemIds.includes(p.id))
                ).length;
                const pct = list.length ? Math.round((solvedCount / list.length) * 100) : 0;
                const barCls = pct >= 75 ? 'bg-lima' : pct >= 50 ? 'bg-lemon' : pct >= 25 ? 'bg-jeruk' : 'bg-error';
                const pctCls = pct < 25 ? 'text-error' : 'text-on-surface';

                return (
                  <div key={p.id} className="flex flex-col gap-1.5">
                    <div className="flex items-start sm:items-center justify-between gap-gutter-sm">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="font-title text-title-md text-on-surface">{p.title}</span>
                        <span className="font-body text-[13px] text-on-surface-variant tabular-nums">({p.eq})</span>
                        {p.status !== 'Siap' && (
                          <span className="inline-flex items-center rounded-full bg-surface-container text-on-surface-variant border border-ink px-2 py-0.5 font-label text-[12px]">
                            Draf
                          </span>
                        )}
                      </div>
                      <span className={`font-label text-body-md font-semibold tabular-nums shrink-0 ${pctCls}`}>
                        {solvedCount}/{list.length} siswa · {pct}%
                      </span>
                    </div>
                    <div className="w-full h-4 rounded-full bg-surface-container-low border-2 border-ink overflow-hidden">
                      <div className={`h-full ${barCls}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </article>
      </section>

      <section id="daftar-siswa" className="flex flex-col gap-gutter-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
          <div>
            <h2 className="font-headline text-headline-md text-on-surface">Progress siswa</h2>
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
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-body-md font-semibold text-on-surface">Paket aktif</th>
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
                    const pkgLabel = s.lastAttempt && s.lastAttempt.packTitle ? s.lastAttempt.packTitle : 'Belum ada aktivitas';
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
                        <td className="px-gutter-lg py-gutter-md font-body text-body-lg font-medium text-on-surface">{pkgLabel}</td>
                        <td className="px-gutter-lg py-gutter-md font-body text-body-lg text-on-surface tabular-nums">
                          {s.doneCount || 0} / {totalCount}
                        </td>
                        <td className="px-gutter-lg py-gutter-md font-title text-body-lg font-semibold text-on-surface tabular-nums">
                          {s.accuracy || 0}%
                        </td>
                        <td className="px-gutter-lg py-gutter-md">
                          <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border-2 border-ink px-3 py-0.5 font-label text-[14px] font-semibold ${b.cls}`}>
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
                const pkgLabel = s.lastAttempt && s.lastAttempt.packTitle ? s.lastAttempt.packTitle : 'Belum ada aktivitas';
                const totalCount = s.totalCount != null ? s.totalCount : 0;
                const detailHref = `/guru-detail-siswa/DetailSiswa.html?nis=${encodeURIComponent(s.nis)}`;
                return (
                  <li key={s.id} className="p-gutter-md flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <StudentAvatar student={s} sizeClass="w-10 h-10 text-body-md" />
                        <div className="min-w-0">
                          <p className="font-title text-title-md text-on-surface truncate">{s.name}</p>
                          <p className="font-body text-[14px] font-medium text-on-surface truncate">{pkgLabel}</p>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`inline-flex items-center gap-1.5 rounded-full border-2 border-ink px-3 py-0.5 font-label text-[14px] font-semibold ${b.cls}`}>
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">{b.icon}</span>
                        <span>{lStatus}</span>
                      </span>
                      <span className="font-body text-[14px] text-on-surface tabular-nums">
                        {s.doneCount || 0}/{totalCount} soal · <strong>{s.accuracy || 0}%</strong>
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
    </TeacherLayout>
  );
}

