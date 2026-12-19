/*
 * Project    : Monsakun
 * Filename   : TeacherProfileClient.jsx
 * Programmer : Muhammad Rian Anugrah
 * Email      : rian22anugrah@student.upi.edu
 * Description: Mengelola pembaruan nama, email, dan kata sandi akun guru.
 */

'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import TeacherLayout from '@/components/common/TeacherLayout';
import { useMonsakun } from '@/context/MonsakunContext';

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

export default function TeacherProfileClient() {
  const { state, refreshState } = useMonsakun();
  const classes = state.classes || {};
  const activeClass =
    (state.session && state.session.classId && classes[state.session.classId] && state.session.classId) ||
    Object.keys(classes)[0] ||
    '';

  const [loading, setLoading] = useState(true);
  const [initialName, setInitialName] = useState('');
  const [name, setName] = useState('');
  const [initialClassLabel, setInitialClassLabel] = useState('');
  const [classLabel, setClassLabel] = useState('');
  const [hasClassInfo, setHasClassInfo] = useState(false);
  const [email, setEmail] = useState('');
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

  useEffect(() => {
    let cancelled = false;
    // Ambil data profil guru dan label kelas aktif saat halaman pertama kali dibuka.
    async function loadProfile() {
      try {
        const res = await fetch('/api/teacher/profile', { credentials: 'same-origin' });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Gagal memuat profil guru.');
        }
        if (!cancelled && data.teacher) {
          setInitialName(data.teacher.name || '');
          setName(data.teacher.name || '');
          setEmail(data.teacher.email || '');
          if (data.classInfo) {
            setInitialClassLabel(data.classInfo.label || '');
            setClassLabel(data.classInfo.label || '');
            setHasClassInfo(true);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setProfileError((err && err.message) || 'Gagal memuat profil guru.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadProfile();
    return () => {
      cancelled = true;
    };
  }, []);

  const nameTrim = name.trim();
  const nameFieldError = !loading && !nameTrim
    ? 'Nama wajib diisi.'
    : !loading && (nameTrim.length < 2 || nameTrim.length > 50)
      ? 'Nama harus terdiri dari 2 sampai 50 karakter.'
      : '';

  const classLabelTrim = classLabel.trim();
  const classLabelFieldError = hasClassInfo && !loading && !classLabelTrim
    ? 'Nama kelas wajib diisi.'
    : hasClassInfo && !loading && (classLabelTrim.length < 2 || classLabelTrim.length > 50)
      ? 'Nama kelas harus terdiri dari 2 sampai 50 karakter.'
      : '';

  const hasProfileChanges =
    nameTrim !== initialName.trim() ||
    (hasClassInfo && classLabelTrim !== initialClassLabel.trim());
  const isProfileValid = !nameFieldError && !classLabelFieldError;

  // Validasi dan simpan perubahan nama guru serta label kelas aktif.
  async function handleSaveProfile(e) {
    e.preventDefault();
    if (!hasProfileChanges || !isProfileValid || profileSaving) return;
    setProfileSaving(true);
    setProfileSuccess('');
    setProfileError('');
    try {
      const payload = { name: nameTrim };
      if (hasClassInfo) {
        payload.classLabel = classLabelTrim;
      }
      const res = await fetch('/api/teacher/profile', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan perubahan profil.');
      }
      if (data.teacher) {
        setInitialName(data.teacher.name || '');
        setName(data.teacher.name || '');
        setEmail(data.teacher.email || '');
      }
      if (data.classInfo) {
        setInitialClassLabel(data.classInfo.label || '');
        setClassLabel(data.classInfo.label || '');
        setHasClassInfo(true);
      }
      await refreshState();
      setProfileSuccess('Perubahan profil berhasil disimpan.');
    } catch (err) {
      setProfileError((err && err.message) || 'Gagal menyimpan perubahan profil.');
    } finally {
      setProfileSaving(false);
    }
  }

  const curPwErr = pwSubmitted && !currentPassword ? 'Password saat ini wajib diisi.' : '';
  const newPwErr = pwSubmitted && newPassword.length < 8
    ? 'Password baru minimal 8 karakter.'
    : pwSubmitted && newPassword && currentPassword && newPassword === currentPassword
      ? 'Password baru tidak boleh sama dengan password saat ini.'
      : '';
  const confirmPwErr = pwSubmitted && confirmPassword !== newPassword
    ? 'Konfirmasi password baru tidak sama.'
    : '';

  // Validasi dan kirim penggantian password guru; sesi perangkat lain akan diputus.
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
      const res = await fetch('/api/teacher/password', {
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

  return (
    <TeacherLayout activeNav="profile" activeClass={activeClass}>
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
            Profil Guru
          </h1>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-start w-full">
        <section aria-labelledby="account-heading" className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
          <div>
            <h2 id="account-heading" className="font-headline text-headline-md text-on-surface">
              Data akun
            </h2>
            <p className="font-body text-[14px] text-on-surface-variant">
              Perbarui nama akun dan nama kelas guru kamu.
            </p>
          </div>

          {loading ? (
            <p className="font-body text-body-md text-on-surface-variant">Memuat data akun...</p>
          ) : (
            <form onSubmit={handleSaveProfile} noValidate className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="teacher-name-input" className="font-label text-[14px] font-semibold text-on-surface">
                  Nama
                </label>
                <input
                  id="teacher-name-input"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (profileSuccess) setProfileSuccess('');
                    if (profileError) setProfileError('');
                  }}
                  aria-invalid={Boolean(nameFieldError) || undefined}
                  className={`w-full rounded-md bg-surface-container-low border-2 px-3 py-2 min-h-[44px] font-body text-body-lg text-on-surface focus:ring-0 ${
                    nameFieldError ? 'border-ceri focus:border-ceri' : 'border-ink focus:border-ink'
                  }`}
                />
                {nameFieldError && (
                  <p className="font-body text-[13px] font-semibold text-ceri" role="alert">
                    {nameFieldError}
                  </p>
                )}
              </div>

              {hasClassInfo && (
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="teacher-class-label-input" className="font-label text-[14px] font-semibold text-on-surface">
                    Nama kelas
                  </label>
                  <input
                    id="teacher-class-label-input"
                    type="text"
                    value={classLabel}
                    onChange={(e) => {
                      setClassLabel(e.target.value);
                      if (profileSuccess) setProfileSuccess('');
                      if (profileError) setProfileError('');
                    }}
                    aria-invalid={Boolean(classLabelFieldError) || undefined}
                    className={`w-full rounded-md bg-surface-container-low border-2 px-3 py-2 min-h-[44px] font-body text-body-lg text-on-surface focus:ring-0 ${
                      classLabelFieldError ? 'border-ceri focus:border-ceri' : 'border-ink focus:border-ink'
                    }`}
                  />
                  {classLabelFieldError && (
                    <p className="font-body text-[13px] font-semibold text-ceri" role="alert">
                      {classLabelFieldError}
                    </p>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label htmlFor="teacher-email-input" className="font-label text-[14px] font-semibold text-on-surface">
                  Email
                </label>
                <input
                  id="teacher-email-input"
                  type="email"
                  value={email}
                  readOnly
                  disabled
                  className="w-full rounded-md bg-surface-container border-2 border-ink/40 px-3 py-2 min-h-[44px] font-body text-body-lg text-on-surface-variant cursor-not-allowed"
                />
              </div>

              {profileError && (
                <p className="rounded-md bg-error-container border-2 border-ceri px-3 py-2 font-body text-[14px] text-on-error-container font-semibold" role="alert">
                  {profileError}
                </p>
              )}

              {profileSuccess && (
                <p className="rounded-md bg-secondary-container border-2 border-ink px-3 py-2 font-body text-[14px] text-on-secondary-container font-semibold" role="status" aria-live="polite">
                  {profileSuccess}
                </p>
              )}

              <div className="flex justify-end">
                <button
                  id="save-profile-btn"
                  type="submit"
                  disabled={!hasProfileChanges || !isProfileValid || profileSaving}
                  className="sticker-btn inline-flex items-center justify-center gap-2 rounded-full bg-lima text-ink font-label px-gutter-lg py-2.5 min-h-[44px] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">save</span>
                  <span>{profileSaving ? 'Menyimpan...' : 'Simpan perubahan'}</span>
                </button>
              </div>
            </form>
          )}
        </section>

        <section aria-labelledby="password-heading" className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
          <div>
            <h2 id="password-heading" className="font-headline text-headline-md text-on-surface">
              Ubah password
            </h2>
            <p className="font-body text-[14px] text-on-surface-variant">
              Gunakan password minimal 8 karakter. Sesi perangkat lain akan dikeluarkan setelah password diubah.
            </p>
          </div>

          <form onSubmit={handleChangePassword} noValidate className="flex flex-col gap-gutter-md">
            <PasswordInput
              id="current-password-input"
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
              id="new-password-input"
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
              id="confirm-password-input"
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

            {pwError && (
              <p className="rounded-md bg-error-container border-2 border-ceri px-3 py-2 font-body text-[14px] text-on-error-container font-semibold" role="alert">
                {pwError}
              </p>
            )}

            {pwSuccess && (
              <p className="rounded-md bg-secondary-container border-2 border-ink px-3 py-2 font-body text-[14px] text-on-secondary-container font-semibold" role="status" aria-live="polite">
                {pwSuccess}
              </p>
            )}

            <div className="flex justify-end">
              <button
                id="change-password-btn"
                type="submit"
                disabled={pwSaving}
                className="sticker-btn inline-flex items-center justify-center gap-2 rounded-full bg-primary-container text-on-primary-container font-label px-gutter-lg py-2.5 min-h-[44px] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">lock_reset</span>
                <span>{pwSaving ? 'Menyimpan...' : 'Ubah password'}</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </TeacherLayout>
  );
}
