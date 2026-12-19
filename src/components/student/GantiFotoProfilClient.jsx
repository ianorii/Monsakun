'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import StudentLayout from '@/components/common/StudentLayout';
import { useMonsakun } from '@/context/MonsakunContext';
import { getActiveStudentClassId, getInitials, normalizeImageSrc } from '@/utils/monsakunHelpers';

const PRESETS = [
  { preset: '../images/teman_monsa_juara.jpg', img: '/images/teman_monsa_juara.png', name: 'Monsa Juara' },
  { preset: '../images/teman_monsa_kiri.jpg', img: '/images/teman_monsa_kiri.png', name: 'Monsa Ceria' },
  { preset: '../images/teman_monsa_kanan.jpg', img: '/images/teman_monsa_kanan.png', name: 'Monsa Ramah' },
  { preset: '../images/teman_monsa_pintar.jpg', img: '/images/teman_monsa_pintar.png', name: 'Monsa Pintar' },
];

const SWATCHES = [
  { bg: 'bg-lima', label: 'Hijau Lima', aria: 'Warna hijau lima' },
  { bg: 'bg-lemon', label: 'Kuning Lemon', aria: 'Warna kuning lemon' },
  { bg: 'bg-jeruk', label: 'Oranye Jeruk', aria: 'Warna oranye jeruk' },
  { bg: 'bg-beri', label: 'Pink Beri', aria: 'Warna pink beri' },
];

export default function GantiFotoProfilClient() {
  const { state, currentStudent: loggedInStudent, updateStudentAvatar } = useMonsakun();
  const targetStudent = loggedInStudent || (state.students && state.students[0]) || null;

  const [draft, setDraft] = useState(null);
  const [fileName, setFileName] = useState('JPG atau PNG');
  const [feedback, setFeedback] = useState('');
  const fileInputRef = useRef(null);

  const avatarBg = draft ? draft.avatarBg : (targetStudent && targetStudent.avatarBg) || 'bg-lima';
  const avatarType = draft ? draft.avatarType : (targetStudent && targetStudent.avatarType) || 'initial';
  const avatarSrc = draft ? draft.avatarSrc : (targetStudent && targetStudent.avatarSrc) || '';

  const role = (state.session && state.session.role) || 'guest';
  const backTo = role === 'student' ? '/siswa' : role === 'teacher' ? '/guru' : '/';
  const backLabel = role === 'student' ? 'Beranda Siswa' : role === 'teacher' ? 'Beranda Guru' : 'Beranda';

  const studentName = targetStudent ? targetStudent.name : 'Siswa';
  const initials = getInitials(studentName);
  const activeStuClass = targetStudent
    ? (role === 'student'
        ? getActiveStudentClassId(loggedInStudent, state.session)
        : getActiveStudentClassId(targetStudent, state.session) || targetStudent.classId || '')
    : '';
  const canPlay = role !== 'student' || Boolean(activeStuClass);
  const classLabel =
    activeStuClass && state.classes && state.classes[activeStuClass] && state.classes[activeStuClass].label
      ? state.classes[activeStuClass].label
      : activeStuClass
        ? `Kelas ${activeStuClass}`
        : 'Belum ada kelas';

  const usingPhoto = avatarType !== 'initial' && Boolean(avatarSrc);

  function handleFileChange(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      setDraft({
        avatarBg,
        avatarType: 'upload',
        avatarSrc: String(ev.target.result || ''),
      });
      setFeedback('Siap disimpan: Unggahan Sendiri');
    };
    reader.readAsDataURL(file);
  }

  function handleSelectPreset(preset, name) {
    setDraft({ avatarBg, avatarType: 'preset', avatarSrc: preset });
    setFeedback(`Siap disimpan: ${name}`);
  }

  function handleReset() {
    if (fileInputRef.current) fileInputRef.current.value = '';
    setDraft({ avatarBg, avatarType: 'initial', avatarSrc: '' });
    setFileName('JPG atau PNG');
    setFeedback('');
  }

  async function handleSave() {
    if (!targetStudent) return;
    try {
      await updateStudentAvatar(targetStudent.id, {
        avatarType,
        avatarSrc,
        avatarBg,
      });
      setDraft(null);
      setFeedback(
        usingPhoto
          ? 'Yeay! Foto profil baru berhasil disimpan ke database.'
          : `Yeay! Profil default inisial (${initials}) berhasil disimpan.`
      );
    } catch (err) {
      setFeedback((err && err.message) || 'Gagal menyimpan foto profil.');
    }
  }

  const isStudent = role === 'student';

  const pageContent = (
    <>
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-1">
            <h1 className="font-display text-headline-lg-mobile md:text-display-lg text-ink text-balance">
              Ganti Foto Profil
            </h1>
            <p className="font-body text-body-lg text-ink text-pretty">
              Pilih foto atau karakter favoritmu.
            </p>
          </div>
          {isStudent && canPlay && (
            <Link
              href="/susun-cerita"
              className="sticker-btn-sm self-start sm:self-auto inline-flex items-center gap-1.5 rounded-full bg-lima text-ink px-4 py-2 min-h-[44px] whitespace-nowrap font-label text-[14px] transition-transform duration-press"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">play_arrow</span>
              <span>Lanjut Bermain</span>
            </Link>
          )}
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          <article className="lg:col-span-5 lg:self-start sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg sm:p-gutter-xl flex flex-col items-center text-center gap-gutter-md">
            <div className="flex flex-col items-center gap-gutter-sm sm:gap-gutter-md w-full">
              <div className="relative">
                {usingPhoto ? (
                  <img
                    id="avatar-photo-img"
                    src={normalizeImageSrc(avatarSrc)}
                    alt="Pratinjau foto profil"
                    className="w-24 h-24 sm:w-36 sm:h-36 rounded-full border-[3px] border-ink object-cover bg-surface-container-low"
                  />
                ) : (
                  <div
                    id="avatar-initial-box"
                    className={`w-24 h-24 sm:w-36 sm:h-36 rounded-full ${avatarBg} border-[3px] border-ink flex items-center justify-center shadow-sm`}
                  >
                    <span id="avatar-initial-text" className="font-display text-headline-lg-mobile sm:text-display-lg text-ink select-none">
                      {initials}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-1">
                <h2 id="student-name-display" className="font-headline text-headline-md text-on-surface">{studentName}</h2>
                <p id="student-class-subtitle" className="font-body text-[14px] sm:text-body-md text-on-surface-variant">{classLabel}</p>
              </div>
            </div>

            <div className="w-full pt-gutter-sm border-t-2 border-ink/15 flex flex-col gap-gutter-sm">
              <button
                id="reset-initial-btn"
                type="button"
                disabled={!usingPhoto}
                onClick={handleReset}
                className={`w-full inline-flex items-center justify-center gap-2 rounded-full border-2 border-ink bg-surface-container-low text-on-surface font-label text-[14px] px-4 py-2.5 min-h-[44px] transition-colors duration-press ${
                  usingPhoto ? 'hover:bg-surface-container cursor-pointer' : 'opacity-50 cursor-not-allowed'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">restart_alt</span>
                <span>Hapus foto</span>
              </button>
            </div>
          </article>

          <article className="lg:col-span-7 sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg sm:p-gutter-xl flex flex-col justify-between gap-gutter-lg">
            <div className="flex flex-col gap-gutter-lg">
              <div className="flex flex-col gap-gutter-sm">
                <h2 className="font-title text-title-lg text-on-surface">1. Unggah foto sendiri</h2>
                <div className="flex flex-col sm:flex-row sm:items-center gap-gutter-sm sm:gap-gutter-md bg-surface-container-low border-2 border-ink rounded-xl p-gutter-md">
                  <input
                    ref={fileInputRef}
                    id="photo-file-input"
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    id="upload-trigger-btn"
                    type="button"
                    onClick={() => fileInputRef.current && fileInputRef.current.click()}
                    className="sticker-btn-sm w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-primary-container text-on-primary-container font-label text-[14px] sm:text-label-md px-5 py-2.5 min-h-[44px] whitespace-nowrap cursor-pointer transition-transform duration-press"
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">upload</span>
                    <span>Pilih foto</span>
                  </button>
                  <span id="upload-file-name" className="font-body text-[14px] text-on-surface-variant text-center sm:text-left">
                    {fileName}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-gutter-sm">
                <h2 className="font-title text-title-lg text-on-surface">2. Atau pilih karakter</h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm">
                  {PRESETS.map((p) => {
                    const active = avatarType === 'preset' && avatarSrc === p.preset;
                    return (
                      <button
                        key={p.preset}
                        type="button"
                        onClick={() => handleSelectPreset(p.preset, p.name)}
                        className={`flex flex-col items-center gap-1.5 rounded-xl border-ink hover:bg-primary-container/40 p-2.5 min-h-[44px] cursor-pointer transition-colors ${
                          active ? 'bg-primary-container border-[3px] ring-2 ring-ink' : 'bg-surface-container-low border-2'
                        }`}
                      >
                        <img
                          src={p.img}
                          alt={p.name}
                          className="w-16 h-16 rounded-full border-2 border-ink object-cover bg-surface-container-lowest"
                        />
                        <span className="font-label text-[14px] text-on-surface">{p.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-gutter-sm">
                <h2 className="font-title text-title-lg text-on-surface">3. Warna inisial</h2>
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-gutter-sm">
                  {SWATCHES.map((sw) => {
                    const active = avatarBg === sw.bg;
                    return (
                      <button
                        key={sw.bg}
                        type="button"
                        aria-label={sw.aria}
                        aria-pressed={active ? 'true' : 'false'}
                        onClick={() => {
                          setDraft({
                            avatarBg: sw.bg,
                            avatarType: usingPhoto ? 'initial' : avatarType,
                            avatarSrc: usingPhoto ? '' : avatarSrc,
                          });
                          if (usingPhoto) {
                            if (fileInputRef.current) fileInputRef.current.value = '';
                            setFileName('JPG atau PNG');
                            setFeedback('');
                          }
                        }}
                        className={`inline-flex items-center justify-center gap-2 rounded-full ${
                          active ? 'border-[3px]' : 'border-2'
                        } border-ink ${sw.bg} px-4 py-2 min-h-[44px] font-label text-[14px] text-ink cursor-pointer`}
                      >
                        {active && <span className="material-symbols-outlined text-[16px]" aria-hidden="true">check</span>}
                        <span>{sw.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <footer className="pt-gutter-md border-t-2 border-ink/15 flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
              <p id="save-feedback" className="font-body text-[14px] sm:text-body-md text-on-surface-variant" role="status" aria-live="polite">
                {feedback}
              </p>
              <button
                id="save-profile-btn"
                type="button"
                onClick={handleSave}
                className="sticker-btn w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-lima text-ink font-label text-label-lg px-gutter-xl py-3 min-h-[48px] cursor-pointer transition-transform duration-press ease-press"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">check_circle</span>
                <span>Simpan Profil</span>
              </button>
            </footer>
          </article>
        </section>
    </>
  );

  if (isStudent) {
    return <StudentLayout activeNav="profile">{pageContent}</StudentLayout>;
  }

  return (
    <div className="bg-primary-container text-on-surface font-body antialiased stage-bg min-h-dvh flex flex-col justify-between p-gutter-md sm:p-gutter-lg lg:p-page-margin gap-gutter-lg sm:gap-gutter-xl">
      <header className="max-w-5xl mx-auto w-full flex items-center justify-between gap-gutter-sm">
        <Link
          id="back-home-link"
          href={backTo}
          className="sticker-btn-sm inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest text-on-surface px-4 py-2 min-h-[44px] whitespace-nowrap font-label text-[14px] transition-transform duration-press"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
          <span>{backLabel}</span>
        </Link>

        {canPlay && (
          <Link
            href="/susun-cerita"
            className="sticker-btn-sm inline-flex items-center gap-1.5 rounded-full bg-lima text-ink px-4 py-2 min-h-[44px] whitespace-nowrap font-label text-[14px] transition-transform duration-press"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">play_arrow</span>
            <span>Lanjut Bermain</span>
          </Link>
        )}
      </header>

      <main className="max-w-5xl mx-auto w-full flex flex-col gap-gutter-lg sm:gap-gutter-xl my-auto">
        {pageContent}
      </main>

      <footer className="max-w-5xl mx-auto w-full text-center font-body text-[14px] text-ink">
        Monsakun · Belajar Menyusun Cerita Matematika
      </footer>
    </div>
  );
}
