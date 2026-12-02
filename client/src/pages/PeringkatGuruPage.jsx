import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import StudentAvatar from '../components/StudentAvatar';
import { useMonsakun } from '../context/MonsakunContext';

function TeacherPodiumCard({ rank, student, isPackMode, elevated }) {
  const navigate = useNavigate();
  const sizeClass = rank === 1 ? 'w-16 h-16 text-headline-md' : 'w-12 h-12 sm:w-14 sm:h-14 text-title-lg sm:text-headline-md';
  const orderCls =
    rank === 1
      ? 'col-span-2 md:col-span-1 md:pb-12 order-1 md:order-2 p-gutter-lg sm:p-gutter-xl'
      : rank === 2
        ? 'order-2 md:order-1 p-gutter-md sm:p-gutter-lg'
        : 'order-3 p-gutter-md sm:p-gutter-lg';

  const pts = student ? (typeof student._displayPoints === 'number' ? student._displayPoints : student.weeklyPoints || 0) : 0;
  const acc = student ? (typeof student._displayAccuracy === 'number' ? student._displayAccuracy : student.accuracy || 0) : 0;
  const meta = !student
    ? 'Belum ada siswa'
    : isPackMode
      ? `${student._packSolved ? 'Tuntas' : 'Belum'} · ${acc}%`
      : `${student.doneCount || 0} soal · ${acc}%`;
  const detailUrl = student ? `/guru-detail-siswa/DetailSiswa.html?nis=${encodeURIComponent(student.nis)}` : null;

  return (
    <article
      onClick={() => detailUrl && navigate(detailUrl)}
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
        <h2 className={`${elevated ? 'font-headline text-headline-md' : 'font-title text-title-md sm:text-title-lg'} text-on-surface truncate underline underline-offset-2`}>
          {student ? (
            <Link to={detailUrl} onClick={(e) => e.stopPropagation()} className="underline underline-offset-2">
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
          {pts} poin
        </span>
        <span className={`material-symbols-outlined ${elevated ? 'text-[20px]' : 'text-[18px]'} text-ink`} aria-hidden="true">
          chevron_right
        </span>
      </div>
    </article>
  );
}

export default function PeringkatGuruPage() {
  const { state, logout, getPacksForClass, getLeaderboard } = useMonsakun();
  const location = useLocation();
  const navigate = useNavigate();

  const classes = state.classes || {};
  const classIds = Object.keys(classes);
  const initialClass =
    state.session && state.session.classId && classes[state.session.classId]
      ? state.session.classId
      : classIds[0] || '';

  const [activeClass, setActiveClass] = useState(initialClass);
  const params = new URLSearchParams(location.search || '');
  const reqPackId = params.get('packId') || 'weekly';
  const packs = activeClass ? getPacksForClass(activeClass, false) : [];
  const [selectedPackId, setSelectedPackId] = useState(
    packs.some((p) => p.id === reqPackId) ? reqPackId : 'weekly'
  );

  useEffect(() => {
    document.title = 'Monsakun — Peringkat (Tampilan Guru)';
  }, []);

  useEffect(() => {
    if (!activeClass && initialClass) {
      setActiveClass(initialClass);
    } else if (activeClass && classIds.length && !classes[activeClass]) {
      setActiveClass(classIds[0] || '');
    }
  }, [initialClass, classIds.length]);

  useEffect(() => {
    if (selectedPackId !== 'weekly' && !packs.some((p) => p.id === selectedPackId)) {
      setSelectedPackId('weekly');
    }
  }, [activeClass, packs.length]);

  async function handleLogout(e) {
    e.preventDefault();
    try {
      await logout();
    } catch (_) {}
    navigate('/login/Masuk.html');
  }

  const classLabel = (activeClass && classes[activeClass] && classes[activeClass].label) || (activeClass ? `Kelas ${activeClass}` : '—');
  const isPackMode = selectedPackId !== 'weekly';
  const packObj = packs.find((p) => p.id === selectedPackId);
  const rows = activeClass ? getLeaderboard(activeClass, selectedPackId) : [];

  return (
    <div className="bg-primary-container text-on-surface font-body antialiased stage-bg min-h-dvh flex flex-col justify-between p-gutter-md sm:p-gutter-lg lg:p-page-margin gap-gutter-lg sm:gap-gutter-xl">
      <header className="max-w-5xl mx-auto w-full flex items-center justify-between gap-gutter-md">
        <Link
          to="/guru-dashboard/GuruDashboard.html"
          className="sticker-btn-sm inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest text-ink px-4 py-2 min-h-[44px] font-label text-[14px] transition-transform duration-press"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
          <span>Kembali ke Dasbor</span>
        </Link>
        <a
          id="logout-btn"
          href="/login/Masuk.html"
          onClick={handleLogout}
          className="sticker-btn-sm inline-flex items-center gap-1.5 rounded-full bg-beri text-ink px-4 py-2 min-h-[44px] font-label text-[14px] transition-transform duration-press"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">logout</span>
          <span>Keluar</span>
        </a>
      </header>

      <main className="max-w-5xl mx-auto w-full flex flex-col gap-gutter-lg sm:gap-gutter-xl my-auto">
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
              <p id="active-class-subtitle" className="font-label text-[14px] text-ink/90">
                {isPackMode && packObj
                  ? `${classLabel} · ${packObj.title} (${packObj.eq})`
                  : `${classLabel} · Reset tiap Senin`}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-gutter-sm w-full">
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
            <select
              id="pack-filter-select"
              aria-label="Pilih paket soal"
              value={selectedPackId}
              onChange={(e) => setSelectedPackId(e.target.value)}
              className="w-full sm:w-auto max-w-full min-w-0 min-h-[44px] rounded-full border-2 border-ink bg-surface-container-lowest text-ink px-4 py-2 font-label text-[14px] cursor-pointer focus:outline-none"
            >
              <option value="weekly">Pekan ini</option>
              {packs.map((pk) => (
                <option key={pk.id} value={pk.id}>
                  {pk.title} ({pk.eq})
                </option>
              ))}
            </select>
          </div>
        </section>

        <section aria-label="Tiga besar minggu ini" className="grid grid-cols-2 md:grid-cols-3 gap-gutter-sm sm:gap-gutter-lg items-end">
          <TeacherPodiumCard rank={2} student={rows[1]} isPackMode={isPackMode} />
          <TeacherPodiumCard rank={1} student={rows[0]} isPackMode={isPackMode} elevated />
          <TeacherPodiumCard rank={3} student={rows[2]} isPackMode={isPackMode} />
        </section>

        <section aria-label="Daftar peringkat lengkap" className="sticker-card bg-surface-container-lowest rounded-xl overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b-[3px] border-ink">
                <tr>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface">Peringkat</th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface">Nama siswa</th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface">Cerita tuntas</th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface">Akurasi</th>
                  <th scope="col" className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface text-right">Poin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-gutter-lg py-gutter-lg text-center font-body text-body-md text-on-surface-variant">
                      Belum ada siswa di kelas ini.
                    </td>
                  </tr>
                ) : (
                  rows.slice(3, 10).map((r, idx) => {
                    const rankNum = idx + 4;
                    const detailUrl = `/guru-detail-siswa/DetailSiswa.html?nis=${encodeURIComponent(r.nis)}`;
                    const pts = typeof r._displayPoints === 'number' ? r._displayPoints : r.weeklyPoints || 0;
                    const acc = typeof r._displayAccuracy === 'number' ? r._displayAccuracy : r.accuracy || 0;
                    const statusText = isPackMode ? (r._packSolved ? 'Tuntas' : 'Belum') : `${r.doneCount || 0} soal`;
                    return (
                      <tr key={r.id} onClick={() => navigate(detailUrl)} className="hover:bg-surface-container-low/50 cursor-pointer">
                        <td className="px-gutter-lg py-gutter-md font-display text-title-lg text-on-surface tabular-nums">#{rankNum}</td>
                        <td className="px-gutter-lg py-gutter-md">
                          <Link
                            to={detailUrl}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-gutter-sm font-title text-title-md text-on-surface underline underline-offset-2"
                          >
                            <StudentAvatar student={r} sizeClass="w-9 h-9 text-label-md" />
                            <span>{r.name}</span>
                          </Link>
                        </td>
                        <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface-variant tabular-nums">{statusText}</td>
                        <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface tabular-nums">{acc}%</td>
                        <td className="px-gutter-lg py-gutter-md text-right font-label text-label-md text-on-surface tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            {pts} poin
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
                Belum ada siswa di kelas ini.
              </li>
            ) : (
              rows.slice(3, 10).map((r, idx) => {
                const rankNum = idx + 4;
                const detailUrl = `/guru-detail-siswa/DetailSiswa.html?nis=${encodeURIComponent(r.nis)}`;
                const pts = typeof r._displayPoints === 'number' ? r._displayPoints : r.weeklyPoints || 0;
                const acc = typeof r._displayAccuracy === 'number' ? r._displayAccuracy : r.accuracy || 0;
                const statusText = isPackMode ? (r._packSolved ? 'Tuntas' : 'Belum') : `${r.doneCount || 0} soal`;
                return (
                  <li key={r.id}>
                    <Link to={detailUrl} className="px-gutter-md py-3 min-h-[56px] flex items-center justify-between gap-2 hover:bg-surface-container-low/50">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-display text-title-md text-on-surface tabular-nums w-7 shrink-0">#{rankNum}</span>
                        <StudentAvatar student={r} sizeClass="w-9 h-9 text-label-md" />
                        <div className="min-w-0">
                          <p className="font-title text-title-md text-on-surface truncate underline underline-offset-2">{r.name}</p>
                          <p className="font-body text-[14px] text-on-surface-variant tabular-nums">{statusText} · {acc}%</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="inline-flex items-center rounded-full bg-primary-container border-2 border-ink px-2.5 py-0.5 font-label text-[14px] text-ink tabular-nums">
                          {pts} poin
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
      </main>

      <footer className="max-w-5xl mx-auto w-full flex flex-wrap items-center justify-end gap-2 font-body text-[14px] text-ink">
        <Link to="/guru-daftar-siswa/DaftarSiswa.html" className="font-label text-[14px] underline underline-offset-4 py-1">
          Lihat Daftar Siswa
        </Link>
      </footer>
    </div>
  );
}

