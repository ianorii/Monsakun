/*
 * Project    : Monsakun
 * Filename   : LoginClient.jsx
 * Programmer : Muhammad Rian Anugrah
 * Email      : rian22anugrah@student.upi.edu
 * Description: Menangani tampilan dan alur masuk, pendaftaran akun siswa/guru, serta mode demo.
 */

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMonsakun } from '@/context/MonsakunContext';

export default function LoginClient() {
  const { loginStudent, registerStudent, loginTeacher, registerTeacher, enterDemo } = useMonsakun();
  const router = useRouter();

  const [roleTab, setRoleTab] = useState('siswa');
  const [stuMode, setStuMode] = useState('login');
  const [teacherMode, setTeacherMode] = useState('login');

  const [stuUsername, setStuUsername] = useState('');
  const [stuPassword, setStuPassword] = useState('');
  const [showStuPw, setShowStuPw] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginInvalid, setLoginInvalid] = useState({ username: false, password: false });

  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPasswordConfirm, setRegPasswordConfirm] = useState('');
  const [showRegPw, setShowRegPw] = useState(false);
  const [registerError, setRegisterError] = useState('');
  const [regInvalid, setRegInvalid] = useState({ name: false, username: false, password: false, confirm: false });

  const [teacherEmail, setTeacherEmail] = useState('');
  const [teacherPassword, setTeacherPassword] = useState('');
  const [showTeacherPw, setShowTeacherPw] = useState(false);
  const [teacherLoginError, setTeacherLoginError] = useState('');
  const [teacherLoginInvalid, setTeacherLoginInvalid] = useState({ email: false, password: false });

  const [teacherRegName, setTeacherRegName] = useState('');
  const [teacherRegEmail, setTeacherRegEmail] = useState('');
  const [teacherRegPassword, setTeacherRegPassword] = useState('');
  const [teacherRegPasswordConfirm, setTeacherRegPasswordConfirm] = useState('');
  const [showTeacherRegPw, setShowTeacherRegPw] = useState(false);
  const [teacherRegisterError, setTeacherRegisterError] = useState('');
  const [teacherRegInvalid, setTeacherRegInvalid] = useState({ name: false, email: false, password: false, confirm: false });

  const isSiswa = roleTab === 'siswa';
  const headingText = isSiswa
    ? (stuMode === 'register' ? 'Buat akunmu' : 'Login Siswa')
    : (teacherMode === 'register' ? 'Buat akun guru' : 'Login Guru');

  const inputClass = (isInvalid, extraPadRight = false) =>
    `w-full rounded-md bg-surface-container-lowest border-2 ${
      isInvalid ? 'border-ceri focus:border-ceri' : 'border-ink focus:border-ink'
    } ${extraPadRight ? 'pl-3.5 pr-12' : 'px-3.5'} py-2.5 min-h-[44px] font-body text-body-lg text-on-surface placeholder:text-on-surface-variant/70 focus:ring-0`;

  // Validasi form masuk siswa dan sorot kedua input bila kredensial tidak cocok.
  async function handleStudentLogin(e) {
    e.preventDefault();
    const u = stuUsername.trim();
    setLoginInvalid({ username: false, password: false });
    setLoginError('');

    if (!u) {
      setLoginInvalid({ username: true, password: false });
      setLoginError('Isi username atau namamu dulu ya!');
      return;
    }
    if (!stuPassword) {
      setLoginInvalid({ username: false, password: true });
      setLoginError('Isi kata sandimu dulu ya!');
      return;
    }
    try {
      await loginStudent({ username: u, password: stuPassword });
      router.push('/student');
    } catch (err) {
      const msg = (err && err.message) || 'Gagal masuk sebagai siswa.';
      const isBothInvalid = /username atau kata sandi tidak valid/i.test(msg);
      setLoginInvalid({
        username: isBothInvalid || !/kata sandi/i.test(msg),
        password: isBothInvalid || /kata sandi/i.test(msg),
      });
      setLoginError(msg);
    }
  }

  // Validasi pendaftaran siswa; username wajib huruf kecil tanpa spasi.
  async function handleStudentRegister(e) {
    e.preventDefault();
    const fullName = regName.trim();
    const username = regUsername.trim();
    setRegInvalid({ name: false, username: false, password: false, confirm: false });
    setRegisterError('');

    if (!fullName) {
      setRegInvalid((p) => ({ ...p, name: true }));
      setRegisterError('Isi nama lengkapmu dulu ya!');
      return;
    }
    if (/[A-Z]/.test(username)) {
      setRegInvalid((p) => ({ ...p, username: true }));
      setRegisterError('Username harus memakai huruf kecil semua, tidak boleh ada huruf besar.');
      return;
    }
    if (!username || username.length < 3 || !/^[a-z0-9._-]+$/.test(username)) {
      setRegInvalid((p) => ({ ...p, username: true }));
      setRegisterError('Username minimal 3 huruf kecil/angka tanpa spasi ya.');
      return;
    }
    if (!regPassword || regPassword.length < 8) {
      setRegInvalid((p) => ({ ...p, password: true }));
      setRegisterError('Kata sandi minimal 8 karakter ya.');
      return;
    }
    if (regPassword !== regPasswordConfirm) {
      setRegInvalid((p) => ({ ...p, confirm: true }));
      setRegisterError('Ulangi kata sandi belum cocok.');
      return;
    }
    try {
      await registerStudent({ name: fullName, username, password: regPassword });
      router.push('/student');
    } catch (err) {
      const msg = (err && err.message) || 'Gagal membuat akun baru.';
      if (/username/i.test(msg)) setRegInvalid((p) => ({ ...p, username: true }));
      setRegisterError(msg);
    }
  }

  async function handleDemoMode() {
    try {
      await enterDemo();
    } catch {}
    router.push('/student/story-puzzle?demo=1');
  }

  // Validasi form masuk guru dan sorot kedua input bila kredensial tidak cocok.
  async function handleTeacherLogin(e) {
    e.preventDefault();
    const email = teacherEmail.trim();
    setTeacherLoginInvalid({ email: false, password: false });
    setTeacherLoginError('');

    if (!email || !email.includes('@')) {
      setTeacherLoginInvalid({ email: true, password: false });
      setTeacherLoginError('Isi email yang valid dulu ya.');
      return;
    }
    if (!teacherPassword) {
      setTeacherLoginInvalid({ email: false, password: true });
      setTeacherLoginError('Isi kata sandi dulu ya.');
      return;
    }
    try {
      await loginTeacher({ email, password: teacherPassword });
      router.push('/teacher');
    } catch (err) {
      setTeacherLoginInvalid({ email: true, password: true });
      setTeacherLoginError((err && err.message) || 'Email atau kata sandi tidak valid');
    }
  }

  // Validasi pendaftaran akun guru baru sebelum dikirim ke API.
  async function handleTeacherRegister(e) {
    e.preventDefault();
    const fullName = teacherRegName.trim();
    const email = teacherRegEmail.trim().toLowerCase();
    setTeacherRegInvalid({ name: false, email: false, password: false, confirm: false });
    setTeacherRegisterError('');

    if (!fullName) {
      setTeacherRegInvalid((p) => ({ ...p, name: true }));
      setTeacherRegisterError('Isi nama lengkapmu dulu ya.');
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setTeacherRegInvalid((p) => ({ ...p, email: true }));
      setTeacherRegisterError('Isi email yang valid dulu ya.');
      return;
    }
    if (!teacherRegPassword || teacherRegPassword.length < 8) {
      setTeacherRegInvalid((p) => ({ ...p, password: true }));
      setTeacherRegisterError('Kata sandi minimal 8 karakter ya.');
      return;
    }
    if (teacherRegPassword !== teacherRegPasswordConfirm) {
      setTeacherRegInvalid((p) => ({ ...p, confirm: true }));
      setTeacherRegisterError('Ulangi kata sandi belum cocok.');
      return;
    }
    try {
      await registerTeacher({ name: fullName, email, password: teacherRegPassword });
      router.push('/teacher');
    } catch (err) {
      const msg = (err && err.message) || 'Gagal membuat akun guru.';
      if (/email/i.test(msg)) setTeacherRegInvalid((p) => ({ ...p, email: true }));
      setTeacherRegisterError(msg);
    }
  }

  return (
    <div className="bg-primary-container text-on-surface font-body antialiased stage-bg min-h-dvh flex flex-col justify-between p-gutter-lg lg:p-page-margin">
      <header className="max-w-5xl mx-auto w-full flex items-center justify-between">
        <Link
          href="/"
          className="sticker-btn-sm inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest text-on-surface px-4 py-2.5 min-h-[44px] font-label text-[14px] transition-transform duration-press"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
          <span>Kembali ke beranda</span>
        </Link>
      </header>

      <main className="w-full max-w-md mx-auto my-auto py-gutter-lg">
        <section
          aria-labelledby="login-heading"
          className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg"
        >
          <div className="flex flex-col items-center text-center">
            <h1 id="login-heading" className="font-headline text-headline-lg-mobile text-on-surface text-balance">
              {headingText}
            </h1>
          </div>

          <div
            role="tablist"
            aria-label="Pilih peran masuk"
            className="grid grid-cols-2 gap-gutter-xs bg-surface-container-low border-2 border-ink rounded-full p-1"
          >
            <button
              id="tab-siswa"
              type="button"
              role="tab"
              aria-selected={isSiswa ? 'true' : 'false'}
              onClick={() => setRoleTab('siswa')}
              className={
                isSiswa
                  ? 'rounded-full bg-ink text-surface-container-lowest py-2.5 min-h-[44px] font-label text-[14px] cursor-pointer transition-colors'
                  : 'rounded-full text-on-surface py-2.5 min-h-[44px] font-label text-[14px] cursor-pointer transition-colors'
              }
            >
              Siswa
            </button>
            <button
              id="tab-guru"
              type="button"
              role="tab"
              aria-selected={!isSiswa ? 'true' : 'false'}
              onClick={() => setRoleTab('guru')}
              className={
                !isSiswa
                  ? 'rounded-full bg-ink text-surface-container-lowest py-2.5 min-h-[44px] font-label text-[14px] cursor-pointer transition-colors'
                  : 'rounded-full text-on-surface py-2.5 min-h-[44px] font-label text-[14px] cursor-pointer transition-colors'
              }
            >
              Guru
            </button>
          </div>

          {isSiswa ? (
            <div id="panel-siswa" role="tabpanel" className="flex flex-col gap-gutter-md">
              {stuMode === 'login' ? (
                <form id="student-login-form" onSubmit={handleStudentLogin} noValidate className="flex flex-col gap-gutter-md">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="student-username" className="font-label text-[14px] text-on-surface">Username</label>
                    <input
                      id="student-username"
                      type="text"
                      value={stuUsername}
                      onChange={(e) => {
                        setStuUsername(e.target.value);
                        setLoginInvalid((p) => ({ ...p, username: false }));
                        setLoginError('');
                      }}
                      placeholder="Contoh: siti"
                      autoComplete="username"
                      aria-invalid={loginInvalid.username || undefined}
                      className={inputClass(loginInvalid.username)}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="student-password" className="font-label text-[14px] text-on-surface">Kata sandi</label>
                    <div className="relative">
                      <input
                        id="student-password"
                        type={showStuPw ? 'text' : 'password'}
                        value={stuPassword}
                        onChange={(e) => {
                          setStuPassword(e.target.value);
                          setLoginInvalid((p) => ({ ...p, password: false }));
                          setLoginError('');
                        }}
                        placeholder="Masukkan kata sandi"
                        autoComplete="current-password"
                        aria-invalid={loginInvalid.password || undefined}
                        className={inputClass(loginInvalid.password, true)}
                      />
                      <button
                        type="button"
                        onClick={() => setShowStuPw((v) => !v)}
                        aria-label={showStuPw ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[20px]">
                          {showStuPw ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {loginError && (
                    <p id="login-error" className="rounded-md bg-error-container border-2 border-ceri px-3 py-2 font-body text-[14px] text-on-error-container font-semibold" role="alert">
                      {loginError}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="sticker-btn w-full rounded-full bg-lima text-ink font-label py-3 min-h-[48px] mt-1 flex items-center justify-center gap-gutter-sm cursor-pointer transition-transform duration-press ease-press"
                  >
                    <span>Masuk</span>
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_forward</span>
                  </button>

                  <button
                    id="switch-to-register"
                    type="button"
                    onClick={() => setStuMode('register')}
                    className="w-full rounded-full border-2 border-ink bg-primary-container/60 hover:bg-primary-container text-ink font-label text-[14px] py-2.5 min-h-[44px] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">person_add</span>
                    <span>Daftar akun baru</span>
                  </button>
                </form>
              ) : (
                <form id="student-register-form" onSubmit={handleStudentRegister} noValidate className="flex flex-col gap-gutter-md">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="reg-name" className="font-label text-[14px] text-on-surface">Nama lengkap</label>
                    <input
                      id="reg-name"
                      type="text"
                      value={regName}
                      onChange={(e) => {
                        setRegName(e.target.value);
                        setRegInvalid((p) => ({ ...p, name: false }));
                        setRegisterError('');
                      }}
                      placeholder="Ketik nama lengkapmu..."
                      autoComplete="name"
                      className={inputClass(regInvalid.name)}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="reg-username" className="font-label text-[14px] text-on-surface">Username</label>
                    <input
                      id="reg-username"
                      type="text"
                      value={regUsername}
                      onChange={(e) => {
                        setRegUsername(e.target.value);
                        setRegInvalid((p) => ({ ...p, username: false }));
                        setRegisterError('');
                      }}
                      placeholder="Contoh: rina_2a"
                      autoComplete="username"
                      aria-invalid={regInvalid.username || /[A-Z]/.test(regUsername) || undefined}
                      className={inputClass(regInvalid.username || /[A-Z]/.test(regUsername))}
                    />
                    {/[A-Z]/.test(regUsername) && (
                      <p className="font-body text-[13px] text-ceri font-semibold" role="alert">
                        Username harus memakai huruf kecil semua, tidak boleh ada huruf besar.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="reg-password" className="font-label text-[14px] text-on-surface">Kata sandi</label>
                    <div className="relative">
                      <input
                        id="reg-password"
                        type={showRegPw ? 'text' : 'password'}
                        value={regPassword}
                        onChange={(e) => {
                          setRegPassword(e.target.value);
                          setRegInvalid((p) => ({ ...p, password: false }));
                          setRegisterError('');
                        }}
                        placeholder="Minimal 8 karakter"
                        autoComplete="new-password"
                        aria-invalid={regInvalid.password || (regPassword.length > 0 && regPassword.length < 8) || undefined}
                        className={inputClass(regInvalid.password || (regPassword.length > 0 && regPassword.length < 8), true)}
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPw((v) => !v)}
                        aria-label={showRegPw ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[20px]">
                          {showRegPw ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    </div>
                    {regPassword.length > 0 && regPassword.length < 8 && (
                      <p className="font-body text-[13px] font-semibold text-ceri" role="alert">
                        Kata sandi minimal 8 karakter ({regPassword.length}/8).
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="reg-password-confirm" className="font-label text-[14px] text-on-surface">Ulangi kata sandi</label>
                    <input
                      id="reg-password-confirm"
                      type="password"
                      value={regPasswordConfirm}
                      onChange={(e) => {
                        setRegPasswordConfirm(e.target.value);
                        setRegInvalid((p) => ({ ...p, confirm: false }));
                        setRegisterError('');
                      }}
                      placeholder="Ulangi kata sandi"
                      autoComplete="new-password"
                      className={inputClass(regInvalid.confirm)}
                    />
                  </div>

                  {registerError && (
                    <p id="register-error" className="rounded-md bg-error-container border-2 border-ceri px-3 py-2 font-body text-[14px] text-on-error-container font-semibold" role="alert">
                      {registerError}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="sticker-btn w-full rounded-full bg-lima text-ink font-label py-3 min-h-[48px] mt-1 flex items-center justify-center gap-gutter-sm cursor-pointer transition-transform duration-press ease-press"
                  >
                    <span>Daftar &amp; Masuk</span>
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_forward</span>
                  </button>

                  <button
                    id="switch-to-login"
                    type="button"
                    onClick={() => setStuMode('login')}
                    className="w-full rounded-full border-2 border-ink bg-surface-container-low hover:bg-surface-container text-ink font-label text-[14px] py-2.5 min-h-[44px] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">login</span>
                    <span>Sudah punya akun? Masuk sekarang</span>
                  </button>
                </form>
              )}

              {stuMode === 'login' && (
                <button
                  id="demo-mode-btn"
                  type="button"
                  onClick={handleDemoMode}
                  className="w-full rounded-full border-2 border-ink/40 bg-transparent hover:bg-surface-container-low text-on-surface-variant font-label text-[14px] py-2.5 min-h-[44px] flex items-center justify-center gap-gutter-sm cursor-pointer transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">play_circle</span>
                  <span>Coba demo</span>
                </button>
              )}
            </div>
          ) : (
            <div id="panel-guru" role="tabpanel" className="flex flex-col gap-gutter-md">
              {teacherMode === 'login' ? (
                <form id="teacher-login-form" onSubmit={handleTeacherLogin} noValidate className="flex flex-col gap-gutter-md">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="teacher-email" className="font-label text-[14px] text-on-surface">Email</label>
                    <input
                      id="teacher-email"
                      type="email"
                      value={teacherEmail}
                      onChange={(e) => {
                        setTeacherEmail(e.target.value);
                        setTeacherLoginInvalid((p) => ({ ...p, email: false }));
                        setTeacherLoginError('');
                      }}
                      placeholder="nama@email.com"
                      autoComplete="email"
                      className={inputClass(teacherLoginInvalid.email)}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="teacher-password" className="font-label text-[14px] text-on-surface">Kata sandi</label>
                    <div className="relative">
                      <input
                        id="teacher-password"
                        type={showTeacherPw ? 'text' : 'password'}
                        value={teacherPassword}
                        onChange={(e) => {
                          setTeacherPassword(e.target.value);
                          setTeacherLoginInvalid((p) => ({ ...p, password: false }));
                          setTeacherLoginError('');
                        }}
                        placeholder="Masukkan kata sandi"
                        autoComplete="current-password"
                        className={inputClass(teacherLoginInvalid.password, true)}
                      />
                      <button
                        type="button"
                        onClick={() => setShowTeacherPw((v) => !v)}
                        aria-label={showTeacherPw ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[20px]">
                          {showTeacherPw ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {teacherLoginError && (
                    <p id="teacher-login-error" className="rounded-md bg-error-container border-2 border-ceri px-3 py-2 font-body text-[14px] text-on-error-container font-semibold" role="alert">
                      {teacherLoginError}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="sticker-btn w-full rounded-full bg-primary-container text-on-primary-container font-label py-3 min-h-[48px] mt-1 flex items-center justify-center gap-gutter-sm cursor-pointer transition-transform duration-press ease-press"
                  >
                    <span>Masuk</span>
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_forward</span>
                  </button>

                  <button
                    id="switch-to-teacher-register"
                    type="button"
                    onClick={() => setTeacherMode('register')}
                    className="w-full rounded-full border-2 border-ink bg-primary-container/60 hover:bg-primary-container text-ink font-label text-[14px] py-2.5 min-h-[44px] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">person_add</span>
                    <span>Daftar akun guru baru</span>
                  </button>
                </form>
              ) : (
                <form id="teacher-register-form" onSubmit={handleTeacherRegister} noValidate className="flex flex-col gap-gutter-md">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="teacher-reg-name" className="font-label text-[14px] text-on-surface">Nama lengkap</label>
                    <input
                      id="teacher-reg-name"
                      type="text"
                      value={teacherRegName}
                      onChange={(e) => {
                        setTeacherRegName(e.target.value);
                        setTeacherRegInvalid((p) => ({ ...p, name: false }));
                        setTeacherRegisterError('');
                      }}
                      placeholder="Contoh: Ibu Dewi Lestari"
                      autoComplete="name"
                      className={inputClass(teacherRegInvalid.name)}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="teacher-reg-email" className="font-label text-[14px] text-on-surface">Email</label>
                    <input
                      id="teacher-reg-email"
                      type="email"
                      value={teacherRegEmail}
                      onChange={(e) => {
                        setTeacherRegEmail(e.target.value);
                        setTeacherRegInvalid((p) => ({ ...p, email: false }));
                        setTeacherRegisterError('');
                      }}
                      placeholder="nama@email.com"
                      autoComplete="email"
                      className={inputClass(teacherRegInvalid.email)}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="teacher-reg-password" className="font-label text-[14px] text-on-surface">Kata sandi</label>
                    <div className="relative">
                      <input
                        id="teacher-reg-password"
                        type={showTeacherRegPw ? 'text' : 'password'}
                        value={teacherRegPassword}
                        onChange={(e) => {
                          setTeacherRegPassword(e.target.value);
                          setTeacherRegInvalid((p) => ({ ...p, password: false }));
                          setTeacherRegisterError('');
                        }}
                        placeholder="Minimal 8 karakter"
                        autoComplete="new-password"
                        aria-invalid={teacherRegInvalid.password || (teacherRegPassword.length > 0 && teacherRegPassword.length < 8) || undefined}
                        className={inputClass(teacherRegInvalid.password || (teacherRegPassword.length > 0 && teacherRegPassword.length < 8), true)}
                      />
                      <button
                        type="button"
                        onClick={() => setShowTeacherRegPw((v) => !v)}
                        aria-label={showTeacherRegPw ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[20px]">
                          {showTeacherRegPw ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    </div>
                    {teacherRegPassword.length > 0 && teacherRegPassword.length < 8 && (
                      <p className="font-body text-[13px] font-semibold text-ceri" role="alert">
                        Kata sandi minimal 8 karakter ({teacherRegPassword.length}/8).
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="teacher-reg-password-confirm" className="font-label text-[14px] text-on-surface">Ulangi kata sandi</label>
                    <input
                      id="teacher-reg-password-confirm"
                      type="password"
                      value={teacherRegPasswordConfirm}
                      onChange={(e) => {
                        setTeacherRegPasswordConfirm(e.target.value);
                        setTeacherRegInvalid((p) => ({ ...p, confirm: false }));
                        setTeacherRegisterError('');
                      }}
                      placeholder="Ulangi kata sandi"
                      autoComplete="new-password"
                      className={inputClass(teacherRegInvalid.confirm)}
                    />
                  </div>

                  {teacherRegisterError && (
                    <p id="teacher-register-error" className="rounded-md bg-error-container border-2 border-ceri px-3 py-2 font-body text-[14px] text-on-error-container font-semibold" role="alert">
                      {teacherRegisterError}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="sticker-btn w-full rounded-full bg-primary-container text-on-primary-container font-label py-3 min-h-[48px] mt-1 flex items-center justify-center gap-gutter-sm cursor-pointer transition-transform duration-press ease-press"
                  >
                    <span>Daftar &amp; Masuk</span>
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_forward</span>
                  </button>

                  <button
                    id="switch-to-teacher-login"
                    type="button"
                    onClick={() => setTeacherMode('login')}
                    className="w-full rounded-full border-2 border-ink bg-surface-container-low hover:bg-surface-container text-ink font-label text-[14px] py-2.5 min-h-[44px] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">login</span>
                    <span>Sudah punya akun? Masuk sekarang</span>
                  </button>
                </form>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
