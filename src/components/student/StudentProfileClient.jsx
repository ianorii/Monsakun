/*
 * Project    : Monsakun
 * Filename   : StudentProfileClient.jsx
 * Programmer : Muhammad Rian Anugrah
 * Email      : rian22anugrah@student.upi.edu
 * Description: Mengelola perubahan foto profil, nama tampilan, dan kata sandi akun siswa.
 */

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

function PasswordInput({ id, label, value, onChange, error, autoComplete }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-label text-[14px] font-semibold text-on-surface">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error) || undefined}
          className={`w-full rounded-md bg-surface-container-low border-2 px-3 py-2 pr-12 min-h-[44px] font-body text-body-lg text-on-surface focus:ring-0 ${
            error ? 'border-ceri focus:border-ceri' : 'border-ink focus:border-ink'
          }`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? `Sembunyikan ${label}` : `Tampilkan ${label}`}
          className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 inline-flex items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            {visible ? 'visibility_off' : 'visibility'}
          </span>
        </button>
      </div>
      {error && (
        <p className="font-body text-[13px] font-semibold text-ceri" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export default function StudentProfileClient() {
  const { state, currentStudent: loggedInStudent, updateStudentAvatar, refreshState } = useMonsakun();
  const targetStudent = loggedInStudent || (state.students && state.students[0]) || null;

  const [draft, setDraft] = useState(null);
  const [fileName, setFileName] = useState('JPG atau PNG');
  const [feedback, setFeedback] = useState({ text: '', tone: 'info' });
  const [avatarSaving, setAvatarSaving] = useState(false);
  const fileInputRef = useRef(null);

  const [nameDraft, setNameDraft] = useState(null);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState('');
  const [profileError, setProfileError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwSuccess, setPwSuccess] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwSubmitted, setPwSubmitted] = useState(false);

  const savedBg = (targetStudent && targetStudent.avatarBg) || 'bg-lima';
  const savedType = (targetStudent && targetStudent.avatarType) || 'initial';
  const savedSrc = (targetStudent && targetStudent.avatarSrc) || '';

  const avatarBg = draft ? draft.avatarBg : savedBg;
  const avatarType = draft ? draft.avatarType : savedType;
  const avatarSrc = draft ? draft.avatarSrc : savedSrc;
  const hasAvatarChanges =
    avatarBg !== savedBg || avatarType !== savedType || avatarSrc !== savedSrc;

  const role = (state.session && state.session.role) || 'guest';
  const backTo = role === 'student' ? '/student' : role === 'teacher' ? '/teacher' : '/';
  const backLabel = role === 'student' ? 'Beranda Siswa' : role === 'teacher' ? 'Beranda Guru' : 'Beranda';

  const studentName = targetStudent ? targetStudent.name : 'Siswa';
  const initials = getInitials(studentName);
  const activeStuClass = targetStudent
    ? (role === 'student'
        ? getActiveStudentClassId(loggedInStudent, state.session)
        : getActiveStudentClassId(targetStudent, state.session) || targetStudent.classId || '')
    : '';
  const classLabel =
    activeStuClass && state.classes && state.classes[activeStuClass] && state.classes[activeStuClass].label
      ? state.classes[activeStuClass].label
      : activeStuClass
        ? `Kelas ${activeStuClass}`
        : 'Belum ada kelas';

  const usingPhoto = avatarType !== 'initial' && Boolean(avatarSrc);

  // Baca gambar lokal sebagai data URL base64 untuk pratinjau sebelum disimpan.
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
      setFeedback({ text: 'Siap disimpan: Unggahan sendiri', tone: 'info' });
    };
    reader.readAsDataURL(file);
  }

  function handleSelectPreset(preset, name) {
    setDraft({ avatarBg, avatarType: 'preset', avatarSrc: preset });
    setFeedback({ text: `Siap disimpan: ${name}`, tone: 'info' });
  }

  function handleReset() {
    if (fileInputRef.current) fileInputRef.current.value = '';
    setDraft({ avatarBg, avatarType: 'initial', avatarSrc: '' });
    setFileName('JPG atau PNG');
    setFeedback({ text: 'Foto dihapus. Klik Simpan foto profil untuk menerapkan.', tone: 'info' });
  }

  // Simpan perubahan avatar (preset, unggahan base64, atau kembali ke inisial).
  async function handleSave() {
    if (!targetStudent || !hasAvatarChanges || avatarSaving) return;
    setAvatarSaving(true);
    try {
      await updateStudentAvatar(targetStudent.id, {
        avatarType,
        avatarSrc,
        avatarBg,
      });
      setDraft(null);
      setFeedback({
        text: usingPhoto
          ? 'Foto profil berhasil disimpan.'
          : `Avatar inisial (${initials}) berhasil disimpan.`,
        tone: 'success',
      });
    } catch (err) {
      setFeedback({
        text: (err && err.message) || 'Gagal menyimpan foto profil.',
        tone: 'error',
      });
    } finally {
      setAvatarSaving(false);
    }
  }

  // Validasi dan simpan perubahan nama tampilan siswa.
  async function handleSaveProfile(e) {
    e.preventDefault();
    const cleanName = (nameDraft !== null ? nameDraft : studentName).trim();
    if (!cleanName || cleanName.length < 2 || cleanName.length > 50 || profileSaving) return;
    setProfileSaving(true);
    setProfileSuccess('');
    setProfileError('');
    try {
      const res = await fetch('/api/students/profile', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: cleanName }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan perubahan profil.');
      }
      setNameDraft(null);
      await refreshState();
      setProfileSuccess('Perubahan nama berhasil disimpan.');
    } catch (err) {
      setProfileError((err && err.message) || 'Gagal menyimpan perubahan profil.');
    } finally {
      setProfileSaving(false);
    }
  }

  // Validasi dan kirim penggantian kata sandi siswa; sesi perangkat lain akan diputus.
  async function handleChangePassword(e) {
    e.preventDefault();
    setPwSubmitted(true);
    setPwSuccess('');
    setPwError('');

    if (!currentPassword || newPassword.length < 8 || newPassword !== confirmPassword || newPassword === currentPassword) {
      return;
    }

    setPwSaving(true);
    try {
      const res = await fetch('/api/students/password', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengubah password.');
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwSubmitted(false);
      setPwSuccess(data.message || 'Password berhasil diperbarui.');
    } catch (err) {
      setPwError((err && err.message) || 'Gagal mengubah password.');
    } finally {
      setPwSaving(false);
    }
  }

  const isStudent = role === 'student';
  const nameInputVal = nameDraft !== null ? nameDraft : studentName;
  const nameTrim = nameInputVal.trim();
  const nameFieldError = !nameTrim
    ? 'Nama wajib diisi.'
    : nameTrim.length < 2 || nameTrim.length > 50
      ? 'Nama harus terdiri dari 2 sampai 50 karakter.'
      : '';
  const hasNameChanges = nameTrim !== studentName.trim();
  const studentUsername = (targetStudent && targetStudent.username) || '';

  const curPwErr = pwSubmitted && !currentPassword ? 'Password saat ini wajib diisi.' : '';
  const newPwErr = pwSubmitted && newPassword.length < 8
    ? 'Password baru minimal 8 karakter.'
    : pwSubmitted && newPassword && currentPassword && newPassword === currentPassword
      ? 'Password baru tidak boleh sama dengan password saat ini.'
      : '';
  const confirmPwErr = pwSubmitted && confirmPassword !== newPassword
    ? 'Konfirmasi password baru tidak sama.'
    : '';

  const feedbackClass =
    feedback.tone === 'error'
      ? 'text-ceri font-semibold'
      : feedback.tone === 'success'
        ? 'text-secondary font-semibold'
        : 'text-on-surface-variant';

  const activePresetObj =
    avatarType === 'preset' ? PRESETS.find((p) => p.preset === avatarSrc) : null;
  const avatarModeLabel =
    avatarType === 'upload' && avatarSrc
      ? 'Memakai foto sendiri'
      : avatarType === 'preset' && avatarSrc
        ? `Karakter: ${activePresetObj ? activePresetObj.name : 'Pilihan'}`
        : 'Avatar inisial';

  const pageContent = (
    <>
        <section className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
            {isStudent ? 'Profil Siswa' : 'Ganti Foto Profil'}
          </h1>
          <p className="font-body text-body-md sm:text-body-lg text-on-surface-variant text-pretty">
            {isStudent
              ? 'Atur foto, data akun, dan password kamu.'
              : 'Pilih foto atau karakter favoritmu.'}
          </p>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] gap-gutter-lg items-stretch w-full">
          <article className="lg:col-start-1 lg:row-start-1 h-full sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col items-center text-center gap-gutter-md min-w-0">
            <div className="flex-1 flex flex-col items-center justify-center gap-gutter-md w-full py-2">
              {usingPhoto ? (
                <img
                  id="avatar-photo-img"
                  src={normalizeImageSrc(avatarSrc)}
                  alt="Pratinjau foto profil"
                  className="w-32 h-32 sm:w-40 sm:h-40 lg:w-44 lg:h-44 rounded-full border-[3px] border-ink object-cover bg-surface-container-low"
                />
              ) : (
                <div
                  id="avatar-initial-box"
                  className={`w-32 h-32 sm:w-40 sm:h-40 lg:w-44 lg:h-44 rounded-full ${avatarBg} border-[3px] border-ink flex items-center justify-center shadow-sm`}
                >
                  <span id="avatar-initial-text" className="font-display text-display-lg text-ink select-none">
                    {initials}
                  </span>
                </div>
              )}

              <div className="flex flex-col items-center gap-1.5 min-w-0 w-full">
                <h2 id="student-name-display" className="font-headline text-headline-md text-on-surface truncate w-full">
                  {studentName}
                </h2>
                <p
                  id="student-class-subtitle"
                  className="inline-flex items-center rounded-full bg-surface-container-low border-2 border-ink px-3 py-0.5 font-label text-[13px] text-ink max-w-full truncate"
                >
                  {activeStuClass ? `Kelas: ${classLabel}` : classLabel}
                </p>
                <p className="font-body text-[13px] text-on-surface-variant">
                  {avatarModeLabel}
                </p>
              </div>
            </div>

            <div className="mt-auto w-full pt-gutter-md border-t-2 border-ink/15">
              <button
                id="reset-initial-btn"
                type="button"
                disabled={!usingPhoto}
                onClick={handleReset}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full border-2 border-ink bg-surface-container-low text-on-surface font-label text-[14px] px-4 py-2.5 min-h-[44px] transition-colors duration-press hover:bg-error-container hover:text-on-error-container cursor-pointer disabled:bg-surface-container disabled:text-on-surface-variant disabled:border-ink/40 disabled:cursor-not-allowed disabled:hover:bg-surface-container disabled:hover:text-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
                <span>Hapus foto</span>
              </button>
            </div>
          </article>

          <section aria-labelledby="photo-settings-heading" className="lg:col-start-2 lg:row-start-1 h-full sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col gap-gutter-md min-w-0">
              <div className="flex flex-col gap-1">
                <h2 id="photo-settings-heading" className="font-headline text-headline-md text-on-surface">
                  Foto profil
                </h2>
                <p className="font-body text-[14px] text-on-surface-variant">
                  Pilih karakter, unggah foto sendiri, atau gunakan warna solid berinisial.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg flex-1 items-start">
                <div className="flex flex-col gap-gutter-xs min-w-0">
                  <h3 className="font-label text-[14px] font-semibold text-on-surface">Pilih karakter</h3>
                  <div className="grid grid-cols-2 gap-gutter-sm">
                    {PRESETS.map((p) => {
                      const active = avatarType === 'preset' && avatarSrc === p.preset;
                      return (
                        <button
                          key={p.preset}
                          type="button"
                          aria-pressed={active ? 'true' : 'false'}
                          onClick={() => handleSelectPreset(p.preset, p.name)}
                          className={`flex flex-col items-center gap-1.5 rounded-xl border-ink hover:bg-primary-container/40 p-3 min-h-[44px] cursor-pointer transition-colors focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink ${
                            active ? 'bg-primary-container border-[3px] ring-2 ring-ink' : 'bg-surface-container-low border-2'
                          }`}
                        >
                          <img
                            src={p.img}
                            alt={p.name}
                            className="w-16 h-16 rounded-full border-2 border-ink object-cover bg-surface-container-lowest"
                          />
                          <span className="font-label text-[13px] text-on-surface text-center leading-tight">{p.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col gap-gutter-md lg:border-l-2 lg:border-ink/10 lg:pl-gutter-lg min-w-0">
                  <div className="flex flex-col gap-gutter-xs">
                    <h3 className="font-label text-[14px] font-semibold text-on-surface">Unggah foto sendiri</h3>
                    <div className="flex flex-col items-center justify-center gap-2 bg-surface-container-low border-2 border-dashed border-ink/60 rounded-xl p-4 text-center">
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
                        className="sticker-btn-sm w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary-container text-on-primary-container font-label text-[14px] px-5 py-2.5 min-h-[44px] whitespace-nowrap cursor-pointer transition-transform duration-press focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink"
                      >
                        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">upload</span>
                        <span>Pilih foto</span>
                      </button>
                      <span id="upload-file-name" className="font-body text-[13px] text-on-surface-variant truncate max-w-full">
                        {fileName}
                      </span>
                    </div>
                  </div>

                  <div className="pt-gutter-md border-t-2 border-ink/10 flex flex-col gap-gutter-xs">
                    <h3 className="font-label text-[14px] font-semibold text-on-surface">Warna solid</h3>
                    <p className="font-body text-[13px] text-on-surface-variant">
                      Dipakai sebagai avatar berinisial.
                    </p>
                    <div className="flex flex-wrap items-center gap-gutter-sm pt-1" role="group" aria-label="Pilih warna solid avatar inisial">
                      {SWATCHES.map((sw) => {
                        const active = !usingPhoto && avatarBg === sw.bg;
                        return (
                          <button
                            key={sw.bg}
                            type="button"
                            title={sw.label}
                            aria-label={sw.aria}
                            aria-pressed={active ? 'true' : 'false'}
                            onClick={() => {
                              if (fileInputRef.current) fileInputRef.current.value = '';
                              setFileName('JPG atau PNG');
                              setDraft({
                                avatarBg: sw.bg,
                                avatarType: 'initial',
                                avatarSrc: '',
                              });
                              setFeedback({
                                text: `Siap disimpan: Warna ${sw.label}`,
                                tone: 'info',
                              });
                            }}
                            className={`inline-flex items-center justify-center w-11 h-11 rounded-full ${
                              active ? 'border-[3px] ring-2 ring-ink ring-offset-2' : 'border-2'
                            } border-ink ${sw.bg} text-ink cursor-pointer transition-transform duration-press hover:scale-105 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink`}
                          >
                            {active && <span className="material-symbols-outlined text-[20px]" aria-hidden="true">check</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              <footer className="mt-auto pt-gutter-md border-t-2 border-ink/15 flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
                <p id="save-feedback" className={`font-body text-[14px] ${feedbackClass}`} role="status" aria-live="polite">
                  {feedback.text}
                </p>
                <button
                  id="save-profile-btn"
                  type="button"
                  disabled={!hasAvatarChanges || avatarSaving}
                  onClick={handleSave}
                  className="sticker-btn-sm w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-lima text-ink font-label text-[14px] px-5 py-2.5 min-h-[44px] whitespace-nowrap cursor-pointer transition-transform duration-press shrink-0 disabled:bg-surface-container disabled:text-on-surface-variant disabled:border-ink/40 disabled:shadow-none disabled:cursor-not-allowed disabled:transform-none"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">save</span>
                  <span>{avatarSaving ? 'Menyimpan...' : 'Simpan foto profil'}</span>
                </button>
              </footer>
            </section>

            {isStudent && (
              <>
                <section aria-labelledby="student-account-heading" className="lg:col-start-1 lg:row-start-2 h-full sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col gap-gutter-md min-w-0">
                  <div className="flex flex-col gap-1">
                    <h2 id="student-account-heading" className="font-headline text-headline-md text-on-surface">
                      Data akun
                    </h2>
                    <p className="font-body text-[14px] text-on-surface-variant">
                      Perbarui nama akun kamu.
                    </p>
                  </div>

                  <form onSubmit={handleSaveProfile} noValidate className="flex flex-col flex-1 gap-gutter-md">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="student-name-input" className="font-label text-[14px] font-semibold text-on-surface">
                        Nama
                      </label>
                      <input
                        id="student-name-input"
                        type="text"
                        value={nameInputVal}
                        onChange={(e) => {
                          setNameDraft(e.target.value);
                          if (profileSuccess) setProfileSuccess('');
                          if (profileError) setProfileError('');
                        }}
                        aria-invalid={Boolean(nameFieldError) || undefined}
                        className={`w-full rounded-md bg-surface-container-low border-2 px-3 py-2 min-h-[44px] font-body text-body-lg text-on-surface focus:ring-0 ${
                          nameFieldError ? 'border-ceri focus:border-ceri' : 'border-ink focus:border-ink'
                        }`}
                      />
                      {nameFieldError ? (
                        <p className="font-body text-[13px] font-semibold text-ceri" role="alert">
                          {nameFieldError}
                        </p>
                      ) : (
                        <p className="font-body text-[13px] text-on-surface-variant">
                          Nama ini tampil di beranda dan peringkat kelas.
                        </p>
                      )}
                    </div>

                    {studentUsername && (
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="student-username-readonly" className="font-label text-[14px] font-semibold text-on-surface">
                          Username
                        </label>
                        <div className="relative">
                          <input
                            id="student-username-readonly"
                            type="text"
                            value={studentUsername}
                            readOnly
                            disabled
                            className="w-full rounded-md bg-surface-container border-2 border-ink/40 pl-3 pr-10 py-2 min-h-[44px] font-body text-body-lg text-on-surface-variant cursor-not-allowed"
                          />
                          <span
                            className="material-symbols-outlined text-[18px] text-on-surface-variant absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                            aria-hidden="true"
                          >
                            lock
                          </span>
                        </div>
                        <p className="font-body text-[13px] text-on-surface-variant">
                          Username tidak dapat diubah.
                        </p>
                      </div>
                    )}

                    <footer className="mt-auto pt-gutter-md border-t-2 border-ink/15 flex flex-col gap-gutter-sm">
                      <div className="min-w-0 empty:hidden">
                        {profileError && (
                          <p className="font-body text-[14px] text-ceri font-semibold" role="alert">
                            {profileError}
                          </p>
                        )}
                        {!profileError && profileSuccess && (
                          <p className="font-body text-[14px] text-secondary font-semibold" role="status" aria-live="polite">
                            {profileSuccess}
                          </p>
                        )}
                      </div>
                      <button
                        id="save-student-name-btn"
                        type="submit"
                        disabled={!hasNameChanges || Boolean(nameFieldError) || profileSaving}
                        className="sticker-btn-sm w-full inline-flex items-center justify-center gap-2 rounded-full bg-lima text-ink font-label text-[14px] px-5 py-2.5 min-h-[44px] whitespace-nowrap cursor-pointer transition-transform duration-press shrink-0 disabled:bg-surface-container disabled:text-on-surface-variant disabled:border-ink/40 disabled:shadow-none disabled:cursor-not-allowed disabled:transform-none"
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">save</span>
                        <span>{profileSaving ? 'Menyimpan...' : 'Simpan perubahan'}</span>
                      </button>
                    </footer>
                  </form>
                </section>

                <section aria-labelledby="student-password-heading" className="lg:col-start-2 lg:row-start-2 h-full sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col gap-gutter-md min-w-0">
                  <div className="flex flex-col gap-1">
                    <h2 id="student-password-heading" className="font-headline text-headline-md text-on-surface">
                      Ubah password
                    </h2>
                    <p className="font-body text-[14px] text-on-surface-variant text-pretty">
                      Gunakan password minimal 8 karakter. Sesi perangkat lain akan dikeluarkan setelah password diubah.
                    </p>
                  </div>

                  <form onSubmit={handleChangePassword} noValidate className="flex flex-col flex-1 gap-gutter-md">
                    <PasswordInput
                      id="student-current-password-input"
                      label="Password saat ini"
                      value={currentPassword}
                      onChange={(val) => {
                        setCurrentPassword(val);
                        if (pwError) setPwError('');
                        if (pwSuccess) setPwSuccess('');
                      }}
                      error={curPwErr}
                      autoComplete="current-password"
                    />
                    <PasswordInput
                      id="student-new-password-input"
                      label="Password baru"
                      value={newPassword}
                      onChange={(val) => {
                        setNewPassword(val);
                        if (pwError) setPwError('');
                        if (pwSuccess) setPwSuccess('');
                      }}
                      error={newPwErr}
                      autoComplete="new-password"
                    />
                    <PasswordInput
                      id="student-confirm-password-input"
                      label="Konfirmasi password baru"
                      value={confirmPassword}
                      onChange={(val) => {
                        setConfirmPassword(val);
                        if (pwError) setPwError('');
                        if (pwSuccess) setPwSuccess('');
                      }}
                      error={confirmPwErr}
                      autoComplete="new-password"
                    />

                    <footer className="mt-auto pt-gutter-md border-t-2 border-ink/15 flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
                      <div className="min-w-0">
                        {pwError && (
                          <p className="font-body text-[14px] text-ceri font-semibold" role="alert">
                            {pwError}
                          </p>
                        )}
                        {!pwError && pwSuccess && (
                          <p className="font-body text-[14px] text-secondary font-semibold" role="status" aria-live="polite">
                            {pwSuccess}
                          </p>
                        )}
                      </div>
                      <button
                        id="change-student-password-btn"
                        type="submit"
                        disabled={pwSaving}
                        className="sticker-btn-sm w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-primary-container text-on-primary-container font-label text-[14px] px-5 py-2.5 min-h-[44px] whitespace-nowrap cursor-pointer transition-transform duration-press shrink-0 disabled:bg-surface-container disabled:text-on-surface-variant disabled:border-ink/40 disabled:shadow-none disabled:cursor-not-allowed disabled:transform-none"
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">lock_reset</span>
                        <span>{pwSaving ? 'Menyimpan...' : 'Ubah password'}</span>
                      </button>
                    </footer>
                  </form>
                </section>
              </>
            )}
        </div>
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
